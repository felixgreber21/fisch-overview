// Detailseite zum gewählten Gewässer: Bestand, Steckbrief, Regeln, Wetter im Detail.
import { esc, de } from '../ui/dom.js';
import { icon } from '../ui/icons.js';
import { rulesFor } from '../lib/rules.js';
import { sunTimes, moonIllumination, moonPhaseName } from '../lib/astro.js';
import { localDate, fmtTime, fmtDateTime, fmtDate, noonOf } from '../lib/time.js';
import { activeWater, speciesFor } from './lage.js';

export function renderGewaesser(state) {
  const { w } = activeWater(state);
  const d = state.data.get(w.id);
  const sp = state.cfg.species.arten;
  const { eigene } = speciesFor(state, w);
  const now = Date.now();
  const b = w.bestand || {};
  let html = `<a class="back" href="#/lage">‹ Zurück</a><h1>${esc(w.name)}</h1>`;

  // Bestand
  const mine = state.diary.filter((e) => e.gewaesser === w.id);
  const fische = mine.reduce((s, e) => s + (Number(e.anzahl) || 0), 0);
  html += `<div class="card glass"><h2>Bestand</h2>
    <p>${esc(b.text)}</p>
    <p class="small muted">Datenlage: ${esc(b.label)}${b.quelle ? ` · ${b.quelle_url ? `<a href="${esc(b.quelle_url)}" target="_blank" rel="noopener">${esc(b.quelle)}</a>` : esc(b.quelle)}` : ''} · geprüft ${fmtDate(Date.parse(b.geprueft_am))}</p>
    <p class="small" style="margin-top:10px">Dein Fangerfolg: ${mine.length ? `${mine.length} Einträge, ${fische} Fische` : 'noch keine Einträge'} <span class="muted">(nur lokal, kein Bestandszensus)</span></p></div>`;

  // Steckbrief
  html += `<div class="card glass"><h2>Steckbrief</h2><table><tbody>
    <tr><th>Typ</th><td>${esc(w.typ)}</td></tr>
    <tr><th>Lage</th><td>${esc(w.gemeinde || '')}, ${esc(w.bundesland)} · ${de(w.hoehe_m, 0)} m</td></tr>
    <tr><th>Bewirt&shy;schafter</th><td>${esc(w.bewirtschafter)}<br><span class="small muted">${esc(w.bewirtschafter_hinweis || '')}</span>${w.bewirtschafter_link ? ` <a class="small" href="${esc(w.bewirtschafter_link)}" target="_blank" rel="noopener">Info</a>` : ''}</td></tr>
    <tr><th>Arten</th><td>${w.arten.length ? w.arten.map((a) => esc(sp[a]?.name || a)).join(', ') : '<span class="muted">keine belegten Angaben</span>'}${eigene.length ? `<br>Eigene Angabe: ${eigene.map((a) => esc(sp[a]?.name || a)).join(', ')}` : ''}<br><span class="small muted">Beleg: ${esc(w.arten_belegqualitaet)}</span></td></tr>
  </tbody></table>
  <p class="small muted" style="margin-top:8px">${esc(w.hinweis)}${w.verwechslung ? ' ' + esc(w.verwechslung) : ''}${w.namenshinweis ? ' ' + esc(w.namenshinweis) : ''}</p></div>`;

  // Regeln
  const r = rulesFor(state.cfg.rules, w.id, null, localDate(now));
  const all = [r.sperre && [r.sperre, 'gilt jetzt'], ...r.hinweise.map((x) => [x, 'gilt jetzt']), ...r.kuenftig.map((x) => [x, 'ab ' + x.gueltig_ab.split('-').reverse().join('.')]), ...r.abgelaufen.map((x) => [x, 'abgelaufen'])].filter(Boolean);
  html += `<div class="card glass"><h2>Regeln <span class="small muted">(Vorschau)</span></h2>
    ${all.length ? all.map(([x, tag]) => `<p><strong>${esc(sp[x.art]?.name || 'Alle')}</strong> · ${esc(tag)}<br>${esc(x.text)}<br><a class="small" href="${esc(x.quelle_url)}" target="_blank" rel="noopener">${esc(x.quelle)}</a></p>`).join('') : '<p class="muted">Noch keine amtlich geprüften Regeln erfasst.</p>'}
    <p class="small muted">Keine Rechtsberatung. Fischen nur mit schriftlicher Erlaubnis des Bewirtschafters; Regeln dort prüfen.</p></div>`;

  // Wetter jetzt
  const h = d?.weather?.hourly;
  if (h?.t?.length) {
    let i = h.t.findIndex((t) => t * 1000 > now - 3600000);
    if (i < 0) i = h.t.length - 1;
    const dp = i >= 6 ? h.pressure[i] - h.pressure[i - 6] : null;
    const sun = sunTimes(new Date(noonOf(localDate(now))), w.koordinaten.lat, w.koordinaten.lon);
    const moon = moonIllumination(new Date(now));
    html += `<div class="card glass"><h2>${icon('cloud')} Wetter jetzt</h2><table><tbody>
      <tr><td>Luft</td><td class="r num">${de(h.temp[i])} °C</td></tr>
      <tr><td>Luftdruck (6 h)</td><td class="r num">${de(h.pressure[i], 0)} hPa${dp == null ? '' : ` (${dp > 0 ? '+' : ''}${de(dp)})`}</td></tr>
      <tr><td>Wind / Böen</td><td class="r num">${de(h.wind[i], 0)} / ${de(h.gust?.[i], 0)} km/h</td></tr>
      <tr><td>Nullgradgrenze</td><td class="r num">${h.freezing?.[i] != null ? de(h.freezing[i], 0) + ' m' : '–'}</td></tr>
      <tr><td>Sonne</td><td class="r num">${fmtTime(sun.sunrise)} – ${fmtTime(sun.sunset)}</td></tr>
      <tr><td>Mond</td><td class="r">${esc(moonPhaseName(moon.phase))}, ${Math.round(moon.fraction * 100)} %</td></tr>
    </tbody></table><p class="small muted" style="margin-top:6px">Open-Meteo, auf ${de(w.hoehe_m, 0)} m gerechnet · ${fmtDateTime(d.weather.fetchedAt)}</p></div>`;
  }
  return html;
}
