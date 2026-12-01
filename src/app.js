// Fischbuch Vorarlberg – App-Steuerung (Vanilla JS, ES-Module, kein Build).
import { loadConfig, loadIndex, loadWater } from './data.js';
import * as store from './store.js';
import { $, $$, esc, toast, downloadFile } from './ui/dom.js';
import { icon } from './ui/icons.js';
import { renderLage, clarityDialog } from './views/lage.js';
import { renderKoeder, lureForm, readLureForm } from './views/koeder.js';
import { renderTagebuch, diaryForm, readDiaryForm } from './views/tagebuch.js';
import { renderInfo, isStandalone, isIos } from './views/info.js';
import { renderGewaesser } from './views/gewaesser.js';
import { renderQuellen } from './views/quellen.js';
import { localDate } from './lib/time.js';

const state = {
  cfg: null, index: null, meta: null, offline: false, loadError: null,
  data: new Map(), waterId: null, art: {}, day: null, selHour: null,
  lures: [], diary: [], settings: {}, persist: null, installPrompt: null,
};

const SETTING_KEYS = ['theme', 'waterId', 'art', 'klarheit', 'eigeneArten', 'lastBackup', 'installDismissed', 'backupDismissed'];

// ---------- Theme ----------
function applyTheme(t) {
  const root = document.documentElement;
  if (t === 'light' || t === 'dark') root.setAttribute('data-theme', t);
  else root.removeAttribute('data-theme');
  const dark = t === 'dark' || (t !== 'light' && matchMedia('(prefers-color-scheme: dark)').matches);
  $('meta[name="theme-color"]')?.setAttribute('content', dark ? '#0f1a21' : '#f7f4ee');
}

async function saveSetting(key, value) {
  state.settings[key] = value;
  try { await store.setSetting(key, value); } catch { /* Speicher nicht verfügbar – im RAM behalten */ }
}

// ---------- Laden ----------
async function loadAll() {
  try {
    state.cfg = await loadConfig();
    const r = await loadIndex();
    state.index = r.index; state.meta = r.meta; state.offline = r.offline;
    state.loadError = null;
  } catch (e) {
    state.loadError = navigator.onLine ? `Fehler beim Laden: ${e.message}` : 'Du bist offline und es sind noch keine Daten zwischengespeichert.';
  }
  render();
  if (!state.index) return;
  if (!state.waterId || !state.index.waters.some((w) => w.id === state.waterId)) state.waterId = state.index.waters[0]?.id;
  await ensureWater(state.waterId);
  // übrige Gewässer im Hintergrund (für Offline-Cache und Tagebuch-Vergleich)
  for (const w of state.index.waters) if (w.id !== state.waterId) ensureWater(w.id, false);
}

async function ensureWater(id, rerender = true) {
  const entry = state.index?.waters.find((w) => w.id === id);
  if (!entry) return;
  try {
    const r = await loadWater(entry.file);
    state.data.set(id, { ...r.data, _ausCache: r.offline });
    if (r.offline) state.offline = true;
  } catch (e) {
    if (id === state.waterId) state.loadError = `Daten für ${entry.name} nicht ladbar: ${e.message}`;
  }
  if (rerender && id === state.waterId) render();
}

