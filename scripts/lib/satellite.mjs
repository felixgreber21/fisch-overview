// Wasserfarbe aus Sentinel-2 L2A (Copernicus, frei über AWS / Earth Search STAC).
// Pro Gewässer: jüngste wolkenfreie Szene der letzten 30 Tage, 3×3-Pixel am Satellitenpunkt.
import { readWindow, toUtm } from './cog.mjs';

const STAC = 'https://earth-search.aws.element84.com/v1/search';
const UA = 'fisch-app-vorarlberg/1.0 (nicht-kommerziell)';
const CLOUD = new Set([3, 8, 9, 10]); // Wolkenschatten, Wolken mittel/hoch, Zirren
const SCL_WATER = 6, SCL_SNOW = 11;

const median = (a) => { const s = a.filter((v) => v != null).sort((x, y) => x - y); return s.length ? s[Math.floor(s.length / 2)] : null; };
const mode = (a) => { const c = {}; for (const v of a) if (v != null) c[v] = (c[v] || 0) + 1; return Number(Object.entries(c).sort((x, y) => y[1] - x[1])[0]?.[0]); };

/** Reflexion aus Rohwert gemäß STAC-Metadaten. */
function toRefl(v, band, item) {
  if (v == null || v === 0) return null;
  const rb = band['raster:bands']?.[0] || {};
  const scale = rb.scale ?? 0.0001;
  const offset = item.properties['earthsearch:boa_offset_applied'] ? 0 : (rb.offset ?? 0);
  return v * scale + offset;
}

/**
 * Einordnung (Heuristik, siehe config/satellite.json):
 * NDTI = (Rot − Grün)/(Rot + Grün)   – Trübungsindex nach Lacaux et al. (2007)
 * NDCI = (RE1 − Rot)/(RE1 + Rot)    – Chlorophyllindex nach Mishra & Mishra (2012)
 */
export function classifyWater({ blue, green, red, re1 }, cfg) {
  const ndti = red != null && green != null && red + green > 0 ? (red - green) / (red + green) : null;
  const ndci = re1 != null && red != null && re1 + red > cfg.min_signal ? (re1 - red) / (re1 + red) : null;
  let stufe = 'klar';
  if (ndci != null && ndci > cfg.ndci_gruenlich && green > red) stufe = 'gruenlich';
  if (ndti != null && ndti > cfg.ndti_braeunlich && green > cfg.min_gruen_trueb) stufe = 'braeunlich';
  return { stufe, ndti: r3(ndti), ndci: r3(ndci) };
}

/** Farbmuster wie der Satellit das Wasser sieht (aufgehellt, nur zur Anschauung). */
export function swatch({ blue, green, red }, gain = 6) {
  const g = (v) => Math.max(0, Math.min(255, Math.round(255 * Math.pow(Math.max(0, v) * gain, 1 / 2.2))));
  return `#${[red, green, blue].map((v) => g(v ?? 0).toString(16).padStart(2, '0')).join('')}`;
}

async function search(lat, lon, days) {
  const end = new Date();
  const start = new Date(end.valueOf() - days * 86400000);
  const body = {
    collections: ['sentinel-2-l2a'],
    intersects: { type: 'Point', coordinates: [lon, lat] },
    datetime: `${start.toISOString()}/${end.toISOString()}`,
    limit: 12,
    sortby: [{ field: 'properties.datetime', direction: 'desc' }],
    query: { 'eo:cloud_cover': { lt: 85 } },
  };
  const r = await fetch(STAC, { method: 'POST', headers: { 'content-type': 'application/json', 'user-agent': UA }, body: JSON.stringify(body) });
  if (!r.ok) throw new Error(`STAC HTTP ${r.status}`);
  return (await r.json()).features || [];
}

function pixel(item, key, lat, lon) {
  const a = item.assets[key];
  const epsg = Number(item.properties['proj:epsg'] || String(item.properties['proj:code'] || '').split(':')[1]);
  if (!(epsg > 32600 && epsg < 32661)) throw new Error(`Projektion ${epsg} nicht unterstützt`);
  const { x, y } = toUtm(lat, lon, epsg - 32600);
  const t = a['proj:transform'];
  return { href: a.href, col: Math.floor((x - t[2]) / t[0]), row: Math.floor((y - t[5]) / t[4]) };
}

/**
 * Sucht die jüngste brauchbare Szene und liefert Farbe/Einordnung.
 * prev: vorheriges Ergebnis (wird wiederverwendet, wenn keine neuere brauchbare Szene existiert)
 */
export async function waterColor(lat, lon, cfg, prev = null) {
  const items = await search(lat, lon, cfg.tage);
  const tried = [];
  for (const item of items.slice(0, cfg.max_szenen)) {
    if (prev?.scene === item.id) return { ...prev, reused: true };
    const s = pixel(item, 'scl', lat, lon);
    const scl = await readWindow(s.href, s.col, s.row, 1);
    const m = mode(scl);
    tried.push(`${item.id.slice(-20)}:${m}`);
    if (CLOUD.has(m)) continue;
    const base = { scene: item.id, time: Date.parse(item.properties.datetime), cloudCover: Math.round(item.properties['eo:cloud_cover']), satellit: item.properties.platform };
    if (m === SCL_SNOW) return { ...base, stufe: 'eis', note: 'Satellit sieht Schnee oder Eis auf dem See.' };
    if (m !== SCL_WATER || scl.filter((v) => v === SCL_WATER).length < 5) continue; // Ufer/Land – nächste Szene hilft nicht, aber Wolkenrand möglich
    const bands = {};
    for (const [name, key] of [['blue', 'blue'], ['green', 'green'], ['red', 'red'], ['re1', 'rededge1']]) {
      const p = pixel(item, key, lat, lon);
      const vals = await readWindow(p.href, p.col, p.row, 1);
      bands[name] = median(vals.map((v) => toRefl(v, item.assets[key], item)));
    }
    const vis = [bands.blue, bands.green, bands.red].filter((v) => v != null);
    const hi = vis.length ? Math.max(...vis) : 0;
    if (hi < cfg.schwellen.min_hell) { tried.push('zu dunkel (Schatten)'); continue; }
    if (hi > cfg.schwellen.max_hell) { tried.push('zu hell (Eis/Dunst/Wolke)'); continue; }
    const c = classifyWater(bands, cfg.schwellen);
    return { ...base, ...c, color: swatch(bands), refl: Object.fromEntries(Object.entries(bands).map(([k, v]) => [k, r4(v)])) };
  }
  return { stufe: null, note: `Keine wolkenfreie Szene mit Wasserpixel in den letzten ${cfg.tage} Tagen.`, tried };
}

function r3(v) { return v == null ? null : Math.round(v * 1000) / 1000; }
function r4(v) { return v == null ? null : Math.round(v * 10000) / 10000; }
