import { useMemo, useState } from "react";
import { Panel, Kpi, Pill, ThTri } from "../components/ui";
import { fmt, dec, pct, compact, levelClass } from "../format";
import { filterCantons, aggCantons, trier } from "../lib/agg";
import { TERMES } from "../lexique";
import PrefecturesGraphiques from "./prefectures/PrefecturesGraphiques";
import PrefecturesComparer from "./prefectures/PrefecturesComparer";

const ONGLETS = [
  ["graphiques", "Graphiques"],
  ["tableau", "Tableau"],
  ["comparer", "Comparer"],
];

const COLS = [
  ["prefecture", "Préfecture", "text"],
  ["region", "Région", "text"],
  ["population", "Population", "num"],
  ["n_cantons", "Cantons", "num"],
  ["couverture_combinee_pct", "Près d'un service (%)", "num"],
  ["couverture_mobile_ponderee_pct", "Réseau mobile (%)", "num"],
  ["n_agences", "Agences", "num"],
  ["n_mobile_money", "Points mobile money", "num"],
  ["habitants_par_mm", "Habitants par point", "num"],
  ["n_zones_blanches", "Zones blanches", "num"],
  ["score_priorite", "Score de priorité", "num"],
  ["niveau_priorite", "Niveau de priorité", "text"],
];

export default function Prefectures({ data, filters, setFilters }) {
  const [onglet, setOnglet] = useState("graphiques");
  const [sort, setSort] = useState({ key: "population", dir: -1 });
  const [q, setQ] = useState("");

  const perimetre = data.summary.prefectures.filter((p) =>
    (!filters.region || p.region === filters.region) && (!filters.prefecture || p.prefecture === filters.prefecture));
  const rows = trier(perimetre.filter((p) => `${p.prefecture} ${p.region}`.toLowerCase().includes(q.toLowerCase())), sort);
  const agg = useMemo(() => aggCantons(filterCantons(data.cantons, filters)), [data.cantons, filters]);

  return (
    <div className="page is-active">
      <div className="grid">
        <div className="c3"><Kpi label="Préfectures affichées" value={fmt(onglet === "tableau" ? rows.length : perimetre.length)} unit="sur 39" note={`${fmt(agg.n)} cantons`} /></div>
        <div className="c3"><Kpi label="Couverts par le réseau mobile" value={pct(agg.couverture_mobile)} note={`Près d'un service numérique : ${pct(agg.couverture_combinee)}`} /></div>
        <div className="c3"><Kpi label="Préfectures en priorité haute" value={fmt(perimetre.filter((p) => p.niveau_priorite === "Haute").length)} unit="préf." note="Tiers supérieur des scores de priorité" /></div>
        <div className="c3"><Kpi label="Zones blanches" value={fmt(agg.zones_blanches)} unit="cantons" note={`${compact(agg.pop_zones_blanches)} habitants · ${fmt(agg.zones_blanches_a_verifier_n)} à 0 %, à vérifier`} /></div>

        <div className="c12">
          <div className="tabs-row" style={{ marginBottom: 0 }}>
            {ONGLETS.map(([k, l]) => (
              <button type="button" key={k} className={onglet === k ? "on" : ""} aria-pressed={onglet === k} onClick={() => setOnglet(k)}>{l}</button>
            ))}
          </div>
        </div>

        {onglet === "graphiques" && <PrefecturesGraphiques prefectures={perimetre} score={data.summary.score_priorite} />}

        {onglet === "comparer" && <div className="c12"><PrefecturesComparer key={filters.prefecture} prefectures={data.summary.prefectures} cantons={data.cantons} choisie={filters.prefecture} /></div>}

        {onglet === "tableau" && <div className="c12">
          <Panel
            title="Tableau des préfectures"
            aide={<><b>Mode d'emploi</b>Cliquez un en-tête pour trier, une ligne pour ne garder que cette préfecture, sur toutes les pages. Un second clic l'enlève.<b>{TERMES.service.terme}</b>{TERMES.service.def}<b>Source</b>RGPH-5 2022, Géoportail national PRISE 2021/2022.</>}
            right={<input className="search-input" placeholder="Rechercher une préfecture…" value={q} onChange={(e) => setQ(e.target.value)} />}
          >
            <div className="tblwrap table-scroll">
              <table className="tbl tbl-compact">
                <thead>
                  <tr>
                    {COLS.map(([k, l, kind]) => <ThTri key={k} cle={k} label={l} kind={kind} sort={sort} onSort={setSort} />)}
                  </tr>
                </thead>
                <tbody>
                  {rows.map((p) => (
                    <tr
                      key={p.prefecture}
                      className={filters.prefecture === p.prefecture ? "ligne-choisie" : ""}
                      style={{ cursor: "pointer" }}
                      onClick={() => setFilters((f) => ({ ...f, prefecture: f.prefecture === p.prefecture ? "" : p.prefecture }))}
                    >
                      <td className="strong">{p.prefecture}</td>
                      <td>{p.region}</td>
                      <td className="n">{fmt(p.population)}</td>
                      <td className="n">{fmt(p.n_cantons)}</td>
                      <td className="n">{pct(p.couverture_combinee_pct)}</td>
                      <td className="n">{pct(p.couverture_mobile_ponderee_pct)}</td>
                      <td className="n">{fmt(p.n_agences)}</td>
                      <td className="n">{fmt(p.n_mobile_money)}</td>
                      <td className="n">{fmt(p.habitants_par_mm)}</td>
                      <td className="n">{fmt(p.n_zones_blanches)}</td>
                      <td className="n">{dec(p.score_priorite, 1)}</td>
                      <td><Pill tone={levelClass(p.niveau_priorite)}>{p.niveau_priorite}</Pill></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Panel>
        </div>}
      </div>
    </div>
  );
}
