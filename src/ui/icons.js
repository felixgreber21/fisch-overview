// Linien-Icons (eigene Zeichnung, 24er Raster, stroke = currentColor). Keine Emojis.
const P = {
  wave: '<path d="M2 15c2.5 0 2.5-2 5-2s2.5 2 5 2 2.5-2 5-2 2.5 2 5 2"/><path d="M2 19c2.5 0 2.5-2 5-2s2.5 2 5 2 2.5-2 5-2 2.5 2 5 2"/><path d="M12 3v7m-3-3 3 3 3-3"/>',
  thermo: '<path d="M10 14.5V5a2 2 0 1 1 4 0v9.5a4 4 0 1 1-4 0Z"/><path d="M12 11v6"/>',
  eye: '<path d="M2 12s3.6-6.5 10-6.5S22 12 22 12s-3.6 6.5-10 6.5S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/>',
  hook: '<path d="M14 3v11a5 5 0 1 1-10 0v-2l3 2"/><circle cx="14" cy="3" r="0.5"/><path d="M18 8l3-3M18 5l3 3"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
  moon: '<path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5Z"/>',
  wind: '<path d="M3 8h11a3 3 0 1 0-3-3"/><path d="M3 12h16a3 3 0 1 1-3 3"/><path d="M3 16h7"/>',
  warn: '<path d="M12 3 2 20h20L12 3Z"/><path d="M12 10v4M12 17v.5"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5v.5"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  edit: '<path d="M4 20h4L19 9l-4-4L4 16v4Z"/><path d="m13 7 4 4"/>',
  trash: '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>',
  download: '<path d="M12 4v11m-4-4 4 4 4-4"/><path d="M4 19h16"/>',
  upload: '<path d="M12 15V4m-4 4 4-4 4 4"/><path d="M4 19h16"/>',
  book: '<path d="M4 4h7a2 2 0 0 1 2 2v14a2 2 0 0 0-2-2H4V4Z"/><path d="M20 4h-5a2 2 0 0 0-2 2v14a2 2 0 0 1 2-2h5V4Z"/>',
  map: '<path d="M9 4 3 6v14l6-2 6 2 6-2V4l-6 2-6-2Z"/><path d="M9 4v14M15 6v14"/>',
  lure: '<path d="M4 12c3-5 9-6 13-3l3-2v10l-3-2c-4 3-10 2-13-3Z"/><circle cx="8" cy="11" r="1"/><path d="M12 16v3m-1.5-1h3"/>',
  gear: '<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M4.2 4.2l2.1 2.1M17.7 17.7l2.1 2.1M2 12h3M19 12h3M4.2 19.8l2.1-2.1M17.7 6.3l2.1-2.1"/>',
  contrast: '<circle cx="12" cy="12" r="9"/><path d="M12 3v18a9 9 0 0 0 0-18Z" fill="currentColor"/>',
  up: '<path d="M12 19V5m-6 6 6-6 6 6"/>',
  down: '<path d="M12 5v14m-6-6 6 6 6-6"/>',
  flat: '<path d="M5 12h14m-5-5 5 5-5 5"/>',
  offline: '<path d="M3 3l18 18"/><path d="M8.5 16.5a5 5 0 0 1 7 0M5 13a10 10 0 0 1 4-2.4M19 13a10 10 0 0 0-3.2-2M2 9.5a15 15 0 0 1 5-3M22 9.5A15 15 0 0 0 12 5"/>',
  share: '<path d="M12 3v12m-4-8 4-4 4 4"/><path d="M6 11H5v10h14V11h-1"/>',
  cloud: '<path d="M7 18h10a4 4 0 0 0 .5-8A6 6 0 0 0 6 10a4 4 0 0 0 1 8Z"/>',
  drop: '<path d="M12 3s6 7 6 11a6 6 0 0 1-12 0c0-4 6-11 6-11Z"/>',
};

// Wetter-Symbole (WMO-Code → Linienzeichnung)
const WX = {
  sonne: '<circle cx="12" cy="12" r="4.5"/><path d="M12 2.5v2M12 19.5v2M4.6 4.6 6 6M18 18l1.4 1.4M2.5 12h2M19.5 12h2M4.6 19.4 6 18M18 6l1.4-1.4"/>',
  heiter: '<circle cx="9" cy="9" r="3.5"/><path d="M9 2.5v1.5M3.5 9H2M4.6 4.6l1 1M13.4 4.6l-1 1"/><path d="M9 19h9a3.5 3.5 0 0 0 .4-7A5 5 0 0 0 9 13.5 3 3 0 0 0 9 19Z"/>',
  wolke: '<path d="M7 18h10a4 4 0 0 0 .5-8A6 6 0 0 0 6 10a4 4 0 0 0 1 8Z"/>',
  nebel: '<path d="M4 9h16M2 13h20M5 17h14"/>',
  regen: '<path d="M7 14h10a4 4 0 0 0 .5-8A6 6 0 0 0 6 6a4 4 0 0 0 1 8Z"/><path d="M8 17l-1 3M12 17l-1 3M16 17l-1 3"/>',
  schnee: '<path d="M7 14h10a4 4 0 0 0 .5-8A6 6 0 0 0 6 6a4 4 0 0 0 1 8Z"/><path d="M8 18h.01M12 20h.01M16 18h.01M10 21h.01M14 22h.01" stroke-width="2.6"/>',
  gewitter: '<path d="M7 14h10a4 4 0 0 0 .5-8A6 6 0 0 0 6 6a4 4 0 0 0 1 8Z"/><path d="m12 14-2 4h3l-2 4"/>',
};
export function wxKind(code) {
  if (code == null) return 'wolke';
  if (code >= 95) return 'gewitter';
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) return 'schnee';
  if (code >= 51) return 'regen';
  if (code === 45 || code === 48) return 'nebel';
  if (code === 3) return 'wolke';
  if (code === 1 || code === 2) return 'heiter';
  return 'sonne';
}
const WX_TEXT = { sonne: 'sonnig', heiter: 'heiter', wolke: 'bewölkt', nebel: 'Nebel', regen: 'Regen', schnee: 'Schnee', gewitter: 'Gewitter' };
export function wxIcon(code, cls = 'i') {
  const k = wxKind(code);
  return `<svg class="${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" role="img" aria-label="${WX_TEXT[k]}">${WX[k]}</svg>`;
}
export const wxText = (code) => WX_TEXT[wxKind(code)];

export function icon(name, cls = 'i', label = null) {
  const a = label ? `role="img" aria-label="${label}"` : 'aria-hidden="true" focusable="false"';
  return `<svg class="${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" ${a}>${P[name] || ''}</svg>`;
}
