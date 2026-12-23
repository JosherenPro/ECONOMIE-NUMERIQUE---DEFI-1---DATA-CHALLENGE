// Génère Dictionnaire_KPI_Defi1.pdf à la racine du dépôt.
// Les valeurs viennent de l'API du site et de la page Méthodologie (indicateurs.js).
// Usage : node docs/dictionnaire_kpi/generer.mjs   (API : http://127.0.0.1:8010 ou variable API)
import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const racine = fileURLToPath(new URL("../../", import.meta.url));
const require = createRequire(join(racine, "frontend/package.json"));
const esbuild = require("esbuild");
const API = process.env.API || "http://127.0.0.1:8010";
const CHROME = process.env.CHROME || "google-chrome";
const SORTIE = join(racine, "Dictionnaire_KPI_Defi1.pdf");

const lire = async (chemin) => {
  const r = await fetch(API + chemin);
  if (!r.ok) throw new Error(`${chemin} : ${r.status}`);
  return r.json();
};

const dossier = mkdtempSync(join(tmpdir(), "kpi-"));
const bundle = join(dossier, "front.mjs");
await esbuild.build({
  stdin: {
    contents: `export * from "./frontend/src/format.js";
export { indicateurs } from "./frontend/src/pages/methodologie/indicateurs.js";`,
    resolveDir: racine,
  },
  bundle: true,
  format: "esm",
  outfile: bundle,
});
const { indicateurs, fmt, dec, pct } = await import(pathToFileURL(bundle));

const [summary, cantons, zones, optimisation, recos, benchmark] = await Promise.all(
  ["/api/summary", "/api/cantons", "/api/zones-blanches", "/api/optimisation", "/api/recommandations", "/api/benchmark"].map(lire),
);
const data = {
  summary, cantons: cantons.cantons, zones: zones.zones,
  optimisation, recommandations: recos.recommandations, benchmark,
};
const lignes = new Map(indicateurs(data).map((l) => [l[0], l]));

