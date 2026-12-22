import { useMemo, useState } from "react";
import { Panel, Kpi, Pill } from "../components/ui";
import { filterCantons } from "../lib/agg";
import { fmt, dec, pct, compact, levelClass } from "../format";

const PAGE_SIZE = 25;

const COLS = [
  ["canton", "Canton", "text"],
  ["prefecture", "Préfecture", "text"],
  ["region", "Région", "text"],
  ["population", "Population", "num"],
  ["densite_hab_km2", "Densité", "num"],
  ["couverture_mobile_pct", "Couv. mobile", "num"],
  ["couverture_combinee_pct", "Couv. combinée", "num"],
  ["n_mobile_money", "Points MM", "num"],
  ["n_agences", "Agences", "num"],
  ["n_ecoles", "Écoles", "num"],
  ["score_priorite", "Score", "num"],
  ["niveau_priorite", "Priorité", "text"],
];

export default function Cantons({ data, filters, setFilters }) {
  const [q, setQ] = useState("");
  const [niveau, setNiveau] = useState("");
  const [onlyZb, setOnlyZb] = useState(false);
  const [sort, setSort] = useState({ key: "score_priorite", dir: -1 });
  const [page, setPage] = useState(0);

  const base = useMemo(() => filterCantons(data.cantons, filters), [data.cantons, filters]);

  const rows = useMemo(() => {
    let out = base.filter((c) => {
      if (niveau && c.niveau_priorite !== niveau) return false;
      if (onlyZb && !c.zone_blanche) return false;
      if (q && !`${c.canton} ${c.prefecture} ${c.canton_id}`.toLowerCase().includes(q.toLowerCase())) return false;
      return true;
    });
    out = [...out].sort((a, b) => {
      const va = a[sort.key];
      const vb = b[sort.key];
      if (typeof va === "number" && typeof vb === "number") return (va - vb) * sort.dir;
      return String(va ?? "").localeCompare(String(vb ?? ""), "fr") * sort.dir;
    });
    return out;
  }, [base, niveau, onlyZb, q, sort]);

  const pages = Math.max(1, Math.ceil(rows.length / PAGE_SIZE));
  const safePage = Math.min(page, pages - 1);
  const slice = rows.slice(safePage * PAGE_SIZE, safePage * PAGE_SIZE + PAGE_SIZE);
  const zones = useMemo(() => base.filter((c) => c.zone_blanche).sort((a, b) => b.score_priorite - a.score_priorite), [base]);

  const th = (key, label, kind) => (
    <th
      key={key}
      className={kind === "num" ? "n" : ""}
      style={{ cursor: "pointer" }}
      onClick={() => {
        setPage(0);
        setSort((s) => ({ key, dir: s.key === key ? -s.dir : kind === "num" ? -1 : 1 }));
      }}
    >
      {label} {sort.key === key ? (sort.dir === 1 ? "↑" : "↓") : ""}
    </th>
  );

  return (
    <div className="page is-active">
      <div className="grid">
        <div className="c3"><Kpi label="Cantons affichés" value={fmt(rows.length)} unit="cantons" tag="396 au total" note={`${fmt(base.length)} dans le périmètre filtré`} /></div>
        <div className="c3"><Kpi label="Zones blanches" value={fmt(zones.length)} unit="cantons" tag="< 50 % couverture" tagTone="est" note={`${compact(zones.reduce((s, c) => s + c.population, 0))} habitants`} /></div>
        <div className="c3"><Kpi label="Sans aucun point MM" value={fmt(base.filter((c) => !c.n_mobile_money).length)} unit="cantons" tag="Mesure" tagTone="ok" note="Aucun agent mobile money recensé" /></div>
        <div className="c3"><Kpi label="Sans agence télécom" value={fmt(base.filter((c) => !c.n_agences).length)} unit="cantons" tag="Mesure" tagTone="ok" note="Sur 396 cantons" /></div>

        <div className="c12">
          <Panel
            title="Classement des cantons"
            note="Tous les indicateurs cantonaux du pipeline fusionné. Trier, filtrer, exporter."
            source="Table canton D10 · export CSV complet disponible"
            right={
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
                <input className="search-input" placeholder="Canton, préfecture, code…" value={q} onChange={(e) => { setQ(e.target.value); setPage(0); }} />
                <select className="fs" value={niveau} onChange={(e) => { setNiveau(e.target.value); setPage(0); }}>
                  <option value="">Toutes priorités</option>
                  <option value="Haute">Haute</option>
                  <option value="Moyenne">Moyenne</option>
                  <option value="Faible">Faible</option>
                </select>
                <button className={`chip ${onlyZb ? "on" : ""}`} aria-pressed={onlyZb} onClick={() => { setOnlyZb((v) => !v); setPage(0); }}>
                  Zones blanches
                </button>
                <a className="tbtn" href="/api/export/canton.csv" download>Télécharger CSV</a>
              </div>
            }
          >
            <div className="tblwrap">
              <table className="tbl tbl-compact">
                <thead>
                  <tr>{COLS.map(([k, l, kind]) => th(k, l, kind))}</tr>
                </thead>
                <tbody>
                  {slice.map((c) => (
                    <tr key={c.canton_id} className={filters.prefecture === c.prefecture && c.zone_blanche ? "" : ""}>
                      <td className="strong">
                        {c.canton}
                        {c.zone_blanche && <> <Pill tone="haute">ZB</Pill></>}
                      </td>
                      <td>{c.prefecture}</td>
                      <td>{c.region}</td>
                      <td className="n">{fmt(c.population)}</td>
                      <td className="n">{fmt(c.densite_hab_km2)}</td>
                      <td className="n">{pct(c.couverture_mobile_pct)}</td>
                      <td className="n">{pct(c.couverture_combinee_pct)}</td>
                      <td className="n">{fmt(c.n_mobile_money)}</td>
                      <td className="n">{fmt(c.n_agences)}</td>
                      <td className="n">{fmt(c.n_ecoles)}</td>
                      <td className="n">{dec(c.score_priorite, 1)}</td>
                      <td><Pill tone={levelClass(c.niveau_priorite)}>{c.niveau_priorite}</Pill></td>
                    </tr>
                  ))}
                  {!slice.length && (
                    <tr><td colSpan={12} className="muted">Aucun canton ne correspond à ces filtres.</td></tr>
                  )}
                </tbody>
              </table>
            </div>
            <div className="pager">
              <button disabled={safePage === 0} onClick={() => setPage((p) => Math.max(0, p - 1))}>←</button>
              <span>{safePage + 1} / {pages} · {fmt(rows.length)} cantons</span>
              <button disabled={safePage >= pages - 1} onClick={() => setPage((p) => Math.min(pages - 1, p + 1))}>→</button>
            </div>
          </Panel>
        </div>

        <div className="c12">
          <Panel
            title="Zones blanches — liste de priorisation"
            note="Cantons sous 50 % de couverture mobile et ≥ 10 000 habitants, triés par score de priorité (F26)."
            source="Score F26 = 50 % population non couverte + 35 % densité non couverte + 15 % écart de service mobile"
          >
            <div className="tblwrap">
              <table className="tbl tbl-compact">
                <thead>
                  <tr>
                    <th>#</th>
                    <th>Canton</th>
                    <th>Préfecture</th>
                    <th>Région</th>
                    <th className="n">Population</th>
                    <th className="n">Couv. mobile</th>
                    <th className="n">Couv. combinée</th>
                    <th className="n">Points MM</th>
                    <th className="n">Agences</th>
                    <th className="n">Écoles</th>
                    <th className="n">Distance route</th>
                    <th className="n">Score</th>
                    <th>Priorité</th>
                  </tr>
                </thead>
                <tbody>
                  {zones.map((z, i) => (
                    <tr key={z.canton_id}>
                      <td className="n">{i + 1}</td>
                      <td className="strong">{z.canton}</td>
                      <td>{z.prefecture}</td>
                      <td>{z.region}</td>
                      <td className="n">{fmt(z.population)}</td>
                      <td className="n">{pct(z.couverture_mobile_pct)}</td>
                      <td className="n">{pct(z.couverture_combinee_pct)}</td>
                      <td className="n">{fmt(z.n_mobile_money)}</td>
                      <td className="n">{fmt(z.n_agences)}</td>
                      <td className="n">{fmt(z.n_ecoles)}</td>
                      <td className="n">{dec(z.distance_route_km, 2)} km</td>
                      <td className="n">{dec(z.score_priorite, 1)}</td>
                      <td><Pill tone={levelClass(z.niveau_priorite)}>{z.niveau_priorite}</Pill></td>
                    </tr>
                  ))}
                  {!zones.length && (
                    <tr><td colSpan={13} className="muted">Aucune zone blanche dans ce périmètre.</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          </Panel>
        </div>
      </div>
    </div>
  );
}
