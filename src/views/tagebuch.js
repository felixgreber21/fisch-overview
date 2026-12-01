// Tagebuch: Fänge, eigene Thermometer-Messungen, Vergleich Modell vs. Messung.
import { esc, de } from '../ui/dom.js';
import { icon } from '../ui/icons.js';
import { fishSvg } from '../ui/fish.js';
import { fmtDateTime, localDate } from '../lib/time.js';

const STUFEN = { klar: 'klar', gruenlich: 'grünlich', braeunlich: 'bräunlich', trueb: 'trüb' };

export function renderTagebuch(state) {
  const sp = state.cfg.species.arten;
  const waters = state.cfg.waters.waters.filter((w) => w.status === 'aktiv');
  const wName = (id) => waters.find((w) => w.id === id)?.kurzname || id;
  const entries = [...state.diary].sort((a, b) => b.zeit - a.zeit);
  let html = `<div class="row-between" style="margin-bottom:12px"><h1 style="margin:0">Tagebuch</h1>
    <button class="btn-primary" data-action="diary-new">${icon('plus', 'i-sm')} Eintrag</button></div>`;

  if (!entries.length) {
    return html + `<div class="card glass empty">${fishSvg('salmonide')}<p>Noch keine Einträge.</p><p class="small">Fänge, Köder und deine eigene Wassertemperatur-Messung – alles nur auf diesem Gerät.</p></div>`;
  }
  html += `<div class="card glass">${entries.map((e) => `<div class="list-item"><div class="grow">
      <strong>${Number(e.anzahl) > 0 ? `${esc(e.anzahl)} × ${esc(sp[e.art]?.name || e.art || 'Fisch')}` : 'kein Fang'}</strong>${e.laenge ? ` <span class="muted">${de(e.laenge)} cm</span>` : ''}
      <div class="lure-meta">${fmtDateTime(e.zeit)} · ${esc(wName(e.gewaesser))}${e.koederName ? ` · ${esc(e.koederName)}` : ''}${e.wasserTemp != null ? ` · ${de(e.wasserTemp)} °C` : ''}${e.farbe ? ` · ${esc(STUFEN[e.farbe])}` : ''}</div>
      ${e.notiz ? `<div class="lure-meta">${esc(e.notiz)}</div>` : ''}</div>
      <button class="icon-btn btn-ghost" data-action="diary-edit" data-id="${esc(e.id)}" aria-label="Eintrag bearbeiten">${icon('edit')}</button>
      <button class="icon-btn btn-ghost btn-danger" data-action="diary-del" data-id="${esc(e.id)}" aria-label="Eintrag löschen">${icon('trash')}</button></div>`).join('')}</div>`;

  // Vergleich Modell vs. Messung – nur wenn es etwas zu vergleichen gibt
  const cmp = entries.filter((e) => e.wasserTemp != null && e.modellWert != null);
  if (cmp.length) {
    const mae = cmp.reduce((s, e) => s + Math.abs(e.wasserTemp - e.modellWert), 0) / cmp.length;
    html += `<div class="card glass"><h2>Schätzung vs. deine Messung</h2>
      <table><thead><tr><th>Datum</th><th class="r">gemessen</th><th class="r">Schätzung</th></tr></thead><tbody>
      ${cmp.slice(0, 10).map((e) => `<tr><td>${fmtDateTime(e.zeit).slice(0, 10)} · ${esc(wName(e.gewaesser))}</td><td class="r num">${de(e.wasserTemp)} °C</td><td class="r num">≈ ${de(e.modellWert)} °C</td></tr>`).join('')}
      </tbody></table><p class="small muted" style="margin-top:6px">Im Mittel ${de(mae)} K daneben (${cmp.length} Messung${cmp.length > 1 ? 'en' : ''})${cmp.length < 5 ? ' – noch zu wenig für eine Aussage' : ''}.</p></div>`;
  }
  return html;
}

function toLocalInput(ms) {
  const d = new Date(ms);
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
}