const nat = summary.national;
const nl = summary.new_layers;
const r = summary.meta.coverage_radii_km;
const sc = summary.scenarios;
const tgo = benchmark.comparison.find((c) => c.iso === "TGO");
const findex = benchmark.findex.comparison.find((c) => c.iso === "TGO");
const rang = (cle) => [...benchmark.comparison].sort((a, b) => b[cle] - a[cle]).findIndex((c) => c.iso === "TGO") + 1;
const nbNiveau = (n) => data.cantons.filter((c) => c.niveau_priorite === n).length;
const nbReco = (t) => data.recommandations.filter((x) => x.type === t).length;
const NATIONALES = ["datacenter", "genre", "donnees", "education", "fibre"];
const zbRegion = data.zones.reduce((m, z) => ({ ...m, [z.region]: (m[z.region] || 0) + 1 }), {});
const zbParRegion = Object.entries(zbRegion).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${v}`).join(", ");

const score = summary.score_priorite;
const q = summary.quality;
const nom = (z) => `${z.canton} (${z.prefecture})`;
const somme = (rows, k) => rows.reduce((s, x) => s + (Number(x[k]) || 0), 0);
const essai = (n) => score.sensibilite.find((s) => s.nom === n);
const ancienne = essai("Sans le réseau mobile (ancienne formule)");
const sansMm = essai("Sans le retard en mobile money");
const autres = score.sensibilite.filter((s) => s !== ancienne).map((s) => s.top20_communs);
const partMm = score.poids.find((p) => p.cle === "ecart_mm");
const signe = (v) => `${v > 0 ? "+" : "−"}${dec(Math.abs(v))} %`;
const nuls = data.cantons.filter((c) => c.couverture_mobile_pct === 0);
const prefsNulles = summary.prefectures.map((p) => p.prefecture)
  .filter((p) => data.cantons.every((c) => c.prefecture !== p || c.couverture_mobile_pct === 0));
const isolee = [...data.zones].sort((a, b) => b.population - a.population)[0];
// Population WorldPop non recalée : sert à comparer avec l'énoncé et à mesurer l'effet du recalage.
const popWp = somme(data.cantons, "population_worldpop");
const partWp = (k) => dec(data.cantons.reduce((s, c) => s + c[k] * c.population_worldpop, 0) / popWp, 2);
const zbWp = data.cantons.filter((c) => c.couverture_mobile_pct < 50 && c.population_worldpop >= 10000);
const entrees = data.zones.filter((z) => !zbWp.some((c) => c.canton_id === z.canton_id));
const sorties = zbWp.filter((c) => !c.zone_blanche);

const METHODO = "Méthodologie";

// [code, titre, phrase après la valeur, sens, calcul, où le voir, limite supplémentaire]
const FICHES = {
  F01: ["Population totale", "",
    "Sert de dénominateur à presque tous les taux et de poids aux moyennes.",
    "D3 répartit les habitants sur une grille de 100 m ; chaque préfecture est ensuite recalée sur le total du recensement (D2). L'arrondi restant va au canton le plus peuplé.",
    `Vue d'ensemble (« Population ») et ${METHODO}.`,
    `Avant recalage, D3 s'écarte de D2 de plus de ${fmt(q.Q2.seuil_pct)} % dans ${fmt(q.Q2.alertes.length)} préfectures : ${q.Q2.alertes.map((e) => `${e.prefecture} ${signe(e.ecart_pct)}`).join(", ")}. La répartition entre cantons y est moins sûre que le total.`],
  F02: ["Superficie et densité", "",
    "Dit combien d'habitants un même équipement peut atteindre.",
    "Superficie : polygones des cantons (D1, D4) mesurés en projection UTM 31N (EPSG:32631). Densité : population / superficie.",
    `Carte interactive (fiche canton) et ${METHODO}.`, ""],
  F03: ["Cantons les plus peuplés et densité", "",
    "Repère où se concentrent les habitants à servir.",
    `Classement des cantons par population ; puis les cantons sont coupés en cinq groupes de taille égale selon la densité, et l'on additionne les habitants du groupe le plus dense.`,
    `${METHODO}.`, ""],
  F04: ["Liens densité–couverture et population–points", "",
    "Montre si les équipements suivent les habitants. Les deux liens sont positifs ; celui avec le nombre de points est le plus fort.",
    "Corrélation de rang de Spearman sur les 396 cantons : densité et couverture du réseau (première valeur), population et nombre de points mobile money (seconde).",
    `${METHODO}.`, ""],

  F05: ["Agences télécom", "",
    "Réseau commercial des opérateurs : c'est là que se traitent cartes SIM, litiges et réclamations.",
    "Comptage des agences de D1, classées par opérateur d'après la catégorie d'activité.",
    "Opérateurs & mobile money et Carte interactive.", ""],
  F07: ["Datacenters", "",
    "Montre où sont les centres de données connus : ils sont tous dans la même préfecture.",
    "Comptage de la couche datacenters de D1, puis préfecture du canton qui les contient.",
    `Recommandations et ${METHODO}.`, "Le comptage ne dit rien du risque de panne ni des secours prévus."],
  F08: ["Habitants par agence et par point", "",
    "Un point mobile money est bien plus proche des habitants qu'une agence.",
    "Population nationale / nombre d'agences ; population / nombre de points ; points × 1 000 / population.",
    `Préfectures (habitants par point) et ${METHODO}.`, ""],
  F09: ["Ancienneté et jours d'ouverture des agences", "",
    "Indique le rythme d'installation des agences et leur disponibilité dans la semaine.",
    "Année lue dans la date de création (seules les années à quatre chiffres comptent) ; jours d'ouverture comptés dans la liste des jours déclarés.",
    "Opérateurs & mobile money.",
    "L'ancienneté ne porte que sur les agences dont l'année est renseignée."],
  F10: ["Cantons sans agence, sans point ou à un seul opérateur", "",
    "Liste les cantons où le service manque ou où le choix est absent.",
    "Comptage par canton. « Un seul opérateur » : tous les points identifiés sont « Togocom seul » ou tous « Moov seul », sans aucun point acceptant les deux.",
    "Cantons & zones blanches (sans agence, sans point) ; Opérateurs & mobile money (un seul opérateur).", ""],

  F11: ["Couverture du réseau mobile", "des habitants.",
    "C'est la couverture radio annoncée par le Géoportail : peut-on capter un réseau mobile ? Elle sert à repérer les zones blanches.",
    `Indicateur officiel par canton (mesure à 20 km), moyenne pondérée par la population. Une valeur officielle absente serait comptée comme 0. Sans pondération, la moyenne des cantons est de ${pct(somme(data.cantons, "couverture_mobile_pct") / data.cantons.length)}. Habitants sans réseau : population × (1 − couverture), soit ${fmt(nat.population_sans_reseau)} habitants.`,
    "Vue d'ensemble (indicateurs clés et carte « Réseau mobile »), Régions et Préfectures.",
    `${fmt(nuls.length)} cantons (${fmt(somme(nuls, "population"))} hab.) sont à 0 %, dont ${fmt(nuls.filter((c) => c.n_mobile_money > 0).length)} ont pourtant des points mobile money. Dans les préfectures ${prefsNulles.join(" et ")}, tous les cantons sont à 0 %.`],
  F12: ["Habitants proches d'un point ou d'une agence", "",
    "Mesure l'accès à pied ou en deux-roues : 1 km se fait à pied en 12 à 15 minutes, 5 km en une heure ou plus.",
    "Part des habitants des cellules de la grille D3 situées à moins de 1 km ou 5 km d'un point mobile money, ou 5 km d'une agence.",
    `Recommandations (1 km) et ${METHODO}.`, ""],
  F13: ["Habitants près d'un service numérique", "des habitants.",
    "Un service numérique est accessible à proximité. Ce n'est pas une couverture du territoire ni du réseau mobile.",
    `Une cellule de la grille compte si elle est à moins de ${r.agence} km d'une agence, ${r.datacenter} km d'un datacenter ou ${r.agent_mobile_money} km d'un point mobile money.`,
    "Vue d'ensemble, Régions, Préfectures, Cantons et Carte interactive.",
    "Les rayons sont choisis par l'équipe. Ce n'est pas la couverture du réseau mobile (F11) : les deux chiffres ne mesurent pas la même chose."],
  F14: ["Zones blanches", `Par région : ${zbParRegion}.`,
    "Cantons à la fois peu couverts et assez peuplés. C'est la première priorité du tableau de bord.",
    `Canton dont la couverture officielle (F11) est sous 50 % et la population d'au moins 10 000 habitants. Les zones blanches à 0 % sont dites « à vérifier » : ce zéro peut être réel ou venir d'une donnée non renseignée. Les autres (${fmt(data.zones.length - nat.zones_blanches_a_verifier_n)} cantons, ${fmt(nat.pop_zones_blanches - nat.zones_blanches_a_verifier_pop)} hab.) sont couvertes en partie. Un « petit canton peu couvert » est sous 50 % avec moins de 10 000 habitants.`,
    "Vue d'ensemble, Cantons & zones blanches, Recommandations (liste des cantons).",
    `Les deux seuils sont des choix. Le recalage sur le recensement compte aussi : ${fmt(entrees.length)} cantons passent le seuil de 10 000 habitants grâce à lui (${entrees.map(nom).join(", ")}) et ${fmt(sorties.length)} repassent dessous (${sorties.map(nom).join(", ")}).`],
  F15: ["Canton le plus peuplé en zone blanche", "",
    "Premier candidat à une vérification de terrain.",
    "Zone blanche (F14) dont la population est la plus grande.",
    `Recommandations (tableau des zones blanches) et ${METHODO}.`,
    `Sa couverture officielle est de ${pct(isolee.couverture_mobile_pct)}, mais ${pct(isolee.couverture_combinee_pct)} de ses habitants sont près d'un service (F13) : à vérifier sur place.`],
  F16: ["Écoles en zone blanche et enseignement supérieur", "",
    "Écoles dont la connexion par le réseau mobile est la plus incertaine.",
    "Nombre d'écoles primaires de D1 dans les cantons en zone blanche ; comptage des établissements supérieurs.",
    "Infrastructures & proximité (Écoles) et Recommandations.", ""],
  F21: ["Distance à la route", "",
    "Donne une idée de la difficulté d'accès pour installer ou entretenir un équipement.",
    "Distance entre un point représentatif de chaque canton et la route la plus proche ; on affiche la médiane des cantons.",
    "Carte interactive (fiche canton) et Cantons & zones blanches (tableau).", ""],

  F06: ["Points mobile money par opérateur", "",
    "Le réseau de retrait et de dépôt est très majoritairement partagé entre les deux opérateurs.",
    `Comptage des points de D1 selon le champ opérateur : Togocom, Moov, les deux, ou non précisé. Chaque point compte une fois : ajouter les points partagés aux deux opérateurs donnerait ${fmt(nat.n_mm_togocom + nat.n_mm_moov + 2 * nat.n_mm_multi)} points au lieu de ${fmt(nat.n_mobile_money)}.`,
    "Opérateurs & mobile money et Vue d'ensemble.", ""],
  F17: ["Parts par opérateur", "",
    "Indique la place des points réservés à un seul opérateur.",
    "Points « Togocom seul » ou « Moov seul » / nombre total de points.",
    "Opérateurs & mobile money.", ""],
  F18: ["Banques, microfinances, poste et distributeurs", "",
    "Offre financière classique, en complément du mobile money.",
    `Comptage des couches correspondantes de D1. ${fmt(data.cantons.filter((c) => !c.n_distributeurs).length)} cantons n'ont aucun distributeur ; ${fmt(data.cantons.filter((c) => c.n_mobile_money > 0 && !(c.n_banques + c.n_microfinance + c.n_postes)).length)} ont des points mobile money mais ni banque, ni microfinance, ni poste.`,
    "Infrastructures & proximité (Services financiers) et Carte interactive.", ""],
  F19: ["Marchés sans point mobile money à 1 km", "marchés.",
    "Un marché sans point proche oblige à transporter des espèces.",
    "Pour chaque marché (centre de l'emprise), recherche d'un point mobile money à moins de 1 km.",
    "Recommandations.", ""],
  F20: ["Inclusion financière", "des adultes.",
    "Mesure l'usage réel, que la présence de points ne suffit pas à montrer.",
    "Lecture directe de l'enquête Global Findex (D6) pour le Togo : part des adultes ayant un compte, puis un compte mobile money.",
    "Comparaison avec les voisins.",
    `Femmes : ${pct(findex.compte_femmes)} ont un compte, contre ${pct(findex.compte_hommes)} des hommes.`],
  F22: ["Concentration des points mobile money", "",
    "Plus l'indice est proche de 1, plus les points sont regroupés dans quelques cantons.",
    "Indice de Gini (courbe de Lorenz) sur le nombre de points par canton ; part des points détenue par les 10 % de cantons les mieux dotés.",
    "Opérateurs & mobile money (courbe de Lorenz).",
    "Un canton urbain et un canton peu peuplé comptent pareil."],
  F23: ["Écart entre population et points (Duncan)", "",
    "Part des points qu'il faudrait déplacer pour suivre exactement la répartition des habitants.",
    "0,5 × Σ |part de la population − part des points (ou des agences)| sur les préfectures. Grand Lomé : préfectures Golfe et Agoè-Nyivé.",
    `${METHODO}.`, ""],
  F24: ["Cantons sous la moyenne de points mobile money", "",
    "Cantons qui ont moins de points par habitant que le pays dans son ensemble.",
    "Écart = max(0, points pour 1 000 hab. au niveau national − celui du canton) ; on compte les cantons où il est positif.",
    `${METHODO} ; l'écart entre aussi dans le score (F26).`, ""],

  F25: ["Indice d'accès numérique", "",
    "Résume l'accès d'un canton par rapport aux autres : 100 est le mieux classé.",
    "Moyenne des rangs centiles de quatre critères : couverture du réseau, points pour 10 000 hab., agences pour 100 000 hab. et proximité d'une route. Valeur nationale : moyenne simple des cantons.",
    "Vue d'ensemble, Régions et Carte interactive.",
    "Un bon rang ne garantit pas un bon niveau absolu."],
  F26: ["Score de priorité", "",
    "Classe les cantons à traiter en premier : plus le score est haut, plus le besoin est fort.",
    `Somme de quatre critères, chacun divisé par sa plus forte valeur parmi les cantons puis multiplié par son poids (tableau). Sans réseau : population × (1 − F11). Loin d'un service : population × (1 − F13). Densité : ces habitants loin d'un service par km². Retard : écart F24. Préfectures et régions : moyenne simple de leurs cantons.`,
    `Vue d'ensemble, Régions, Préfectures, Cantons et Carte interactive ; poids et essais dans ${METHODO}.`,
    `Les poids sont choisis par l'équipe et ne disent pas l'effet réel : le retard en points mobile money pèse ${fmt(partMm.poids_pct)} % mais apporte ${pct(partMm.contribution_moyenne_pct)} du score moyen. La tête du classement est assez stable : ${fmt(Math.min(...autres))} à ${fmt(Math.max(...autres))} des 20 premiers cantons restent les mêmes dans ${fmt(autres.length)} essais, ${fmt(ancienne.top20_communs)} avec l'ancienne formule. L'ordre complet l'est moins : sans le critère mobile money, la corrélation tombe à ${dec(sansMm.spearman, 2)}.`],
  F27: ["Niveau de priorité", "",
    "Rend le score lisible sur les cartes et les tableaux.",
    "Haute : score au moins égal au 67ᵉ centile ; Faible : sous le 33ᵉ ; Moyenne entre les deux. Les cantons sont comparés entre eux. Les 39 préfectures aussi, avec leurs propres seuils. Les régions n'ont pas de niveau : cinq moyennes ne suffisent pas pour les classer.",
    "Préfectures, Cantons et Carte interactive.",
    `Niveau relatif : il y aura toujours environ un tiers de cantons en priorité haute (${fmt(nbNiveau("Haute"))} aujourd'hui). ${fmt(data.zones.filter((z) => z.niveau_priorite === "Haute").length)} des ${fmt(data.zones.length)} zones blanches y sont, aucune n'est en priorité faible.`],
  F28: ["Points et agences à ajouter", "",
    "Volume nécessaire pour amener chaque territoire à la moyenne nationale d'habitants par point ou par agence.",
    "Points : pour chaque canton, population / habitants par point national (arrondi au-dessus) − points existants, si positif. Agences : même calcul par préfecture, avec au moins une agence.",
    "Recommandations et Carte interactive (points par canton).",
    "La moyenne nationale n'est pas une norme de service."],
  F29: ["Meilleurs emplacements pour de nouveaux points", "des habitants à moins de 1 km d'un point.",
    "Indique où de nouveaux points rapprocheraient le plus d'habitants.",
    "Algorithme glouton : parmi les marchés, on choisit à chaque étape celui qui couvre à moins de 1 km le plus d'habitants encore non couverts.",
    "Recommandations (courbe et liste des sites).",
    "Le gain ralentit vite : les marchés ne suffisent pas à atteindre les habitants isolés."],
  F30: ["Habitants rapprochés, sans double compte", "",
    "Gain réel des sites listés : un habitant n'est compté qu'une fois.",
    "Somme des gains successifs de l'algorithme F29 pour les sites affichés.",
    "Recommandations (tableau des actions).", ""],
  F31: ["Zone blanche en 2030, trois scénarios", "(tendanciel / accéléré / ambitieux).",
    "Illustre l'effet d'un effort plus ou moins fort. Ce ne sont pas des prévisions.",
    `Population en zone blanche de départ × facteur^(année − 2026), avec un facteur annuel de ${sc.map((s) => dec(s.facteur_annuel, 2)).join(" / ")}. Rythmes, budgets (${sc.map((s) => fmt(s.investissement_musd)).join(" / ")} M$), sites (${sc.map((s) => fmt(s.nouveaux_sites)).join(" / ")}) et cibles de couverture (${sc.map((s) => fmt(s.couverture_cible_pct)).join(" / ")} %) sont des hypothèses de l'équipe, sans source.`,
    "Vue d'ensemble et Recommandations.",
    "Aucun calcul ne relie les budgets à la baisse : ces scénarios ne permettent pas de choisir un investissement."],
  F32: ["Alertes « un seul opérateur »", `Canton concerné : ${data.cantons.filter((c) => c.alerte_parite).map(nom).join(", ") || "aucun"}.`,
    "Signale les cantons prioritaires où les habitants n'ont pas le choix de l'opérateur.",
    "Canton à un seul opérateur (F10), avec des habitants loin d'un service et un score d'au moins 25.",
    `${METHODO} ; la règle est rappelée dans Opérateurs & mobile money.`,
    `Les autres cantons à un seul opérateur (${fmt(nat.cantons_mono_operateur - nat.nb_alertes_parite)}) ont un score plus bas ; cela ne veut pas dire que la concurrence y est suffisante.`],
  F33: ["Liste des actions recommandées", `${fmt(nbReco("zone_blanche"))} zones blanches, ${fmt(nbReco("site_mm"))} nouveaux points, ${fmt(nbReco("cible_mm"))} préfectures à renforcer, ${fmt(nbReco("parite"))} canton à un seul opérateur, ${fmt(NATIONALES.reduce((s, t) => s + nbReco(t), 0))} actions nationales.`,
    "Traduit les indicateurs en décisions à discuter. Chaque action a un indicateur de suivi annuel.",
    "Les zones blanches (F14) viennent en premier, de la plus grande à la plus petite selon les habitants sans réseau. Suivent les nouveaux points (F29), les points manquants par préfecture (F28), les alertes (F32) et les actions nationales : datacenter, écart femmes-hommes, données manquantes, écoles, fibre.",
    "Recommandations.", ""],

  F34: ["Comparaison avec les pays voisins",
    `Rang du Togo parmi six pays : ${rang("internet_users_pct")}ᵉ pour les internautes, ${rang("mobile_subs_p100")}ᵉ pour le mobile, ${rang("broadband_p100")}ᵉ pour le haut débit.`,
    "Situe le Togo face au Bénin, au Burkina Faso, à la Côte d'Ivoire, au Ghana et au Sénégal.",
    "Dernière valeur disponible jusqu'en 2024 des codes IT.NET.USER.ZS, IT.CEL.SETS.P2 et IT.NET.BBND.P2 (D5).",
    "Comparaison avec les voisins.",
    "L'année de la dernière valeur peut différer d'un pays à l'autre."],
  F35: ["Câbles fibre et cuivre", `Fibre enterrée : ${fmt(nl.F35.fibre_enterree_km)} km ; aérienne : ${fmt(nl.F35.fibre_aerien_km)} km.`,
    "La fibre est la base du haut débit ; elle n'atteint qu'une partie des cantons.",
    "Somme des longueurs par canton publiées par le Géoportail.",
    "Infrastructures & proximité (Câbles fibre et cuivre).", ""],
  F36: ["Écoles et connectivité", "",
    "Les écoles sont des relais possibles, mais on ne sait pas lesquelles sont connectées.",
    "Comptage des écoles de D1.",
    "Infrastructures & proximité (Écoles).", ""],
  F37: ["Proximité de la Poste, de l'électricité et de l'eau", "des habitants.",
    "Services de base qui conditionnent l'usage du numérique.",
    "Part officielle des habitants à moins de 5 km, par canton, pondérée par la population.",
    "Infrastructures & proximité (Poste, électricité, eau).", ""],
  F38: ["Services financiers à plus de 10 km", `Soit ${fmt(nl.F38.habitants_gt10km_financier)} habitants à plus de 10 km d'un service financier.`,
    "Habitants très éloignés de toute offre financière physique.",
    "Par canton : habitants à plus de 10 km (effectif officiel, D1) / population WorldPop (D3), au plus 100 %. Cette part est ensuite appliquée à la population recalée sur le recensement.",
    "Vue d'ensemble, Préfectures (Comparer) et Infrastructures & proximité (Services financiers).",
    `L'effectif officiel n'est pas recalé sur le recensement. Dans ces ${fmt(nat.cantons_gt10km_plafonnes_n)} cantons il dépasse même la population WorldPop : le résultat est donc une estimation.`],
  F39: ["Établissements de santé", "établissements.",
    "Lieux où le paiement et l'information numériques peuvent servir.",
    "Comptage de la couche des établissements de santé de D1.",
    "Infrastructures & proximité (Santé) et Carte interactive.", ""],
  F40: ["Indice des services publics", "",
    "Résume la proximité des services publics : 100 quand tous les habitants sont à moins de 5 km des trois.",
    "Par canton, moyenne des trois parts de F37 ; valeur nationale : moyenne simple des cantons. « Sous 50 % partout » : les trois parts sont sous 50 %.",
    "Infrastructures & proximité (Indice des services publics).",
    "Moyenne simple des cantons, non pondérée par la population."],
};

