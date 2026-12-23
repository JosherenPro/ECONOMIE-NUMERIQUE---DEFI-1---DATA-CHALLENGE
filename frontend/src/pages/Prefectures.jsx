import { useMemo, useState } from "react";
import { Panel, Kpi, Pill } from "../components/ui";
import { fmt, dec, pct, compact, levelClass } from "../format";
import { TERMES } from "../lexique";
import PrefecturesGraphiques from "./prefectures/PrefecturesGraphiques";

const ONGLETS = [
  ["graphiques", "Graphiques"],
  ["tableau", "Tableau"],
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

  const rows = useMemo(() => {
    let out = data.summary.prefectures.filter((p) => {
      if (filters.region && p.region !== filters.region) return false;
      if (q && !`${p.prefecture} ${p.region}`.toLowerCase().includes(q.toLowerCase())) return false;
      return true;
    });
    out = [...out].sort((a, b) => {
      const va = a[sort.key];
      const vb = b[sort.key];
      if (typeof va === "number" && typeof vb === "number") return (va - vb) * sort.dir;
      return String(va ?? "").localeCompare(String(vb ?? ""), "fr") * sort.dir;
    });
    return out;
  }, [data.summary.prefectures, filters.region, q, sort]);

  const filteredCantons = useMemo(
    () => data.cantons.filter((c) => !filters.region || c.region === filters.region),
    [data.cantons, filters.region]
  );

  const perimetre = data.summary.prefectures.filter((p) => !filters.region || p.region === filters.region);

  const coverage = filteredCantons.length
    ? filteredCantons.reduce((s, c) => s + c.couverture_combinee_pct * c.population, 0) / filteredCantons.reduce((s, c) => s + c.population, 0)
    : 0;
  const zonesBlanches = filteredCantons.filter((c) => c.zone_blanche);

  const th = (key, label, kind) => (
    <th
      key={key}
      className={kind === "num" ? "n" : ""}
      style={{ cursor: "pointer" }}
      onClick={() => setSort((s) => ({ key, dir: s.key === key ? -s.dir : kind === "num" ? -1 : 1 }))}
      title="Trier"
    >
      {label} {sort.key === key ? (sort.dir === 1 ? "↑" : "↓") : ""}
    </th>
  );

  return (
    <div className="page is-active">
      <div className="grid">
        <div className="c3"><Kpi label="Préfectures affichées" value={fmt(onglet === "tableau" ? rows.length : perimetre.length)} unit="sur 39" note={`${fmt(filteredCantons.length)} cantons`} /></div>
        <div className="c3"><Kpi label="Près d'un service numérique" value={pct(coverage)} note="Estimation, pondérée par la population" /></div>
        <div className="c3"><Kpi label="Préfectures en priorité haute" value={fmt(data.summary.prefectures.filter((p) => p.niveau_priorite === "Haute" && (!filters.region || p.region === filters.region)).length)} unit="préf." note="Tiers supérieur des scores de priorité" /></div>
        <div className="c3"><Kpi label="Zones blanches" value={fmt(zonesBlanches.length)} unit="cantons" note={`${compact(zonesBlanches.reduce((s, c) => s + c.population, 0))} habitants`} /></div>

        <div className="c12">
          <div className="tabs-row" style={{ marginBottom: 0 }}>
            {ONGLETS.map(([k, l]) => (
              <button type="button" key={k} className={onglet === k ? "on" : ""} aria-pressed={onglet === k} onClick={() => setOnglet(k)}>{l}</button>
            ))}
          </div>
        </div>

        {onglet === "graphiques" && <PrefecturesGraphiques prefectures={perimetre} />}

        {onglet === "tableau" && <div className="c12">
          <Panel
            title="Tableau des préfectures"
            aide={<><b>Mode d'emploi</b>Cliquez un en-tête pour trier, une ligne pour appliquer la préfecture aux autres pages.<b>{TERMES.service.terme}</b>{TERMES.service.def}<b>Source</b>RGPH-5 2022, Géoportail national PRISE 2021/2022.</>}
            right={<input className="search-input" placeholder="Rechercher une préfecture…" value={q} onChange={(e) => setQ(e.target.value)} />}
          >
            <div className="tblwrap table-scroll">
              <table className="tbl tbl-compact">
                <thead>
                  <tr>
                    {COLS.map(([k, l, kind]) => th(k, l, kind))}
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