// ---------- Routing & Rendern ----------
function route() {
  const h = location.hash.replace(/^#\/?/, '');
  const [path, query] = h.split('?');
  const params = new URLSearchParams(query || '');
  const pages = ['lage', 'koeder', 'tagebuch', 'info', 'gewaesser', 'quellen'];
  return { tab: pages.includes(path) ? path : 'lage', thema: params.get('thema') };
}

const TAB_OF = { gewaesser: 'lage', quellen: 'info' };
const TITLES = { lage: 'Lage', koeder: 'Köder', tagebuch: 'Tagebuch', info: 'Einstellungen', gewaesser: 'Gewässer', quellen: 'Quellen' };

function render() {
  const main = $('#main');
  const { tab, thema } = route();
  const navTab = TAB_OF[tab] || tab;
  $$('.tabbar a').forEach((a) => a.setAttribute('aria-current', a.dataset.tab === navTab ? 'page' : 'false'));
  if (!state.cfg) {
    main.innerHTML = state.loadError
      ? `<div class="note-card glass" role="alert">${icon('offline')}<div class="grow"><strong>App konnte nicht starten.</strong><p class="small muted">${esc(state.loadError)}</p><button data-action="reload">Erneut versuchen</button></div></div>`
      : '<div class="loading" role="status"><div class="spinner"></div>Lade …</div>';
    return;
  }
  let html = '';
  if (tab === 'lage') html = renderLage(state) + banners();
  else if (tab === 'koeder') html = renderKoeder(state);
  else if (tab === 'tagebuch') html = renderTagebuch(state);
  else if (tab === 'gewaesser') html = renderGewaesser(state);
  else if (tab === 'quellen') html = renderQuellen(state);
  else html = renderInfo(state);
  main.innerHTML = html;
  document.title = TITLES[tab] + ' · Fischbuch';
  if (thema) document.getElementById(thema)?.scrollIntoView({ block: 'start' });
}

/** Ruhige Hinweise ganz unten: Installation (iOS) und Sicherung. */
function banners() {
  let html = '';
  if (isIos() && !isStandalone() && !state.settings.installDismissed) {
    html += `<div class="note-card glass">${icon('download')}<div class="grow"><strong>Zum Home-Bildschirm hinzufügen</strong>
      <p class="small muted">Sonst löscht Safari deine Köder und dein Tagebuch nach 7 Tagen ohne Nutzung.</p>
      <a class="small" href="#/info?thema=install">So geht’s</a> · <button class="link-btn small" data-action="install-dismiss">Ausblenden</button></div></div>`;
  }
  const hasData = state.lures.length + state.diary.length > 0;
  const last = state.settings.lastBackup || 0;
  const due = hasData && Date.now() - last > 30 * 86400000;
  const snoozed = state.settings.backupDismissed && Date.now() - state.settings.backupDismissed < 7 * 86400000;
  if (due && !snoozed) {
    html += `<div class="note-card glass">${icon('download')}<div class="grow"><strong>Zeit für eine Sicherung</strong>
      <p class="small muted">Köder und Tagebuch liegen nur auf diesem Gerät.</p>
      <button class="btn-primary" data-action="export">Exportieren</button> <button class="link-btn" data-action="backup-dismiss">Später</button></div></div>`;
  }
  return html;
}

// ---------- Dialog ----------
function openDialog(html) {
  const dlg = $('#dlg');
  dlg.innerHTML = html;
  if (!dlg.open) dlg.showModal();
  const first = dlg.querySelector('input:not([type=hidden]),select,textarea,button');
  first?.focus();
}
const closeDialog = () => { const d = $('#dlg'); if (d.open) d.close(); };

// ---------- Aktionen ----------
async function onClick(e) {
  const el = e.target.closest('[data-action]');
  if (!el) {
    const hit = e.target.closest('.hit');
    if (hit) selectHour(Number(hit.dataset.t), hit);
    return;
  }
  const a = el.dataset.action;
  if (el.tagName === 'INPUT') return; // Checkbox/Datei → change-Handler
  switch (a) {
    case 'water':
      state.waterId = el.dataset.id; state.selHour = null;
      saveSetting('waterId', state.waterId);
      render();
      await ensureWater(state.waterId);
      break;
    case 'art':
      state.art[state.waterId] = el.dataset.id; state.selHour = null;
      saveSetting('art', state.art); render(); break;
    case 'day': state.day = el.dataset.day; state.selHour = null; render(); break;
    case 'reload': location.reload(); break;
    case 'theme': await saveSetting('theme', el.dataset.theme); applyTheme(el.dataset.theme); render(); break;
    case 'clarity-open': {
      const w = state.cfg.waters.waters.find((x) => x.id === state.waterId);
      openDialog(clarityDialog(state, w)); break;
    }
    case 'clarity-set': {
      const k = { ...(state.settings.klarheit || {}) };
      k[state.waterId] = { stufe: el.dataset.stufe, zeit: Date.now() };
      await saveSetting('klarheit', k); closeDialog(); render(); toast('Wasserfarbe gespeichert'); break;
    }
    case 'clarity-clear': {
      const k = { ...(state.settings.klarheit || {}) };
      delete k[state.waterId];
      await saveSetting('klarheit', k); closeDialog(); render(); break;
    }
    case 'dialog-close': closeDialog(); break;
    case 'lure-new': openDialog(lureForm(state)); break;
    case 'lure-edit': openDialog(lureForm(state, state.lures.find((l) => l.id === el.dataset.id))); break;
    case 'lure-del': {
      const l = state.lures.find((x) => x.id === el.dataset.id);
      if (l && confirm(`Köder „${l.name}“ löschen?`)) { await store.del('lures', l.id); state.lures = await store.all('lures'); render(); toast('Köder gelöscht'); }
      break;
    }
    case 'diary-new': openDialog(diaryForm(state)); break;
    case 'diary-edit': openDialog(diaryForm(state, state.diary.find((x) => x.id === el.dataset.id))); break;
    case 'diary-del': {
      if (confirm('Tagebuch-Eintrag löschen?')) { await store.del('diary', el.dataset.id); state.diary = await store.all('diary'); render(); toast('Eintrag gelöscht'); }
      break;
    }
    case 'export': await doExport(); break;
    case 'install':
      if (state.installPrompt) { state.installPrompt.prompt(); await state.installPrompt.userChoice; state.installPrompt = null; render(); }
      break;
    case 'install-dismiss': await saveSetting('installDismissed', true); render(); break;
    case 'backup-dismiss': await saveSetting('backupDismissed', Date.now()); render(); break;
  }
}

function selectHour(t, hitEl) {
  state.selHour = t;
  render();
  const again = document.querySelector(`.hit[data-t="${t}"]`);
  again?.focus({ preventScroll: true });
  // Tooltip über dem Balken
  const wrap = $('#chart');
  if (!wrap || !again) return;
  const r = again.getBoundingClientRect();
  const wr = wrap.getBoundingClientRect();
  const label = again.getAttribute('aria-label');
  const tip = document.createElement('div');
  tip.className = 'tip';
  tip.textContent = label;
  tip.style.left = `${Math.min(Math.max(r.left - wr.left + r.width / 2, 70), wr.width - 70)}px`;
  tip.style.top = `${r.top - wr.top + 20}px`;
  wrap.appendChild(tip);
}

async function onKey(e) {
  const hit = e.target.closest?.('.hit');
  if (hit && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); selectHour(Number(hit.dataset.t), hit); }
}

