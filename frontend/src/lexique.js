// Source unique des définitions : la page Lexique et les bulles « ? » lisent ce fichier.
import { dec } from "./format.js";

export const TERMES = {
  service: {
    terme: "Près d'un service numérique",
    def: "Part des habitants à moins de 15 km d'une agence télécom, de 25 km d'un datacenter ou de 3 km d'un point mobile money, à vol d'oiseau. C'est une estimation de proximité : elle ne dit pas si le réseau mobile y est reçu.",
  },
  loin: {
    terme: "Loin d'un service numérique",
    def: "Habitants qui ne remplissent aucune des trois conditions de « Près d'un service numérique ».",
  },
  reseau: {
    terme: "Couverture du réseau mobile",
    def: "Part des habitants couverts par le réseau mobile selon l'indicateur officiel du Géoportail (mesure à 20 km), pondérée par la population. Elle surestime probablement l'usage réel, et certains 0 % sont peut-être des valeurs non renseignées.",
  },
  zoneBlanche: {
    terme: "Zone blanche",
    def: "Canton où moins de 50 % des habitants sont couverts par le réseau mobile et qui compte au moins 10 000 habitants.",
  },
  aVerifier: {
    terme: "Zone blanche à vérifier",
    def: "Zone blanche où la source officielle indique 0 % de couverture. Ce zéro peut être réel ou venir d'une donnée non renseignée : il faut vérifier sur le terrain avant d'investir.",
  },
  petitCanton: {
    terme: "Petit canton peu couvert",
    def: "Canton couvert à moins de 50 % par le réseau mobile, mais qui compte moins de 10 000 habitants. Il n'est pas compté dans les zones blanches.",
  },
  sansReseau: {
    terme: "Habitants sans réseau mobile",
    def: "Population multipliée par la part non couverte par le réseau mobile, canton par canton. C'est une estimation.",
  },
  score: {
    terme: "Score de priorité (0 à 100)",
    // la définition vient de defScore : les poids sont lus dans les données
  },
  niveau: {
    terme: "Niveau de priorité",
    def: "Haute, moyenne ou faible : les cantons sont répartis en trois groupes de taille proche selon leur score. Les 39 préfectures sont réparties de la même façon, entre elles.",
  },
  indiceAcces: {
    terme: "Indice d'accès numérique (0 à 100)",
    def: "Rang moyen d'un canton, comparé aux autres, pour quatre critères : couverture du réseau mobile, points mobile money par habitant, agences télécom par habitant et proximité d'une route. 100 correspond au meilleur rang.",
  },
  indiceServices: {
    terme: "Indice des services publics (0 à 100)",
    def: "Moyenne simple de la part des habitants à moins de 5 km d'un bureau de poste, d'une agence d'électricité (CEET) et d'une agence d'eau (TdE).",
  },
  ecartService: {
    terme: "Manque de points mobile money",
    def: "Différence entre le nombre de points pour 1 000 habitants au niveau national et celui du canton, quand le canton est en dessous.",
  },
  volOiseau: {
    terme: "À vol d'oiseau",
    def: "Distance en ligne droite, sans tenir compte des routes ni du relief.",
  },
  pondere: {
    terme: "Pondéré par la population",
    def: "Chaque canton compte à proportion de son nombre d'habitants.",
  },

  pointMm: {
    terme: "Point mobile money",
    def: "Agent ou commerce où l'on peut déposer, retirer ou envoyer de l'argent avec son téléphone.",
  },
  agence: {
    terme: "Agence télécom",
    def: "Agence commerciale de Togocom ou de Moov, à ne pas confondre avec un point mobile money.",
  },
  deux: {
    terme: "Togocom et Moov",
    def: "Point qui propose les deux opérateurs. « Togocom seul » et « Moov seul » : un seul des deux. « Non précisé » : la source n'indique pas l'opérateur.",
  },
  unSeul: {
    terme: "Canton à un seul opérateur",
    def: "Tous ses points mobile money sont rattachés à Togocom, ou tous à Moov. Il est signalé quand son score atteint 25 et que des habitants sont loin d'un service numérique.",
  },
  servicesFinanciers: {
    terme: "Services financiers",
    def: "Banques, microfinances, distributeurs de billets, assurances et bureaux de poste.",
  },
  microfinance: {
    terme: "Microfinance",
    def: "Institution qui propose épargne et petits crédits à des personnes souvent éloignées des banques.",
  },

  fibre: {
    terme: "Fibre optique enterrée ou aérienne",
    def: "Câble à haut débit, posé sous terre ou sur des poteaux.",
  },
  cuivre: {
    terme: "Câble en cuivre (ADSL)",
    def: "Ancienne ligne téléphonique en cuivre qui peut aussi transporter Internet, avec un débit plus limité que la fibre.",
  },
  datacenter: {
    terme: "Datacenter",
    def: "Bâtiment qui héberge des serveurs : les données et les services en ligne y sont stockés.",
  },
  distributeur: {
    terme: "Distributeur de billets",
    def: "Automate bancaire qui permet de retirer de l'argent avec une carte.",
  },
  ceet: {
    terme: "CEET",
    def: "Compagnie Énergie Électrique du Togo, qui distribue l'électricité.",
  },
  tde: {
    terme: "TdE",
    def: "Togolaise des Eaux, qui distribue l'eau.",
  },
  sante: {
    terme: "Établissement de santé",
    def: "Hôpital, centre ou case de santé, unité de soins. La source les appelle « formations sanitaires ».",
  },
  usp: {
    terme: "USP",
    def: "Unité de soins périphérique, le premier niveau de la pyramide sanitaire.",
  },
  cms: {
    terme: "CMS",
    def: "Centre médico-social.",
  },
  chr: {
    terme: "CHR et CHU",
    def: "Centre hospitalier régional et centre hospitalier universitaire.",
  },

  abonnements: {
    terme: "Abonnements pour 100 habitants",
    def: "Nombre d'abonnements (cartes SIM ou lignes) rapporté à la population. Il peut dépasser 100 et ne compte pas des personnes.",
  },
  internautes: {
    terme: "Internautes",
    def: "Part de la population qui utilise Internet.",
  },
  hautDebit: {
    terme: "Haut débit fixe",
    def: "Abonnement Internet par câble, fibre ou ADSL, hors mobile.",
  },
  compte: {
    terme: "Compte et compte mobile money",
    def: "Compte dans une institution financière ou via un téléphone. Les parts portent sur les adultes (15 ans et plus) interrogés par Global Findex.",
  },
  pib: {
    terme: "PIB par habitant",
    def: "Richesse produite dans l'année divisée par la population, en dollars américains.",
  },

  lorenz: {
    terme: "Courbe de Lorenz",
    def: "On classe les cantons du moins doté au mieux doté, puis on trace la part cumulée des points. Plus la courbe s'éloigne de la diagonale, plus les points sont concentrés.",
  },
  gini: {
    terme: "Indice de Gini (0 à 1)",
    def: "Mesure de cette concentration : 0 si tous les cantons ont autant de points, 1 si un seul les a tous. Il ne tient pas compte de la population.",
  },
  duncan: {
    terme: "Indice de Duncan (0 à 1)",
    def: "Part des points qu'il faudrait déplacer pour que leur répartition suive celle des habitants.",
  },
  correlation: {
    terme: "Corrélation de rang (−1 à 1)",
    def: "Indique si deux classements vont dans le même sens. Elle ne prouve pas qu'une chose cause l'autre.",
  },
  log: {
    terme: "Échelle logarithmique",
    def: "Axe où chaque graduation multiplie la précédente (1, 10, 100…), pour lire ensemble de petites et de grandes valeurs.",
  },
  statut: {
    terme: "Mesure, estimation, scénario",
    def: "Mesure : lue ou comptée dans une source. Estimation : calculée avec un modèle ou une hypothèse. Scénario : projection supposée.",
  },
  scenarios: {
    terme: "Scénarios tendanciel, accéléré, ambitieux",
    def: "Trois hypothèses de baisse annuelle des habitants en zone blanche jusqu'en 2030, de la plus lente à la plus rapide. Leurs rythmes sont affichés sur la page Recommandations. Ce ne sont pas des prévisions.",
  },

  geoportail: {
    terme: "Géoportail national",
    def: "Portail public des données géographiques du Togo (geodata.gouv.tg), source des cantons et des infrastructures.",
  },
  prise: {
    terme: "PRISE 2021/2022",
    def: "Campagne de recensement des infrastructures publiée sur le Géoportail national. Les effectifs peuvent avoir changé depuis.",
  },
  rgph: {
    terme: "RGPH-5",
    def: "5ᵉ Recensement général de la population et de l'habitat, 2022 (INSEED).",
  },
  inseed: {
    terme: "INSEED",
    def: "Institut national de la statistique et des études économiques et démographiques du Togo.",
  },
  worldpop: {
    terme: "WorldPop",
    def: "Estimation mondiale qui répartit les habitants sur une grille de 100 m. Elle sert ici à les situer dans les cantons, puis elle est ajustée sur le recensement.",
  },
  findex: {
    terme: "Global Findex",
    def: "Enquête de la Banque mondiale sur les comptes et les paiements des adultes.",
  },
  wdi: {
    terme: "Indicateurs du développement dans le monde (WDI)",
    def: "Base de données de la Banque mondiale utilisée pour comparer le Togo aux pays voisins.",
  },
  canton: {
    terme: "Région, préfecture, canton",
    def: "Trois niveaux de découpage du territoire, du plus large au plus fin.",
  },
};

