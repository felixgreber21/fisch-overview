#!/usr/bin/env node
// Holt alle Daten und schreibt JSON nach data/. Node ≥ 20, nur eingebautes fetch, keine Abhängigkeiten.
// Aufruf: node scripts/fetch-data.mjs [--example]
//   --example  markiert die Ausgabe als "Beispiel, nicht live" (für die Startdaten im Repo)
// Grundsatz: Fällt eine Quelle aus, bleibt der letzte gültige Wert mit seinem Zeitstempel stehen
// (Status "stale"). Es werden nie Werte erfunden oder interpoliert.
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseVowisBodensee, parseVowisAbflussTable, parseAges, parseOpenMeteo, checkLakeTempPlausibility, checkLakeLevel } from './lib/parsers.mjs';
import { dailyMeans, estimateWaterTemp } from '../src/lib/tempmodel.js';
import { waterColor } from './lib/satellite.mjs';
import { localDate } from '../src/lib/time.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const DATA = join(ROOT, 'data');
const EXAMPLE = process.argv.includes('--example');
const UA = 'fisch-app-vorarlberg/1.0 (nicht-kommerzielles Hobbyprojekt; GitHub Pages)';
const now = Date.now();
const today = localDate(now);

const URLS = {
  'vowis-bodensee': 'https://vowis.vorarlberg.at/stationswrapper/bodensee',
  'vowis-abfluss': 'https://vowis.vorarlberg.at/stationsInfo/tbl_Abflussstationen.aspx',
  'ages-badegewaesser': 'https://www.ages.at/typo3temp/badegewaesser_db.json',
};
const OM_HOURLY = 'temperature_2m,surface_pressure,wind_speed_10m,wind_gusts_10m,cloud_cover,precipitation,snowfall,freezing_level_height,weather_code';
const OM_DAILY = 'weather_code,temperature_2m_max,temperature_2m_min,precipitation_sum,precipitation_probability_max,wind_speed_10m_max';

const readJson = async (p, fallback = null) => {
  try { return JSON.parse(await readFile(p, 'utf8')); } catch { return fallback; }
};
const writeJson = async (p, obj) => {
  await mkdir(dirname(p), { recursive: true });
  await writeFile(p, JSON.stringify(obj, null, 1) + '\n', 'utf8');
};

async function get(url, kind = 'text', { tries = 2, timeoutMs = 25000 } = {}) {
  let lastErr;
  for (let i = 0; i < tries; i++) {
    try {
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), timeoutMs);
      const r = await fetch(url, { headers: { 'user-agent': UA, accept: kind === 'json' ? 'application/json' : 'text/html,*/*' }, signal: ctrl.signal });
      clearTimeout(timer);
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      return kind === 'json' ? await r.json() : await r.text();
    } catch (e) {
      lastErr = e;
      if (i < tries - 1) await new Promise((res) => setTimeout(res, 2000));
    }
  }
  throw lastErr;
}

const sourceStatus = {};
function mark(id, ok, message = null) {
  sourceStatus[id] = { status: ok ? 'ok' : 'error', lastAttempt: now, message };
}

/** Wenn neu nicht verfügbar: alten Block als "stale" übernehmen (mit originalem Zeitstempel). */
function fallback(prevBlock, why) {
  if (prevBlock && prevBlock.value != null) {
    return { ...prevBlock, status: 'stale', note: `Abruf fehlgeschlagen (${why}). Letzter gültiger Wert.` };
  }
  return null;
}

/** Tageswerte ab heute (8 Tage). */
function filterDaily(d, todayYmd) {
  const idx = d.date.map((x, i) => (x >= todayYmd ? i : -1)).filter((i) => i >= 0);
  return Object.fromEntries(Object.entries(d).map(([k, v]) => [k, idx.map((i) => v[i])]));
}

