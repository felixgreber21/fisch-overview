// Regelbasierte, transparente Fangchancen (0–100) je Art und Stunde.
// Gewichte, Evidenz und Quellen: config/species.json. Keine Garantie – nur eine Einschätzung.
import { sunTimes, moonIllumination } from './astro.js';
import { localDate, noonOf } from './time.js';
import { rulesFor } from './rules.js';

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const lerp = (x, x0, x1, y0, y1) => (x1 === x0 ? y1 : y0 + ((x - x0) * (y1 - y0)) / (x1 - x0));

/** Temperaturfaktor 0..1 aus Optimumsbereich und Nullpunkten. null, wenn keine belegten Werte. */
export function tempFactor(T, t) {
  if (T == null || !t) return null;
  const [lo, hi] = t.opt;
  if (lo != null && T < lo) {
    if (t.zero_lo == null) return 1; // Kälteseite unbelegt → kein Abzug
    return clamp01(lerp(T, t.zero_lo, lo, 0, 1));
  }
  if (hi != null && T > hi) {
    if (t.zero_hi == null) return 1;
    return clamp01(lerp(T, hi, t.zero_hi, 1, 0));
  }
  return 1;
}

/** Tageszeit-Faktor (Heuristik). */
export function daylightFactor(ms, sun, aktivitaet = 'daemmerung') {
  if (!sun.sunrise || !sun.sunset) return 0.5;
  const win = 90 * 60000;
  const nearRise = Math.abs(ms - sun.sunrise.valueOf()) <= win;
  const nearSet = Math.abs(ms - sun.sunset.valueOf()) <= win;
  if (nearRise || nearSet) return 1;
  const day = ms > sun.sunrise.valueOf() && ms < sun.sunset.valueOf();
  const table = {
    tag: { day: 0.8, night: 0.1 },
    daemmerung: { day: 0.5, night: 0.3 },
    nacht: { day: 0.3, night: 0.8 },
  }[aktivitaet] || { day: 0.5, night: 0.3 };
  return day ? table.day : table.night;
}

/**
 * Luftdruckfaktor (schwach belegt): dp = Druckänderung über 6 h in hPa.
 * Fallend günstig, stabil neutral, steigend ungünstig, Frontdurchgang (≥ 4 hPa/6 h) ungünstig.
 */
export function pressureFactor(dp) {
  if (dp == null || Number.isNaN(dp)) return null;
  if (dp <= -4) return 0.6; // sehr schnell fallend (Front)
  if (dp <= -1) return 1; // fallend
  if (dp < 1) return 0.75; // stabil
  if (dp < 4) return 0.5; // steigend
  return 0.4; // sehr schnell steigend
}
export const pressureWord = (dp) => (dp == null ? '–' : dp <= -4 ? 'stark fallend' : dp <= -1 ? 'fallend' : dp < 1 ? 'stabil' : dp < 4 ? 'steigend' : 'stark steigend');
/** @deprecated alter Name */
export const weatherFactor = pressureFactor;

/** Pegel-/Trübungsfaktor (Heuristik). */
export function levelFactor({ typ, levelTrend24cm, flow, flowMq, flowTrend24pct, klarheit }) {
  const parts = [];
  if (typ === 'Kanal' && flow != null && flowMq) {
    const r = flow / flowMq;
    let f = 0.8;
    if (r > 3) f = 0.3;
    else if (flowTrend24pct != null && flowTrend24pct > 50) f = 0.5;
    else if (flowTrend24pct != null && flowTrend24pct > 10) f = 0.9;
    else if (r < 0.3) f = 0.6;
    parts.push(f);
  } else if (levelTrend24cm != null) {
    const a = Math.abs(levelTrend24cm);
    parts.push(a > 10 ? 0.5 : a > 4 ? 0.7 : 0.85);
  }
  if (klarheit === 'trueb') parts.push(0.6);
  if (!parts.length) return null;
  return Math.min(...parts);
}

/** Mondfaktor (Heuristik): Voll-/Neumond 1, Viertel 0,5. */
export function moonFactor(phase) {
  return 0.5 + 0.5 * Math.abs(Math.cos(2 * Math.PI * phase));
}

/**
 * Wassertemperatur für einen Tag aus den Gewässerdaten.
 * Rückgabe { wert, art: 'gemessen'|'geschaetzt'|null }
 */
export function waterTempFor(data, ymd, todayYmd = null) {
  const wt = data?.waterTemp;
  if (!wt) return { wert: null, art: null };
  if (wt.kind === 'gemessen' && wt.value != null) {
    // Für Prognosetage: heutigen Messwert fortschreiben – das ist eine Annahme, keine Messung
    if (todayYmd && ymd > todayYmd) return { wert: wt.value, art: 'fortgeschrieben' };
    return { wert: wt.value, art: 'gemessen' };
  }
  if (wt.kind === 'geschaetzt' && Array.isArray(wt.tage)) {
    const t = wt.tage.find((x) => x.date === ymd);
    if (t) return { wert: t.wert, art: 'geschaetzt' };
  }
  return { wert: null, art: null };
}