const SECTIONS = [
  ["3. Population et territoire", ["F01", "F02", "F03", "F04"]],
  ["4. Agences et centres de données", ["F05", "F07", "F08", "F09", "F10"]],
  ["5. Couverture et zones blanches", ["F11", "F12", "F13", "F14", "F15", "F16", "F21"]],
  ["6. Mobile money et inclusion financière", ["F06", "F17", "F18", "F19", "F20", "F22", "F23", "F24"]],
  ["7. Priorités et recommandations", ["F25", "F26", "F27", "F28", "F29", "F30", "F31", "F32", "F33"]],
  ["8. Pays voisins et autres réseaux", ["F34", "F35", "F36", "F37", "F38", "F39", "F40"]],
];

// Fiches dont la limite de la page Méthodologie ne ferait que répéter le calcul.
const LIMITE_PROPRE = new Set(["F13", "F14", "F26", "F27", "F31", "F32"]);

const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const codes = (s) => esc(s).replace(/\b(IT\.[A-Z0-9.]+[A-Z0-9]|EPSG:\d+)/g, "<code>$1</code>");

// Tableaux ajoutés sous une fiche.
const COMPLEMENTS = {
  F26: () => table(["Critère du score", "Poids choisi", "Part réelle dans le score moyen"],
    score.poids.map((p) => [p.libelle, `${fmt(p.poids_pct)} %`, pct(p.contribution_moyenne_pct)]))
    + table(["Essai avec d'autres poids (même ordre de critères)", "Poids (%)", "Corrélation de rang", "Communs dans les 20 premiers"],
      score.sensibilite.map((s) => [s.nom, score.poids.map((p) => fmt(s.poids[p.cle])).join(" / "), dec(s.spearman, 3), fmt(s.top20_communs)])),
};

