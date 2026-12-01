// Phase 2: Auswertung von config/rules.json (Schonzeiten, Fangverbote, Fanglimits …).
// Keine Rechtsberatung – die App zeigt nur an, was mit Quelle hinterlegt ist.

/**
 * Liefert die für Gewässer/Art/Datum relevanten Regeln.
 * ymd: 'YYYY-MM-DD'
 * Rückgabe: { sperre: Regel|null (Fang nicht erlaubt), hinweise: Regel[], abgelaufen: Regel[], kuenftig: Regel[] }
 */
export function rulesFor(rulesCfg, waterId, artId, ymd) {
  const out = { sperre: null, sperreGrund: null, hinweise: [], abgelaufen: [], kuenftig: [] };
  for (const r of rulesCfg?.regeln || []) {
    if (r.gewaesser !== waterId) continue;
    if (artId && r.art && r.art !== artId) continue;
    if (r.gueltig_bis && r.gueltig_bis < ymd) { out.abgelaufen.push(r); continue; }
    if (r.gueltig_ab && r.gueltig_ab > ymd) { out.kuenftig.push(r); continue; }
    if (r.typ === 'fangverbot' && !out.sperre) {
      out.sperre = r;
      out.sperreGrund = `Fangverbot: ${r.text}`;
      continue;
    }
    if (r.saison && !inSeason(ymd, r.saison) && !out.sperre) {
      out.sperre = r;
      out.sperreGrund = `Außerhalb der Fangsaison (${fmtMd(r.saison.von)}–${fmtMd(r.saison.bis)}): ${r.text}`;
      continue;
    }
    out.hinweise.push(r);
  }
  return out;
}

/** Alle abgelaufenen Regeln (für globale Warnung). */
export function expiredRules(rulesCfg, ymd) {
  return (rulesCfg?.regeln || []).filter((r) => r.gueltig_bis && r.gueltig_bis < ymd);
}

export function inSeason(ymd, saison) {
  const md = ymd.slice(5);
  if (saison.von <= saison.bis) return md >= saison.von && md <= saison.bis;
  return md >= saison.von || md <= saison.bis; // über Jahreswechsel
}

const fmtMd = (md) => `${md.slice(3)}.${md.slice(0, 2)}.`;