async function onChange(e) {
  const el = e.target;
  if (el.dataset.action === 'own-species') {
    const own = structuredClone(state.settings.eigeneArten || {});
    const list = new Set(own[el.dataset.water] || []);
    if (el.checked) list.add(el.value); else list.delete(el.value);
    own[el.dataset.water] = [...list];
    await saveSetting('eigeneArten', own);
    toast('Gespeichert (eigene Angabe)');
  }
  if (el.dataset.action === 'import' && el.files?.[0]) await doImport(el.files[0], el);
  if (el.dataset.action === 'art-select') {
    state.art[state.waterId] = el.value; state.selHour = null;
    saveSetting('art', state.art); render();
    document.getElementById('art-select')?.focus();
  }
}

async function onSubmit(e) {
  const form = e.target;
  const fid = form.getAttribute('id'); // nicht form.id – das Feld name="id" überdeckt die Eigenschaft
  if (fid === 'lure-form' || fid === 'diary-form') e.preventDefault();
  if (fid === 'lure-form') {
    e.preventDefault();
    const l = readLureForm(form);
    if (!l.name) { $('#lure-err').textContent = 'Bitte einen Namen eingeben.'; $('#l-name').focus(); return; }
    await store.put('lures', l);
    state.lures = await store.all('lures');
    closeDialog(); render(); toast('Köder gespeichert');
  }
  if (fid === 'diary-form') {
    e.preventDefault();
    const { entry, errs } = readDiaryForm(form, state);
    if (errs.length) { $('#diary-err').textContent = errs.join(' '); return; }
    await store.put('diary', entry);
    state.diary = await store.all('diary');
    closeDialog(); render(); toast('Eintrag gespeichert');
  }
}