async function main() {
  const watersCfg = await readJson(join(ROOT, 'config/waters.json'));
  const tempModel = await readJson(join(ROOT, 'config/temp-model.json'));
  const satCfg = await readJson(join(ROOT, 'config/satellite.json'));
  let satOk = 0, satFail = 0, satMsg = null;
  if (!watersCfg?.waters || !tempModel?.parameter) throw new Error('Konfiguration unvollständig (config/waters.json, config/temp-model.json)');
  const prevMeta = await readJson(join(DATA, 'meta.json'), {});
  const waters = watersCfg.waters.filter((w) => w.status === 'aktiv');

  // --- gemeinsame Quellen einmal holen ---
  const shared = {};
  const need = new Set(waters.flatMap((w) => w.datenquellen));
  if (need.has('vowis-bodensee')) {
    try { shared.bodensee = parseVowisBodensee(await get(URLS['vowis-bodensee'])); mark('vowis-bodensee', true); }
    catch (e) { mark('vowis-bodensee', false, String(e.message || e)); }
  }
  if (need.has('vowis-abfluss')) {
    try { shared.abflussHtml = await get(URLS['vowis-abfluss']); mark('vowis-abfluss', true); }
    catch (e) { mark('vowis-abfluss', false, String(e.message || e)); }
  }
  if (need.has('ages-badegewaesser')) {
    try { shared.ages = await get(URLS['ages-badegewaesser'], 'json'); mark('ages-badegewaesser', true); }
    catch (e) { mark('ages-badegewaesser', false, String(e.message || e)); }
  }

  const index = [];
  let omOk = 0, omFail = 0, omMsg = null;
  for (const w of waters) {
    const prev = await readJson(join(DATA, 'waters', `${w.id}.json`), {});
    const histPath = join(DATA, 'history', `${w.id}.json`);
    const hist = await readJson(histPath, { id: w.id, entries: [] });
    const out = {
      id: w.id,
      name: w.name,
      generatedAt: now,
      example: EXAMPLE,
      exampleNote: EXAMPLE ? `Beispieldaten, nicht live – abgerufen am ${today}. Werden beim ersten Workflow-Lauf ersetzt.` : null,
      level: null, flow: null, waterTemp: null, clarity: null, weather: null, airDaily: null, ice: null,
    };

    // --- Wetter (Open-Meteo, auf Seehöhe) ---
    try {
      const url = `https://api.open-meteo.com/v1/forecast?latitude=${w.koordinaten.lat}&longitude=${w.koordinaten.lon}&elevation=${w.hoehe_m}`
        + `&hourly=${OM_HOURLY}&daily=${OM_DAILY}&past_days=60&forecast_days=8&timezone=Europe%2FVienna&timeformat=unixtime`;
      const om = parseOpenMeteo(await get(url, 'json'));
      const times = om.hourly.t.map((s) => s * 1000);
      out.airDaily = dailyMeans(times, om.hourly.temp).map((d) => ({ date: d.date, mean: Math.round(d.mean * 10) / 10 }));
      // Für die App nur gestern 00:00 bis Prognose-Ende speichern
      const startMs = Date.parse(localDate(now - 86400000) + 'T00:00:00Z') - 2 * 3600000;
      const keep = times.map((t, i) => (t >= startMs ? i : -1)).filter((i) => i >= 0);
      const pick = (arr) => (arr ? keep.map((i) => arr[i]) : null);
      out.weather = {
        source: 'open-meteo', status: 'ok', fetchedAt: now, elevation: om.elevation, modelElevation: w.hoehe_m,
        hourly: Object.fromEntries(Object.entries(om.hourly).map(([k, v]) => [k, pick(v)])),
        daily: om.daily ? filterDaily(om.daily, today) : null,
      };
      omOk++;
    } catch (e) {
      omFail++; omMsg = String(e.message || e);
      if (prev.weather) out.weather = { ...prev.weather, status: 'stale', note: `Abruf fehlgeschlagen (${omMsg}).` };
      if (prev.airDaily) out.airDaily = prev.airDaily;
    }

    // --- Bodensee: Pegel + Temperatur ---
    if (w.datenquellen.includes('vowis-bodensee')) {
      const b = shared.bodensee;
      if (b) {
        const lv = checkLakeLevel(b.current.level_cm);
        const lastLevel = b.daily.level_cm.at(-1);
        out.level = {
          value: lv.plausible ? b.current.level_cm : null, unit: 'cm', time: b.current.time, source: 'vowis-bodensee',
          status: lv.plausible ? 'ok' : 'error', plausible: lv.plausible, note: lv.note,
          ref: 'über Pegelnullpunkt 392,14 m ü. A. (Pegel Bregenz)',
          trend24: b.yesterday?.level_cm != null && lv.plausible ? b.current.level_cm - b.yesterday.level_cm : null,
          trendBasis: 'aktueller Wert minus Tagesmittel gestern',
          daily: b.daily.level_cm.slice(-30),
          lastDaily: lastLevel || null,
        };
        const lastT = b.daily.temp_c.at(-1);
        const pl = checkLakeTempPlausibility({ value: b.current.temp05_c, lastDailyMean: b.yesterday?.temp05_c ?? lastT?.value ?? null, deepValue: b.current.temp25_c, month: Number(today.slice(5, 7)) });
        if (pl.plausible) {
          out.waterTemp = { kind: 'gemessen', value: b.current.temp05_c, time: b.current.time, depth: '0,5 m', source: 'vowis-bodensee', status: 'ok', plausible: true, note: null, deep: { value: b.current.temp25_c, depth: '2,5 m' }, daily: b.daily.temp_c.slice(-30) };
        } else if (lastT) {
          // Aktueller Wert unplausibel → letztes Tagesmittel zeigen, klar gekennzeichnet
          out.waterTemp = {
            kind: 'gemessen', value: lastT.value, time: Date.parse(lastT.date + 'T12:00:00Z'), depth: '0,5 m (Tagesmittel)', source: 'vowis-bodensee', status: 'ok',
            plausible: true, note: `Aktueller Wert ${String(b.current.temp05_c).replace('.', ',')} °C verworfen – ${pl.note}. Angezeigt: Tagesmittel vom ${lastT.date.split('-').reverse().join('.')}.`,
            rejected: { value: b.current.temp05_c, time: b.current.time }, deep: { value: b.current.temp25_c, depth: '2,5 m' }, daily: b.daily.temp_c.slice(-30),
          };
        } else {
          out.waterTemp = { kind: 'keine', value: null, status: 'error', note: pl.note, source: 'vowis-bodensee' };
        }
      } else {
        out.level = fallback(prev.level, sourceStatus['vowis-bodensee']?.message) || { value: null, status: 'error', source: 'vowis-bodensee', note: 'Quelle nicht erreichbar, kein früherer Wert.' };
        out.waterTemp = fallback(prev.waterTemp, sourceStatus['vowis-bodensee']?.message) || { kind: 'keine', value: null, status: 'error', source: 'vowis-bodensee', note: 'Quelle nicht erreichbar, kein früherer Wert.' };
      }
    }

    // --- Fließgewässer: VoWIS Abflusstabelle ---
    if (w.datenquellen.includes('vowis-abfluss') && w.vowis_station) {
      let row = null, err = sourceStatus['vowis-abfluss']?.message;
      if (shared.abflussHtml) {
        try { row = parseVowisAbflussTable(shared.abflussHtml, w.vowis_station.hzbnr); } catch (e) { err = String(e.message || e); }
      }
      const stationNote = w.vowis_station.hinweis;
      if (row) {
        const okFlow = row.flow_m3s != null && row.flow_m3s >= 0 && row.flow_m3s < 500;
        const okTemp = row.temp_c != null && row.temp_c >= -1 && row.temp_c <= 32;
        const prior = hist.entries.filter((e) => e.flow_m3s != null && Math.abs(row.time - e.t - 86400000) <= 6 * 3600000).at(-1);
        out.flow = {
          value: okFlow ? row.flow_m3s : null, unit: 'm³/s', time: row.time, source: 'vowis-abfluss', status: okFlow ? 'ok' : 'error',
          station: w.vowis_station.name, note: stationNote, klasse: row.klasse,
          trend24pct: okFlow && prior ? Math.round(((row.flow_m3s - prior.flow_m3s) / Math.max(prior.flow_m3s, 0.01)) * 100) : null,
        };
        out.level = { value: row.level_cm, unit: 'cm', time: row.time, source: 'vowis-abfluss', status: row.level_cm != null ? 'ok' : 'error', station: w.vowis_station.name, note: stationNote, ref: 'über Pegelnullpunkt 399,52 m ü. A. (Pegel Lustenau)' };
        out.waterTemp = okTemp
          ? { kind: 'gemessen', value: row.temp_c, time: row.time, depth: 'Pegel', source: 'vowis-abfluss', status: 'ok', plausible: true, station: w.vowis_station.name, note: stationNote }
          : { kind: 'keine', value: null, status: 'error', source: 'vowis-abfluss', note: 'Kein gültiger Temperaturwert in der Tabelle.' };
      } else {
        out.flow = fallback(prev.flow, err) || { value: null, status: 'error', source: 'vowis-abfluss', note: err };
        out.level = fallback(prev.level, err) || { value: null, status: 'error', source: 'vowis-abfluss', note: err };
        out.waterTemp = fallback(prev.waterTemp, err) || { kind: 'keine', value: null, status: 'error', source: 'vowis-abfluss', note: err };
      }
    }

    // --- Klarheit: AGES-Sichttiefe ---
    if (w.ages_id) {
      try {
        if (!shared.ages) throw new Error(sourceStatus['ages-badegewaesser']?.message || 'nicht geladen');
        const a = parseAges(shared.ages, w.ages_id);
        out.clarity = a.latest && a.latest.secchi_m != null
          ? { kind: 'ages', secchi_m: a.latest.secchi_m, value: a.latest.secchi_m, time: a.latest.time, site: a.name, source: 'ages-badegewaesser', status: 'ok', note: 'Messung der Badegewässerüberwachung, nur in der Badesaison.' }
          : { kind: 'keine', value: null, status: 'none', source: 'ages-badegewaesser', note: 'Keine Sichttiefe vorhanden.' };
      } catch (e) {
        out.clarity = fallback(prev.clarity, String(e.message || e)) || { kind: 'keine', value: null, status: 'error', source: 'ages-badegewaesser', note: String(e.message || e) };
      }
    }
    if (!out.clarity) out.clarity = { kind: 'keine', value: null, status: 'none', note: 'Keine amtliche Quelle.' };

    // --- Wasserfarbe aus Sentinel-2 ---
    out.satellite = null;
    if (w.satellit && satCfg) {
      try {
        const r = await waterColor(w.satellit.lat, w.satellit.lon, satCfg, prev.satellite?.scene ? prev.satellite : null);
        out.satellite = { ...r, source: 'sentinel-2', status: r.stufe ? 'ok' : 'none' };
        satOk++;
      } catch (e) {
        satFail++; satMsg = String(e.message || e);
        out.satellite = prev.satellite ? { ...prev.satellite, status: 'stale', note: `Abruf fehlgeschlagen (${satMsg}).` } : { stufe: null, status: 'error', note: satMsg };
      }
    }

    // --- Schätzung, wenn keine gemessene Wassertemperatur vorgesehen ist ---
    if (!out.waterTemp) {
      if (out.airDaily && out.airDaily.length) {
        const est = estimateWaterTemp(out.airDaily, tempModel, today);
        if (est.ok) {
          out.waterTemp = {
            kind: 'geschaetzt', value: est.heute.wert, lo: est.heute.lo, hi: est.heute.hi, time: now, source: 'modell',
            status: out.weather?.status === 'ok' ? 'ok' : 'stale', methode: tempModel.methode, modellVersion: tempModel.version,
            tage: est.tage.filter((t) => t.date >= localDate(now - 86400000)),
          };
          if (w.typ === 'See' || w.typ === 'Stausee') out.ice = est.eis;
        } else {
          out.waterTemp = { kind: 'keine', value: null, status: 'error', source: 'modell', note: est.grund };
        }
      } else {
        out.waterTemp = { kind: 'keine', value: null, status: 'none', note: 'Keine Messdaten und keine Lufttemperatur für die Schätzung.' };
      }
    }

    // --- Verlauf fortschreiben (nur echte Messwerte) ---
    const meas = { t: out.level?.time ?? out.flow?.time ?? null, level_cm: out.level?.status === 'ok' ? out.level.value : null, flow_m3s: out.flow?.status === 'ok' ? out.flow.value : null, temp_c: out.waterTemp?.kind === 'gemessen' && out.waterTemp.status === 'ok' ? out.waterTemp.value : null };
    if (meas.t && (meas.level_cm != null || meas.flow_m3s != null || meas.temp_c != null) && !hist.entries.some((e) => e.t === meas.t)) {
      hist.entries.push(meas);
    }
    hist.entries = hist.entries.filter((e) => e.t >= now - 120 * 86400000).sort((a, b) => a.t - b.t);
    if (hist.entries.length) await writeJson(histPath, hist);

    await writeJson(join(DATA, 'waters', `${w.id}.json`), out);
    index.push({ id: w.id, name: w.name, kurzname: w.kurzname, typ: w.typ, file: `waters/${w.id}.json` });
  }
  sourceStatus['open-meteo'] = { status: omFail === 0 ? 'ok' : omOk > 0 ? 'teilweise' : 'error', lastAttempt: now, message: omMsg };
  if (satOk + satFail > 0) sourceStatus['sentinel-2'] = { status: satFail === 0 ? 'ok' : satOk > 0 ? 'teilweise' : 'error', lastAttempt: now, message: satMsg };

  // lastSuccess fortschreiben
  for (const [id, s] of Object.entries(sourceStatus)) {
    s.lastSuccess = s.status === 'ok' || s.status === 'teilweise' ? now : prevMeta?.sources?.[id]?.lastSuccess ?? null;
  }
  await writeJson(join(DATA, 'index.json'), { generatedAt: now, example: EXAMPLE, waters: index });
  await writeJson(join(DATA, 'meta.json'), {
    generatedAt: now,
    example: EXAMPLE,
    exampleNote: EXAMPLE ? 'Beispieldaten, nicht live. Werden beim ersten Lauf des Workflows "Daten holen & veröffentlichen" ersetzt.' : null,
    today,
    sources: sourceStatus,
  });
  const bad = Object.entries(sourceStatus).filter(([, s]) => s.status !== 'ok');
  console.log(`Fertig: ${index.length} Gewässer. Quellen: ${Object.entries(sourceStatus).map(([k, s]) => `${k}=${s.status}`).join(', ')}`);
  if (bad.length) console.log('Warnung – Quellen mit Problemen:', bad.map(([k, s]) => `${k}: ${s.message}`).join(' | '));
}

main().catch((e) => { console.error('Abbruch:', e); process.exit(1); });
