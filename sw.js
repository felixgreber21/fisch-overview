// Service Worker: App-Hülle offline, Daten "netzwerk zuerst, sonst letzter Stand".
// Versionsnummer bei Änderungen an der App-Hülle erhöhen.
const VERSION = 'v7';
const SHELL = `fischbuch-shell-${VERSION}`;
const DATA = 'fischbuch-data';

const SHELL_FILES = [
  './', 'index.html', 'manifest.webmanifest',
  'assets/css/app.css', 'assets/fonts/SourceSerif4-latin.woff2',
  'assets/icons/icon.svg', 'assets/icons/icon-192.png', 'assets/icons/apple-touch-icon.png',
  'src/app.js', 'src/data.js', 'src/store.js',
  'src/ui/dom.js', 'src/ui/icons.js', 'src/ui/fish.js', 'src/ui/chart.js',
  'src/views/lage.js', 'src/views/koeder.js', 'src/views/tagebuch.js', 'src/views/info.js', 'src/views/gewaesser.js', 'src/views/quellen.js',
  'src/lib/astro.js', 'src/lib/time.js', 'src/lib/score.js', 'src/lib/tempmodel.js', 'src/lib/rules.js', 'src/lib/lures.js',
];

/** Daten gleich beim ersten Besuch mitspeichern, damit die App sofort offline nutzbar ist (best effort). */
async function precacheData() {
  try {
    const cache = await caches.open(DATA);
    const base = new URL('./', self.registration.scope).pathname;
    const files = ['data/index.json', 'data/meta.json', ...['waters', 'species', 'temp-model', 'lure-rules', 'rules', 'sources', 'satellite'].map((n) => `config/${n}.json`)];
    const idx = await fetch('data/index.json', { cache: 'no-cache' }).then((r) => r.json());
    for (const w of idx.waters || []) files.push(`data/${w.file}`);
    await Promise.all(files.map(async (f) => {
      const res = await fetch(f, { cache: 'no-cache' });
      if (res.ok) await cache.put(base + f, res);
    }));
  } catch { /* offline beim Installieren – egal */ }
}

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(SHELL).then((c) => c.addAll(SHELL_FILES)).then(precacheData).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith('fischbuch-shell-') && k !== SHELL).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

/** Antwort aus dem Cache mit Markierung, damit die App "offline" anzeigen kann. */
async function markCached(res) {
  const headers = new Headers(res.headers);
  headers.set('x-fischbuch-cache', '1');
  return new Response(await res.blob(), { status: res.status, statusText: res.statusText, headers });
}

self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  const isData = /\/(data|config)\/[^/]+(\/[^/]+)?\.json$/.test(url.pathname);
  if (isData) {
    // Netzwerk zuerst; bei Fehler letzter gespeicherter Stand
    e.respondWith((async () => {
      const cache = await caches.open(DATA);
      try {
        const res = await fetch(e.request, { cache: 'no-cache' });
        if (res.ok) cache.put(url.pathname, res.clone());
        return res;
      } catch {
        const hit = await cache.match(url.pathname);
        if (hit) return markCached(hit);
        return new Response(JSON.stringify({ error: 'offline' }), { status: 503, headers: { 'content-type': 'application/json' } });
      }
    })());
    return;
  }
  // App-Hülle: Cache zuerst, im Hintergrund aktualisieren
  e.respondWith((async () => {
    const cache = await caches.open(SHELL);
    const hit = await cache.match(e.request, { ignoreSearch: true });
    const net = fetch(e.request).then((res) => { if (res.ok) cache.put(e.request, res.clone()); return res; }).catch(() => null);
    if (hit) { e.waitUntil(net); return hit; }
    const res = await net;
    if (res) return res;
    if (e.request.mode === 'navigate') return (await cache.match('index.html')) || Response.error();
    return Response.error();
  })());
});
