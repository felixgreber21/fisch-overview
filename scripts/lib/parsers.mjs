// Parser für die amtlichen Quellen. Reine Funktionen (String/JSON rein, Objekt raus) – testbar mit Fixtures.
import { mezToMs } from '../../src/lib/time.js';

const decode = (s) => s.replace(/&nbsp;/g, ' ').replace(/&le;/g, '≤').replace(/&ge;/g, '≥').replace(/&amp;/g, '&').replace(/&#x2B;/gi, '+');
const strip = (s) => decode(s.replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();
/** '13,8 °C' → 13.8, '277 cm' → 277, '' → null */
export function num(s) {
  if (s == null) return null;
  const m = /-?\d+(?:[.,]\d+)?/.exec(String(s).replace(/\s/g, ''));
  return m ? Number(m[0].replace(',', '.')) : null;
}

/**
 * VoWIS "Wasser Online – Bodensee" (stationswrapper/bodensee).
 * Liefert aktuelle Werte (Pegel Bregenz) und Tagesmittel des laufenden Jahres.
 */
export function parseVowisBodensee(html) {
  if (typeof html !== 'string' || !html.includes('seemesswerte')) throw new Error('VoWIS Bodensee: Tabelle "seemesswerte" nicht gefunden');
  const tbl = /<table id="seemesswerte"[\s\S]*?<tbody>([\s\S]*?)<\/tbody>/.exec(html);
  if (!tbl) throw new Error('VoWIS Bodensee: tbody fehlt');
  const rows = {};
  for (const tr of tbl[1].matchAll(/<tr>([\s\S]*?)<\/tr>/g)) {
    const label = /fw-semibold">([^<]+)</.exec(tr[1])?.[1]?.trim();
    const when = /fs-8">([^<]+)</.exec(tr[1])?.[1]?.trim();
    const cells = [...tr[1].matchAll(/<td class="zahlen[^"]*">([\s\S]*?)<\/td>/g)].map((m) => strip(m[1]));
    if (!label) continue;
    const [d, t] = (when || '').split(/\s+/);
    rows[label] = {
      time: d ? mezToMs(d, t || '00:00') : null,
      level_cm: num(cells[0]),
      temp05_c: num(cells[1]),
      temp25_c: num(cells[2]),
    };
  }
  const current = rows['Aktueller Wert'];
  if (!current || current.time == null) throw new Error('VoWIS Bodensee: "Aktueller Wert" fehlt');

  // Jahr aus Überschrift "Wasserstand 2026 im Vergleich …"
  const year = Number(/Wasserstand\s+(\d{4})\s+im Vergleich/.exec(html)?.[1]) || new Date(current.time).getUTCFullYear();
  // Tabellen über die Akkordeon-Überschrift finden (Klassen sind zwischen den Tabellen unterschiedlich)
  const tableAfter = (heading) => {
    const i = html.indexOf(heading);
    if (i < 0) return null;
    const m = /<table[^>]*>([\s\S]*?)<\/table>/.exec(html.slice(i));
    return m ? m[1] : null;
  };
  const tables = [tableAfter('Wasserstand in cm'), tableAfter('Wassertemperatur in °C')];
  const parseDaily = (inner) => {
    const out = [];
    if (!inner) return out;
    const body = /<tbody>([\s\S]*?)<\/tbody>/.exec(inner)?.[1] || '';
    for (const tr of body.matchAll(/<tr>([\s\S]*?)<\/tr>/g)) {
      const cells = [...tr[1].matchAll(/<t[hd][^>]*>([\s\S]*?)<\/t[hd]>/g)].map((m) => strip(m[1]));
      const day = Number(cells[0]);
      if (!Number.isInteger(day) || day < 1 || day > 31) continue;
      for (let mo = 1; mo <= 12; mo++) {
        const v = num(cells[mo]);
        if (v == null) continue;
        const date = `${year}-${String(mo).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
        out.push({ date, value: v });
      }
    }
    return out.sort((a, b) => (a.date < b.date ? -1 : 1));
  };
  return {
    current,
    yesterday: rows['Gestern'] || null,
    lastWeek: rows['Vorwoche'] || null,
    lastYear: rows['Vorjahr'] || null,
    year,
    daily: { level_cm: parseDaily(tables[0]), temp_c: parseDaily(tables[1]) },
  };
}

/**
 * Plausibilitätsprüfung Seetemperatur: Großer See ändert sich nicht sprunghaft.
 * Vergleicht aktuellen 0,5-m-Wert mit letztem Tagesmittel und dem 2,5-m-Wert.
 */
export function checkLakeTempPlausibility({ value, lastDailyMean, deepValue, maxJump = 3, month = null }) {
  if (value == null) return { plausible: false, note: 'kein Wert' };
  if (value < -1 || value > 32) return { plausible: false, note: `Wert ${value} °C außerhalb des möglichen Bereichs` };
  const issues = [];
  // Nov–März ist der See weitgehend durchmischt: 0,5 m und 2,5 m liegen dann eng beisammen
  const winter = month != null && (month >= 11 || month <= 3);
  const deepMax = winter ? 1.5 : maxJump + 1;
  if (lastDailyMean != null && Math.abs(value - lastDailyMean) > maxJump) issues.push(`weicht um ${fmt(Math.abs(value - lastDailyMean))} K vom letzten Tagesmittel (${fmt(lastDailyMean)} °C) ab`);
  if (deepValue != null && Math.abs(value - deepValue) > deepMax) issues.push(`weicht um ${fmt(Math.abs(value - deepValue))} K vom Wert in 2,5 m (${fmt(deepValue)} °C) ab${winter ? ' (im Winter ist der See durchmischt)' : ''}`);
  return issues.length ? { plausible: false, note: 'Unplausibel: ' + issues.join('; ') } : { plausible: true, note: null };
}

/** Plausibilität Pegel Bodensee (cm über 392,14 m ü. A.). Historisch 231–581 cm laut VoWIS. */
export function checkLakeLevel(v) {
  if (v == null) return { plausible: false, note: 'kein Wert' };
  if (v < 150 || v > 650) return { plausible: false, note: `Pegel ${v} cm außerhalb 150–650 cm` };
  return { plausible: true, note: null };
}

/**
 * VoWIS Stationstabelle Abfluss: Zeile zur HZB-Nummer.
 * Spalten: Station/Gewässer | Messzeitpunkt [MEZ] | Abfluss | Wasserstand | WTemp | Jährlichkeit
 */
export function parseVowisAbflussTable(html, hzbnr) {
  if (typeof html !== 'string' || !html.includes('Abflussstationen')) throw new Error('VoWIS Abfluss: Tabelle nicht gefunden');
  for (const tr of html.matchAll(/<tr[^>]*>([\s\S]*?)<\/tr>/g)) {
    if (!tr[1].includes(hzbnr)) continue;
    const cells = [...tr[1].matchAll(/<td[^>]*>([\s\S]*?)<\/td>/g)].map((m) => strip(m[1]));
    if (cells.length < 5) continue;
    const stationCell = cells.find((c) => c.includes(hzbnr)) || '';
    const idx = cells.indexOf(stationCell);
    const [d, t] = (cells[idx + 1] || '').split(/\s+/);
    return {
      station: stationCell,
      time: d ? mezToMs(d, t || '00:00') : null,
      flow_m3s: num(cells[idx + 2]),
      level_cm: num(cells[idx + 3]),
      temp_c: num(cells[idx + 4]),
      klasse: cells[idx + 5] || null,
    };
  }
  throw new Error(`VoWIS Abfluss: Station ${hzbnr} nicht in der Tabelle`);
}

/** AGES Badegewässer-JSON: letzte Messung (Datum, Wassertemperatur, Sichttiefe) einer Badestelle. */
export function parseAges(json, id) {
  const all = (json?.BUNDESLAENDER || []).flatMap((b) => b.BADEGEWAESSER || []);
  const bw = all.find((x) => x.BADEGEWAESSERID === id);
  if (!bw) throw new Error(`AGES: Badestelle ${id} nicht gefunden`);
  const mess = (bw.MESSWERTE || [])
    .map((m) => ({ time: mezToMs(m.D, '12:00'), temp_c: m.W ?? null, secchi_m: m.S ?? null }))
    .filter((m) => m.time != null)
    .sort((a, b) => b.time - a.time);
  return { name: bw.BADEGEWAESSERNAME, unitSecchi: bw.SICHTTIEFE_EINHEIT, latest: mess[0] || null, all: mess };
}

/** Open-Meteo (timeformat=unixtime) → kompaktes Stundenformat. */
export function parseOpenMeteo(json) {
  const h = json?.hourly;
  if (!h || !Array.isArray(h.time) || h.time.length === 0) throw new Error('Open-Meteo: keine Stundenwerte');
  const units = json.hourly_units || {};
  const expect = { temperature_2m: '°C', surface_pressure: 'hPa', wind_speed_10m: 'km/h' };
  for (const [k, u] of Object.entries(expect)) {
    if (units[k] && units[k] !== u) throw new Error(`Open-Meteo: Einheit ${k} = ${units[k]}, erwartet ${u}`);
  }
  const d = json.daily;
  const daily = d && Array.isArray(d.time)
    ? {
      date: d.time.map((t) => (typeof t === 'number' ? new Date((t + (json.utc_offset_seconds || 0)) * 1000).toISOString().slice(0, 10) : String(t).slice(0, 10))),
      code: d.weather_code, tmax: d.temperature_2m_max, tmin: d.temperature_2m_min,
      precip: d.precipitation_sum, precipProb: d.precipitation_probability_max, windMax: d.wind_speed_10m_max,
    }
    : null;
  return {
    elevation: json.elevation,
    daily,
    hourly: {
      t: h.time,
      temp: h.temperature_2m,
      pressure: h.surface_pressure,
      wind: h.wind_speed_10m,
      gust: h.wind_gusts_10m,
      cloud: h.cloud_cover,
      precip: h.precipitation,
      snow: h.snowfall,
      freezing: h.freezing_level_height,
      code: h.weather_code,
    },
  };
}

function fmt(v) { return String(Math.round(v * 10) / 10).replace('.', ','); }
