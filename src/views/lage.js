// Startseite – einfach: Gewässer, Fangchance, 7 Tage, drei Kennzahlen, Verlauf, Köder, Anmerkungen.
import { esc, de, evidenceBadge } from '../ui/dom.js';
import { icon, wxIcon, wxText } from '../ui/icons.js';
import { fishSvg } from '../ui/fish.js';
import { chartSvg } from '../ui/chart.js';
import { scoreDay, scoreWord, dayBlockers } from '../lib/score.js';
import { expiredRules } from '../lib/rules.js';
import { recommendLures } from '../lib/lures.js';
import { sunTimes } from '../lib/astro.js';
import { localDate, localMonth, fmtTime, fmtDateTime, fmtDate, noonOf, ageHours } from '../lib/time.js';

export const STALE_HOURS = 18;
const STUFEN = { klar: 'klar', gruenlich: 'grünlich', braeunlich: 'bräunlich', trueb: 'trüb' };
const WD = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'];

/** Arten mit Score für ein Gewässer (belegte + eigene Angaben). */
export function speciesFor(state, w) {
  const sp = state.cfg.species.arten;
  const belegt = w.arten.filter((a) => sp[a]?.scorebar);
  const eigene = (state.settings.eigeneArten?.[w.id] || []).filter((a) => sp[a]?.scorebar && !belegt.includes(a));
  return { belegt, eigene, alle: [...belegt, ...eigene] };
}

export function clarityOf(state, w, data) {
  const man = state.settings.klarheit?.[w.id];
  return { manuell: man || null, stufe: man?.stufe || null, amtlich: data?.clarity?.kind === 'ages' ? data.clarity : null };
}

export function activeWater(state) {
  const waters = state.cfg.waters.waters.filter((w) => w.status === 'aktiv' && state.index?.waters.some((i) => i.id === w.id));
  return { waters, w: waters.find((x) => x.id === state.waterId) || waters[0] };
}

/** Bester Wert eines Tages (heute nur kommende Stunden). */
function dayBest(res, now, isToday) {
  const hrs = res.stunden.filter((h) => h.score != null && (!isToday || h.t + 3600000 > now));
  return hrs.length ? Math.max(...hrs.map((h) => h.score)) : null;
}

function dayList(d, today) {
  const dates = d?.weather?.daily?.date?.length ? d.weather.daily.date : [today];
  return dates.filter((x) => x >= today).slice(0, 7);
}

function tileWater(d, ymd, today) {
  const t = d?.waterTemp;
  if (!t || t.value == null || t.kind === 'keine') {
    return `<div class="tile glass none"><div class="tile-label">${icon('thermo', 'i-sm')} Wasser</div><div class="tile-value">keine Daten</div></div>`;
  }
  if (t.kind === 'geschaetzt') {
    const day = t.tage?.find((x) => x.date === ymd) || { wert: t.value, lo: t.lo, hi: t.hi };
    return `<div class="tile glass est"><div class="tile-label">${icon('thermo', 'i-sm')} Wasser</div>
      <div class="tile-value" aria-label="geschätzt etwa ${de(day.wert)} Grad">≈ ${de(day.wert)}<span class="unit">°C</span></div>
      <span class="tag tag-est">Schätzung</span><div class="tile-sub">${de(day.lo)}–${de(day.hi)} °C · <a href="#/quellen?thema=modell">wie?</a></div></div>`;
  }
  const future = ymd > today;
  return `<div class="tile glass"><div class="tile-label">${icon('thermo', 'i-sm')} Wasser</div>
    <div class="tile-value">${de(t.value)}<span class="unit">°C</span></div>
    <span class="tag tag-meas">gemessen</span><div class="tile-sub">${t.rejected ? 'Tagesmittel ' + fmtDate(t.time).slice(0, 6) : fmtTime(t.time) + ' Uhr'}${future ? ' · für diesen Tag angenommen' : ''}</div></div>`;
}

