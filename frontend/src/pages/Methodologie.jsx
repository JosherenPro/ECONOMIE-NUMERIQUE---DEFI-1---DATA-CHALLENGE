import { Panel, Kpi, Pill, BarList } from "../components/ui";
import { fmt, dec, pct } from "../format";

export default function Methodologie({ data }) {
  const { summary, methodologie } = data;
  const meta = summary.meta;
  const q = summary.quality;
  const scenarios = summary.scenarios;

  return (
    <div className="page is-active">
      <div className="grid">
        <div className="c12">
          <div className="lead mb3">
            Le pipeline fusionne les données du Géoportail national (campagne PRISE 2021/2022), le RGPH-5 2022,
            WorldPop 2020, les limites OCHA et les séries de la Banque mondiale. Toutes les valeurs du site sont
            recalculées à partir des données brutes téléchargées automatiquement, sans saisie manuelle.
          </div>
        </div>

        <div className="c3"><Kpi label="Cantons" value={fmt(meta.counts.cantons)} unit="cantons" tag="Maille fine" tagTone="ok" note={`${fmt(meta.counts.prefectures)} préfectures · ${fmt(meta.counts.regions)} régions`} /></div>
        <div className="c3"><Kpi label="Points géolocalisés" value={fmt(meta.counts.points)} unit="points" tag="Toutes couches" tagTone="ok" note="Agences, MM, écoles, santé, services…" /></div>
        <div className="c3"><Kpi label="Contrôles qualité" value={`${[q.Q1, q.Q2, q.Q3, q.Q4].filter((x) => x.statut === "OK").length} / 4`} unit="OK" tag="Q1–Q4" tagTone="ok" note={`Écart max WorldPop/RGPH : ${dec(q.Q2.max_abs_pct, 1)} %`} /></div>
        <div className="c3"><Kpi label="Projection" value={`EPSG:${meta.epsg}`} tag="Géométrie" tagTone="ok" note="Buffers et distances en mètres" /></div>

        <div className="c7">
          <Panel title="Contrôles qualité Q1–Q4" note="Chaque contrôle est recalculé à l'exécution du pipeline." source="backend/app/pipeline.py">
            <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
              <div>
                <div className="flex-between mb3">
                  <b style={{ fontFamily: "var(--f-display)" }}>Q1 · Cohérence des totaux</b>
                  <Pill tone={q.Q1.statut === "OK" ? "faible" : "haute"}>{q.Q1.statut}</Pill>
                </div>
                <div className="tblwrap">
                  <table className="tbl tbl-compact">
                    <thead><tr><th>Contrôle</th><th>Valeur</th><th>Attendu</th><th>Statut</th></tr></thead>
                    <tbody>
                      {q.Q1.controles.map((c) => (
                        <tr key={c.nom}>
                          <td>{c.nom}</td>
                          <td className="mono">{c.valeur}</td>
                          <td className="mono">{c.attendu}</td>
                          <td><Pill tone={c.ok ? "faible" : "haute"}>{c.ok ? "OK" : "Échec"}</Pill></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              <div>
                <div className="flex-between mb3">
                  <b style={{ fontFamily: "var(--f-display)" }}>Q2 · Calage WorldPop / RGPH-5 par préfecture</b>
                  <Pill tone={q.Q2.statut === "OK" ? "faible" : "haute"}>{q.Q2.statut}</Pill>
                </div>
                <div className="tblwrap">
                  <table className="tbl tbl-compact">
                    <thead><tr><th>Préfecture</th><th className="n">WorldPop 2020</th><th className="n">RGPH-5 2022</th><th className="n">Écart avant calage</th></tr></thead>
                    <tbody>
                      {q.Q2.plus_grands_ecarts.map((e) => (
                        <tr key={e.prefecture}>
                          <td className="strong">{e.prefecture}</td>
                          <td className="n">{fmt(e.worldpop)}</td>
                          <td className="n">{fmt(e.rgph)}</td>
                          <td className="n">{dec(e.ecart_pct, 1)} %</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <div className="note-fig">
                  Le recalage impose le total RGPH-5 par préfecture ; la répartition interne au canton reste une
                  estimation WorldPop. Les écarts préfectoraux avant calage (jusqu'à {dec(q.Q2.max_abs_pct, 1)} %)
                  reflètent des millésimes et des géométries différents.
                </div>
              </div>

              <div className="grid" style={{ gridTemplateColumns: "1fr 1fr", gap: 12 }}>
                <div className="callout">
                  <b>Q3 · Rattachement géographique</b><br />
                  {fmt(q.Q3.cantons_rattaches)} / {fmt(q.Q3.total)} cantons rattachés à une préfecture.
                  Points hors polygones rattachés au canton le plus proche :{" "}
                  {Object.entries(q.points_hors_polygones || {}).filter(([, v]) => v > 0).map(([k, v]) => `${k} (${v})`).join(", ") || "aucun"}.
                </div>
                <div className="callout">
                  <b>Q4 · Millésimes documentés</b><br />
                  {Object.entries(q.Q4.millesimes).map(([k, v]) => `${k} : ${v}`).join(" · ")}.
                </div>
              </div>
            </div>
          </Panel>
        </div>

        <div className="c5">
          <div className="grid" style={{ gridTemplateColumns: "1fr", gap: "var(--sp-4)" }}>
            <Panel title="Étapes du pipeline" note="Un seul script reproductible, du téléchargement au cache servi par l'API." source="backend/scripts/download_data.py · backend/app/pipeline.py">
              <ol style={{ margin: 0, paddingLeft: 18, fontSize: 13, color: "var(--ink-2)", lineHeight: 1.8 }}>
                <li>Téléchargement automatique des couches Géoportail, WorldPop, WDI et références.</li>
                <li>Construction de la maille canton (396) et crosswalk 51 préfectures Géoportail ↔ 39 OCHA.</li>
                <li>Ventilation WorldPop 2020 sur les cantons, recalage exact sur les totaux RGPH-5 2022.</li>
                <li>Normalisation et dédoublonnage des points, catégorisation des opérateurs mobile money.</li>
                <li>Buffers en EPSG:32631 (agence 15 km, datacenter 25 km, agent 3 km) pondérés par la population des cellules.</li>
                <li>Calcul des KPI F01–F40, scores de priorité, cibles, inégalités, optimisation gloutonne.</li>
                <li>Contrôles Q1–Q4 et écriture du cache JSON, des GeoJSON et de l'export CSV.</li>
              </ol>
            </Panel>

            <Panel title="Sources" note="Toutes les données sont ouvertes et re-téléchargeables.">
              <ul style={{ margin: 0, paddingLeft: 18, fontSize: 12.5, color: "var(--ink-2)", lineHeight: 1.75 }}>
                {meta.sources.map((s) => <li key={s}>{s}</li>)}
              </ul>
            </Panel>

            <Panel title="Téléchargements" note="Exports produits par le pipeline.">
              <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                <a className="tbtn" href="/api/export/canton.csv" download>Table canton complète (CSV)</a>
                <a className="tbtn" href="/api/export/indicateurs.json" target="_blank" rel="noreferrer">Indicateurs agrégés (JSON)</a>
                <a className="tbtn" href="/data/cantons.geojson" target="_blank" rel="noreferrer">Cantons (GeoJSON)</a>
                <a className="tbtn" href="/data/prefectures.geojson" target="_blank" rel="noreferrer">Préfectures (GeoJSON)</a>
                <a className="tbtn" href="/data/points_services.geojson" target="_blank" rel="noreferrer">Services (GeoJSON)</a>
              </div>
            </Panel>
          </div>
        </div>

        <div className="c12">
          <Panel title="Scénarios 2030 (F31)" note="Hypothèses d'investissement et de cible de couverture pour réduire la population en zone blanche." source="Scénarios de projection · facteur annuel de réduction">
            <div className="tblwrap">
              <table className="tbl tbl-compact">
                <thead>
                  <tr><th>Scénario</th><th className="n">Facteur annuel</th><th className="n">Population zone blanche 2030</th><th className="n">Investissement</th><th className="n">Nouveaux sites</th><th className="n">Couverture cible 2030</th></tr>
                </thead>
                <tbody>
                  {scenarios.map((s) => (
                    <tr key={s.nom}>
                      <td className="strong" style={{ textTransform: "capitalize" }}>{s.nom}</td>
                      <td className="n">{dec(s.facteur_annuel, 2)}</td>
                      <td className="n">{fmt(s.population_2030)} hab.</td>
                      <td className="n">{fmt(s.investissement_musd)} M USD</td>
                      <td className="n">{fmt(s.nouveaux_sites)}</td>
                      <td className="n">{s.couverture_cible_pct} %</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Panel>
        </div>

        <div className="c6">
          <Panel title="Statuts de production" note="Chaque KPI porte un statut explicite : mesure, estimation ou scénario." source="KPI_DICTIONARY.md">
            <div style={{ display: "flex", flexDirection: "column", gap: 10, fontSize: 13 }}>
              {Object.entries(meta.statuts).map(([k, v]) => (
                <div key={k} className="detail-kv">
                  <span className="k">
                    <Pill tone={k === "mesure_officielle" ? "info" : k === "estimation" ? "moyenne" : "neutre"}>
                      {k.replace("_", " ")}
                    </Pill>
                  </span>
                  <span className="v" style={{ maxWidth: "60%", whiteSpace: "normal" }}>{v.join(", ")}</span>
                </div>
              ))}
              <div className="detail-kv">
                <span className="k">Rayons de couverture</span>
                <span className="v">Agence 15 km · Datacenter 25 km · Agent MM 3 km</span>
              </div>
              <div className="detail-kv">
                <span className="k">Seuils zone blanche</span>
                <span className="v">Couv. mobile &lt; 50 % · population ≥ 10 000</span>
              </div>
            </div>
          </Panel>
        </div>

        <div className="c6">
          <Panel title="Limites et avertissements" note="À lire avant toute décision opérationnelle." source="ANALYSE_DONNEES.md · contrôles pipeline">
            <ul style={{ margin: 0, paddingLeft: 18, fontSize: 13, color: "var(--ink-2)", lineHeight: 1.8 }}>
              {meta.limites.map((l) => <li key={l}>{l}</li>)}
              <li>La couche CANAL+ est vide dans l'open data ; les champs d'enquête détaillés sont majoritairement non renseignés.</li>
              <li>Les indicateurs de connectivité des écoles et d'équipement des formations sanitaires sont absents : affichés « non disponible ».</li>
            </ul>
          </Panel>
        </div>
      </div>
    </div>
  );
}