export function diaryForm(state, e = {}) {
  const sp = state.cfg.species.arten;
  const waters = state.cfg.waters.waters.filter((w) => w.status === 'aktiv');
  const cur = e.gewaesser || state.waterId;
  return `<form id="diary-form" novalidate>
    <h2>${e.id ? 'Eintrag bearbeiten' : 'Neuer Eintrag'}</h2>
    <input type="hidden" name="id" value="${esc(e.id || '')}">
    <div class="two">
      <div class="row"><label for="d-zeit">Datum, Uhrzeit</label><input id="d-zeit" type="datetime-local" name="zeit" required value="${toLocalInput(e.zeit || Date.now())}"></div>
      <div class="row"><label for="d-gew">Gewässer</label><select id="d-gew" name="gewaesser">${waters.map((w) => `<option value="${esc(w.id)}"${w.id === cur ? ' selected' : ''}>${esc(w.kurzname)}</option>`).join('')}</select></div>
    </div>
    <div class="two">
      <div class="row"><label for="d-art">Art</label><select id="d-art" name="art"><option value="">– keine Angabe –</option>${Object.entries(sp).map(([k, a]) => `<option value="${esc(k)}"${k === e.art ? ' selected' : ''}>${esc(a.name)}</option>`).join('')}</select></div>
      <div class="row"><label for="d-anzahl">Anzahl (0 = kein Fang)</label><input id="d-anzahl" type="number" inputmode="numeric" min="0" max="999" name="anzahl" value="${esc(e.anzahl ?? 0)}"></div>
    </div>
    <div class="two">
      <div class="row"><label for="d-laenge">Länge (cm)</label><input id="d-laenge" type="text" inputmode="decimal" pattern="[0-9]+([,.][0-9]+)?" name="laenge" value="${esc(e.laenge == null ? '' : String(e.laenge).replace('.', ','))}"></div>
      <div class="row"><label for="d-koeder">Köder</label><select id="d-koeder" name="koeder"><option value="">–</option>${state.lures.map((l) => `<option value="${esc(l.id)}"${l.id === e.koeder ? ' selected' : ''}>${esc(l.name)}</option>`).join('')}</select></div>
    </div>
    <div class="two">
      <div class="row"><label for="d-wt">Wassertemperatur gemessen (°C)</label><input id="d-wt" type="text" inputmode="decimal" pattern="-?[0-9]+([,.][0-9]+)?" name="wasserTemp" value="${esc(e.wasserTemp == null ? '' : String(e.wasserTemp).replace('.', ','))}"></div>
      <div class="row"><label for="d-farbe">Wasserfarbe</label><select id="d-farbe" name="farbe"><option value="">–</option>${Object.entries(STUFEN).map(([k, v]) => `<option value="${k}"${k === e.farbe ? ' selected' : ''}>${v}</option>`).join('')}</select></div>
    </div>
    <div class="row"><label for="d-notiz">Notiz</label><textarea id="d-notiz" name="notiz" maxlength="1000">${esc(e.notiz || '')}</textarea></div>
    <p class="small muted" id="diary-err" role="alert"></p>
    <div class="form-actions"><button type="submit" class="btn-primary">Speichern</button><button type="button" data-action="dialog-close">Abbrechen</button></div>
  </form>`;
}

/** Liest das Formular; ergänzt bei Schätz-Gewässern den Modellwert des Tages (für den Vergleich). */
export function readDiaryForm(form, state) {
  const fd = new FormData(form);
  const num = (k) => { const v = String(fd.get(k) ?? '').replace(',', '.').trim(); return v === '' ? null : Number(v); };
  const zeit = new Date(String(fd.get('zeit'))).valueOf();
  const gewaesser = String(fd.get('gewaesser'));
  const koeder = String(fd.get('koeder') || '') || null;
  const entry = {
    id: fd.get('id') || undefined,
    zeit, gewaesser,
    art: String(fd.get('art') || '') || null,
    anzahl: num('anzahl') ?? 0,
    laenge: num('laenge'),
    koeder,
    koederName: koeder ? state.lures.find((l) => l.id === koeder)?.name || null : null,
    wasserTemp: num('wasserTemp'),
    farbe: String(fd.get('farbe') || '') || null,
    notiz: String(fd.get('notiz') || '').trim(),
  };
  const errs = [];
  if (!Number.isFinite(zeit)) errs.push('Datum fehlt.');
  if (entry.anzahl < 0 || !Number.isFinite(entry.anzahl)) errs.push('Anzahl ungültig.');
  if (entry.laenge != null && !(entry.laenge > 0 && entry.laenge < 300)) errs.push('Länge ungültig.');
  if (entry.wasserTemp != null && !Number.isFinite(entry.wasserTemp)) errs.push('Wassertemperatur ist keine Zahl.');
  if (entry.wasserTemp != null && (entry.wasserTemp < -1 || entry.wasserTemp > 35)) errs.push('Wassertemperatur muss zwischen −1 und 35 °C liegen.');
  const d = state.data.get(gewaesser);
  if (Number.isFinite(zeit) && d?.waterTemp?.kind === 'geschaetzt') {
    const t = d.waterTemp.tage?.find((x) => x.date === localDate(zeit));
    entry.modellWert = t ? t.wert : null;
  } else {
    const old = entry.id ? state.diary.find((x) => x.id === entry.id) : null;
    entry.modellWert = old?.modellWert ?? null;
  }
  return { entry, errs };
}