async function doExport() {
  try {
    const data = await store.exportAll();
    downloadFile(`fischbuch-sicherung-${localDate(Date.now())}.json`, JSON.stringify(data, null, 2));
    await saveSetting('lastBackup', Date.now());
    render();
    toast('Sicherung exportiert – Datei gut aufbewahren');
  } catch (err) { toast('Export fehlgeschlagen: ' + err.message); }
}

async function doImport(file, input) {
  try {
    const obj = JSON.parse(await file.text());
    const n = store.validateBackup(obj);
    const replace = confirm(`Sicherung enthält ${n.lures} Köder und ${n.diary} Einträge.\n\nOK = vorhandene Daten ERSETZEN\nAbbrechen = zusammenführen (gleiche Einträge werden überschrieben)`);
    await store.importAll(obj, replace ? 'replace' : 'merge');
    await loadPersonal();
    applyTheme(state.settings.theme);
    render();
    toast('Import abgeschlossen');
  } catch (err) {
    toast('Import fehlgeschlagen: ' + err.message);
  } finally { input.value = ''; }
}

async function loadPersonal() {
  try {
    const [lures, diary, settings] = await Promise.all([store.all('lures'), store.all('diary'), store.all('settings')]);
    state.lures = lures; state.diary = diary;
    state.settings = Object.fromEntries(settings.filter((s) => SETTING_KEYS.includes(s.id)).map((s) => [s.id, s.value]));
  } catch {
    state.settings = state.settings || {};
    toast('Lokaler Speicher nicht verfügbar – Daten werden nicht gespeichert.');
  }
  state.waterId = state.settings.waterId || state.waterId;
  state.art = state.settings.art || {};
}

// ---------- Start ----------
async function start() {
  document.addEventListener('click', onClick);
  document.addEventListener('keydown', onKey);
  document.addEventListener('change', onChange);
  document.addEventListener('submit', onSubmit);
  window.addEventListener('hashchange', () => { state.selHour = null; render(); window.scrollTo(0, 0); });
  window.addEventListener('online', () => { state.offline = false; loadAll(); });
  window.addEventListener('offline', () => { state.offline = true; render(); });
  window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); state.installPrompt = e; render(); });
  matchMedia('(prefers-color-scheme: dark)').addEventListener?.('change', () => applyTheme(state.settings.theme));
  $('#dlg').addEventListener('click', (e) => { if (e.target.id === 'dlg') closeDialog(); });

  await loadPersonal();
  applyTheme(state.settings.theme);
  store.requestPersist().then((p) => { state.persist = p; });
  await loadAll();

  // Lokal (Entwicklung) nur mit ?sw=1, damit Code-Änderungen sofort sichtbar sind
  const local = ['localhost', '127.0.0.1'].includes(location.hostname);
  if ('serviceWorker' in navigator && location.protocol !== 'file:' && (!local || new URLSearchParams(location.search).has('sw'))) {
    navigator.serviceWorker.register('sw.js').catch(() => {});
  }
  // Daten regelmäßig neu laden, wenn die App lange offen ist
  setInterval(() => { if (navigator.onLine && document.visibilityState === 'visible') loadAll(); }, 30 * 60000);
}

start();
