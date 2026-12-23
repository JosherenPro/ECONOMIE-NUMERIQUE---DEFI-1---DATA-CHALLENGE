export function filterCantons(cantons, filters) {
  return cantons.filter((c) => {
    if (filters.region && c.region !== filters.region) return false;
    if (filters.prefecture && c.prefecture !== filters.prefecture) return false;
    return true;
  });
}

function giniAndTop10(values) {
  const v = values.map((x) => Number(x) || 0).sort((a, b) => a - b);
  const n = v.length;
  const total = v.reduce((s, x) => s + x, 0);
  if (!n || !total) return { gini: 0, top10: 0 };
  let cumPrev = 0;
  let area = 0;
  for (let i = 0; i < n; i++) {
    const cumCur = cumPrev + v[i] / total;
    area += (1 / n) * (cumCur + cumPrev);
    cumPrev = cumCur;
  }
  const gini = Math.max(0, 1 - area);
  const k10 = Math.max(1, Math.round(n * 0.1));
  const topSum = v.slice(-k10).reduce((s, x) => s + x, 0);
  return { gini, top10: (topSum / total) * 100 };
}

export function aggCantons(rows) {
  const pop = rows.reduce((s, r) => s + (Number(r.population) || 0), 0);
  const cov = pop
    ? rows.reduce((s, r) => s + (Number(r.couverture_combinee_pct) || 0) * (Number(r.population) || 0), 0) / pop
    : 0;
  const covMobile = pop
    ? rows.reduce((s, r) => s + (Number(r.couverture_mobile_pct) || 0) * (Number(r.population) || 0), 0) / pop
    : 0;
  const sum = (k) => rows.reduce((s, r) => s + (Number(r[k]) || 0), 0);
  const popDe = (liste) => liste.reduce((s, r) => s + (Number(r.population) || 0), 0);
  const zb = rows.filter((r) => r.zone_blanche);
  const aVerifier = rows.filter((r) => r.zone_blanche_a_verifier);
  const petits = rows.filter((r) => r.petit_canton_peu_couvert);
  const nNonCouverte = rows.reduce((s, r) => s + (Number(r.population_non_couverte) || 0), 0);
  const { gini, top10 } = giniAndTop10(rows.map((r) => r.n_mobile_money));
  return {
    n: rows.length,
    population: pop,
    couverture_combinee: cov,
    couverture_mobile: covMobile,
    n_mm: sum("n_mobile_money"),
    n_agences: sum("n_agences"),
    n_datacenters: sum("n_datacenters"),
    n_ecoles: sum("n_ecoles"),
    n_sante: sum("n_sante"),
    n_banques: sum("n_banques"),
    n_microfinance: sum("n_microfinance"),
    n_postes: sum("n_postes"),
    n_marches: sum("n_marches"),
    population_non_couverte: nNonCouverte,
    zones_blanches: zb.length,
    pop_zones_blanches: popDe(zb),
    population_sans_reseau: sum("population_sans_reseau"),
    zones_blanches_a_verifier_n: aVerifier.length,
    zones_blanches_a_verifier_pop: popDe(aVerifier),
    petits_cantons_peu_couverts_n: petits.length,
    petits_cantons_peu_couverts_pop: popDe(petits),
    cantons_gt10km_plafonnes_n: rows.filter((r) => r.gt10km_financier_plafonne).length,
    cantons_sans_agence: rows.filter((r) => !r.n_agences).length,
    cantons_sans_mm: rows.filter((r) => !r.n_mobile_money).length,
    cantons_fibre: rows.filter((r) => (Number(r.fibre_enterree_m) || 0) + (Number(r.fibre_aerien_m) || 0) > 0).length,
    mono_operateur: rows.filter((r) => r.mono_operateur).length,
    alertes_parite: rows.filter((r) => r.alerte_parite).length,
    agents_pour_1000: pop ? (sum("n_mobile_money") * 1000) / pop : 0,
    mm_pour_10k: pop ? (sum("n_mobile_money") * 10000) / pop : 0,
    agences_pour_100k: pop ? (sum("n_agences") * 100000) / pop : 0,
    fibre_km: (sum("fibre_enterree_m") + sum("fibre_aerien_m")) / 1000,
    adsl_km: sum("adsl_cuivre_m") / 1000,
    part_gt10km_financier: pop ? (sum("habitants_gt10km_financier_cale") / pop) * 100 : 0,
    habitants_gt10km_financier: sum("habitants_gt10km_financier_cale"),
    gini_mm: gini,
    top10_part_pct: top10,
  };
}

export function trier(rows, { key, dir }) {
  return [...rows].sort((a, b) => {
    const va = a[key];
    const vb = b[key];
    if (typeof va === "number" && typeof vb === "number") return (va - vb) * dir;
    return String(va ?? "").localeCompare(String(vb ?? ""), "fr") * dir;
  });
}

export function uniq(arr) {
  return [...new Set(arr)].filter(Boolean).sort((a, b) => a.localeCompare(b, "fr"));
}
