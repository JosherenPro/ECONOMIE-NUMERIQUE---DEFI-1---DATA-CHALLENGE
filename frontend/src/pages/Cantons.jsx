import { useMemo, useState } from "react";
import { Kpi } from "../components/ui";
import { filterCantons } from "../lib/agg";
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
  const zones = base.filter((c) => c.zone_blanche);

  return (
    <div className="page is-active">
      <div className="grid">
        <div className="c3"><Kpi label="Cantons" value={fmt(base.length)} unit="sur 396" note="Selon les filtres du haut" /></div>
        <div className="c3"><Kpi label="Zones blanches" value={fmt(zones.length)} unit="cantons" note={`${compact(zones.reduce((s, c) => s + c.population, 0))} habitants sous 50 % de réseau mobile`} /></div>
        <div className="c3"><Kpi label="Sans point mobile money" value={fmt(base.filter((c) => !c.n_mobile_money).length)} unit="cantons" note="Aucun agent recensé" /></div>
        <div className="c3"><Kpi label="Sans agence télécom" value={fmt(base.filter((c) => !c.n_agences).length)} unit="cantons" note="Ni Togocom ni Moov" /></div>

        <div className="c12">
          <div className="tabs-row" style={{ marginBottom: 0 }}>
            {ONGLETS.map(([k, l]) => (
              <button type="button" key={k} className={onglet === k ? "on" : ""} aria-pressed={onglet === k} onClick={() => setOnglet(k)}>{l}</button>
            ))}
          </div>
        </div>

        {onglet === "graphiques" && <CantonsGraphiques cantons={base} parPrefecture={Boolean(filters.region)} />}
        {onglet === "tableau" && <div className="c12"><CantonsTableau cantons={base} /></div>}
      </div>
    </div>
  );
}
