import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dailyMeans, estimateWaterTemp, iceRisk } from '../src/lib/tempmodel.js';
import { sunTimes, moonIllumination, moonPhaseName, sunAltitude } from '../src/lib/astro.js';
import { localDate, localHour, mezToMs } from '../src/lib/time.js';

const model = JSON.parse(readFileSync(new URL('../config/temp-model.json', import.meta.url), 'utf8'));

function series(startYmd, means) {
  const start = Date.parse(startYmd + 'T00:00:00Z');
  return means.map((m, i) => ({ date: new Date(start + i * 86400000).toISOString().slice(0, 10), mean: m }));
}

test('Zeit: MEZ-Angabe und Wiener Kalendertag', () => {
  assert.equal(new Date(mezToMs('01.12.26', '15:05')).toISOString(), '2026-12-01T14:05:00.000Z');
  assert.equal(localDate(Date.parse('2026-06-30T22:30:00Z')), '2026-07-01'); // Sommerzeit UTC+2
  assert.equal(localHour(Date.parse('2026-01-15T23:30:00Z')), 0); // Winterzeit UTC+1
});

test('Tagesmittel: unvollständige Tage werden verworfen', () => {
  const t0 = Date.parse('2026-07-01T00:00:00+02:00');
  const times = Array.from({ length: 30 }, (_, i) => t0 + i * 3600000);
  const temps = times.map((_, i) => (i < 24 ? 10 : 20));
  const d = dailyMeans(times, temps);
  assert.equal(d.length, 1);
  assert.equal(d[0].date, '2026-07-01');
  assert.equal(d[0].mean, 10);
});

test('Temperaturmodell: konstante Luft 15 °C im Juli → 15 + 2 °C Aufschlag, Spanne ±3', () => {
  const s = series('2026-06-01', Array(45).fill(15));
  const r = estimateWaterTemp(s, model, '2026-07-15');
  assert.equal(r.ok, true);
  assert.equal(r.heute.date, '2026-07-15');
  assert.equal(r.heute.wert, 17);
  assert.equal(r.heute.lo, 14);
  assert.equal(r.heute.hi, 20);
  assert.equal(r.eis.stufe, 'unwahrscheinlich');
});

test('Temperaturmodell: reagiert verzögert (EWMA, tau 10 Tage)', () => {
  const s = series('2026-05-01', [...Array(30).fill(5), ...Array(10).fill(15)]);
  const r = estimateWaterTemp(s, model, '2026-06-09');
  // nach 10 Tagen etwa 63 % der Sprunghöhe: 5 + 0,63*10 ≈ 11,3 (+2 Juni-Aufschlag)
  assert.ok(r.heute.ewma > 10.5 && r.heute.ewma < 12, `ewma=${r.heute.ewma}`);
});

test('Temperaturmodell: nie unter 0 °C, zu wenig Vorlauf → kein Wert', () => {
  const s = series('2026-01-01', Array(40).fill(-8));
  const r = estimateWaterTemp(s, model, '2026-02-09');
  assert.equal(r.heute.wert, 0);
  assert.equal(r.eis.stufe, 'wahrscheinlich');
  const kurz = estimateWaterTemp(series('2026-01-01', Array(5).fill(3)), model, '2026-01-05');
  assert.equal(kurz.ok, false);
  assert.match(kurz.grund, /Vorlauf/);
});

test('Eis-Heuristik: Stufen', () => {
  const cfg = model.eis;
  assert.equal(iceRisk(series('2026-01-01', Array(30).fill(-2)), -2, cfg).stufe, 'wahrscheinlich'); // 60 K·d
  assert.equal(iceRisk(series('2026-01-01', Array(30).fill(1)), 1, cfg).stufe, 'moeglich');
  assert.equal(iceRisk(series('2026-01-01', Array(30).fill(8)), 8, cfg).stufe, 'unwahrscheinlich');
});

test('Sonne: Bregenz, Tagundnachtgleiche ~12 h Tag, Sommer-Sonnenaufgang ~05:2x MESZ', () => {
  const eq = sunTimes(new Date('2026-03-20T11:00:00Z'), 47.5, 9.73);
  const dayLen = (eq.sunset - eq.sunrise) / 3600000;
  assert.ok(dayLen > 12 && dayLen < 12.3, `Taglänge ${dayLen}`);
  const s = sunTimes(new Date('2026-06-21T11:00:00Z'), 47.5, 9.73);
  const riseUtcMin = s.sunrise.getUTCHours() * 60 + s.sunrise.getUTCMinutes();
  // erwartet etwa 03:20 UTC (05:20 MESZ), Toleranz ±10 min
  assert.ok(Math.abs(riseUtcMin - 200) <= 10, `Sonnenaufgang ${s.sunrise.toISOString()}`);
  assert.ok(s.dawn < s.sunrise && s.dusk > s.sunset);
  assert.ok(sunAltitude(s.solarNoon, 47.5, 9.73) > 60);
});

test('Mond: totale Mondfinsternis 03.03.2026 ≈ Vollmond, Sonnenfinsternis 12.08.2026 ≈ Neumond', () => {
  const voll = moonIllumination(new Date('2026-03-03T11:33:00Z'));
  assert.ok(voll.fraction > 0.99, `fraction ${voll.fraction}`);
  assert.equal(moonPhaseName(voll.phase), 'Vollmond');
  const neu = moonIllumination(new Date('2026-08-12T17:46:00Z'));
  assert.ok(neu.fraction < 0.01, `fraction ${neu.fraction}`);
  assert.equal(moonPhaseName(neu.phase), 'Neumond');
});