function fiche(code) {
  const [, , valeur, annee, statut, source, limite] = lignes.get(code);
  const [titre, suite, sens, calcul, ou, plus] = FICHES[code];
  return `<article>
<h3>${code}. ${esc(titre)}</h3>
<div class="val"><b>${esc(valeur)}</b> ${esc(suite)}<div class="meta">${esc(statut)} · ${esc(source)} · ${esc(annee)}</div></div>
<ul>
<li><b>Sens</b> : ${esc(sens)}</li>
<li><b>Calcul</b> : ${codes(calcul)}</li>
<li><b>Où le voir</b> : ${esc(ou)}</li>
<li><b>Limite</b> : ${esc([LIMITE_PROPRE.has(code) ? "" : limite, plus].filter(Boolean).join(" "))}</li>
</ul>${COMPLEMENTS[code] ? COMPLEMENTS[code]() : ""}</article>`;
}

const table = (entetes, rows, classe = "") =>
  `<table class="${classe}"><thead><tr>${entetes.map((e) => `<th>${e}</th>`).join("")}</tr></thead><tbody>${rows
    .map((row) => `<tr>${row.map((c) => `<td>${esc(c)}</td>`).join("")}</tr>`).join("")}</tbody></table>`;

const essentiel = [
  ["Zones blanches", `${fmt(nat.n_zones_blanches)} cantons, ${fmt(nat.pop_zones_blanches)} habitants, dont ${fmt(nat.zones_blanches_a_verifier_n)} cantons à 0 % à vérifier (${fmt(nat.zones_blanches_a_verifier_pop)} habitants)`, "F14, F15"],
  ["Petits cantons peu couverts", `${fmt(nat.petits_cantons_peu_couverts_n)} cantons, ${fmt(nat.petits_cantons_peu_couverts_pop)} habitants, comptés à part`, "F14"],
  ["Couverture du réseau mobile", `${pct(nat.couverture_mobile_ponderee_pct)} des habitants ; ${fmt(nat.population_sans_reseau)} habitants sans réseau (estimation)`, "F11"],
  ["Population", `${fmt(nat.population)} habitants, ${dec(nat.densite_hab_km2)} hab./km²`, "F01, F02"],
  ["Près d'un service numérique", `${pct(nat.couverture_combinee_pct)} des habitants (proximité estimée, pas une couverture)`, "F13"],
  ["Mobile money", `${fmt(nat.n_mobile_money)} points, soit un pour ${fmt(nat.habitants_par_mm)} habitants`, "F06, F08"],
  ["Concentration", `les 10 % de cantons les mieux dotés ont ${pct(nat.top10_part_pct)} des points`, "F22"],
  ["Agences", `${fmt(nat.n_agences)} agences ; ${fmt(nat.cantons_sans_agence)} cantons n'en ont aucune`, "F05, F10"],
  ["Compte financier", `${pct(findex.compte_total)} des adultes, ${pct(findex.compte_mobile)} avec mobile money (2024)`, "F20"],
  ["Pays voisins", `${pct(tgo.internet_users_pct)} d'internautes au Togo`, "F34"],
  ["Action", `${fmt(data.recommandations.length)} actions proposées, les zones blanches en premier`, "F14, F28, F29, F33"],
];

