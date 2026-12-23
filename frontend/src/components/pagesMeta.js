import {
  LayoutDashboard, Map as MapIcon, Layers, Building2, MapPin, Smartphone,
  RadioTower, BarChart3, Target, BookOpen, BookA,
} from "lucide-react";

export const PAGES = {
  overview: {
    eyebrow: "Synthèse nationale",
    title: "Vue d'ensemble",
    sub: "Où en est le Togo sur la couverture numérique et le mobile money, et où se concentrent les zones blanches ?",
    group: "Synthèse",
    icon: LayoutDashboard,
  },
  carte: {
    eyebrow: "Territoires",
    title: "Carte interactive",
    sub: "Quels cantons sont les moins bien couverts, et qu'y trouve-t-on ?",
    group: "Territoires",
    icon: MapIcon,
  },
  regions: {
    eyebrow: "Territoires",
    title: "Régions",
    sub: "Quelles régions sont les moins bien couvertes et les moins équipées ?",
    group: "Territoires",
    icon: Layers,
  },
  prefectures: {
    eyebrow: "Territoires",
    title: "Préfectures",
    sub: "Dans quelles préfectures agir en premier ?",
    group: "Territoires",
    icon: Building2,
  },
  cantons: {
    eyebrow: "Territoires",
    title: "Cantons & zones blanches",
    sub: "Quels cantons cumulent une faible couverture et une forte population ?",
    group: "Territoires",
    icon: MapPin,
  },
  operateurs: {
    eyebrow: "Marché & services",
    title: "Opérateurs & mobile money",
    sub: "Qui fournit le mobile money, et où un seul opérateur est-il présent ?",
    group: "Marché & services",
    icon: Smartphone,
  },
  infrastructures: {
    eyebrow: "Marché & services",
    title: "Infrastructures & proximité",
    sub: "Qu'y a-t-il près des habitants : fibre, écoles, poste, électricité, eau, services financiers, santé ?",
    group: "Marché & services",
    icon: RadioTower,
  },
  benchmark: {
    eyebrow: "Marché & services",
    title: "Comparaison avec les voisins",
    sub: "Où se situe le Togo face au Bénin, au Burkina Faso, à la Côte d'Ivoire, au Ghana et au Sénégal ?",
    group: "Marché & services",
    icon: BarChart3,
  },
  recommandations: {
    eyebrow: "Décision",
    title: "Recommandations",
    sub: "Que faire en premier, où, et pour combien d'habitants ?",
    group: "Décision",
    icon: Target,
  },
  methodologie: {
    eyebrow: "Décision",
    title: "Méthodologie & qualité",
    sub: "D'où viennent les chiffres, et jusqu'où peut-on s'y fier ?",
    group: "Décision",
    icon: BookOpen,
  },
  lexique: {
    eyebrow: "Décision",
    title: "Lexique",
    sub: "Que veulent dire les termes, les sigles et les indices utilisés dans ce tableau de bord ?",
    group: "Décision",
    icon: BookA,
  },
};

export const NAV = [
  ["Synthèse", ["overview"]],
  ["Territoires", ["carte", "regions", "prefectures", "cantons"]],
  ["Marché & services", ["operateurs", "infrastructures", "benchmark"]],
  ["Décision", ["recommandations", "methodologie", "lexique"]],
];
