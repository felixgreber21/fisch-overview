// Tagesverlauf: eine Reihe (Fangchance je Stunde) als dünne Balken, Dämmerung schattiert.
import { localHour, fmtTime } from '../lib/time.js';
import { esc } from './dom.js';

const W = 360, H = 170, L = 28, R = 352, T = 10, B = 140;

export function chartSvg(result, sun, nowMs, selectedT = null) {
  const hours = result.stunden;
  if (!hours.length) return '<p class="muted">Keine Stundenwerte für diesen Tag.</p>';
  const slot = (R - L) / 24;
  const bw = Math.max(4, slot - 2); // 2px Lücke zwischen Balken
  const y = (s) => B - ((B - T) * s) / 100;
  const xOfMs = (ms) => {
    const d = new Date(ms);
    const h = localHour(ms) + d.getUTCMinutes() / 60;
    return L + h * slot;
  };
  let g = '';
  // Dämmerungsfenster (±90 min um Sonnenauf-/-untergang)
  for (const ev of [sun.sunrise, sun.sunset]) {
    if (!ev) continue;
    const x0 = Math.max(L, xOfMs(ev.valueOf() - 90 * 60000));
    const x1 = Math.min(R, xOfMs(ev.valueOf() + 90 * 60000));
    if (x1 > x0) g += `<rect class="twilight" x="${x0.toFixed(1)}" y="${T}" width="${(x1 - x0).toFixed(1)}" height="${B - T}"/>`;
  }
  for (const s of [0, 50, 100]) {
    g += `<line class="grid" x1="${L}" x2="${R}" y1="${y(s)}" y2="${y(s)}"/><text class="axis" x="${L - 4}" y="${y(s) + 3}" text-anchor="end">${s}</text>`;
  }
  for (const h of [0, 6, 12, 18]) {
    g += `<text class="axis" x="${L + h * slot + slot / 2}" y="${B + 14}" text-anchor="middle">${String(h).padStart(2, '0')}</text>`;
  }
  g += `<text class="axis" x="${R}" y="${B + 14}" text-anchor="end">Uhr</text>`;
  for (const hr of hours) {
    const hIdx = localHour(hr.t);
    const x = L + hIdx * slot + (slot - bw) / 2;
    const past = nowMs != null && hr.t + 3600000 <= nowMs;
    const label = hr.score == null ? `${fmtTime(hr.t)} Uhr: ${hr.warnung || 'kein Wert'}` : `${fmtTime(hr.t)} Uhr: Fangchance ${hr.score} von 100`;
    g += `<rect class="hit" data-t="${hr.t}" x="${(L + hIdx * slot).toFixed(1)}" y="${T}" width="${slot.toFixed(1)}" height="${B - T}" tabindex="0" role="button" aria-label="${esc(label)}"/>`;
    if (hr.score == null) {
      g += `<text class="warnmark" x="${(x + bw / 2).toFixed(1)}" y="${B - 4}" text-anchor="middle">!</text>`;
    } else {
      const top = y(Math.max(hr.score, 2));
      const r = Math.min(4, bw / 2);
      // oben gerundet, unten an der Grundlinie verankert
      const path = `M${x.toFixed(1)} ${B} V${(top + r).toFixed(1)} Q${x.toFixed(1)} ${top.toFixed(1)} ${(x + r).toFixed(1)} ${top.toFixed(1)} H${(x + bw - r).toFixed(1)} Q${(x + bw).toFixed(1)} ${top.toFixed(1)} ${(x + bw).toFixed(1)} ${(top + r).toFixed(1)} V${B} Z`;
      g += `<path class="bar${past ? ' past' : ''}${selectedT === hr.t ? ' sel' : ''}" d="${path}" pointer-events="none"/>`;
    }
  }
  if (nowMs != null && hours.some((h) => h.t <= nowMs && h.t + 3600000 > nowMs)) {
    const x = xOfMs(nowMs);
    g += `<line class="now" x1="${x.toFixed(1)}" x2="${x.toFixed(1)}" y1="${T}" y2="${B}"/>`;
  }
  const best = hours.filter((h) => h.score != null).sort((a, b) => b.score - a.score)[0];
  const summary = best ? `Fangchance ${esc(result.name)} je Stunde. Höchster Wert ${best.score} um ${fmtTime(best.t)} Uhr.` : 'Keine Werte.';
  return `<svg viewBox="0 0 ${W} ${H}" role="group" aria-label="${summary}">${g}</svg>`;
}

/** Tabellenansicht als Alternative zum Diagramm. */
export function chartTable(result) {
  const rows = result.stunden.map((h) => `<tr><td>${fmtTime(h.t)}</td><td class="r num">${h.score ?? '–'}</td><td>${h.score == null ? esc(h.warnung || '') : ''}</td></tr>`).join('');
  return `<table><thead><tr><th>Uhrzeit</th><th class="r">Score</th><th>Hinweis</th></tr></thead><tbody>${rows}</tbody></table>`;
}