const sources = [
  ["D1", "Infrastructures et indicateurs par canton", "Géoportail national (api.geodata.gouv.tg)", "PRISE 2021/2022"],
  ["D2", "Population par préfecture", "INSEED, RGPH-5", "2022"],
  ["D3", "Population sur grille de 100 m", "WorldPop (constrained, UN adjusted)", "2020"],
  ["D4", "Limites administratives", "OCHA HDX, COD-AB v02", "Non précisée"],
  ["D5", "Indicateurs par pays", "Banque mondiale, WDI", "2000–2024"],
  ["D6", "Comptes et paiements des adultes", "Banque mondiale, Global Findex", "2011–2024"],
];
const usages = [
  ["D1", "Cantons, agences, points, écoles, santé, réseaux filaires", "CC-BY 4.0"],
  ["D2", "Calage de la population", "Non précisée dans le projet"],
  ["D3", "Répartition des habitants et calculs de distance", "CC-BY 4.0"],
  ["D4", "Préfectures et régions", "Non précisée dans le projet"],
  ["D5", "Comparaison régionale (F34)", "CC-BY 4.0"],
  ["D6", "Inclusion financière (F20)", "Non précisée dans le projet"],
];

const recommandations = [
  [`Vérifier sur le terrain, puis couvrir les ${fmt(nbReco("zone_blanche"))} zones blanches`, "F11, F14, F15, F26", "4. Couverture et zones blanches", "zone_blanche"],
  [`Ouvrir un point mobile money sur ${fmt(nbReco("site_mm"))} marchés`, "F19, F29, F30", "2. Mobile money et population", "site_mm"],
  [`Renforcer les préfectures en manque de points (${fmt(nbReco("cible_mm"))})`, "F24, F28", "2 et 3. Densité", "cible_mm"],
  ["Implanter un second opérateur dans les cantons signalés", "F10, F32", "2. Mobile money", "parite"],
  ["Étudier un datacenter hors du Grand Lomé", "F07, F23", "1. Agences et datacenters", "datacenter"],
  ["Réduire l'écart entre femmes et hommes pour le compte mobile money", "F20", "2. Mobile money et population", "genre"],
  ["Publier les données manquantes (CANAL+, santé, connectivité)", "F05, F36, F39", "1. Cartographie", "donnees"],
  ["Raccorder les écoles en zone blanche et publier leur connectivité", "F16, F36", "4. Zones blanches", "education"],
  ["Étendre la fibre aux chefs-lieux de préfecture hors Maritime", "F35", "3. Infrastructures et densité", "fibre"],
].filter(([, , , type]) => nbReco(type))
  .map(([action, kpi, objectif, type]) => [action, kpi, objectif, data.recommandations.find((x) => x.type === type).indicateur_suivi]);