function tileLevel(d) {
  if (d?.flow) {
    const f = d.flow;
    if (f.value == null) return `<div class="tile glass none"><div class="tile-label">${icon('wave', 'i-sm')} Abfluss</div><div class="tile-value">keine Daten</div></div>`;
    return `<div class="tile glass"><div class="tile-label">${icon('wave', 'i-sm')} Abfluss</div>
      <div class="tile-value">${de(f.value, 2)}<span class="unit">m³/s</span></div>
      <div class="tile-sub">Pegel Lustenau · ${fmtTime(f.time)}</div></div>`;
  }
  const l = d?.level;
  if (!l || l.value == null) return `<div class="tile glass none"><div class="tile-label">${icon('wave', 'i-sm')} Pegel</div><div class="tile-value">keine Messung</div></div>`;
  const tr = l.trend24 == null ? '' : ` ${l.trend24 > 0 ? '↑' : l.trend24 < 0 ? '↓' : '→'} ${Math.abs(l.trend24)}`;
  return `<div class="tile glass"><div class="tile-label">${icon('wave', 'i-sm')} Pegel</div>
    <div class="tile-value">${de(l.value, 0)}<span class="unit">cm</span></div>
    <div class="tile-sub">${tr ? `24 h:${tr} cm · ` : ''}${fmtTime(l.time)}</div></div>`;
}

function tileClarity(state, w, d) {
  const c = clarityOf(state, w, d);
  if (c.manuell) {
    return `<button class="tile glass" data-action="clarity-open" style="align-items:flex-start;text-align:left;font-weight:400"><span class="tile-label">${icon('eye', 'i-sm')} Wasser&shy;farbe</span>
      <span class="tile-value" style="font-size:1.15rem">${esc(STUFEN[c.manuell.stufe])}</span><span class="tile-sub">deine Eingabe ${fmtDate(c.manuell.zeit).slice(0, 6)}</span></button>`;
  }
  if (c.amtlich) {
    return `<button class="tile glass" data-action="clarity-open" style="align-items:flex-start;text-align:left;font-weight:400"><span class="tile-label">${icon('eye', 'i-sm')} Sichttiefe</span>
      <span class="tile-value">${de(c.amtlich.secchi_m)}<span class="unit">m</span></span><span class="tile-sub">AGES ${fmtDate(c.amtlich.time).slice(0, 6)} · Farbe eintragen</span></button>`;
  }
  return `<button class="tile glass none" data-action="clarity-open" style="align-items:flex-start;text-align:left;font-weight:400"><span class="tile-label">${icon('eye', 'i-sm')} Wasser&shy;farbe</span>
    <span class="tile-value">eintragen</span><span class="tile-sub">keine Quelle</span></button>`;
}

function whyTable(state, res, selT, now) {
  const valid = res.stunden.filter((h) => h.score != null);
  const future = valid.filter((h) => h.t + 3600000 > now);
  const hr = res.stunden.find((h) => h.t === selT) || (future.length ? future : valid).sort((a, b) => b.score - a.score || a.t - b.t)[0];
  if (!hr || hr.score == null) return '';
  const rows = hr.faktoren.map((f) => `<tr><td>${esc(f.label)} ${evidenceBadge(f.evidenz)}${f.info ? `<br><span class="small muted">${esc(f.info)}</span>` : ''}</td><td class="r num">${f.f == null ? '–' : Math.round(f.f * 100)}</td><td class="r num">${f.w ? Math.round(f.w * 100) / 100 : '0'}</td></tr>`).join('');
  return `<details><summary>Warum ${hr.score} um ${fmtTime(hr.t)}?</summary>
    <table><thead><tr><th>Faktor</th><th class="r">Wert</th><th class="r">Gewicht</th></tr></thead><tbody>${rows}</tbody></table>
    <p class="small muted" style="margin-top:6px">Gewichteter Mittelwert, keine Garantie. <a href="#/quellen?thema=score">Mehr dazu</a></p></details>`;
}

