import { useMemo, useState } from "react";
import { Panel, Pill } from "../../components/ui";
import { fmt, levelClass } from "../../format";
import { exporterCsv } from "../../lib/csv";

const PAGE_SIZE = 15;

const TYPES = {
  zone_blanche: "Zone blanche à couvrir",
  site_mm: "Nouveau point sur un marché",
  cible_mm: "Points à ajouter par préfecture",
  parite: "Ajouter un second opérateur",
  datacenter: "Datacenter",
  donnees: "Publication de données",
  education: "Écoles",
  fibre: "Fibre",
  genre: "Écart femmes-hommes",
};

const DOMAINES = {
  "Densification mobile money": "Plus de points mobile money",
  "Souveraineté numérique": "Datacenters et fibre",
  "Données & transparence": "Publication des données",
  "Inclusion éducative": "Écoles connectées",
};
const nomPilier = (p) => {
  const nom = p.split("— ").pop();
  return DOMAINES[nom] || nom;
};

function libelle(r, marche) {
  if (r.type === "site_mm") return marche ? `Ouvrir un point mobile money : ${marche}` : "Ouvrir un point mobile money";
  if (r.type === "cible_mm") return `Ajouter ${fmt(r.quantite)} points mobile money`;
  if (r.type === "parite") return "Implanter un second opérateur";
  return r.justification;
}

// Les zones blanches d'abord, puis les sites (gain calculé), puis les préfectures par points manquants, puis le reste.
const groupe = (r) => (r.type === "zone_blanche" ? 0 : r.impact_incremental > 0 ? 1 : r.type === "cible_mm" ? 2 : 3);

function classer(recos, sites) {
  return [...recos]
    .sort((a, b) => groupe(a) - groupe(b) || b.impact_incremental - a.impact_incremental || b.quantite - a.quantite)
    .map((r, i) => {
      const site = r.type === "site_mm"
        ? sites.find((s) => s.canton === r.territoire && s.gain_hab === r.impact_incremental)
        : null;
      return { ...r, rang: i + 1, action: libelle(r, site?.marche) };
    });
}

const CSV = [
  ["rang", "rang"], ["identifiant", "id"], ["domaine", "pilier"], ["type", "type"],
  ["territoire", "territoire"], ["prefecture", "prefecture"], ["region", "region"], ["action", "action"],
  ["quantite", "quantite"], ["unite", "unite"], ["habitants_gagnes", "impact_incremental"],
  ["priorite", "priorite"], ["indicateur_suivi", "indicateur_suivi"], ["indicateur_source", "source_kpi"], ["justification", "justification"],
].map(([titre, cle]) => [titre, (r) => (cle === "pilier" ? nomPilier(r[cle]) : r[cle])]);

export default function RecoTable({ recos, sites }) {
  const [filtres, setFiltres] = useState({ pilier: "", priorite: "", type: "" });
  const [page, setPage] = useState(0);

  const toutes = useMemo(() => classer(recos, sites), [recos, sites]);
  const rows = toutes.filter((r) => Object.entries(filtres).every(([k, v]) => !v || r[k] === v));
  const pages = Math.max(1, Math.ceil(rows.length / PAGE_SIZE));
  const courante = Math.min(page, pages - 1);

  const select = (cle, vide, options) => (
    <select
      className="fs"
      aria-label={vide}
      value={filtres[cle]}
      onChange={(e) => { setFiltres((f) => ({ ...f, [cle]: e.target.value })); setPage(0); }}
    >
      <option value="">{vide}</option>
      {options.map(([valeur, texte]) => <option key={valeur} value={valeur}>{texte}</option>)}
    </select>
  );
  const distinct = (cle) => [...new Set(recos.map((r) => r[cle]))].sort();

  return (
    <Panel
      title="Détail des actions"
      aide={<><b>Mode d'emploi</b>Filtrez par domaine, priorité ou type. Le fichier CSV reprend les lignes filtrées.<b>Habitants concernés</b>Pour une zone blanche : habitants sans réseau mobile, à couvrir. Pour un nouveau point : habitants qui se retrouvent à moins de 1 km d'un point mobile money. Les mêmes personnes ne sont pas comptées deux fois.</>}
      lecture="Les zones blanches passent en premier, puis les nouveaux points, classés par nombre d'habitants. La priorité suit le score du canton (ou de la préfecture). Une action mieux classée peut donc avoir une priorité plus faible. Les actions sans gain calculé viennent ensuite."
      right={
        <>
          {select("pilier", "Tous les domaines", distinct("pilier").map((p) => [p, nomPilier(p)]))}
          {select("priorite", "Toutes priorités", ["Haute", "Moyenne", "Faible"].map((p) => [p, p]))}
          {select("type", "Tous les types", distinct("type").map((t) => [t, TYPES[t] || t]))}
          <button type="button" className="tbtn" onClick={() => exporterCsv("recommandations_togo.csv", CSV, rows)} disabled={!rows.length}>Exporter en CSV</button>
        </>
      }
    >
      <div className="tblwrap">
        <table className="tbl tbl-compact">
          <thead>
            <tr><th className="n">Rang</th><th>Territoire</th><th>Action</th><th className="n">Habitants concernés</th><th>Suivi chaque année</th><th>Priorité</th></tr>
          </thead>
          <tbody>
            {rows.slice(courante * PAGE_SIZE, (courante + 1) * PAGE_SIZE).map((r) => (
              <tr key={r.id}>
                <td className="n">{r.rang}</td>
                <td>
                  <span className="strong">{r.territoire}</span>
                  <div className="muted">{r.prefecture && r.prefecture !== r.territoire ? `${r.prefecture} · ` : ""}{r.region}</div>
                </td>
                <td>{r.action}</td>
                <td className="n">
                  {r.type === "zone_blanche" ? <>{fmt(r.quantite)}<div className="muted">à couvrir</div></>
                    : r.impact_incremental > 0 ? <>+{fmt(r.impact_incremental)}<div className="muted">à 1 km d'un point</div></> : "—"}
                </td>
                <td>{r.indicateur_suivi}</td>
                <td><Pill tone={levelClass(r.priorite)}>{r.priorite}</Pill></td>
              </tr>
            ))}
            {!rows.length && <tr><td colSpan={6} className="muted">Aucune action pour ces filtres.</td></tr>}
          </tbody>
        </table>
      </div>
      <div className="pager">
        <button type="button" aria-label="Page précédente" disabled={courante === 0} onClick={() => setPage(courante - 1)}>←</button>
        <span>{courante + 1} / {pages} · {fmt(rows.length)} actions</span>
        <button type="button" aria-label="Page suivante" disabled={courante >= pages - 1} onClick={() => setPage(courante + 1)}>→</button>
      </div>
    </Panel>
  );
}
