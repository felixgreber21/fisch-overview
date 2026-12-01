// Köder-Empfehlung: bewertet DEINE Köder anhand von config/lure-rules.json.

/** Prüft, ob die Bedingungen einer Regel zutreffen. ctx: { arten:[], klarheit, wassertemp, monat } */
export function ruleApplies(rule, ctx) {
  const w = rule.wenn || {};
  if (w.klarheit && !w.klarheit.includes(ctx.klarheit)) return false;
  if (w.monate && !w.monate.includes(ctx.monat)) return false;
  if (w.arten && !(ctx.arten || []).some((a) => w.arten.includes(a))) return false;
  if (w.wassertemp_max != null && !(ctx.wassertemp != null && ctx.wassertemp <= w.wassertemp_max)) return false;
  if (w.wassertemp_min != null && !(ctx.wassertemp != null && ctx.wassertemp >= w.wassertemp_min)) return false;
  return true;
}

const DIMS = [
  { key: 'farbe', lureKey: 'farbe', label: 'Farbe' },
  { key: 'lauf', lureKey: 'lauf', label: 'Lauftiefe' },
  { key: 'typ', lureKey: 'typ', label: 'Ködertyp' },
];

/**
 * lures: [{id, name, typ, groesse, farbe (Kategorie), farbeText, lauf (Kategorie), zielfische:[], notizen}]
 * cfg: config/lure-rules.json
 * Rückgabe: { top:[{lure, punkte, gruende:[{text, evidenz}]}], fehlend:[{dim, werte, text, evidenz}], regeln:[...] }
 */
export function recommendLures(lures, cfg, ctx, n = 3) {
  const aktive = cfg.regeln.filter((r) => ruleApplies(r, ctx));
  const bewertet = (lures || []).map((lure) => {
    let punkte = 0;
    const gruende = [];
    for (const r of aktive) {
      for (const d of DIMS) {
        const want = r.dann?.[d.key];
        if (!want) continue;
        if (want.includes(lure[d.lureKey])) {
          punkte += r.gewicht;
          gruende.push({ text: `${d.label} passt: ${r.begruendung}`, evidenz: r.evidenz, regel: r.id });
        }
      }
    }
    const eig = (lure.zielfische || []).filter((a) => (ctx.arten || []).includes(a));
    if (eig.length) {
      punkte += cfg.eigene_zuordnung.gewicht;
      gruende.push({ text: cfg.eigene_zuordnung.begruendung, evidenz: cfg.eigene_zuordnung.evidenz, regel: 'eigene' });
    }
    return { lure, punkte: Math.round(punkte * 100) / 100, gruende };
  });
  const top = bewertet
    .filter((b) => b.punkte > 0)
    .sort((a, b) => b.punkte - a.punkte || String(a.lure.name).localeCompare(String(b.lure.name), 'de'))
    .slice(0, n);

  // Was fehlt im Bestand? Je aktiver Regel und Dimension: kein einziger Köder erfüllt sie.
  const fehlend = [];
  const seen = new Set();
  for (const r of aktive) {
    for (const d of DIMS) {
      const want = r.dann?.[d.key];
      if (!want) continue;
      const k = d.key + ':' + want.join('|');
      if (seen.has(k)) continue;
      seen.add(k);
      if (!(lures || []).some((l) => want.includes(l[d.lureKey]))) {
        fehlend.push({ dim: d.label, werte: want, text: r.begruendung, evidenz: r.evidenz });
      }
    }
  }
  const hinweise = aktive.filter((r) => r.dann?.hinweis).map((r) => ({ text: r.dann.hinweis, evidenz: r.evidenz }));
  return { top, fehlend, regeln: aktive, hinweise };
}
