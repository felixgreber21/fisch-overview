import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { tempFactor, daylightFactor, weatherFactor, levelFactor, moonFactor, scoreDay, generalDay, bestWindows, scoreWord, dayBlockers } from '../src/lib/score.js';
import { sunTimes } from '../src/lib/astro.js';
import { rulesFor, inSeason, expiredRules } from '../src/lib/rules.js';
import { recommendLures, ruleApplies } from '../src/lib/lures.js';

const cfg = (f) => JSON.parse(readFileSync(new URL('../config/' + f, import.meta.url), 'utf8'));
const species = cfg('species.json');
const rules = cfg('rules.json');
const waters = cfg('waters.json').waters;
const lureRules = cfg('lure-rules.json');

test('Temperaturfaktor Bachforelle (Optimum 4–19, 0 bei 0 und 25 °C)', () => {
  const t = species.arten.bachforelle.temperatur;
  assert.equal(tempFactor(10, t), 1);
  assert.equal(tempFactor(4, t), 1);
  assert.equal(tempFactor(2, t), 0.5);
  assert.equal(tempFactor(22, t), 0.5);
  assert.equal(tempFactor(25, t), 0);
  assert.equal(tempFactor(28, t), 0);
  assert.equal(tempFactor(null, t), null);
  assert.equal(tempFactor(10, null), null); // Art ohne belegte Werte
});

test('Temperaturfaktor: unbelegte Kälteseite gibt keinen Abzug (Trüsche)', () => {
  const t = species.arten.truesche.temperatur;
  assert.equal(tempFactor(2, t), 1);
  assert.equal(tempFactor(19.5, t), 0.5);
});

test('Alle Temperaturangaben in species.json sind konsistent', () => {
  for (const [id, a] of Object.entries(species.arten)) {
    if (!a.temperatur) continue;
    const { opt, zero_lo, zero_hi } = a.temperatur;
    if (opt[0] != null && zero_lo != null) assert.ok(zero_lo <= opt[0], id);
    if (opt[1] != null && zero_hi != null) assert.ok(zero_hi >= opt[1], id);
    assert.ok(a.temperatur.beleg && a.temperatur.quelle, `${id}: Beleg/Quelle fehlt`);
  }
});

test('Gewichte und Evidenz-Labels vorhanden', () => {
  for (const [k, f] of Object.entries(species.faktoren)) {
    assert.ok(['stark', 'schwach', 'Heuristik'].includes(f.evidenz), k);
    assert.ok(f.gewicht >= 0 && f.gewicht <= 1, k);
  }
  assert.equal(species.faktoren.temperatur.evidenz, 'stark');
  assert.ok(species.faktoren.mond.gewicht <= 0.05);
});

test('Tageszeit: Dämmerung = 1, Nachtfisch nachts höher als Tagfisch', () => {
  const sun = sunTimes(new Date('2026-07-01T11:00:00Z'), 47.5, 9.73);
  assert.equal(daylightFactor(sun.sunrise.valueOf() + 30 * 60000, sun, 'tag'), 1);
  const midnight = Date.parse('2026-07-01T23:00:00Z');
  assert.ok(daylightFactor(midnight, sun, 'nacht') > daylightFactor(midnight, sun, 'tag'));
});

test('Wetter-, Pegel- und Mondfaktor', () => {
  assert.equal(weatherFactor(-2), 1); // fallend
  assert.equal(weatherFactor(0.2), 0.75); // stabil
  assert.equal(weatherFactor(2), 0.5); // steigend
  assert.equal(weatherFactor(6), 0.4); // Front
  assert.equal(weatherFactor(-6), 0.6);
  assert.equal(weatherFactor(null), null);
  assert.equal(levelFactor({ typ: 'Kanal', flow: 10, flowMq: 2 }), 0.3);
  assert.equal(levelFactor({ typ: 'See', levelTrend24cm: 1 }), 0.85);
  assert.equal(levelFactor({ typ: 'See' }), null);
  assert.equal(moonFactor(0.5), 1);
  assert.ok(Math.abs(moonFactor(0.25) - 0.5) < 1e-9);
});

function fakeData({ waterTemp = 12, kind = 'gemessen', code = 0, pressureDrop = 0, ymd = '2026-07-01' } = {}) {
  const start = Date.parse(ymd + 'T00:00:00+02:00') - 24 * 3600000;
  const t = Array.from({ length: 72 }, (_, i) => (start + i * 3600000) / 1000);
  return {
    waterTemp: kind === 'gemessen' ? { kind, value: waterTemp } : { kind, value: waterTemp, tage: [{ date: ymd, wert: waterTemp }] },
    level: { value: 300, trend24: 0 },
    weather: { hourly: { t, temp: t.map(() => 18), pressure: t.map((_, i) => 960 - i * pressureDrop), code: t.map(() => code) } },
  };
}

