import { useMemo, useState } from "react";
import { Kpi } from "../components/ui";
import { filterCantons, aggCantons } from "../lib/agg";
import { fmt, compact } from "../format";
import CantonsGraphiques from "./cantons/CantonsGraphiques";
import CantonsTableau from "./cantons/CantonsTableau";

const ONGLETS = [
  ["graphiques", "Graphiques"],
  ["tableau", "Tableau"],
];

export default function Cantons({ data, filters }) {
  const [onglet, setOnglet] = useState("graphiques");
  const base = useMemo(() => filterCantons(data.cantons, filters), [data.cantons, filters]);
  const agg = useMemo(() => aggCantons(base), [base]);

  return (
    <div className="page is-active">
      <div className="grid">
        <div className="c3"><Kpi label="Cantons" value={fmt(base.length)} unit="sur 396" note="Selon les filtres du haut" /></div>
        <div className="c3"><Kpi label="Zones blanches" value={fmt(agg.zones_blanches)} unit="cantons" note={`${compact(agg.pop_zones_blanches)} habitants · ${fmt(agg.zones_blanches_a_verifier_n)} cantons à 0 %, à vérifier`} /></div>
        <div className="c3"><Kpi label="Petits cantons peu couverts" value={fmt(agg.petits_cantons_peu_couverts_n)} unit="cantons" note={`${compact(agg.petits_cantons_peu_couverts_pop)} habitants · moins de 10 000 par canton, hors zones blanches`} /></div>
        <div className="c3"><Kpi label="Sans point mobile money" value={fmt(agg.cantons_sans_mm)} unit="cantons" note={`Sans agence télécom : ${fmt(agg.cantons_sans_agence)} cantons`} /></div>

        <div className="c12">
          <div className="tabs-row" style={{ marginBottom: 0 }}>
            {ONGLETS.map(([k, l]) => (
              <button type="button" key={k} className={onglet === k ? "on" : ""} aria-pressed={onglet === k} onClick={() => setOnglet(k)}>{l}</button>
            ))}
          </div>
        </div>

        {onglet === "graphiques" && <CantonsGraphiques cantons={base} parPrefecture={Boolean(filters.region || filters.prefecture)} />}
        {onglet === "tableau" && <div className="c12"><CantonsTableau cantons={base} /></div>}
      </div>
    </div>
  );
}