/** Sicherheitswarnungen, die den ganzen Tag blockieren. */
export function dayBlockers(water, data) {
  const out = [];
  if (data?.ice && data.ice.stufe && data.ice.stufe !== 'unwahrscheinlich') {
    const t = data.ice.text || '';
    out.push({ typ: 'eis', text: /Eis nicht betreten/.test(t) ? t : `Eis nicht betreten! ${t}`.trim() });
  }
  const sat = data?.satellite;
  if (sat?.stufe === 'eis' && sat.time && Date.now() - sat.time < 14 * 86400000 && !out.some((o) => o.typ === 'eis')) {
    out.push({ typ: 'eis', text: `Satellit zeigt Eis oder Schnee auf dem See (Aufnahme ${new Date(sat.time).toLocaleDateString('de-AT')}). Eis nicht betreten.` });
  }
  const g = water.grenzwerte || {};
  const lvl = data?.level?.value;
  if (g.hochwasser_pegel_cm && lvl != null && lvl >= g.hochwasser_pegel_cm) {
    out.push({ typ: 'hochwasser', text: `Hochwasser: Pegel ${lvl} cm ≥ ${g.hochwasser_pegel_cm} cm (${g.hochwasser_quelle}).` });
  }
  const q = data?.flow?.value;
  if (g.hochwasser_abfluss_m3s && q != null && q >= g.hochwasser_abfluss_m3s) {
    out.push({ typ: 'hochwasser', text: `Hochwasser: Abfluss ${q} m³/s ≥ ${g.hochwasser_abfluss_m3s} m³/s (${g.hochwasser_quelle}).` });
  }
  return out;
}

/**
 * Score für einen Tag.
 * ctx: { water, data, species (config/species.json), rules (config/rules.json), klarheit, now }
 */
export function scoreDay(ctx, artId, ymd) {
  const { water, data, species, rules } = ctx;
  const art = species.arten[artId] || (artId === 'allgemein' ? species.allgemein?.fallback : null);
  const F = species.faktoren;
  const res = { art: artId, name: art?.name || artId, ymd, gesperrt: null, warnungen: [], stunden: [], fenster: [], hinweise: [] };
  if (!art || !art.scorebar) { res.gesperrt = 'Für diese Art ist keine Fangchance hinterlegt.'; return res; }

  const r = rulesFor(rules, water.id, artId, ymd);
  if (r.sperre) { res.gesperrt = r.sperreGrund; res.regel = r.sperre; return res; }
  res.hinweise = r.hinweise;

  const blockers = dayBlockers(water, data);
  if (blockers.length) { res.warnungen = blockers; res.gesperrt = blockers.map((b) => b.text).join(' '); return res; }

  const h = data?.weather?.hourly;
  if (!h || !Array.isArray(h.t)) { res.gesperrt = 'Keine Wetterdaten.'; return res; }

  const { lat, lon } = water.koordinaten;
  const sun = sunTimes(new Date(noonOf(ymd)), lat, lon);
  const wt = waterTempFor(data, ymd, ctx.today || localDate(ctx.now ?? Date.now()));
  const tF = tempFactor(wt.wert, art.temperatur);
  const tWeight = tF == null ? 0 : F.temperatur.gewicht * (wt.art === 'gemessen' ? 1 : 0.5);
  const lvlF = levelFactor({
    typ: water.typ,
    levelTrend24cm: data?.level?.trend24 ?? null,
    flow: data?.flow?.value ?? null,
    flowMq: water.grenzwerte?.mittel_abfluss_m3s ?? null,
    flowTrend24pct: data?.flow?.trend24pct ?? null,
    klarheit: ctx.klarheit || data?.clarity?.stufe || null,
  });
  const gewitter = new Set(species.warnungen.gewitter_wmo);

  for (let i = 0; i < h.t.length; i++) {
    const ms = h.t[i] * 1000;
    if (localDate(ms) !== ymd) continue;
    if (gewitter.has(h.code?.[i])) {
      res.stunden.push({ t: ms, score: null, warnung: 'Gewitter – nicht ans Wasser' });
      continue;
    }
    const dp = i >= 6 && h.pressure?.[i] != null && h.pressure?.[i - 6] != null ? h.pressure[i] - h.pressure[i - 6] : null;
    const moon = moonIllumination(new Date(ms));
    const faktoren = [
      { key: 'temperatur', f: tF, w: tWeight, info: wt.wert == null ? 'keine Wassertemperatur' : `${String(wt.wert).replace('.', ',')} °C (${wt.art})` },
      { key: 'tageszeit', f: daylightFactor(ms, sun, art.aktivitaet), w: F.tageszeit.gewicht },
      { key: 'luftdruck', f: pressureFactor(dp), w: F.luftdruck.gewicht, info: dp == null ? null : `${pressureWord(dp)} (${dp > 0 ? '+' : ''}${dp.toFixed(1).replace('.', ',')} hPa in 6 h)` },
      { key: 'pegel', f: lvlF, w: F.pegel.gewicht },
      { key: 'mond', f: moonFactor(moon.phase), w: F.mond.gewicht },
    ].map((x) => ({ ...x, label: F[x.key].label, evidenz: F[x.key].evidenz, w: x.f == null ? 0 : x.w }));
    const wsum = faktoren.reduce((s, x) => s + x.w, 0);
    const score = wsum > 0 ? Math.round((100 * faktoren.reduce((s, x) => s + x.w * x.f, 0)) / wsum) : null;
    res.stunden.push({ t: ms, score, faktoren, ohneTemperatur: tF == null });
  }
  res.ohneTemperatur = tF == null;
  res.temperaturHinweis = tF == null ? (art.temperatur_hinweis || (wt.wert == null ? 'Keine Wassertemperatur verfügbar.' : '')) : null;
  res.fenster = bestWindows(res.stunden, ctx.now);
  return res;
}

