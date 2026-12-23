import { Panel, Pill } from "../src/components/ui";
import { fmt, dec, pct } from "../src/format";
import dictionnaire from "../../Dictionnaire_KPI_Defi1.pdf?url";
import { TERMES } from "../src/lexique";

// Cette page décrit seulement ce que montre l'onglet Tableau de bord.
const SOURCES = [
  ["Géoportail national", "https://geodata.gouv.tg", "cantons, réseau mobile, mobile money, agences, services, écoles, santé, câbles. Campagne PRISE 2021/2022 (CC BY 4.0)"],
  ["INSEED, RGPH-5", "https://inseed.tg", "population des préfectures, recensement 2022"],
  ["WorldPop", "https://data.worldpop.org/GIS/Population/Global_2000_2020_Constrained/", "répartition des habitants sur une grille de 100 m, 2020"],
  ["OCHA HDX, COD-AB", "https://data.humdata.org/dataset/cod-ab-tgo", "limites des préfectures et des régions"],
];

const FICHIERS = [
  ["/api/export/canton.csv", "Tous les chiffres par canton (CSV)"],
  ["/data/cantons.geojson", "Cantons et zones blanches (GeoJSON)"],
  ["/data/prefectures.geojson", "Préfectures (GeoJSON)"],
  ["/data/regions.geojson", "Régions (GeoJSON)"],
];

const TONS = { Mesure: "info", Estimation: "moyenne" };
const GEO = "Géoportail";
const PRISE = "2021/2022";

function kpis(nat) {
  return [
    ["F11", "Habitants sans réseau mobile", `${fmt(nat.population_sans_reseau)} hab. (${pct(100 - nat.couverture_mobile_ponderee_pct)})`, TERMES.sansReseau.def, PRISE, "Estimation", `${GEO}, RGPH-5, WorldPop`, "La couverture officielle, mesurée à 20 km, surestime probablement l'usage réel. À l'inverse, certains cantons à 0 % sont peut-être des valeurs non renseignées : leurs habitants sont indiqués à part sur le chiffre clé."],
    ["F14", "Zones blanches", `${fmt(nat.n_zones_blanches)} cantons · ${fmt(nat.pop_zones_blanches)} hab.`, `${TERMES.zoneBlanche.def} Le tableau les classe par score de priorité.`, PRISE, "Estimation", GEO, `${fmt(nat.zones_blanches_a_verifier_n)} des ${fmt(nat.n_zones_blanches)} zones blanches sont à 0 % dans la source : à vérifier sur le terrain. ${fmt(nat.petits_cantons_peu_couverts_n)} cantons de moins de 10 000 habitants, eux aussi peu couverts, ne sont pas comptés.`],
    ["F06, F08", "Points mobile money pour 10 000 habitants", `${dec(nat.mm_pour_10k, 1)} (${fmt(nat.n_mobile_money)} points)`, "Nombre de points divisé par la population, multiplié par 10 000. Le même calcul sert au graphique par région.", PRISE, "Mesure", `${GEO}, RGPH-5`, `Compte des points, pas des transactions. Opérateur non précisé pour ${fmt(nat.n_mm_nsp)} points.`],
    ["F38", "Habitants à plus de 10 km d'un service financier", `${pct(nat.part_habitants_gt10km_financier_pct)} (${fmt(nat.habitants_gt10km_financier)} hab.)`, "Part officielle des habitants à plus de 10 km d'un service financier, ramenée à la population du recensement.", PRISE, "Estimation", `${GEO}, WorldPop`, `Part limitée à 100 % dans ${fmt(nat.cantons_gt10km_plafonnes_n)} cantons, où la source dépasse la population estimée.`],
  ];
}

function indicateursCarte(nat, poids) {
  return [
    ["F11", "Couverture du réseau mobile", pct(nat.couverture_mobile_ponderee_pct), TERMES.reseau.def, "Mesure"],
    ["F11", "Habitants sans réseau mobile", `${fmt(nat.population_sans_reseau)} hab.`, TERMES.sansReseau.def, "Estimation"],
    ["F26, F27", "Score de priorité", `${dec(nat.score_priorite)} en moyenne`, `Somme de quatre critères, de 0 à 100 : ${poids}. Couleurs de la carte : les cantons sont répartis en trois groupes de taille proche (faible, moyenne, haute).`, "Estimation"],
    ["F13", "Près d'un service numérique", pct(nat.couverture_combinee_pct), TERMES.service.def, "Estimation"],
    ["F38", "Loin d'un service financier", pct(nat.part_habitants_gt10km_financier_pct), "Même calcul que le chiffre clé, canton par canton.", "Estimation"],
    ["F25", "Indice d'accès numérique", `${dec(nat.indice_acces)} sur 100`, TERMES.indiceAcces.def, "Estimation"],
    ["F40", "Indice des services publics", `${dec(nat.indice_services_proximite_moyen)} sur 100`, TERMES.indiceServices.def, "Estimation"],
    ["F35", "Câbles fibre et cuivre", `${fmt(nat.fibre_enterree_km + nat.fibre_aerien_km + nat.adsl_cuivre_km)} km`, "Longueur de fibre enterrée, de fibre aérienne et de cuivre posée dans le canton. Ce n'est ni un débit ni un nombre d'abonnés.", "Mesure"],
    ["F01", "Population", `${fmt(nat.population)} hab.`, "Total par préfecture issu du recensement, réparti entre les cantons avec WorldPop.", "Estimation"],
  ];
}

