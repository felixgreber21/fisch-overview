// Lädt Konfiguration und die vom Workflow erzeugten JSON-Dateien (nur relative Pfade).
const cache = new Map();

async function getJson(path) {
  const r = await fetch(path, { cache: 'no-cache' });
  if (!r.ok) throw new Error(`${path}: HTTP ${r.status}`);
  const fromCache = r.headers.get('x-fischbuch-cache') === '1';
  const json = await r.json();
  return { json, fromCache };
}

export async function loadConfig() {
  if (cache.has('config')) return cache.get('config');
  const names = ['waters', 'species', 'temp-model', 'lure-rules', 'rules', 'sources', 'satellite'];
  const res = await Promise.all(names.map((n) => getJson(`config/${n}.json`)));
  const cfg = Object.fromEntries(names.map((n, i) => [n, res[i].json]));
  cache.set('config', cfg);
  return cfg;
}

export async function loadIndex() {
  const [idx, meta] = await Promise.all([getJson('data/index.json'), getJson('data/meta.json')]);
  return { index: idx.json, meta: meta.json, offline: idx.fromCache || meta.fromCache };
}

export async function loadWater(file) {
  const r = await getJson(`data/${file}`);
  return { data: r.json, offline: r.fromCache };
}

export function clearCache() { cache.clear(); }