export function defScore({ poids, sensibilite }) {
  const criteres = poids.map((p) => `${p.libelle} : poids de ${dec(p.poids_pct, 0)} %, part réelle de ${dec(p.contribution_moyenne_pct, 0)} %`).join(" ; ");
  const accord = Math.min(...sensibilite.map((s) => s.spearman));
  return `Plus il est haut, plus le territoire est à traiter en premier. Il additionne quatre critères, chacun rapporté à la plus forte valeur du pays. ${criteres}. La part réelle est ce que le critère apporte au score moyen. Avec d'autres poids, la corrélation entre les classements reste d'au moins ${dec(accord, 3)} sur 1. Pour une préfecture ou une région, le score est la moyenne de ses cantons.`;
}

export const GROUPES = [
  ["Couverture et priorité", ["service", "loin", "reseau", "zoneBlanche", "aVerifier", "petitCanton", "sansReseau", "score", "niveau", "indiceAcces", "indiceServices", "ecartService", "canton", "volOiseau", "pondere"]],
  ["Mobile money et services financiers", ["pointMm", "agence", "deux", "unSeul", "servicesFinanciers", "microfinance"]],
  ["Infrastructures et services", ["fibre", "cuivre", "datacenter", "distributeur", "ceet", "tde", "sante", "usp", "cms", "chr"]],
  ["Comparaison avec les pays voisins", ["abonnements", "internautes", "hautDebit", "compte", "pib"]],
  ["Lire les graphiques et les chiffres", ["lorenz", "gini", "duncan", "correlation", "log", "statut", "scenarios"]],
  ["Sources et sigles", ["geoportail", "prise", "rgph", "inseed", "worldpop", "findex", "wdi"]],
];

const NOMS_SANTE = {
  "USP 1": "Unité de soins (USP 1)",
  "USP 2": "Unité de soins (USP 2)",
  "Case de Sante Informelle": "Case de santé informelle",
  "Case de sante": "Case de santé",
  "Hopital 1": "Hôpital 1",
  "Hopital 2": "Hôpital 2",
  "Hopital Spécialisé": "Hôpital spécialisé",
  CMS: "Centre médico-social (CMS)",
  CHR: "Hôpital régional (CHR)",
  CHU: "Hôpital universitaire (CHU)",
  Nsp: "Non précisé",
  "Para Public": "Parapublic",
};

export const nomSante = (nom) => NOMS_SANTE[nom] || nom;