const colonnes = [
  ["couverture_mobile_pct", "Couverture du réseau mobile, en % (F11)"],
  ["population_sans_reseau", "Habitants sans réseau mobile (F11)"],
  ["couverture_combinee_pct", "Habitants près d'un service numérique, en % (F13)"],
  ["population_non_couverte", "Habitants loin d'un service numérique (F13)"],
  ["zone_blanche, zone_blanche_a_verifier", "Zone blanche ; zone blanche à 0 % (F14)"],
  ["petit_canton_peu_couvert", "Petit canton peu couvert (F14)"],
  ["score_priorite, niveau_priorite", "Score et niveau de priorité (F26, F27)"],
  ["ecart_service_mobile, missing_agents", "Manque de points pour 1 000 hab. (F24) ; points à ajouter (F28)"],
  ["mono_operateur, alerte_parite", "Un seul opérateur (F10) ; alerte (F32)"],
  ["population_worldpop, facteur_calage", "Population avant recalage ; facteur appliqué (F01)"],
  ["part_habitants_gt10km_financier_pct, gt10km_financier_plafonne", "Part à plus de 10 km d'un service financier ; part plafonnée (F38)"],
];

const statut = (c) => (c.statut === "OK" ? "Réussi" : c.statut === "ALERTE" ? "Alerte" : "Échec");
const controles = [
  ["Q1. Totaux", statut(q.Q1), "Population, points mobile money et agences comparés aux totaux des sources."],
  ["Q2. Population", statut(q.Q2), `Écart entre WorldPop et le recensement, avant recalage. Alerte au-delà de ${fmt(q.Q2.seuil_pct)} % : ${q.Q2.alertes.map((e) => e.prefecture).join(", ") || "aucune préfecture"}.`],
  ["Q3. Rattachement", statut(q.Q3), `${fmt(q.Q3.cantons_rattaches)} cantons sur ${fmt(q.Q3.total)} ont une préfecture. ${q.Q3.detail}`],
  ["Q4. Données vides", statut(q.Q4), `${q.Q4.detail} CANAL+, équipement des écoles et des centres de santé.`],
];

