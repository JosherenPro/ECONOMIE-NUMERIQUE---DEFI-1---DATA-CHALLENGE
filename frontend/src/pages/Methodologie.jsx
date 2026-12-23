import { Panel, Pill } from "../components/ui";
import { fmt, dec } from "../format";
import { indicateurs } from "./methodologie/indicateurs";

const SOURCES = [
  ["Géoportail national", "https://geodata.gouv.tg", "cantons, infrastructures et indicateurs officiels, campagne PRISE 2021/2022 (CC BY 4.0)"],
  ["INSEED, RGPH-5", "https://inseed.tg", "population des préfectures, 2022"],
  ["WorldPop", "https://data.worldpop.org/GIS/Population/Global_2000_2020_Constrained/", "répartition des habitants sur une grille de 100 m, 2020"],
  ["OCHA HDX, COD-AB", "https://data.humdata.org/dataset/cod-ab-tgo", "limites des préfectures et des régions"],
  ["Banque mondiale", "https://data.worldbank.org/country/togo", "séries 2000–2024 et pays voisins"],
  ["Global Findex", "https://www.worldbank.org/en/publication/globalfindex", "comptes et paiements des adultes, 2024"],
];

const FICHIERS = [
  ["/api/export/canton.csv", "Tous les cantons (CSV)"],
  ["/api/export/indicateurs.json", "Indicateurs agrégés (JSON)"],
  ["/data/cantons.geojson", "Carte des cantons (GeoJSON)"],
  ["/data/prefectures.geojson", "Carte des préfectures (GeoJSON)"],
  ["/data/points_services.geojson", "Points de services (GeoJSON)"],
];

const COUCHES = {
  agents_mobile_money: "points mobile money",
  ecoles_primaires: "écoles primaires",
  formations_sanitaires: "établissements de santé",
  marches: "marchés",
  distributeurs: "distributeurs de billets",
  banques: "banques",
  microfinance: "microfinances",
  poste: "bureaux de poste",
  assurances: "assurances",
  enseignement_superieur: "établissements supérieurs",
};

const TONS = { Mesure: "info", Estimation: "moyenne", Scénario: "neutre" };

// noms des contrôles et des dates tels qu'ils viennent du calcul, rendus lisibles
const LIBELLES = {
  "Σ population cantons = RGPH-5": "Total de la population des cantons = recensement",
  "Σ catégories MM = total points": "Somme des points par opérateur = total des points mobile money",
  "Σ agences = total": "Somme des agences par canton = total des agences",
  "Couverture combinée > 0": "Part des habitants près d'un service numérique supérieure à 0",
  "Population couverte ≤ population": "Habitants couverts au plus égaux à la population",
  "PRISE (infrastructures)": "Infrastructures (campagne PRISE)",
  WDI: "Indicateurs Banque mondiale",
};
const libelle = (k) => LIBELLES[k] || k;

export default function Methodologie({ data }) {
  const { summary } = data;
  const q = summary.quality;
  const ecart = q.Q2.plus_grands_ecarts[0];
  const horsLimites = Object.entries(q.points_hors_polygones || {})
    .filter(([, n]) => n > 0)
    .sort((a, b) => b[1] - a[1]);

  return (
    <div className="page is-active">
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
          <Panel title="Téléchargements">
            <ul className="liste">
              {FICHIERS.map(([url, nom]) => (
                <li key={url}><a href={url} download>{nom}</a></li>
              ))}
            </ul>
          </Panel>
        </div>

        <div className="c12">
          <Panel
            title="Les indicateurs, leurs sources et leurs limites"
            aide={<><b>Statut</b>Mesure : lue ou comptée dans une source. Estimation : calculée avec un modèle ou une hypothèse. Scénario : projection supposée.</>}
          >
            <div className="tblwrap">
              <table className="tbl tbl-compact tbl-indicateurs">
                <thead>
                  <tr><th>Code KPI</th><th>Indicateur</th><th>Valeur</th><th>Année</th><th>Statut</th><th>Source</th><th>Limite</th></tr>
                </thead>
                <tbody>
                  {indicateurs(data).map(([code, nom, valeur, annee, statut, source, limite]) => (
                    <tr key={code}>
                      <td className="mono">{code}</td>
                      <td className="strong">{nom}</td>
                      <td>{valeur}</td>
                      <td>{annee}</td>
                      <td><Pill tone={TONS[statut]}>{statut}</Pill></td>
                      <td>{source}</td>
                      <td>{limite}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Panel>
        </div>

        <div className="c6">
          <Panel title="Limites à connaître">
            <ul className="liste">
              {summary.meta.limites.map((l) => <li key={l}>{l}</li>)}
            </ul>
          </Panel>
        </div>

        <div className="c6">
          <Panel title="Contrôles des données">
            <ul className="liste">
              <li>
                <b>Totaux</b> : population, points mobile money et agences concordent avec les sources.{" "}
                <Pill tone={q.Q1.statut === "OK" ? "faible" : "haute"}>{q.Q1.statut === "OK" ? "Réussi" : "Échec"}</Pill>
              </li>
              <li>
                <b>Population</b> : avant recalage sur le RGPH-5, WorldPop s'en écartait jusqu'à {dec(q.Q2.max_abs_pct, 1)} % ({ecart.prefecture}).
                Ce contrôle mesure l'écart, il n'a pas de seuil d'échec.
              </li>
              <li><b>Rattachement</b> : {fmt(q.Q3.cantons_rattaches)} cantons sur {fmt(q.Q3.total)} sont rattachés à une préfecture.</li>
              <li><b>Dates</b> : {Object.entries(q.Q4.millesimes).map(([k, v]) => `${libelle(k)} ${v}`).join(", ")}.</li>
            </ul>
            <details className="mt3">
              <summary>Voir le détail</summary>
              <div className="tblwrap mt3">
                <table className="tbl tbl-compact">
                  <thead><tr><th>Total vérifié</th><th className="n">Valeur</th><th className="n">Attendu</th></tr></thead>
                  <tbody>
                    {q.Q1.controles.map((c) => (
                      <tr key={c.nom}><td>{libelle(c.nom)}</td><td className="n">{c.valeur}</td><td className="n">{c.attendu}</td></tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="tblwrap mt3">
                <table className="tbl tbl-compact">
                  <thead><tr><th>Préfecture</th><th className="n">WorldPop 2020</th><th className="n">RGPH-5 2022</th><th className="n">Écart avant recalage</th></tr></thead>
                  <tbody>
                    {q.Q2.plus_grands_ecarts.map((e) => (
                      <tr key={e.prefecture}>
                        <td>{e.prefecture}</td>
                        <td className="n">{fmt(e.worldpop)}</td>
                        <td className="n">{fmt(e.rgph)}</td>
                        <td className="n">{dec(e.ecart_pct, 1)} %</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <p className="note-fig">
                Points tombés hors des limites de canton, rattachés au plus proche :{" "}
                {horsLimites.map(([couche, n]) => `${COUCHES[couche] || couche} (${fmt(n)})`).join(", ") || "aucun"}.
              </p>
            </details>
          </Panel>
        </div>
      </div>
    </div>
  );
}
