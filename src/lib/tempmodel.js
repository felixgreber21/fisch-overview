// Grobe Wassertemperatur-Schätzung aus der Lufttemperatur-Historie.
// Nur für Gewässer OHNE Messdaten. Methode und Parameter: config/temp-model.json, docs/MODELLE.md.
import { localDate } from './time.js';

/** Tagesmittel aus Stundenwerten. times: ms[], temps: number[] → [{date, mean, n}] */
export function dailyMeans(times, temps) {
  const by = new Map();
  for (let i = 0; i < times.length; i++) {
    const v = temps[i];
    if (v == null || Number.isNaN(v)) continue;
    const d = localDate(times[i]);
    const e = by.get(d) || { sum: 0, n: 0 };
    e.sum += v; e.n += 1;
    by.set(d, e);
  }
  return [...by.entries()]
    .filter(([, e]) => e.n >= 18) // nur fast vollständige Tage
    .map(([date, e]) => ({ date, mean: e.sum / e.n, n: e.n }))
    .sort((a, b) => (a.date < b.date ? -1 : 1));
}

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

/**
 * Schätzt die Oberflächentemperatur je Tag.
 * daily: [{date:'YYYY-MM-DD', mean}] chronologisch (Vergangenheit + Prognose)
 * model: Inhalt von config/temp-model.json
 * Rückgabe: { ok, grund?, tage: [{date, wert, lo, hi, ewma}], eis: {stufe, frostsumme, ewma, text} (für den letzten Nicht-Prognose-Tag) }
 */
export function estimateWaterTemp(daily, model, todayYmd) {
  const p = model.parameter;
  if (!Array.isArray(daily) || daily.length === 0) return { ok: false, grund: 'Keine Lufttemperatur-Daten' };
  const past = daily.filter((d) => d.date <= todayYmd);
  if (past.length < p.vorlauf_tage_min) {
    return { ok: false, grund: `Zu wenig Vorlauf (${past.length} von mindestens ${p.vorlauf_tage_min} Tagen)` };
  }
  const alpha = 1 - Math.exp(-1 / p.tau_tage);
  let ewma = daily[0].mean;
  const tage = [];
  for (const d of daily) {
    ewma = ewma + alpha * (d.mean - ewma);
    const monat = Number(d.date.slice(5, 7));
    const auf = p.aufschlag_c[String(monat)] ?? 0;
    const wert = clamp(ewma + auf, p.min_c, p.max_c);
    const spanne = monat >= 6 && monat <= 9 ? p.spanne_c.sommer : p.spanne_c.sonst;
    tage.push({
      date: d.date,
      wert: round1(wert),
      lo: round1(clamp(wert - spanne, p.min_c, p.max_c)),
      hi: round1(clamp(wert + spanne, p.min_c, p.max_c)),
      ewma: round1(ewma),
      prognose: d.date > todayYmd,
    });
  }
  const heute = [...tage].reverse().find((t) => !t.prognose) || tage[tage.length - 1];
  const eis = iceRisk(past, heute.ewma, model.eis);
  return { ok: true, tage, heute, eis };
}

/** Eis-Heuristik: Frost-Gradtage der letzten 30 Tage + EWMA. */
export function iceRisk(pastDaily, ewma, cfg) {
  const last30 = pastDaily.slice(-30);
  const frostsumme = round1(last30.reduce((s, d) => s + (d.mean < 0 ? -d.mean : 0), 0));
  let stufe = 'unwahrscheinlich';
  if (frostsumme >= cfg.frostsumme_wahrscheinlich_kd && ewma <= cfg.ewma_wahrscheinlich_c) stufe = 'wahrscheinlich';
  else if (ewma <= cfg.ewma_moeglich_c || frostsumme >= cfg.frostsumme_moeglich_kd) stufe = 'moeglich';
  const text = {
    wahrscheinlich: `Eisbedeckung wahrscheinlich (Frostsumme 30 Tage ${fmt(frostsumme)} K·d, Luft-Mittel ${fmt(ewma)} °C). Eis nicht betreten.`,
    moeglich: `Eis möglich (Frostsumme 30 Tage ${fmt(frostsumme)} K·d, Luft-Mittel ${fmt(ewma)} °C). Eis nicht betreten.`,
    unwahrscheinlich: 'Kein Hinweis auf Eis aus der Lufttemperatur.',
  }[stufe];
  return { stufe, frostsumme, ewma, text, evidenz: cfg.evidenz };
}

function round1(v) { return Math.round(v * 10) / 10; }
function fmt(v) { return String(round1(v)).replace('.', ','); }