/**
 * Allgemeine Fangchance je Stunde: Mittel der besten `top_n` Arten (ohne gesperrte Arten).
 * arten: Liste der Art-IDs des Gewässers; leer → Profil „Fische allgemein“.
 */
export function generalDay(ctx, arten, ymd) {
  const n = ctx.species.allgemein?.top_n ?? 3;
  const ids = arten.length ? arten : ['allgemein'];
  const per = ids.map((a) => scoreDay(ctx, a, ymd));
  const offen = per.filter((r) => !r.gesperrt);
  const res = { name: 'Fangchance allgemein', ymd, gesperrt: null, warnungen: [], stunden: [], fenster: [], hinweise: [], arten: ids, gesperrteArten: per.filter((r) => r.gesperrt).map((r) => ({ name: r.name, grund: r.gesperrt })) };
  if (!offen.length) {
    const blocked = per.find((r) => r.warnungen?.length) || per[0];
    res.gesperrt = blocked?.gesperrt || 'Kein Score.';
    res.warnungen = blocked?.warnungen || [];
    return res;
  }
  const len = offen[0].stunden.length;
  for (let i = 0; i < len; i++) {
    const t = offen[0].stunden[i].t;
    const warn = offen.find((r) => r.stunden[i]?.score == null && r.stunden[i]?.warnung)?.stunden[i].warnung;
    const ranked = offen.map((r) => ({ name: r.name, h: r.stunden[i] })).filter((x) => x.h?.score != null).sort((a, b) => b.h.score - a.h.score);
    if (!ranked.length) { res.stunden.push({ t, score: null, warnung: warn || 'kein Wert' }); continue; }
    const top = ranked.slice(0, n);
    res.stunden.push({
      t,
      score: Math.round(top.reduce((s, x) => s + x.h.score, 0) / top.length),
      top: top.map((x) => ({ name: x.name, score: x.h.score })),
      faktoren: top[0].h.faktoren,
      ohneTemperatur: top.every((x) => x.h.ohneTemperatur),
    });
  }
  res.fenster = bestWindows(res.stunden, ctx.now);
  res.hinweise = offen.flatMap((r) => r.hinweise);
  return res;
}

/** Beste Zeitfenster (2–3 h, nicht überlappend, max. 3), optional nur ab `now`. */
export function bestWindows(stunden, now = null, n = 3) {
  const cands = [];
  for (let L = 2; L <= 3; L++) {
    for (let i = 0; i + L <= stunden.length; i++) {
      const sl = stunden.slice(i, i + L);
      if (sl.some((s) => s.score == null)) continue;
      if (now != null && sl[L - 1].t < now) continue;
      const avg = sl.reduce((s, x) => s + x.score, 0) / L;
      cands.push({ von: sl[0].t, bis: sl[L - 1].t + 3600000, score: Math.round(avg), i, L });
    }
  }
  cands.sort((a, b) => b.score - a.score || b.L - a.L);
  const picked = [];
  for (const c of cands) {
    if (picked.length >= n) break;
    if (picked.some((p) => c.i < p.i + p.L && p.i < c.i + c.L)) continue;
    picked.push(c);
  }
  return picked.sort((a, b) => a.von - b.von).map(({ von, bis, score }) => ({ von, bis, score }));
}

/** Wörtliche Einordnung ohne Garantie-Sprache. */
export function scoreWord(s) {
  if (s == null) return '–';
  if (s >= 75) return 'eher günstig';
  if (s >= 55) return 'mittel';
  if (s >= 35) return 'eher ungünstig';
  return 'ungünstig';
}