export function lureBlock(state, w, d, artId, res, compact = true) {
  const sp = state.cfg.species.arten;
  const c = clarityOf(state, w, d);
  const ctx = { arten: [artId], klarheit: c.stufe, wassertemp: d?.waterTemp?.value ?? null, monat: localMonth(Date.now()) };
  const rec = recommendLures(state.lures, state.cfg['lure-rules'], ctx);
  if (!state.lures.length) {
    return `<div class="card glass"><div class="row-between"><h2 style="margin:0">${icon('lure')} Köder</h2></div>
      <p class="muted" style="margin:8px 0 10px">Leg deine Köder an – dann schlägt die App passende vor.</p>
      <button class="btn-primary" data-action="lure-new">${icon('plus', 'i-sm')} Köder anlegen</button></div>`;
  }
  const rows = rec.top.map((t, i) => `<div class="lure-row"><div class="lure-rank">${i + 1}</div><div style="flex:1;min-width:0">
      <strong>${esc(t.lure.name)}</strong><div class="lure-meta">${esc(t.gruende[0]?.text.split(':')[0] || '')}${t.gruende.length === 2 ? ' + 1 weiterer Grund' : t.gruende.length > 2 ? ` + ${t.gruende.length - 1} weitere Gründe` : ''}</div>
      ${compact ? '' : `<ul class="reasons">${t.gruende.map((g) => `<li>${esc(g.text)} ${evidenceBadge(g.evidenz)}</li>`).join('')}</ul>`}</div></div>`).join('');
  return `<div class="card glass"><div class="row-between"><h2 style="margin:0">${icon('lure')} Köder für ${esc(sp[artId]?.name || artId)}</h2>${compact ? '<a href="#/koeder" class="small">Alle</a>' : ''}</div>
    ${rec.top.length ? rows : '<p class="muted" style="margin-top:8px">Keiner deiner Köder passt zu den Regeln für heute.</p>'}
    ${!compact && rec.hinweise.length ? rec.hinweise.map((h) => `<p class="small">${esc(h.text)} ${evidenceBadge(h.evidenz)}</p>`).join('') : ''}
    ${!c.stufe ? '<p class="small muted" style="margin-top:8px">Wasserfarbe eintragen, dann zählen auch die Farbregeln.</p>' : ''}
    ${!compact && rec.fehlend.length ? `<details><summary>Fehlt im Bestand (${rec.fehlend.length})</summary><ul class="reasons">${rec.fehlend.map((f) => `<li><strong>${esc(f.dim)}: ${esc(f.werte.map((x) => state.cfg['lure-rules'].farb_kategorien[x] || state.cfg['lure-rules'].lauf_kategorien[x] || x).join(' / '))}</strong> – ${esc(f.text)} ${evidenceBadge(f.evidenz)}</li>`).join('')}</ul></details>` : ''}
  </div>`;
}

