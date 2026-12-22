import { useMemo, useState } from "react";
import { Panel, Kpi, BarList, Pill, Gauge } from "../components/ui";
import { fmt, dec, pct, compact, levelClass } from "../format";

const COLS = [
  ["prefecture", "Préfecture", "text"],
  ["region", "Région", "text"],
  ["population", "Population", "num"],
  ["n_cantons", "Cantons", "num"],
  ["couverture_combinee_pct", "Couv. combinée", "num"],
  ["couverture_mobile_ponderee_pct", "Couv. mobile", "num"],
  ["n_agences", "Agences", "num"],
  ["n_mobile_money", "Points MM", "num"],
  ["habitants_par_mm", "Hab. / MM", "num"],
  ["n_zones_blanches", "Zones blanches", "num"],
  ["score_priorite", "Score priorité", "num"],
  ["niveau_priorite", "Niveau", "text"],
];

export default function Prefectures({ data, filters, setFilters }) {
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

  const topPriority = [...data.summary.prefectures]
    .filter((p) => !filters.region || p.region === filters.region)
    .sort((a, b) => b.score_priorite - a.score_priorite)
    .slice(0, 12);

  const bestCoverage = [...data.summary.prefectures]
    .filter((p) => !filters.region || p.region === filters.region)
    .sort((a, b) => b.couverture_combinee_pct - a.couverture_combinee_pct)
    .slice(0, 12);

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
        <div className="c3"><Kpi label="Préfectures affichées" value={fmt(rows.length)} unit="préf." tag="39 au total" note={`${fmt(filteredCantons.length)} cantons`} /></div>
        <div className="c3"><Kpi label="Population couverte" value={pct(filteredCantons.length ? filteredCantons.reduce((s, c) => s + c.couverture_combinee_pct * c.population, 0) / filteredCantons.reduce((s, c) => s + c.population, 0) : 0)} tag="Estimation" tagTone="est" note="Pondérée par la population cantonale" /></div>
        <div className="c3"><Kpi label="Préfectures en priorité haute" value={fmt(data.summary.prefectures.filter((p) => p.niveau_priorite === "Haute" && (!filters.region || p.region === filters.region)).length)} unit="préf." tag="Score F26" tagTone="est" note="Seuil ≥ 67e percentile" /></div>
        <div className="c3"><Kpi label="Zones blanches" value={fmt(filteredCantons.filter((c) => c.zone_blanche).length)} unit="cantons" tag="Priorité" tagTone="est" note={`${compact(filteredCantons.filter((c) => c.zone_blanche).reduce((s, c) => s + c.population, 0))} habitants`} /></div>

        <div className="c12">
          <Panel
            title="Tableau des préfectures"
            note="Cliquez sur un en-tête pour trier, sur une ligne pour filtrer la carte et les autres pages."
            source="RGPH-5 2022 · Géoportail national PRISE 2021/2022 · calculs pipeline"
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
        </div>

        <div className="c6">
          <Panel title="Préfectures les plus prioritaires" note="Score de priorité moyen des cantons de la préfecture (F26).">
            <BarList items={topPriority.map((p) => ({ label: p.prefecture, value: p.score_priorite, color: "var(--crit)" }))} format={(v) => dec(v, 1)} />
          </Panel>
        </div>
        <div className="c6">
          <Panel title="Meilleure couverture combinée" note="Part de la population couverte par au moins une technologie.">
            <BarList items={bestCoverage.map((p) => ({ label: p.prefecture, value: p.couverture_combinee_pct, color: "var(--s3)" }))} format={(v) => `${dec(v, 1)} %`} />
          </Panel>
        </div>
      </div>
    </div>
  );
}