function couches(nat, opti) {
  return [
    ["Zones blanches", fmt(nat.n_zones_blanches), "Contour des cantons définis plus haut", "/data/cantons.geojson"],
    ["Points mobile money", fmt(nat.n_mobile_money), "Agents Togocom, Moov ou les deux", "/data/points_mobile_money.geojson"],
    ["Agences télécom", fmt(nat.n_agences), "Agences commerciales Togocom et Moov", "/data/points_agences.geojson"],
    ["Banques, microfinances, distributeurs", fmt(nat.n_banques + nat.n_microfinance + nat.n_distributeurs), `${fmt(nat.n_banques)} banques, ${fmt(nat.n_microfinance)} microfinances, ${fmt(nat.n_distributeurs)} distributeurs de billets`, "/data/points_services.geojson"],
    ["Poste, électricité, eau", fmt(nat.n_postes + nat.n_agences_ceet + nat.n_agences_tde), `${fmt(nat.n_postes)} bureaux de poste, ${fmt(nat.n_agences_ceet)} agences CEET, ${fmt(nat.n_agences_tde)} agences TdE`, "/data/points_services.geojson"],
    ["Datacenters", fmt(nat.n_datacenters), "Capacité non publiée", "/data/points_datacenters.geojson"],
    ["Établissements de santé", fmt(nat.n_sante), "Équipement non publié", "/data/points_sante.geojson"],
    ["Écoles primaires", fmt(nat.n_ecoles), "Connexion à Internet non publiée", "/data/points_ecoles.geojson"],
    ["Emplacements mobile money proposés", fmt(opti.k), `Calcul de l'équipe : marchés qui rapprochent le plus d'habitants à moins de ${dec(opti.rayon_km, 0)} km d'un point. La carte montre les 20 meilleurs du territoire choisi, le fichier les contient tous. Le total passerait de ${pct(opti.couverture_actuelle_pct)} à ${pct(opti.couverture_finale_pct)} des habitants.`, "/api/optimisation"],
  ];
}

// les comptages de la fiche d'un canton : couche du Géoportail, colonne du CSV, fichier des points
function comptages(nat) {
  return [
    ["Mobile money", fmt(nat.n_mobile_money), "Agents mobile money", "n_mobile_money", "/data/points_mobile_money.geojson"],
    ["Agences télécom", fmt(nat.n_agences), "Agences - Télécom", "n_agences", "/data/points_agences.geojson"],
    ["Banques et microfin.", fmt(nat.n_banques + nat.n_microfinance), "Banques ; Micro-finance", "n_banques + n_microfinance", "/data/points_services.geojson"],
    ["Écoles", fmt(nat.n_ecoles), "Établissements scolaires - École primaire", "n_ecoles", "/data/points_ecoles.geojson"],
    ["Santé", fmt(nat.n_sante), "Formations sanitaires", "n_sante", "/data/points_sante.geojson"],
  ];
}

function Statut({ nom }) {
  return <Pill tone={TONS[nom]}>{nom}</Pill>;
}

// sur téléphone, chaque ligne devient une fiche : data-l redonne le nom de la colonne
function Tableau({ entetes, lignes }) {
  return (
    <div className="tblwrap">
      <table className="tbl tbl-compact">
        <thead><tr>{entetes.map((e) => <th key={e}>{e}</th>)}</tr></thead>
        <tbody>
          {lignes.map((l) => <tr key={l[0]}>{l.map((v, i) => <td key={entetes[i]} data-l={entetes[i]} className={i ? "" : "strong"}>{v}</td>)}</tr>)}
        </tbody>
      </table>
    </div>
  );
}

