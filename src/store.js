// Persönliche Daten nur lokal im Gerät (IndexedDB). Keine Konten, keine Server.
const DB_NAME = 'fischbuch';
const DB_VERSION = 1;
const STORES = ['lures', 'diary', 'settings'];
let dbp = null;

function open() {
  if (dbp) return dbp;
  dbp = new Promise((resolve, reject) => {
    if (!('indexedDB' in globalThis)) { reject(new Error('IndexedDB nicht verfügbar')); return; }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      for (const s of STORES) if (!db.objectStoreNames.contains(s)) db.createObjectStore(s, { keyPath: 'id' });
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
  return dbp;
}

async function tx(store, mode, fn) {
  const db = await open();
  return new Promise((resolve, reject) => {
    const t = db.transaction(store, mode);
    const s = t.objectStore(store);
    let result;
    Promise.resolve(fn(s)).then((r) => { result = r; });
    t.oncomplete = () => resolve(result);
    t.onerror = () => reject(t.error);
    t.onabort = () => reject(t.error);
  });
}
const reqP = (r) => new Promise((res, rej) => { r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });

export const uid = () => (crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2));

export async function all(store) {
  const db = await open();
  return reqP(db.transaction(store).objectStore(store).getAll());
}
export async function put(store, obj) {
  const o = { ...obj, id: obj.id || uid(), geaendert: Date.now() };
  await tx(store, 'readwrite', (s) => s.put(o));
  return o;
}
export async function del(store, id) {
  await tx(store, 'readwrite', (s) => s.delete(id));
}

// Einstellungen als Schlüssel/Wert
export async function getSetting(key, fallback = null) {
  try {
    const db = await open();
    const r = await reqP(db.transaction('settings').objectStore('settings').get(key));
    return r ? r.value : fallback;
  } catch { return fallback; }
}
export async function setSetting(key, value) {
  await tx('settings', 'readwrite', (s) => s.put({ id: key, value }));
}

/** Bittet den Browser, die Daten nicht automatisch zu löschen. */
export async function requestPersist() {
  try {
    if (!navigator.storage?.persist) return { supported: false, persisted: false };
    const already = await navigator.storage.persisted();
    const persisted = already || (await navigator.storage.persist());
    return { supported: true, persisted };
  } catch { return { supported: false, persisted: false }; }
}

export const EXPORT_FORMAT = 'fischbuch-backup';
export const EXPORT_VERSION = 1;

export async function exportAll() {
  const [lures, diary, settings] = await Promise.all(STORES.map(all));
  return { format: EXPORT_FORMAT, version: EXPORT_VERSION, exportiert: new Date().toISOString(), lures, diary, settings };
}

/** Prüft eine Backup-Datei. Wirft bei ungültigem Inhalt. */
export function validateBackup(obj) {
  if (!obj || obj.format !== EXPORT_FORMAT) throw new Error('Keine Fischbuch-Sicherung (Feld "format" fehlt oder falsch).');
  if (typeof obj.version !== 'number' || obj.version > EXPORT_VERSION) throw new Error('Unbekannte Version der Sicherung.');
  for (const k of ['lures', 'diary', 'settings']) {
    if (!Array.isArray(obj[k])) throw new Error(`Sicherung unvollständig: "${k}" fehlt.`);
    if (obj[k].some((x) => !x || typeof x !== 'object' || typeof x.id !== 'string')) throw new Error(`Sicherung beschädigt: Einträge in "${k}" ohne id.`);
  }
  return { lures: obj.lures.length, diary: obj.diary.length, settings: obj.settings.length };
}

/** Import: modus 'merge' (gleiche id wird überschrieben) oder 'replace' (alles vorher löschen). */
export async function importAll(obj, modus = 'merge') {
  validateBackup(obj);
  for (const store of STORES) {
    await tx(store, 'readwrite', (s) => {
      if (modus === 'replace') s.clear();
      for (const item of obj[store]) s.put(item);
    });
  }
}