test('scoreDay: 24 Stunden, 0–100, mit Aufschlüsselung', () => {
  const water = waters.find((w) => w.id === 'bodensee-bregenz');
  const r = scoreDay({ water, data: fakeData(), species, rules }, 'hecht', '2026-07-01');
  assert.equal(r.gesperrt, null);
  assert.equal(r.stunden.length, 24);
  for (const h of r.stunden) {
    assert.ok(h.score >= 0 && h.score <= 100);
    assert.ok(h.faktoren.find((f) => f.key === 'temperatur').f === 1);
  }
  assert.ok(r.fenster.length >= 1 && r.fenster.length <= 3);
  // Dämmerungsfenster muss vorne liegen
  const best = Math.max(...r.stunden.map((h) => h.score));
  assert.ok(r.fenster.some((f) => f.score >= best - 10));
});

test('scoreDay: geschätzte Temperatur zählt halb', () => {
  const water = waters.find((w) => w.id === 'seewaldsee');
  const gem = scoreDay({ water, data: fakeData({ waterTemp: 30 }), species, rules }, 'hecht', '2026-07-01');
  const ges = scoreDay({ water, data: fakeData({ waterTemp: 30, kind: 'geschaetzt' }), species, rules }, 'hecht', '2026-07-01');
  // Bei 30 °C ist der Temperaturfaktor 0 → geschätzt schadet weniger als gemessen
  assert.ok(ges.stunden[12].score > gem.stunden[12].score);
  assert.equal(ges.stunden[12].faktoren[0].w, species.faktoren.temperatur.gewicht / 2);
});

test('Prognosetage: gemessene Temperatur wird fortgeschrieben und zählt halb', () => {
  const water = waters.find((w) => w.id === 'bodensee-bregenz');
  const ctx = { water, data: fakeData({ ymd: '2026-07-02' }), species, rules, today: '2026-07-01' };
  const r = scoreDay(ctx, 'hecht', '2026-07-02');
  const t = r.stunden[12].faktoren[0];
  assert.match(t.info, /fortgeschrieben/);
  assert.equal(t.w, species.faktoren.temperatur.gewicht / 2);
  const heute = scoreDay({ ...ctx, data: fakeData({ ymd: '2026-07-01' }) }, 'hecht', '2026-07-01');
  assert.equal(heute.stunden[12].faktoren[0].w, species.faktoren.temperatur.gewicht);
});

test('Allgemeine Fangchance: Mittel der 3 besten Arten, gesperrte Arten ausgenommen', () => {
  const water = waters.find((w) => w.id === 'bodensee-bregenz');
  const ctx = { water, data: fakeData(), species, rules, today: '2026-07-01' };
  const arten = ['hecht', 'zander', 'flussbarsch', 'felchen', 'bachforelle'];
  const g = generalDay(ctx, arten, '2026-07-01');
  assert.equal(g.gesperrt, null);
  assert.equal(g.stunden.length, 24);
  const h = g.stunden[12];
  assert.equal(h.top.length, 3);
  const einzel = arten.map((a) => scoreDay(ctx, a, '2026-07-01')).filter((r) => !r.gesperrt).map((r) => r.stunden[12].score).sort((a, b) => b - a);
  assert.equal(h.score, Math.round((einzel[0] + einzel[1] + einzel[2]) / 3));
  assert.ok(g.gesperrteArten.some((x) => x.name === 'Felchen')); // Fangverbot 2026
  // Ohne Arten: allgemeines Profil
  const leer = generalDay(ctx, [], '2026-07-01');
  assert.equal(leer.gesperrt, null);
  assert.ok(leer.stunden[12].ohneTemperatur);
  // Eis sperrt alles
  const eis = generalDay({ ...ctx, data: { ...fakeData(), ice: { stufe: 'moeglich', text: 'x' } } }, arten, '2026-07-01');
  assert.match(eis.gesperrt, /Eis nicht betreten/);
  // Satellit sieht Eis (aktuelle Aufnahme) → ebenfalls gesperrt
  const sat = dayBlockers(water, { satellite: { stufe: 'eis', time: Date.now() - 86400000 } });
  assert.equal(sat[0].typ, 'eis');
});

test('Sicherheitswarnungen statt Score: Gewitter, Eis, Hochwasser', () => {
  const water = waters.find((w) => w.id === 'bodensee-bregenz');
  const g = scoreDay({ water, data: fakeData({ code: 95 }), species, rules }, 'hecht', '2026-07-01');
  assert.ok(g.stunden.every((h) => h.score === null && /Gewitter/.test(h.warnung)));
  const eisData = { ...fakeData(), ice: { stufe: 'wahrscheinlich', text: 'x' } };
  const e = scoreDay({ water, data: eisData, species, rules }, 'hecht', '2026-07-01');
  assert.match(e.gesperrt, /Eis nicht betreten/);
  const hw = { ...fakeData(), level: { value: 470 } };
  assert.equal(dayBlockers(water, hw)[0].typ, 'hochwasser');
  const kanal = waters.find((w) => w.id === 'koblacher-kanal');
  assert.equal(dayBlockers(kanal, { flow: { value: 40 } })[0].typ, 'hochwasser');
});