/** Hauptrender. */
export function renderLage(state) {
  const { cfg } = state;
  const { waters, w } = activeWater(state);
  const d = state.data.get(w.id);
  const now = Date.now();
  const today = localDate(now);

  let html = `<nav class="waters" aria-label="Gewässer wählen">${waters.map((x) => `<button class="chip" data-action="water" data-id="${esc(x.id)}" aria-pressed="${x.id === w.id}">${esc(x.kurzname)}</button>`).join('')}</nav>`;

  if (state.loadError && !d) {
    return html + `<div class="note-card glass" role="alert">${icon('offline')}<div class="grow"><strong>Daten nicht geladen.</strong><p class="small muted">${esc(state.loadError)}</p><button data-action="reload">Erneut versuchen</button></div></div>`;
  }
  if (!d) return html + `<div class="loading" role="status"><div class="spinner"></div>Lade ${esc(w.kurzname)} …</div>`;

  const days = dayList(d, today);
  const ymd = days.includes(state.day) ? state.day : days[0];
  const isToday = ymd === today;
  const { alle, eigene } = speciesFor(state, w);
  const ctxBase = { water: w, data: d, species: cfg.species, rules: cfg.rules, klarheit: clarityOf(state, w, d).stufe, now, today };
  const blockers = dayBlockers(w, d);

  // Scores je Art für den gewählten Tag
  const scored = alle.map((a) => { const res = scoreDay(ctxBase, a, ymd); return { art: a, res, best: dayBest(res, now, isToday) }; });
  const ranked = scored.filter((s) => s.best != null).sort((a, b) => b.best - a.best);
  const artId = alle.includes(state.art[w.id]) ? state.art[w.id] : ranked[0]?.art || alle[0];
  const cur = scored.find((s) => s.art === artId);

  // --- Hero ---
  html += `<section class="card glass hero" aria-label="Fangchance">`;
  html += `<div class="row-between"><span class="hero-label">${isToday ? 'Fangchance heute' : `Fangchance ${WD[new Date(noonOf(ymd)).getUTCDay()]} ${ymd.slice(8)}.${ymd.slice(5, 7)}.`}</span>`;
  if (alle.length) {
    html += `<label class="sr-only" for="art-select">Fischart</label><select id="art-select" data-action="art-select">${scored.map((s) => `<option value="${esc(s.art)}"${s.art === artId ? ' selected' : ''}>${esc(cfg.species.arten[s.art].name)}${eigene.includes(s.art) ? ' *' : ''}</option>`).join('')}</select>`;
  }
  html += `</div>`;
  if (!alle.length) {
    html += `<p class="hero-quiet">Keine belegten Fischarten</p><p class="muted small">Du kannst eigene Zielarten festlegen. <a href="#/info?thema=arten">Festlegen</a></p>`;
  } else if (cur.res.gesperrt) {
    const safety = blockers.length > 0;
    html += `<p class="hero-quiet">${safety ? 'Heute lieber nicht' : 'Kein Score'}</p>
      <div class="hero-note">${icon(safety ? 'warn' : 'info', 'i-sm')}<span>${esc(cur.res.gesperrt)}</span></div>`;
  } else {
    const win = cur.res.fenster[0];
    const tempArt = cur.res.stunden.find((h) => h.faktoren)?.faktoren[0]?.info || '';
    html += `<div class="hero-score">${cur.best ?? '–'}<span class="unit">/100</span></div>
      <div class="hero-word">${scoreWord(cur.best)}</div>
      <div class="hero-meta">${win ? `Beste Zeit ${fmtTime(win.von)}–${fmtTime(win.bis)} Uhr` : 'Heute kein Zeitfenster mehr'}${!isToday || /geschaetzt|fortgeschrieben/.test(tempArt) ? ' · Schätzung' : ''}</div>`;
  }
  html += `</section>`;

  // --- 7 Tage ---
  const dl = d.weather?.daily;
  html += `<div class="days" role="group" aria-label="Tag wählen">${days.map((x, i) => {
    const di = dl ? dl.date.indexOf(x) : -1;
    const res = x === ymd ? cur?.res : artId ? scoreDay(ctxBase, artId, x) : null;
    const best = res ? (res.gesperrt ? null : dayBest(res, now, x === today)) : null;
    const wd = i === 0 && x === today ? 'Heute' : WD[new Date(noonOf(x)).getUTCDay()];
    return `<button class="day glass" data-action="day" data-day="${x}" aria-pressed="${x === ymd}" aria-label="${wd} ${x.slice(8)}.${x.slice(5, 7)}.: ${di >= 0 ? wxText(dl.code[di]) + ', ' + de(dl.tmax[di], 0) + ' bis ' + de(dl.tmin[di], 0) + ' Grad' : ''}${best != null ? ', Fangchance ' + best : ''}">
      <span class="d1">${wd}</span>${di >= 0 ? wxIcon(dl.code[di]) : ''}<span class="d2">${di >= 0 ? de(dl.tmax[di], 0) + '°' : '–'}</span><span class="d3">${di >= 0 ? de(dl.tmin[di], 0) + '°' : ''}</span>
      <span class="dot${best == null ? ' off' : ''}">${best ?? '–'}</span></button>`;
  }).join('')}</div>`;

  // --- Kennzahlen ---
  html += `<div class="tiles">${tileWater(d, ymd, today)}${tileLevel(d)}${tileClarity(state, w, d)}</div>`;

  // --- Verlauf ---
  if (cur && !cur.res.gesperrt) {
    const sun = sunTimes(new Date(noonOf(ymd)), w.koordinaten.lat, w.koordinaten.lon);
    const art = cfg.species.arten[artId];
    html += `<div class="card glass"><div class="row-between"><h2 style="margin:0">Tagesverlauf</h2>${fishSvg(art.svg || 'weissfisch', 'fish', 'Zeichnung ' + art.name)}</div>
      <div class="chart chart-wrap" id="chart">${chartSvg(cur.res, sun, isToday ? now : null, state.selHour)}</div>
      ${cur.res.fenster.length ? `<div class="pills">${cur.res.fenster.map((f) => `<span class="pill">${fmtTime(f.von)}–${fmtTime(f.bis)} · ${f.score}</span>`).join('')}</div>` : ''}
      ${whyTable(state, cur.res, state.selHour, now)}</div>`;
    html += lureBlock(state, w, d, artId, cur.res, true);
  }

  // --- Anmerkungen (ruhig) ---
  const notes = [];
  if (state.meta?.example || d.example) notes.push({ t: 'Beispieldaten, nicht live – werden beim ersten Workflow-Lauf ersetzt.' });
  if (state.offline || d._ausCache || (typeof navigator !== 'undefined' && navigator.onLine === false)) notes.push({ t: `Offline – zuletzt geladene Daten vom ${fmtDateTime(d.generatedAt)}.`, i: 'offline' });
  if (ageHours(d.generatedAt) > STALE_HOURS) notes.push({ t: `Daten älter als ${STALE_HOURS} Stunden (${fmtDateTime(d.generatedAt)}).`, warn: true });
  if (d.waterTemp?.rejected) notes.push({ t: `Messwert ${de(d.waterTemp.rejected.value)} °C wirkte unplausibel – angezeigt ist das Tagesmittel.` });
  if (d.flow || d.level?.station) notes.push({ t: 'Pegel steht flussab in Lustenau, nicht am Angelplatz.' });
  if (!isToday) notes.push({ t: 'Prognosetage sind Schätzungen aus der Wettervorhersage.' });
  if (w.bundesland !== 'Vorarlberg') notes.push({ t: `${w.bundesland}: dort gilt anderes Fischereirecht.`, warn: true });
  for (const r of expiredRules(cfg.rules, today).filter((r) => r.gewaesser === w.id)) notes.push({ t: `Regel abgelaufen (${r.gueltig_bis.split('-').reverse().join('.')}): ${r.text} Quelle prüfen.`, warn: true });
  const bad = Object.entries(state.meta?.sources || {}).filter(([k, s]) => w.datenquellen.includes(k) && s.status !== 'ok');
  for (const [k, s] of bad) notes.push({ t: `${cfg.sources.quellen[k]?.kurz || k}: ${s.status === 'error' ? 'nicht erreichbar, letzter Wert' : s.status}.`, warn: true });
  html += `<h2 class="sr-only">Anmerkungen</h2><ul class="notes">${notes.map((n) => `<li class="${n.warn ? 'warn' : ''}">${icon(n.i || 'info', 'i-sm')}<span>${esc(n.t)}</span></li>`).join('')}
    <li>${icon('info', 'i-sm')}<span>Stand ${fmtDateTime(d.generatedAt)} · Wetter: Open-Meteo</span></li></ul>`;

  html += `<nav class="card glass nav-list" aria-label="Mehr"><a href="#/gewaesser">Gewässer, Bestand &amp; Regeln</a><a href="#/quellen">Quellen &amp; Methodik</a></nav>`;
  return html;
}

/** Dialog für die Wasserfarbe. */
export function clarityDialog(state, w) {
  const cur = state.settings.klarheit?.[w.id]?.stufe;
  return `<h2>Wasserfarbe · ${esc(w.kurzname)}</h2>
    <p class="small muted">Deine Beobachtung vor Ort, gespeichert mit Datum.</p>
    <div class="chips-wrap" role="group" aria-label="Wasserfarbe">${Object.entries(STUFEN).map(([k, v]) => `<button class="chip" data-action="clarity-set" data-stufe="${k}" aria-pressed="${cur === k}">${esc(v)}</button>`).join('')}</div>
    <div class="form-actions" style="margin-top:16px">${cur ? '<button data-action="clarity-clear" class="btn-danger">Löschen</button>' : ''}<button data-action="dialog-close">Fertig</button></div>`;
}
