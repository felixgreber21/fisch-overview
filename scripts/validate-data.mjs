#!/usr/bin/env node
// Prüft data/ vor dem Commit. Exit 1 bei ungültigem oder leerem JSON → der Workflow bricht ab
// und committet/deployt keine kaputten Daten.
import { readFile, readdir } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const DATA = join(ROOT, 'data');
const errors = [];
const warn = [];

async function load(rel) {
  const p = join(DATA, rel);
  let txt;
  try { txt = await readFile(p, 'utf8'); } catch { errors.push(`${rel}: fehlt`); return null; }
  if (!txt.trim()) { errors.push(`${rel}: leer`); return null; }
  try { return JSON.parse(txt); } catch (e) { errors.push(`${rel}: kein gültiges JSON (${e.message})`); return null; }
}

const inRange = (v, lo, hi) => v == null || (typeof v === 'number' && Number.isFinite(v) && v >= lo && v <= hi);

export function validateWater(d, rel) {
  const errs = [];
  if (!d || typeof d !== 'object') return [`${rel}: kein Objekt`];
  for (const k of ['id', 'name', 'generatedAt']) if (d[k] == null) errs.push(`${rel}: Feld '${k}' fehlt`);
  const h = d.weather?.hourly;
  if (!h || !Array.isArray(h.t) || h.t.length < 24) errs.push(`${rel}: weather.hourly fehlt oder zu kurz`);
  else {
    for (const k of ['temp', 'pressure', 'wind', 'code']) {
      if (!Array.isArray(h[k]) || h[k].length !== h.t.length) errs.push(`${rel}: weather.hourly.${k} fehlt oder falsche Länge`);
    }
    if (Array.isArray(h.temp) && h.temp.some((v) => !inRange(v, -50, 50))) errs.push(`${rel}: Lufttemperatur außerhalb −50…50 °C`);
    if (Array.isArray(h.pressure) && h.pressure.some((v) => !inRange(v, 600, 1100))) errs.push(`${rel}: Luftdruck außerhalb 600…1100 hPa`);
  }
  if (d.level && !inRange(d.level.value, 0, 1000)) errs.push(`${rel}: Pegel unplausibel (${d.level.value})`);
  if (d.flow && !inRange(d.flow.value, 0, 500)) errs.push(`${rel}: Abfluss unplausibel (${d.flow.value})`);
  if (d.waterTemp && !inRange(d.waterTemp.value, -1, 35)) errs.push(`${rel}: Wassertemperatur unplausibel (${d.waterTemp.value})`);
  if (d.clarity && !inRange(d.clarity.value, 0, 40)) errs.push(`${rel}: Sichttiefe unplausibel (${d.clarity.value})`);
  if (!d.waterTemp || !['gemessen', 'geschaetzt', 'keine'].includes(d.waterTemp.kind)) errs.push(`${rel}: waterTemp.kind ungültig`);
  return errs;
}

async function main() {
  const index = await load('index.json');
  const meta = await load('meta.json');
  if (index && (!Array.isArray(index.waters) || index.waters.length === 0)) errors.push('index.json: keine Gewässer');
  if (meta && (!meta.sources || typeof meta.sources !== 'object')) errors.push('meta.json: sources fehlt');
  for (const w of index?.waters || []) {
    const d = await load(w.file);
    if (d) errors.push(...validateWater(d, w.file));
    if (d && d.id !== w.id) errors.push(`${w.file}: id passt nicht zu index.json`);
  }
  // Verlauf nur auf JSON-Gültigkeit prüfen
  try {
    for (const f of await readdir(join(DATA, 'history'))) if (f.endsWith('.json')) await load(join('history', f));
  } catch { warn.push('data/history fehlt (ok beim ersten Lauf)'); }

  for (const w of warn) console.log('Hinweis:', w);
  if (errors.length) {
    console.error('Validierung FEHLGESCHLAGEN:\n - ' + errors.join('\n - '));
    process.exit(1);
  }
  console.log(`Validierung ok: ${index.waters.length} Gewässer.`);
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) main();