const html = `<!doctype html><html lang="fr"><head><meta charset="utf-8"><title>Dictionnaire des KPI, Défi 1</title>
<style>
@page { size: A4; margin: 16mm 15mm 18mm;
  @bottom-left { content: "Atlas du numérique Togo · Dictionnaire des KPI"; font: 7.5pt Arial; color: #777; }
  @bottom-right { content: counter(page) " / " counter(pages); font: 7.5pt Arial; color: #777; } }
* { box-sizing: border-box; }
body { font: 9.4pt/1.45 Arial, "Liberation Sans", sans-serif; color: #1c2321; margin: 0; }
h1 { font-size: 23pt; color: #0b4a3b; margin: 0 0 4pt; }
.sous { color: #555; border-bottom: 1.4pt solid #1c2321; padding-bottom: 8pt; }
h2 { font-size: 13.5pt; color: #0b4a3b; border-bottom: 1.2pt solid #1c2321; padding-bottom: 3pt; margin: 18pt 0 9pt; break-after: avoid; }
h3 { font-size: 10.5pt; margin: 11pt 0 5pt; break-after: avoid; }
.sommaire { columns: 2; font-weight: bold; }
.sommaire a { display: block; color: #0d6b55; text-decoration: none; margin-bottom: 5pt; }
table { width: 100%; border-collapse: collapse; font-size: 8.4pt; margin-bottom: 9pt; }
th { background: #e3eeea; text-align: left; }
th, td { padding: 4pt 5pt; border-bottom: .6pt solid #ccd5d1; vertical-align: top; }
tr { break-inside: avoid; }
article, .bloc { break-inside: avoid; }
.val { background: #f1f5f4; border-left: 2.4pt solid #0b4a3b; padding: 5pt 8pt; }
.meta { font-size: 7.8pt; color: #5b6b66; margin-top: 1pt; }
ul { margin: 5pt 0 0; padding-left: 14pt; }
li { margin-bottom: 2.5pt; }
code { background: #eef1f0; font-size: 8.4pt; padding: 0 2pt; }
.note { background: #fdf5e2; border-left: 2.4pt solid #c98a00; padding: 6pt 8pt; }
</style></head><body>
<h1>Dictionnaire des KPI</h1>
<div class="sous">Atlas du numérique Togo · Défi 1, économie numérique · ${new Date().toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" })}</div>

<h2>Sommaire</h2>
<nav class="sommaire">${["1. L'essentiel", "2. Les données", ...SECTIONS.map((s) => s[0]), "9. Des KPI aux recommandations", "10. Vérification"]
  .map((t) => `<a href="#s${parseInt(t, 10)}">${t}</a>`).join("")}</nav>
<p>Ce document explique les ${lignes.size} indicateurs du tableau de bord « Atlas du numérique Togo » : ce que chaque chiffre dit, comment il est calculé, d'où il vient et ce qu'il ne permet pas de conclure.</p>

<h2 id="s1">1. L'essentiel</h2>
${table(["Sujet", "Chiffre", "Fiche"], essentiel)}
<h3>Comment lire une fiche</h3>
<p>Chaque fiche commence par la valeur affichée, son statut, sa source et son année, puis donne :</p>
<ul><li><b>Sens</b> : ce que le chiffre apprend.</li><li><b>Calcul</b> : la méthode, avec les données (D1 à D6).</li>
<li><b>Où le voir</b> : la page du tableau de bord.</li><li><b>Limite</b> : ce qu'il ne faut pas en conclure.</li></ul>
<p>Les codes F01 à F40 sont ceux de la page Méthodologie ; les fiches sont regroupées par thème, les numéros ne se suivent donc pas toujours.</p>
<p><b>Statuts</b> : <b>Mesure</b> = lue ou comptée dans une source ; <b>Estimation</b> = calculée avec un modèle ou une hypothèse ; <b>Scénario</b> = projection supposée.</p>

<h2 id="s2">2. Les données</h2>
${table(["Réf", "Jeu", "Source", "Période"], sources)}
${table(["Réf", "Sert à", "Licence"], usages)}
<h3>Règles communes</h3>
<ul>
<li>Les distances sont à vol d'oiseau, calculées en projection UTM 31N.</li>
<li>La population vient de D3, recalée préfecture par préfecture sur le recensement (D2).</li>
<li>Un point situé hors de tout polygone est rattaché au canton le plus proche (${fmt(q.points_hors_polygones.agents_mobile_money)} points mobile money, ${fmt(q.points_hors_polygones.ecoles_primaires)} écoles, ${fmt(q.points_hors_polygones.formations_sanitaires)} établissements de santé).</li>
<li>Aucun dédoublonnage des points de la source n'est fait.</li>
<li>Les taux nationaux « pondérés » comptent chaque canton selon sa population ; l'indice d'accès, le score et l'indice des services publics sont des moyennes simples.</li>
</ul>
<p class="note"><b>Attention</b> : la campagne PRISE date de 2021/2022 et les effectifs peuvent avoir changé. Plusieurs couches sont vides ou presque (CANAL+, connectivité des écoles, équipement des centres de santé).</p>

<section class="bloc"><h3>Noms des colonnes dans le fichier des cantons (CSV)</h3>
${table(["Colonne", "Ce qu'elle contient"], colonnes)}</section>

${SECTIONS.map(([titre, liste]) => `<h2 id="s${parseInt(titre, 10)}">${titre}</h2>${liste.map(fiche).join("")}`).join("")}

<section class="bloc">
<h2 id="s9">9. Des KPI aux recommandations</h2>
${table(["Recommandation", "KPI", "Objectif du défi", "Suivi chaque année"], recommandations)}
<p>Objectifs du défi : 1. cartographier les agences et les datacenters ; 2. comparer la couverture mobile money à la population ; 3. rapporter les infrastructures à la densité ; 4. mesurer la couverture mobile et les zones blanches ; 5. proposer des recommandations ciblées.</p>
</section>

<h2 id="s10">10. Vérification</h2>
<h3>Contrôles faits à chaque calcul</h3>
${table(["Contrôle", "Résultat", "Détail"], controles)}
<p>Une alerte ne bloque pas le calcul : elle signale une donnée à lire avec prudence.</p>
<h3>Contrôles de ce document</h3>
<ul>
<li>Les valeurs des fiches sont lues dans l'interface de données du site, avec le même code que la page Méthodologie.</li>
<li>Le fichier <code>backend/test_pipeline.py</code> vérifie les totaux, les parts entre 0 et 100 %, le score recalculé canton par canton et l'absence de zone blanche en priorité faible.</li>
<li>Refaits à part depuis la grille WorldPop et les points bruts : les parts à 1 km et 5 km (F12) et la proximité d'un service numérique (F13). L'optimisation des emplacements (F29, F30) n'a pas été refaite.</li>
<li>Comparaison avec l'énoncé du défi, avec la population WorldPop non recalée : ${fmt(zbWp.length)} zones blanches et ${fmt(somme(zbWp, "population_worldpop"))} habitants (énoncé : 34 et environ 694 000) ; ${partWp("couverture_mm_1km_pct")} % à 1 km d'un point (68,7) ; ${partWp("couverture_agence_5km_pct")} % à 5 km d'une agence (50,1) ; ${partWp("couverture_mm_5km_pct")} % à 5 km d'un point (92,8). Le site affiche les valeurs recalées sur le recensement : ${fmt(nat.n_zones_blanches)} zones blanches, ${pct(nat.couverture_mm_1km_pct)}, ${pct(nat.couverture_agence_5km_pct)} et ${pct(nat.couverture_mm_5km_pct)}.</li>
<li>Banques, microfinances et bureaux de poste correspondent à l'énoncé. Écarts restants : cantons sans agence (${fmt(nat.cantons_sans_agence)}, énoncé 350) et habitants par point (${fmt(nat.habitants_par_mm)}, énoncé 417 : la population du recensement est plus basse que celle de WorldPop).</li>
</ul>
</body></html>`;

const manquants = [...lignes.keys()].filter((c) => !SECTIONS.some((s) => s[1].includes(c)));
if (manquants.length) throw new Error(`Indicateurs sans fiche : ${manquants.join(", ")}`);

const page = join(dossier, "kpi.html");
writeFileSync(page, html);
execFileSync(CHROME, ["--headless", "--disable-gpu", "--no-pdf-header-footer", `--print-to-pdf=${SORTIE}`, pathToFileURL(page).href], { stdio: "pipe" });
rmSync(dossier, { recursive: true, force: true });
console.log(`${lignes.size} fiches → ${SORTIE}`);
