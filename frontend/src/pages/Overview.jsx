import { useMemo, useState } from "react";
import MapCantons from "../components/MapCantons";
import { Panel } from "../components/ui";
import { filterCantons, aggCantons } from "../lib/agg";
import { fmt, pct } from "../format";
import OverviewHero from "./overview/OverviewHero";
import OverviewCharts from "./overview/OverviewCharts";

const METRIQUES = [
  ["couverture_mobile_pct", "Réseau mobile"],
  ["couverture_combinee_pct", "Près d'un service"],
  ["score_priorite", "Score de priorité"],
  ["indice_acces", "Indice d'accès numérique"],
];

export default function Overview({ data, filters, navigate }) {
  const { summary, cantons } = data;
  const [metric, setMetric] = useState("couverture_mobile_pct");
  const [selected, setSelected] = useState(null);

  const rows = useMemo(() => filterCantons(cantons, filters), [cantons, filters]);
  const agg = useMemo(() => aggCantons(rows), [rows]);
  const detail = selected && rows.find((c) => c.canton_id === selected.canton_id);

  return (
    <div className="page is-active">
      <div className="grid">
        <OverviewHero agg={agg} perimetre={filters.prefecture || filters.region || "national"} />

        <div className="ov-carte">
          <Panel
            title="Carte par canton"
            expandable
            aide={<><b>De quoi il s'agit</b>Chaque canton est coloré selon l'indicateur choisi. Cliquez un canton pour lire ses chiffres.<b>Source</b>Géoportail national, campagne PRISE 2021/2022.</>}
            lecture={<><b>{fmt(agg.cantons_sans_mm)} cantons</b> de ce périmètre n'ont aucun point mobile money.</>}
            right={<button type="button" className="voir-plus" onClick={() => navigate("carte")}>Voir plus →</button>}
          >
            <div className="seg mb3">
              {METRIQUES.map(([k, l]) => (
                <button type="button" key={k} aria-pressed={metric === k} onClick={() => setMetric(k)}>{l}</button>
              ))}
            </div>
            <MapCantons
              metric={metric}
              filters={filters}
              onSelect={setSelected}
              selectedId={detail?.canton_id}
              height={480}
            />
            {detail && (
              <div className="note-fig">
                <b>{detail.canton}</b> ({detail.prefecture}) : {fmt(detail.population)} hab.,{" "}
                {pct(detail.couverture_mobile_pct)} couverts par le réseau mobile, {pct(detail.couverture_combinee_pct)} près d'un service numérique, {fmt(detail.n_mobile_money)} points mobile money.
              </div>
            )}
          </Panel>
        </div>

        <OverviewCharts summary={summary} rows={rows} filters={filters} navigate={navigate} />
      </div>
    </div>
  );
}
