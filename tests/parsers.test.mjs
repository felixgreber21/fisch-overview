import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parseVowisBodensee, parseVowisAbflussTable, parseAges, parseOpenMeteo, checkLakeTempPlausibility, checkLakeLevel, num } from '../scripts/lib/parsers.mjs';

const fx = (f) => readFileSync(new URL('./fixtures/' + f, import.meta.url), 'utf8');

test('num() liest deutsche Zahlen mit Einheit', () => {
  assert.equal(num('13,8 °C'), 13.8);
  assert.equal(num('277 cm'), 277);
  assert.equal(num(''), null);
  assert.equal(num('-0,5'), -0.5);
});

test('VoWIS Bodensee: aktuelle Werte vom 01.12.2026 15:05 MEZ', () => {
  const r = parseVowisBodensee(fx('vowis-bodensee-2026-12-01.html'));
  assert.equal(r.current.level_cm, 277);
  assert.equal(r.current.temp05_c, 13.8);
  assert.equal(r.current.temp25_c, 9);
  // 15:05 MEZ = 14:05 UTC
  assert.equal(new Date(r.current.time).toISOString(), '2026-12-01T14:05:00.000Z');
  assert.equal(r.yesterday.level_cm, 277);
  assert.equal(r.yesterday.temp05_c, 8.6);
  assert.equal(r.year, 2026);
});

test('VoWIS Bodensee: Tagesmittel-Tabellen (Pegel und Temperatur getrennt)', () => {
  const r = parseVowisBodensee(fx('vowis-bodensee-2026-12-01.html'));
  const lv = r.daily.level_cm;
  const tp = r.daily.temp_c;
  assert.deepEqual(lv[0], { date: '2026-01-01', value: 291 });
  assert.deepEqual(lv.at(-1), { date: '2026-11-30', value: 277 });
  assert.deepEqual(tp[0], { date: '2026-01-01', value: 5.1 });
  assert.deepEqual(tp.at(-1), { date: '2026-11-30', value: 8.6 });
  // Pegelwerte sind cm-Größen, Temperaturen klein – keine Vertauschung
  assert.ok(lv.every((x) => x.value > 200 && x.value < 400));
  assert.ok(tp.every((x) => x.value > 0 && x.value < 30));
  // Februar hat 28 Tage, kein 29.–31.
  assert.ok(!lv.some((x) => x.date === '2026-02-29'));
});

test('VoWIS Bodensee: kaputtes HTML wirft Fehler statt Unsinn zu liefern', () => {
  assert.throws(() => parseVowisBodensee('<html>Wartung</html>'), /seemesswerte/);
});

test('Plausibilität: 13,8 °C nach 8,6 °C Tagesmittel ist unplausibel', () => {
  const p = checkLakeTempPlausibility({ value: 13.8, lastDailyMean: 8.6, deepValue: 9 });
  assert.equal(p.plausible, false);
  assert.match(p.note, /Tagesmittel/);
  assert.equal(checkLakeTempPlausibility({ value: 8.9, lastDailyMean: 8.6, deepValue: 9 }).plausible, true);
  assert.equal(checkLakeTempPlausibility({ value: 40, lastDailyMean: null, deepValue: null }).plausible, false);
  // Winter: See durchmischt → 11,4 °C oben bei 9 °C in 2,5 m ist unplausibel, im Sommer nicht
  assert.equal(checkLakeTempPlausibility({ value: 11.4, lastDailyMean: 8.6, deepValue: 9, month: 12 }).plausible, false);
  assert.equal(checkLakeTempPlausibility({ value: 22.4, lastDailyMean: 21, deepValue: 19, month: 7 }).plausible, true);
  assert.equal(checkLakeLevel(277).plausible, true);
  assert.equal(checkLakeLevel(9999).plausible, false);
});

test('VoWIS Abflusstabelle: Lustenau (Hofsteig) 200220', () => {
  const r = parseVowisAbflussTable(fx('vowis-abfluss-2026-12-01.html'), '200220');
  assert.equal(r.flow_m3s, 0.513);
  assert.equal(r.level_cm, 65);
  assert.equal(r.temp_c, 8);
  assert.equal(r.klasse, 'MJNQ-MQ');
  assert.match(r.station, /Lustenau \(Hofsteig\)/);
  assert.equal(new Date(r.time).toISOString(), '2026-12-01T14:05:00.000Z');
  // Station ohne Temperatur: leeres Feld → null
  const s = parseVowisAbflussTable(fx('vowis-abfluss-2026-12-01.html'), '200428');
  assert.equal(s.temp_c, null);
  assert.throws(() => parseVowisAbflussTable(fx('vowis-abfluss-2026-12-01.html'), '999999'), /nicht in der Tabelle/);
});

test('AGES: letzte Sichttiefe Strandbad Bregenz', () => {
  const j = JSON.parse(fx('ages-vorarlberg-auszug.json'));
  const r = parseAges(j, 'AT3420000300030050');
  assert.equal(r.name, 'Bodensee, Strandbad Bregenz');
  assert.equal(r.unitSecchi, 'm');
  assert.equal(r.latest.secchi_m, 3.6);
  assert.equal(r.latest.temp_c, 23.4);
  assert.throws(() => parseAges(j, 'GIBTSNICHT'), /nicht gefunden/);
});

test('Open-Meteo: Einheiten werden geprüft', () => {
  const j = JSON.parse(fx('open-meteo-iso-2026-12-01.json'));
  const r = parseOpenMeteo(j);
  assert.equal(r.hourly.t.length, 96);
  assert.equal(r.hourly.temp.length, 96);
  const bad = structuredClone(j);
  bad.hourly_units.temperature_2m = '°F';
  assert.throws(() => parseOpenMeteo(bad), /Einheit/);
  assert.throws(() => parseOpenMeteo({}), /keine Stundenwerte/);
});
