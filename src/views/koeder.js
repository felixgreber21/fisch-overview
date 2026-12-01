// Köder: eigene Köder verwalten + ausführliche Empfehlung für das gewählte Gewässer.
import { esc } from '../ui/dom.js';
import { icon } from '../ui/icons.js';
import { fishSvg } from '../ui/fish.js';
import { lureBlock, speciesFor, activeWater } from './lage.js';
import { scoreDay } from '../lib/score.js';
import { localDate } from '../lib/time.js';

export function renderKoeder(state) {
  const lr = state.cfg['lure-rules'];
  const sp = state.cfg.species.arten;
  const { w } = activeWater(state);
  const d = w && state.data.get(w.id);
  let html = `<div class="row-between" style="margin-bottom:12px"><h1 style="margin:0">Köder</h1>
    <button class="btn-primary" data-action="lure-new">${icon('plus', 'i-sm')} Neu</button></div>`;

  if (w && d && state.lures.length) {
    const { alle } = speciesFor(state, w);
    const artId = alle.includes(state.art[w.id]) ? state.art[w.id] : alle[0];
    if (artId) {
      const res = scoreDay({ water: w, data: d, species: state.cfg.species, rules: state.cfg.rules, now: Date.now() }, artId, localDate(Date.now()));
      html += `<p class="small muted">Empfehlung für ${esc(w.kurzname)} · Gewässer und Art wählst du auf der Startseite.</p>`;
      html += lureBlock(state, w, d, artId, res, false);
    }
  }

  if (!state.lures.length) {
    return html + `<div class="card glass empty">${fishSvg('hecht')}<p>Noch keine Köder.<br>Leg deine an – die App schlägt dann passende vor.</p></div>`;
  }
  const sorted = [...state.lures].sort((a, b) => a.name.localeCompare(b.name, 'de'));
  html += `<div class="card glass"><h2>Mein Bestand (${state.lures.length})</h2>${sorted.map((l) => `<div class="list-item"><div class="grow">
      <strong>${esc(l.name)}</strong><div class="lure-meta">${esc(l.typ || '–')}${l.groesse ? ' · ' + esc(l.groesse) : ''} · ${esc(lr.farb_kategorien[l.farbe]?.split(' / ')[0] || '')}${l.farbeText ? ` (${esc(l.farbeText)})` : ''} · ${esc(lr.lauf_kategorien[l.lauf]?.split(' (')[0] || '')}</div>
      ${l.zielfische?.length ? `<div class="lure-meta">${l.zielfische.map((a) => esc(sp[a]?.name || a)).join(', ')}</div>` : ''}</div>
      <button class="icon-btn btn-ghost" data-action="lure-edit" data-id="${esc(l.id)}" aria-label="${esc(l.name)} bearbeiten">${icon('edit')}</button>
      <button class="icon-btn btn-ghost btn-danger" data-action="lure-del" data-id="${esc(l.id)}" aria-label="${esc(l.name)} löschen">${icon('trash')}</button></div>`).join('')}</div>`;
  return html;
}

export function lureForm(state, lure = {}) {
  const lr = state.cfg['lure-rules'];
  const sp = state.cfg.species.arten;
  const opt = (obj, cur) => Object.entries(obj).map(([k, v]) => `<option value="${esc(k)}"${k === cur ? ' selected' : ''}>${esc(v)}</option>`).join('');
  const scorebar = Object.entries(sp).filter(([, a]) => a.scorebar);
  return `<form id="lure-form" novalidate>
    <h2>${lure.id ? 'Köder bearbeiten' : 'Neuer Köder'}</h2>
    <input type="hidden" name="id" value="${esc(lure.id || '')}">
    <div class="row"><label for="l-name">Name</label><input id="l-name" name="name" required maxlength="80" value="${esc(lure.name || '')}" autocomplete="off"></div>
    <div class="two">
      <div class="row"><label for="l-typ">Typ</label><select id="l-typ" name="typ">${lr.typen.map((t) => `<option${t === lure.typ ? ' selected' : ''}>${esc(t)}</option>`).join('')}</select></div>
      <div class="row"><label for="l-groesse">Größe</label><input id="l-groesse" name="groesse" maxlength="30" placeholder="7 cm / 12 g" value="${esc(lure.groesse || '')}"></div>
    </div>
    <div class="two">
      <div class="row"><label for="l-farbe">Farbe</label><select id="l-farbe" name="farbe">${opt(lr.farb_kategorien, lure.farbe)}</select></div>
      <div class="row"><label for="l-lauf">Lauftiefe</label><select id="l-lauf" name="lauf">${opt(lr.lauf_kategorien, lure.lauf)}</select></div>
    </div>
    <div class="row"><label for="l-farbetext">Farbname (optional)</label><input id="l-farbetext" name="farbeText" maxlength="40" placeholder="z. B. Firetiger" value="${esc(lure.farbeText || '')}"></div>
    <details${lure.zielfische?.length ? ' open' : ''}><summary>Zielfische</summary>${scorebar.map(([k, a]) => `<label class="check"><input type="checkbox" name="zielfische" value="${esc(k)}"${lure.zielfische?.includes(k) ? ' checked' : ''}> ${esc(a.name)}</label>`).join('')}</details>
    <div class="row" style="margin-top:8px"><label for="l-notizen">Notizen</label><textarea id="l-notizen" name="notizen" maxlength="500">${esc(lure.notizen || '')}</textarea></div>
    <p class="small" id="lure-err" role="alert" style="color:var(--warn)"></p>
    <div class="form-actions"><button type="submit" class="btn-primary">Speichern</button><button type="button" data-action="dialog-close">Abbrechen</button></div>
  </form>`;
}

export function readLureForm(form) {
  const fd = new FormData(form);
  return {
    id: fd.get('id') || undefined,
    name: String(fd.get('name') || '').trim(),
    typ: fd.get('typ'),
    groesse: String(fd.get('groesse') || '').trim(),
    farbe: fd.get('farbe'),
    farbeText: String(fd.get('farbeText') || '').trim(),
    lauf: fd.get('lauf'),
    zielfische: fd.getAll('zielfische'),
    notizen: String(fd.get('notizen') || '').trim(),
  };
}
