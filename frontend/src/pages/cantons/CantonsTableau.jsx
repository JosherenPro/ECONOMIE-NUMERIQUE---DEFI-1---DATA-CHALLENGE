import { useMemo, useState } from "react";
import { Panel, Pill, ThTri } from "../../components/ui";
import { fmt, dec, pct, levelClass } from "../../format";
import { trier } from "../../lib/agg";
import { TERMES } from "../../lexique";

const PAGE_SIZE = 15;

const COLS = [
  ["canton", "Canton", "text"],
  ["prefecture", "Préfecture", "text"],
  ["population", "Population", "num"],
  ["couverture_mobile_pct", "Réseau mobile (%)", "num"],
  ["couverture_combinee_pct", "Près d'un service (%)", "num"],
  ["n_mobile_money", "Points mobile money", "num"],
  ["score_priorite", "Score de priorité", "num"],
  ["niveau_priorite", "Niveau de priorité", "text"],
];

const COUVERTURES = [
  ["zone_blanche", "Zones blanches"],
  ["zone_blanche_a_verifier", "Zones blanches à vérifier (0 %)"],
  ["petit_canton_peu_couvert", "Petits cantons peu couverts"],
];

// équipements et enclavement, ajoutés quand on ne regarde que les cantons mal couverts
const COLS_ZB = [
  ["n_agences", "Agences", "num"],
  ["n_ecoles", "Écoles", "num"],
  ["distance_route_km", "Distance à la route (km)", "num"],
];

const FORMATS = {
  population: fmt,
  couverture_mobile_pct: pct,
  couverture_combinee_pct: pct,
  n_mobile_money: fmt,
  n_agences: fmt,
  n_ecoles: fmt,
  distance_route_km: (v) => dec(v, 2),
  score_priorite: (v) => dec(v, 1),
};

export default function CantonsTableau({ cantons }) {
  const [q, setQ] = useState("");
  const [niveau, setNiveau] = useState("");
  const [couverture, setCouverture] = useState("");
  const [sort, setSort] = useState({ key: "score_priorite", dir: -1 });
  const [page, setPage] = useState(0);

  const rows = useMemo(() => {
    const out = cantons.filter((c) => {
      if (niveau && c.niveau_priorite !== niveau) return false;
      if (couverture && !c[couverture]) return false;
      if (q && !`${c.canton} ${c.prefecture} ${c.canton_id}`.toLowerCase().includes(q.toLowerCase())) return false;
      return true;
    });
    return trier(out, sort);
  }, [cantons, niveau, couverture, q, sort]);

  const pages = Math.max(1, Math.ceil(rows.length / PAGE_SIZE));
  const safePage = Math.min(page, pages - 1);
  const slice = rows.slice(safePage * PAGE_SIZE, safePage * PAGE_SIZE + PAGE_SIZE);
  const colonnes = couverture ? [...COLS.slice(0, -2), ...COLS_ZB, ...COLS.slice(-2)] : COLS;

  return (
    <Panel
      title="Classement des cantons"
      aide={<><b>Mode d'emploi</b>Cliquez un en-tête pour trier. Le fichier CSV contient tous les cantons et toutes les colonnes.<b>{TERMES.service.terme}</b>{TERMES.service.def}<b>{TERMES.zoneBlanche.terme}</b>{TERMES.zoneBlanche.def}<b>{TERMES.petitCanton.terme}</b>{TERMES.petitCanton.def}</>}
      right={
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
          <input className="search-input" placeholder="Canton, préfecture, code…" value={q} onChange={(e) => { setQ(e.target.value); setPage(0); }} />
          <select className="fs" aria-label="Priorité" value={niveau} onChange={(e) => { setNiveau(e.target.value); setPage(0); }}>
            <option value="">Toutes priorités</option>
            <option value="Haute">Haute</option>
            <option value="Moyenne">Moyenne</option>
            <option value="Faible">Faible</option>
          </select>
          <select className="fs" aria-label="Couverture" value={couverture} onChange={(e) => { setCouverture(e.target.value); setPage(0); }}>
            <option value="">Toutes couvertures</option>
            {COUVERTURES.map(([k, l]) => <option key={k} value={k}>{l}</option>)}
          </select>
          <a className="tbtn" href="/api/export/canton.csv" download>Télécharger CSV</a>
        </div>
      }
    >
      <div className="tblwrap">
        <table className="tbl tbl-compact">
          <thead>
            <tr>{colonnes.map(([k, l, kind]) => <ThTri key={k} cle={k} label={l} kind={kind} sort={sort} onSort={(s) => { setSort(s); setPage(0); }} />)}</tr>
          </thead>
          <tbody>
            {slice.map((c) => (
              <tr key={c.canton_id}>
                <td className="strong">
                  {c.canton}
                  {c.zone_blanche && <> <Pill tone="haute">{c.zone_blanche_a_verifier ? "Zone blanche à vérifier" : "Zone blanche"}</Pill></>}
                  {c.petit_canton_peu_couvert && <> <Pill tone="moyenne">Petit canton peu couvert</Pill></>}
                </td>
                <td>{c.prefecture}</td>
                {colonnes.slice(2, -1).map(([k]) => <td className="n" key={k}>{FORMATS[k](c[k])}</td>)}
                <td><Pill tone={levelClass(c.niveau_priorite)}>{c.niveau_priorite}</Pill></td>
              </tr>
            ))}
            {!slice.length && (
              <tr><td colSpan={colonnes.length} className="muted">Aucun canton ne correspond à ces filtres.</td></tr>
            )}
          </tbody>
        </table>
      </div>
      <div className="pager">
        <button type="button" aria-label="Page précédente" disabled={safePage === 0} onClick={() => setPage(safePage - 1)}>←</button>
        <span>{safePage + 1} / {pages} · {fmt(rows.length)} cantons</span>
        <button type="button" aria-label="Page suivante" disabled={safePage >= pages - 1} onClick={() => setPage(safePage + 1)}>→</button>
      </div>
    </Panel>
  );
}
