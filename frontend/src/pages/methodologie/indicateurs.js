import { fmt, dec, pct } from "../../format";

const somme = (rows, f) => rows.reduce((s, r) => s + (Number(f(r)) || 0), 0);
const champ = (k) => (r) => r[k];

function mediane(valeurs) {
  const v = valeurs.map(Number).filter(Number.isFinite).sort((a, b) => a - b);
  const m = Math.floor(v.length / 2);
  return v.length % 2 ? v[m] : (v[m - 1] + v[m]) / 2;
}

const GEO = "Géoportail national";
const CENSUS = "RGPH-5, WorldPop";
const CALC = "Calcul de l'équipe";
const PRISE = "2021/2022";

/* code, nom, valeur calculée à partir des données, année, statut, source, limite */
export function indicateurs({ summary, cantons, zones, optimisation, recommandations, benchmark }) {
  const nat = summary.national;
  const nl = summary.new_layers;
  const poids = summary.score_priorite.poids.map((p) => `${p.libelle} ${dec(p.poids_pct, 0)} %`).join(", ");
  const findex = (benchmark.findex?.comparison || []).find((c) => c.iso === "TGO") || {};
  const findex2011 = (benchmark.findex?.togo_series || [])[0];
  const tgo = (benchmark.comparison || []).find((c) => c.iso === "TGO") || {};
  const duncan = summary.inequality.duncan;
  const n = (k) => somme(cantons, champ(k));
  const sites = recommandations.filter((r) => r.type === "site_mm");
  const isolee = [...zones].sort((a, b) => b.population - a.population)[0];
  const peuple = summary.top_cantons[0];
  const quintile = summary.quintiles_densite[summary.quintiles_densite.length - 1];
  const niveaux = (l) => fmt(cantons.filter((c) => c.niveau_priorite === l).length);
  const datacenters = [...new Set(cantons.filter((c) => c.n_datacenters > 0).map((c) => c.prefecture))].join(", ");
  const six = (summary.agences_anciennete?.jours_ouverture || []).find((j) => j.jours === 6);
  const horizon = summary.scenarios.map((s) => fmt(s.population_2030)).join(" / ");

  return [
    ["F01", "Population totale", `${fmt(nat.population)} hab.`, "2022", "Mesure", "RGPH-5", "Répartition au canton estimée avec WorldPop 2020."],
    ["F02", "Superficie et densité", `${fmt(nat.area_km2)} km² · ${dec(nat.densite_hab_km2)} hab./km²`, "2022", "Mesure", CENSUS, "Superficie calculée sur les limites des cantons."],
    ["F03", "Cantons les plus peuplés et densité", `${peuple.canton} : ${fmt(peuple.population)} hab. ; ${fmt(quintile.pop)} hab. dans le cinquième le plus dense`, "2022", "Estimation", CENSUS, "Population de canton estimée."],
    ["F04", "Liens densité–couverture et population–points (corrélation)", `${dec(summary.correlations.densite_couverture, 2)} et ${dec(summary.correlations.population_mm, 2)}`, PRISE, "Estimation", CALC, "Corrélation de rang : elle ne prouve pas une cause."],
    ["F05", "Agences télécom", `${fmt(nat.n_agences)} (Togocom ${fmt(n("n_agences_togocom"))}, Moov ${fmt(n("n_agences_moov"))})`, PRISE, "Mesure", GEO, "Couche CANAL+ vide."],
    ["F06", "Points mobile money par opérateur", `${fmt(nat.n_mobile_money)} points, ${pct((nat.n_mm_multi / nat.n_mobile_money) * 100)} acceptant Togocom et Moov`, PRISE, "Mesure", GEO, `Opérateur non précisé pour ${fmt(nat.n_mm_nsp)} points.`],
    ["F07", "Datacenters", `${fmt(nat.n_datacenters)}, préfecture ${datacenters}`, PRISE, "Mesure", GEO, "Capacité des sites non publiée."],
    ["F08", "Habitants par agence et par point", `${fmt(nat.habitants_par_agence)} hab./agence · ${fmt(nat.habitants_par_mm)} hab./point · ${dec(nat.agents_par_1000, 2)} points pour 1 000 hab.`, PRISE, "Mesure", CALC, "Moyenne nationale, sans la demande locale."],
    ["F09", "Ancienneté et jours d'ouverture des agences", `${fmt(somme(summary.agences_anciennete?.par_annee || [], champ("n")))} années connues ; ${fmt(six?.n)} agences ouvertes 6 jours sur 7`, PRISE, "Mesure", GEO, "Champs non renseignés pour une partie des agences."],
    ["F10", "Cantons sans agence, sans point ou à un seul opérateur", `${fmt(nat.cantons_sans_agence)} sans agence · ${fmt(nat.cantons_sans_mm)} sans point · ${fmt(nat.cantons_mono_operateur)} à un seul opérateur`, PRISE, "Mesure", GEO, "Points hors limites rattachés au canton le plus proche."],
    ["F11", "Couverture du réseau mobile (20 km)", pct(nat.couverture_mobile_ponderee_pct), PRISE, "Mesure", GEO, "Surestime probablement l'usage ; des 0 % sont douteux."],
    ["F12", "Habitants à 1 km ou 5 km d'un point ou d'une agence", `${pct(nat.couverture_mm_1km_pct)} à 1 km d'un point · ${pct(nat.couverture_mm_5km_pct)} à 5 km · ${pct(nat.couverture_agence_5km_pct)} à 5 km d'une agence`, PRISE, "Estimation", `${GEO}, WorldPop`, "Distance à vol d'oiseau."],
    ["F13", "Habitants près d'un service numérique", pct(nat.couverture_combinee_pct), PRISE, "Estimation", `${GEO}, WorldPop`, "Rayons choisis : agence 15 km, datacenter 25 km, point 3 km."],
    ["F14", "Zones blanches", `${fmt(nat.n_zones_blanches)} cantons · ${fmt(nat.pop_zones_blanches)} hab., dont ${fmt(nat.zones_blanches_a_verifier_n)} cantons à 0 % à vérifier (${fmt(nat.zones_blanches_a_verifier_pop)} hab.)`, PRISE, "Estimation", GEO, `Seuils : réseau sous 50 % et au moins 10 000 hab. ${fmt(nat.petits_cantons_peu_couverts_n)} petits cantons peu couverts (${fmt(nat.petits_cantons_peu_couverts_pop)} hab.) sont comptés à part.`],
    ["F15", "Canton le plus peuplé en zone blanche", isolee ? `${isolee.canton} : ${fmt(isolee.population)} hab.` : "—", PRISE, "Estimation", GEO, "Dépend des seuils de F14."],
    ["F16", "Écoles en zone blanche et enseignement supérieur", `${fmt(nat.ecoles_zone_blanche)} écoles en zone blanche · ${fmt(nat.n_superieur)} établissements supérieurs`, PRISE, "Mesure", GEO, "Zone blanche définie par F14."],
    ["F17", "Parts par opérateur", `Togocom seul ${pct((nat.n_mm_togocom / nat.n_mobile_money) * 100)} · Moov seul ${pct((nat.n_mm_moov / nat.n_mobile_money) * 100)}`, PRISE, "Mesure", GEO, "Nombre de points, pas volume de transactions."],
    ["F18", "Banques, microfinances, poste et distributeurs", `${fmt(nat.n_banques)} banques · ${fmt(nat.n_microfinance)} microfinances · ${fmt(nat.n_postes)} bureaux de poste · ${fmt(nat.n_distributeurs)} distributeurs de billets`, PRISE, "Mesure", GEO, "Présence d'un site, pas son activité."],
    ["F19", "Marchés sans point mobile money à 1 km", `${fmt(nat.marches_sans_mm)} sur ${fmt(nat.n_marches)}`, PRISE, "Mesure", GEO, "Distance à vol d'oiseau."],
    ["F20", "Inclusion financière", `Compte ${pct(findex.compte_total)} · mobile money ${pct(findex.compte_mobile)}${findex2011 ? ` ; compte en ${findex2011.year} : ${pct(findex2011.compte_total)}` : ""}`, "2024", "Mesure", "Global Findex", "Enquête nationale, sans détail territorial."],
    ["F21", "Distance à la route", `${dec(mediane(cantons.map(champ("distance_route_km"))), 2)} km (canton médian)`, PRISE, "Mesure", GEO, "À vol d'oiseau, sans l'état des routes."],
    ["F22", "Concentration des points mobile money (indice de Gini)", `${dec(nat.gini_mm, 3)} sur 1 · les 10 % de cantons les mieux dotés : ${pct(nat.top10_part_pct)} des points`, PRISE, "Mesure", CALC, "Ignore la population des cantons."],
    ["F23", "Écart entre population et points (Duncan) et poids du Grand Lomé", `Préfectures : ${dec(duncan.agents_prefectures, 3)} (points), ${dec(duncan.agences_prefectures, 3)} (agences) ; Grand Lomé : ${pct(duncan.part_agents_grand_lome_pct)} des points pour ${pct(duncan.part_population_grand_lome_pct)} des habitants`, PRISE, "Estimation", CALC, "Dépend de l'échelle choisie."],
    ["F24", "Cantons sous la moyenne de points mobile money", `${fmt(cantons.filter((c) => c.ecart_service_mobile > 0).length)} cantons sous la moyenne de ${dec(nat.agents_par_1000, 2)} point pour 1 000 hab.`, PRISE, "Estimation", CALC, "La moyenne nationale sert de cible."],
    ["F25", "Indice d'accès numérique", `${dec(nat.indice_acces)} sur 100 en moyenne`, PRISE, "Estimation", CALC, "Classement relatif entre cantons."],
    ["F26", "Score de priorité", `${dec(nat.score_priorite)} en moyenne · ${dec(Math.max(...cantons.map(champ("score_priorite"))))} au maximum`, PRISE, "Estimation", CALC, `Poids choisis par l'équipe : ${poids}.`],
    ["F27", "Niveau de priorité", `Haute ${niveaux("Haute")} · Moyenne ${niveaux("Moyenne")} · Faible ${niveaux("Faible")} cantons`, PRISE, "Estimation", CALC, "Trois tiers selon le score, pour les cantons et, à part, pour les préfectures."],
    ["F28", "Points et agences à ajouter", `${fmt(n("missing_agents"))} points · ${fmt(somme(summary.prefectures, champ("missing_agences")))} agences`, PRISE, "Estimation", CALC, "Points calculés par canton, agences par préfecture."],
    ["F29", "Meilleurs emplacements pour de nouveaux points", `${fmt(optimisation.k)} points : +${fmt(optimisation.population_supplementaire)} hab., de ${pct(optimisation.couverture_actuelle_pct)} à ${pct(optimisation.couverture_finale_pct)}`, PRISE, "Estimation", CALC, "Emplacements choisis parmi les marchés seulement."],
    ["F30", "Habitants rapprochés, sans double compte", `+${fmt(somme(sites, champ("impact_incremental")))} hab. pour les ${fmt(sites.length)} points listés`, PRISE, "Estimation", CALC, "Calculé pour les nouveaux points seulement."],
    ["F31", "Zone blanche en 2030, trois scénarios", `${horizon} hab.`, "2026–2030", "Scénario", CALC, "Rythmes, budgets et nombres de sites supposés."],
    ["F32", "Alertes « un seul opérateur »", `${fmt(nat.nb_alertes_parite)} alerte`, PRISE, "Estimation", CALC, "Un seul opérateur, des habitants loin d'un service, score d'au moins 25."],
    ["F33", "Liste des actions recommandées", `${fmt(recommandations.length)} actions`, PRISE, "Estimation", CALC, "Propositions à discuter avec les acteurs locaux."],
    ["F34", "Comparaison avec les pays voisins", `Internautes ${pct(tgo.internet_users_pct)} · mobiles ${dec(tgo.mobile_subs_p100)} · haut débit ${dec(tgo.broadband_p100, 2)} abonnements pour 100 hab.`, "2024", "Mesure", "Banque mondiale", "Abonnements, pas personnes."],
    ["F35", "Câbles fibre et cuivre", `${fmt(nl.F35.fibre_enterree_km + nl.F35.fibre_aerien_km)} km de fibre · ${fmt(nl.F35.adsl_cuivre_km)} km de cuivre · ${fmt(nl.F35.cantons_fibre)} cantons avec fibre`, PRISE, "Mesure", GEO, "Longueur posée, pas capacité ni abonnés."],
    ["F36", "Écoles et connectivité", `${fmt(nl.F36.n_ecoles)} écoles ; connectivité non publiée`, PRISE, "Mesure", GEO, "Indicateurs de connexion vides."],
    ["F37", "Habitants à 5 km de la Poste, de la CEET (électricité), de la TdE (eau)", `${pct(nat.habitants_lt5km_poste_pct)} · ${pct(nat.habitants_lt5km_ceet_pct)} · ${pct(nat.habitants_lt5km_tde_pct)}`, PRISE, "Mesure", GEO, "Distance à une agence, pas raccordement."],
    ["F38", "Services financiers à plus de 10 km", `${pct(nat.part_habitants_gt10km_financier_pct)} des habitants · ${fmt(nl.F38.n_assurances)} assurances`, PRISE, "Estimation", `${GEO}, WorldPop`, `Part ramenée au recensement, limitée à 100 % dans ${fmt(nat.cantons_gt10km_plafonnes_n)} cantons.`],
    ["F39", "Établissements de santé", fmt(nl.F39.n_formations_sanitaires), PRISE, "Mesure", GEO, "Équipement non publié."],
    ["F40", "Indice des services publics", `${dec(nl.F40.indice_moyen)} sur 100 · ${fmt(nl.F40.cantons_sans_service_proximite)} cantons sous 50 % partout`, PRISE, "Estimation", CALC, "Moyenne simple de trois parts."],
  ];
}
