import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { classifyWater, swatch } from '../scripts/lib/satellite.mjs';
import { toUtm } from '../scripts/lib/cog.mjs';

const cfg = JSON.parse(readFileSync(new URL('../config/satellite.json', import.meta.url), 'utf8'));

test('UTM-Umrechnung: Bregenz in Zone 32N (Referenz aus Sentinel-2-Kachel 32TNT)', () => {
  const u = toUtm(47.5066, 9.73427, 32);
  // Ergebnis passt zur Kachel 32TNT (x 499980–609780, y 5190240–5300040)
  assert.ok(u.x > 499980 && u.x < 609780, `x=${u.x}`);
  assert.ok(u.y > 5190240 && u.y < 5300040, `y=${u.y}`);
  // Zentralmeridian 9° O: x = 500000 exakt auf dem Meridian
  assert.ok(Math.abs(toUtm(47, 9, 32).x - 500000) < 0.01);
});

test('Wasserfarbe: echte Reflexionen vom 01.12.2026 und 08.11.2026', () => {
  // Bodensee offen (S2B 01.12.2026): Blau/Grün ≫ Rot → klar
  assert.equal(classifyWater({ blue: 0.0166, green: 0.013, red: 0.0024, re1: 0.0001 }, cfg.schwellen).stufe, 'klar');
  // Spullersee (S2A 08.11.2026)
  assert.equal(classifyWater({ blue: 0.0253, green: 0.0306, red: 0.0038, re1: 0.0008 }, cfg.schwellen).stufe, 'klar');
  // Synthetisch: Schwebstoffe (Rot ≈ Grün, hell) → bräunlich
  assert.equal(classifyWater({ blue: 0.04, green: 0.06, red: 0.062, re1: 0.05 }, cfg.schwellen).stufe, 'braeunlich');
  // Synthetisch: Algen (Red Edge deutlich über Rot, Grün dominant) → grünlich
  assert.equal(classifyWater({ blue: 0.02, green: 0.045, red: 0.02, re1: 0.035 }, cfg.schwellen).stufe, 'gruenlich');
  assert.match(swatch({ blue: 0.0166, green: 0.013, red: 0.0024 }), /^#[0-9a-f]{6}$/);
});
