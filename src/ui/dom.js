// Kleine DOM-Hilfen.
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const $ = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

/** Zahl deutsch formatiert. */
export function de(v, digits = 1) {
  if (v == null || Number.isNaN(v)) return '–';
  const s = Number(v).toLocaleString('de-AT', { minimumFractionDigits: 0, maximumFractionDigits: digits });
  return /^[-−]0([,.]0+)?$/.test(s) ? s.replace(/^[-−]/, '') : s; // kein „-0“
}

let toastTimer;
export function toast(msg) {
  let el = document.getElementById('toast');
  if (!el) {
    el = document.createElement('div');
    el.id = 'toast';
    el.className = 'toast';
    el.setAttribute('role', 'status');
    el.setAttribute('aria-live', 'polite');
    document.body.appendChild(el);
  }
  el.textContent = msg;
  el.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { el.hidden = true; }, 3500);
}

/** Lädt eine Datei herunter (Export). */
export function downloadFile(name, text, type = 'application/json') {
  const blob = new Blob([text], { type });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

export const evidenceBadge = (ev) => {
  const key = ev === 'eigene Angabe' ? 'eigene' : ev;
  return `<span class="ev ev-${esc(key)}">${esc(ev)}</span>`;
};
