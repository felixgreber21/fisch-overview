// Eigene Seite: Quellen, Datenstand, Methodik, Hinweise.
import { esc, de, evidenceBadge } from '../ui/dom.js';
import { fmtDateTime } from '../lib/time.js';

export function renderQuellen(state) {
  const cfg = state.cfg;
  const tm = cfg['temp-model'];
  const sp = cfg.species;
  const meta = state.meta || {};
  let html = `<a class="back" href="#/info">‹ Zurück</a><h1>Quellen &amp; Methodik</h1>`;

  html += `<div class="card glass"><h2>Datenstand</h2><table><tbody>
    ${Object.entries(meta.sources || {}).map(([k, s]) => `<tr><td>${esc(cfg.sources.quellen[k]?.kurz || k)}</td><td class="r">${s.status === 'ok' ? 'ok' : esc(s.status)} · <span class="muted">${fmtDateTime(s.lastSuccess)}</span></td></tr>`).join('')}
    </tbody></table><p class="small muted" style="margin-top:6px">Abruf ${fmtDateTime(meta.generatedAt)}${meta.example ? ' · Beispieldaten' : ''}. Aktualisierung täglich 11:50 und 23:50.</p></div>`;

  html += `<div class="card glass"><h2>Quellen</h2><ul class="small" style="padding-left:18px;margin:0">
    ${Object.values(cfg.sources.quellen).map((q) => `<li><a href="${esc(q.url)}" target="_blank" rel="noopener">${esc(q.name)}</a> – ${esc(q.lizenz)}</li>`).join('')}
    <li>Schrift: Source Serif 4, SIL Open Font License 1.1 (<a href="assets/fonts/OFL.txt">Lizenz</a>)</li>
    <li>Code: MIT. Zeichnungen und Icons: eigene Arbeiten.</li></ul></div>`;

  html += `<div class="card glass" id="score"><h2>So entsteht die Fangchance</h2>
    ${Object.values(sp.faktoren).map((f) => `<p class="small"><strong>${esc(f.label)}</strong> · Gewicht ${f.gewicht} ${evidenceBadge(f.evidenz)}<br><span class="muted">${esc(f.erklaerung)}</span></p>`).join('')}
    <p class="small muted">Temperaturbereiche: <a href="${esc(sp.quellen.lfu2007.url)}" target="_blank" rel="noopener">LfU Bayern 2007</a>. Für Prognosetage wird die gemessene Wassertemperatur fortgeschrieben und zählt nur halb. Bei Gewitter, Eis, Hochwasser oder Fangverbot gibt es statt einer Zahl eine Anmerkung.</p></div>`;

  html += `<div class="card glass" id="modell"><h2>So wird die Wassertemperatur geschätzt</h2>
    <p class="small">${esc(tm.methode)} Glättung ${de(tm.parameter.tau_tage, 0)} Tage, Sommer +2 °C, Spanne ±${tm.parameter.spanne_c.sommer}–${tm.parameter.spanne_c.sonst} °C.</p>
    <p class="small"><strong>Ehrlich:</strong> bewusst grob und nicht an Messungen kalibriert. Mit eigenen Thermometer-Messungen im Tagebuch siehst du, wie gut es trifft.</p>
    <p class="small muted">Eis ${evidenceBadge(tm.eis.evidenz)}: ${esc(tm.eis.regel)}</p>
    <ul class="small" style="padding-left:18px">${tm.literatur.map((l) => `<li><a href="${esc(l.url)}" target="_blank" rel="noopener">${esc(l.kurz)}</a></li>`).join('')}</ul></div>`;

  html += `<div class="card glass"><h2>Hinweise</h2>
    <p class="small"><strong>Keine Rechtsberatung.</strong> In Vorarlberg darf nur mit schriftlicher Erlaubnis des Revier-Bewirtschafters gefischt werden. Regeln dort und bei der Behörde prüfen – für Gewässer außerhalb Vorarlbergs sinngemäß nach dem dortigen Recht.</p>
    <p class="small muted">Nicht-kommerzielles Hobbyprojekt. Fangchancen sind Einschätzungen ohne Garantie.</p></div>`;
  return html;
}