test('Regeln: Felchen-Fangverbot bis 31.12.2026, Saison ab 2027', () => {
  const water = waters.find((w) => w.id === 'bodensee-bregenz');
  const r2026 = scoreDay({ water, data: fakeData(), species, rules }, 'felchen', '2026-07-01');
  assert.match(r2026.gesperrt, /Fangverbot/);
  const jan2027 = rulesFor(rules, 'bodensee-bregenz', 'felchen', '2027-01-15');
  assert.match(jan2027.sperreGrund, /Außerhalb der Fangsaison/);
  const jun2027 = rulesFor(rules, 'bodensee-bregenz', 'felchen', '2027-06-15');
  assert.equal(jun2027.sperre, null);
  assert.equal(jun2027.hinweise[0].tageslimit, 3);
  assert.equal(jun2027.abgelaufen.length, 1);
  assert.equal(expiredRules(rules, '2027-01-01').length, 1);
  assert.equal(expiredRules(rules, '2026-12-01').length, 0);
  assert.equal(inSeason('2027-12-31', { von: '11-01', bis: '02-28' }), true);
  // andere Art am Bodensee nicht betroffen
  assert.equal(rulesFor(rules, 'bodensee-bregenz', 'hecht', '2026-07-01').sperre, null);
});

test('bestWindows: nicht überlappend, max. 3, nur ab "jetzt"', () => {
  const base = Date.parse('2026-07-01T00:00:00Z');
  const stunden = [10, 20, 90, 95, 30, 30, 80, 85, 10, 50, 50, 50].map((s, i) => ({ t: base + i * 3600000, score: s }));
  const w = bestWindows(stunden);
  assert.ok(w.length <= 3);
  for (let i = 1; i < w.length; i++) assert.ok(w[i].von >= w[i - 1].bis);
  assert.equal(w[0].score, 93);
  const later = bestWindows(stunden, base + 5 * 3600000);
  assert.ok(later.every((x) => x.bis > base + 5 * 3600000));
  assert.equal(scoreWord(80), 'eher günstig');
  assert.equal(scoreWord(null), '–');
});

test('Köder: Top 3 aus eigenen Ködern + fehlende Typen', () => {
  const lures = [
    { id: 'a', name: 'Gummi gelb', typ: 'Gummifisch', farbe: 'gelb', lauf: 'grund', zielfische: ['zander'] },
    { id: 'b', name: 'Spinner silber', typ: 'Spinner', farbe: 'natur', lauf: 'flach', zielfische: [] },
    { id: 'c', name: 'Wobbler weiß', typ: 'Wobbler', farbe: 'weiss', lauf: 'mittel', zielfische: ['hecht'] },
  ];
  const ctx = { arten: ['zander'], klarheit: 'braeunlich', wassertemp: 6, monat: 11 };
  const r = recommendLures(lures, lureRules, ctx);
  assert.equal(r.top[0].lure.id, 'a');
  assert.ok(r.top[0].gruende.some((g) => g.evidenz === 'schwach' && /Sediment/.test(g.text)));
  assert.ok(r.top[0].gruende.some((g) => g.evidenz === 'eigene Angabe'));
  assert.ok(r.top.length <= 3);
  // Kein schwarzer Köder → bei grünlichem Wasser als fehlend melden
  const r2 = recommendLures(lures, lureRules, { ...ctx, klarheit: 'gruenlich' });
  assert.ok(r2.fehlend.some((f) => f.werte.includes('schwarz')));
  assert.ok(r.hinweise.some((h) => /Langsam/.test(h.text)));
  assert.equal(ruleApplies({ wenn: { wassertemp_max: 8 } }, { wassertemp: null }), false);
  // Leerer Bestand: keine Empfehlung, aber Fehlliste
  const leer = recommendLures([], lureRules, ctx);
  assert.equal(leer.top.length, 0);
  assert.ok(leer.fehlend.length > 0);
});

test('Köderregeln: jede Regel hat Begründung und Evidenz-Label', () => {
  for (const r of lureRules.regeln) {
    assert.ok(r.begruendung, r.id);
    assert.ok(['stark', 'schwach', 'Heuristik'].includes(r.evidenz), r.id);
  }
  const walleye = lureRules.regeln.filter((r) => r.quelle === 'gray-walleye');
  assert.equal(walleye.length, 3);
  assert.ok(walleye.every((r) => r.evidenz === 'schwach' && /andere Art/.test(r.begruendung)));
});

test('waters.json: Arten existieren in species.json, Pflichtfelder vorhanden', () => {
  for (const w of waters.filter((x) => x.status === 'aktiv')) {
    for (const k of ['id', 'name', 'typ', 'koordinaten', 'hoehe_m', 'bundesland', 'datenquellen', 'bewirtschafter', 'arten', 'bestand', 'hinweis']) {
      assert.ok(w[k] !== undefined, `${w.id}.${k}`);
    }
    for (const a of w.arten) assert.ok(species.arten[a], `${w.id}: Art ${a} fehlt in species.json`);
    assert.ok(['gut', 'dünn', 'keine'].includes(w.bestand.label), w.id);
  }
});
