// Einstellungen: Darstellung, Sicherung, Installation, eigene Zielarten. Quellen liegen auf eigener Seite.
import { esc } from '../ui/dom.js';
import { icon } from '../ui/icons.js';
import { fmtDateTime } from '../lib/time.js';

export function isIos() {
  const ua = navigator.userAgent || '';
  return /iPad|iPhone|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
}
export const isStandalone = () => window.matchMedia?.('(display-mode: standalone)').matches || navigator.standalone === true;

function installText(state) {
  if (isStandalone()) return '<p class="small muted">Läuft bereits vom Home-Bildschirm.</p>';
  if (isIos()) {
    return `<p>Safari → ${icon('share', 'i-sm')} Teilen → <strong>„Zum Home-Bildschirm“</strong>.</p>
      <p class="small muted">Wichtig: Sonst löscht Safari deine Köder und dein Tagebuch nach 7 Tagen ohne Nutzung. Vom Home-Bildschirm aus nicht – und die App läuft offline.</p>`;
  }
  return state.installPrompt
    ? `<button class="btn-primary" data-action="install">${icon('download', 'i-sm')} App installieren</button>`
    : '<p>Chrome → Menü ⋮ → <strong>„App installieren“</strong>.</p>';
}

export function renderInfo(state) {
  const sp = state.cfg.species;
  const theme = state.settings.theme || 'system';
  const waters = state.cfg.waters.waters.filter((w) => w.status === 'aktiv');
  const scorebar = Object.entries(sp.arten).filter(([, a]) => a.scorebar);
  const last = state.settings.lastBackup;
  let html = `<h1>Einstellungen</h1>`;

  html += `<div class="card glass"><h2>Darstellung</h2>
    <div class="seg" role="group" aria-label="Farbschema">${[['light', 'Hell'], ['dark', 'Dunkel'], ['system', 'Automatisch']].map(([k, v]) => `<button data-action="theme" data-theme="${k}" aria-pressed="${theme === k}">${v}</button>`).join('')}</div></div>`;

  html += `<div class="card glass" id="backup"><h2>Sicherung</h2>
    <p class="small muted">Köder und Tagebuch liegen nur auf diesem Gerät. Letzte Sicherung: ${last ? fmtDateTime(last) : 'noch nie'}.</p>
    <div class="form-actions"><button class="btn-primary" data-action="export">${icon('download', 'i-sm')} Exportieren</button>
    <label class="btn" for="import-file">${icon('upload', 'i-sm')} Importieren</label><input id="import-file" type="file" accept="application/json,.json" class="sr-only" data-action="import"></div></div>`;

  html += `<div class="card glass" id="install"><h2>Als App installieren</h2>${installText(state)}</div>`;

  html += `<div class="card glass" id="arten"><h2>Eigene Zielarten</h2>
    <p class="small muted">Für Gewässer ohne belegte Artenliste. Wird als „eigene Angabe“ markiert.</p>
    ${waters.map((w) => `<details${w.arten.length === 0 ? ' open' : ''}><summary>${esc(w.kurzname)}</summary>
      <div>${scorebar.filter(([k]) => !w.arten.includes(k)).map(([k, a]) => `<label class="check"><input type="checkbox" data-action="own-species" data-water="${esc(w.id)}" value="${esc(k)}"${state.settings.eigeneArten?.[w.id]?.includes(k) ? ' checked' : ''}> ${esc(a.name)}</label>`).join('')}</div></details>`).join('')}</div>`;

  html += `<nav class="card glass nav-list" aria-label="Mehr"><a href="#/quellen">Quellen &amp; Methodik</a><a href="#/gewaesser">Gewässer, Bestand &amp; Regeln</a></nav>`;
  return html;
}
