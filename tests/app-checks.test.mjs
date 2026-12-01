import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { validateWater } from '../scripts/validate-data.mjs';

const root = new URL('../', import.meta.url);
const read = (p) => readFileSync(new URL(p, root), 'utf8');

// --- Kontrast (WCAG 2.x) der Text-Tokens auf den Flächen, hell und dunkel ---
function tokens(block) {
  return Object.fromEntries([...block.matchAll(/--([\w-]+):\s*(#[0-9a-f]{6})/gi)].map((m) => [m[1], m[2]]));
}
function lum(hex) {
  const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
}
const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };

test('Kontrast ≥ 4,5:1 für Text-Tokens (hell und dunkel)', () => {
  const css = read('assets/css/app.css');
  const light = tokens(/:root\s*\{([\s\S]*?)\}/.exec(css)[1]);
  const dark = tokens(/:root\[data-theme='dark'\]\s*\{([\s\S]*?)\}/.exec(css)[1]);
  for (const [name, t] of [['hell', light], ['dunkel', dark]]) {
    for (const fg of ['ink', 'ink-2', 'ink-3', 'blue', 'green', 'warn', 'est']) {
      for (const bg of ['paper', 'card', 'paper-2']) {
        const r = ratio(t[fg], t[bg]);
        assert.ok(r >= 4.5, `${name}: --${fg} auf --${bg} = ${r.toFixed(2)}:1`);
      }
    }
    // Hinweisflächen
    assert.ok(ratio(t.warn, t['warn-soft']) >= 4.5, `${name}: warn auf warn-soft`);
    assert.ok(ratio(t.est, t['est-soft']) >= 4.5, `${name}: est auf est-soft`);
    assert.ok(ratio(t.ink, t['blue-soft']) >= 4.5, `${name}: ink auf blue-soft`);
    // Primärbutton: Papier auf Blau
    assert.ok(ratio(t.paper, t.blue) >= 4.5, `${name}: Button-Text`);
  }
});

test('Nur relative Pfade (Repo-Name egal)', () => {
  const html = read('index.html');
  assert.ok(!/(href|src)="\/(?!\/)/.test(html), 'absolute Pfade in index.html');
  const manifest = JSON.parse(read('manifest.webmanifest'));
  assert.equal(manifest.start_url.startsWith('/'), false);
  assert.equal(manifest.scope, './');
  for (const i of manifest.icons) assert.ok(existsSync(new URL(i.src, root)), i.src);
  const sw = read('sw.js');
  for (const f of [...sw.matchAll(/'([^']+\.(?:js|css|html|woff2|svg|png|webmanifest))'/g)].map((m) => m[1])) {
    assert.ok(existsSync(new URL(f, root)), `Service Worker cached fehlende Datei ${f}`);
  }
});

test('Alle App-Module stehen im Service-Worker-Cache', () => {
  const sw = read('sw.js');
  for (const m of ['src/app.js', 'src/views/lage.js', 'src/lib/score.js', 'src/ui/chart.js']) assert.ok(sw.includes(`'${m}'`), m);
});

test('Validierung erkennt kaputte Gewässerdaten', () => {
  const ok = JSON.parse(read('data/waters/bodensee-bregenz.json'));
  assert.deepEqual(validateWater(ok, 'x'), []);
  const bad = structuredClone(ok);
  bad.weather.hourly.temp = [];
  bad.level.value = 99999;
  const errs = validateWater(bad, 'x');
  assert.ok(errs.some((e) => /hourly.temp/.test(e)));
  assert.ok(errs.some((e) => /Pegel/.test(e)));
  assert.ok(validateWater(null, 'x').length > 0);
});

test('Keine Secrets oder Tokens im Repo-Code', () => {
  for (const f of ['scripts/fetch-data.mjs', '.github/workflows/update.yml', 'src/app.js']) {
    const t = read(f);
    assert.ok(!/(api[_-]?key|secret|password)\s*[:=]\s*['"][^'"]+/i.test(t), f);
  }
});