export default function Methode({ data }) {
  const { summary, optimisation } = data;
  const nat = summary.national;
  const q = summary.quality;
  const poids = summary.score_priorite.poids.map((p) => `${p.libelle.toLowerCase()} (${dec(p.poids_pct, 0)} %)`).join(", ");

  return (
    <main className="page is-active up-methode">
      <div className="grid">
        <div className="c6">
          <Panel title="Sources">
            <ul className="liste">
              {SOURCES.map(([nom, url, apport]) => (
                <li key={nom}><a href={url} target="_blank" rel="noopener noreferrer">{nom}</a> : {apport}</li>
              ))}
            </ul>
          </Panel>
        </div>
        <div className="c6">
          <Panel title="Télécharger les données" lecture="Les fichiers de chaque couche de points sont dans le tableau des couches, plus bas.">
            <ul className="liste">
              {FICHIERS.map(([url, nom]) => <li key={url}><a href={url} download>{nom}</a></li>)}
            </ul>
          </Panel>
        </div>

        <div className="c12">
          <Panel
            title="Les 4 chiffres clés"
            aide={<><b>{TERMES.statut.terme}</b>Mesure : lue ou comptée dans une source. Estimation : calculée avec un modèle ou une hypothèse.</>}
            lecture={<>Valeurs pour tout le pays. Les filtres Région et Préfecture refont le même calcul sur les cantons choisis. Les codes renvoient au <a href={dictionnaire} target="_blank" rel="noopener noreferrer">dictionnaire des KPI (PDF)</a>.</>}
          >
            <Tableau entetes={["Chiffre clé", "Valeur", "Calcul", "Année", "Statut", "Source", "Limite", "Code"]} lignes={kpis(nat).map(([code, nom, valeur, calcul, annee, statut, source, limite]) => [nom, valeur, calcul, annee, <Statut nom={statut} />, source, limite, code])} />
          </Panel>
        </div>

        <div className="c12">
          <Panel title="Les indicateurs de la carte">
            <Tableau entetes={["Indicateur", "Valeur nationale", "Calcul", "Statut", "Code"]} lignes={indicateursCarte(nat, poids).map(([code, nom, valeur, calcul, statut]) => [nom, valeur, calcul, <Statut nom={statut} />, code])} />
          </Panel>
        </div>

        <div className="c12">
          <Panel title="Les comptages de la fiche d'un canton" lecture="Chaque nombre compte les points de la couche du Géoportail situés dans le canton (campagne PRISE 2021/2022). 0 veut dire aucun point recensé, pas forcément aucun sur place. Ces colonnes sont dans le CSV par canton.">
            <Tableau entetes={["Chiffre de la fiche", "Total pays", "Couche du Géoportail", "Colonne du CSV", "Données"]} lignes={comptages(nat).map(([nom, total, couche, colonne, url]) => [nom, total, couche, <code>{colonne}</code>, <a href={url} download>Télécharger</a>])} />
          </Panel>
        </div>

        <div className="c12">
          <Panel title="Les couches de la carte" lecture="Le fichier des services contient aussi les marchés, les assurances et les établissements supérieurs.">
            <Tableau entetes={["Couche", "Nombre", "Contenu", "Données"]} lignes={couches(nat, optimisation).map(([nom, nombre, contenu, url]) => [nom, nombre, contenu, <a href={url} download={url.startsWith("/api") ? "nouveaux_points.json" : true}>Télécharger</a>])} />
          </Panel>
        </div>

        <div className="c6">
          <Panel title="Limites à connaître">
            <ul className="liste">{summary.meta.limites.map((l) => <li key={l}>{l}</li>)}</ul>
          </Panel>
        </div>
        <div className="c6">
          <Panel title="Contrôles des données">
            <ul className="liste">
              <li><b>Totaux</b> : population, points mobile money et agences concordent avec les sources.</li>
              <li><b>Population</b> : avant ajustement, WorldPop s'écarte du recensement de plus de {dec(q.Q2.seuil_pct, 0)} % dans {fmt(q.Q2.alertes.length)} préfectures. Les chiffres affichés suivent le recensement.</li>
              <li><b>Rattachement</b> : {fmt(q.Q3.cantons_rattaches)} cantons sur {fmt(q.Q3.total)} sont rattachés à une préfecture. {q.Q3.detail}</li>
              <li><b>Score de priorité</b> : les poids sont un choix de l'équipe. Avec d'autres poids, {fmt(Math.min(...summary.score_priorite.sensibilite.map((s) => s.top20_communs)))} à {fmt(Math.max(...summary.score_priorite.sensibilite.map((s) => s.top20_communs)))} des 20 premiers cantons restent les mêmes.</li>
            </ul>
          </Panel>
        </div>
      </div>
    </main>
  );
}
