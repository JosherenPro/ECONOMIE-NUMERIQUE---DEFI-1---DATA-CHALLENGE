import { useMemo, useState } from "react";
import { Panel, Pill } from "../../components/ui";
import { fmt, levelClass } from "../../format";

const PAGE_SIZE = 15;

const TYPES = {
  site_mm: "Nouveau point sur un marché",
  cible_mm: "Points à ajouter par préfecture",
  parite: "Ajouter un second opérateur",
  datacenter: "Datacenter",
  donnees: "Publication de données",
  education: "Écoles",
  fibre: "Fibre",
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

// Les sites (gain calculé) d'abord, puis les préfectures par points manquants, puis le reste.
const groupe = (r) => (r.impact_incremental > 0 ? 0 : r.type === "cible_mm" ? 1 : 2);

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
  ["priorite", "priorite"], ["indicateur_source", "source_kpi"], ["justification", "justification"],
];

function exporter(rows) {
  const cell = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;
  const lines = [CSV.map(([titre]) => titre), ...rows.map((r) => CSV.map(([, cle]) => cell(cle === "pilier" ? nomPilier(r[cle]) : r[cle])))];
  const blob = new Blob(["\ufeff" + lines.map((l) => l.join(",")).join("\r\n")], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "recommandations_togo.csv";
  a.click();
  URL.revokeObjectURL(url);
}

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
      aide={<><b>Mode d'emploi</b>Filtrez par domaine, priorité ou type. Le fichier CSV reprend les lignes filtrées.<b>Nouveaux habitants à 1 km</b>Habitants qui se retrouvent à moins de 1 km d'un point mobile money. Calculés pour les nouveaux points sur des marchés seulement, sans compter deux fois les mêmes personnes.</>}
      lecture="Le rang suit le nombre de nouveaux habitants à 1 km ; la priorité suit le score du canton (ou de la préfecture). Une action mieux classée peut donc avoir une priorité plus faible. Les actions sans gain calculé viennent ensuite."
      right={
        <>
          {select("pilier", "Tous les domaines", distinct("pilier").map((p) => [p, nomPilier(p)]))}
          {select("priorite", "Toutes priorités", ["Haute", "Moyenne", "Faible"].map((p) => [p, p]))}
          {select("type", "Tous les types", distinct("type").map((t) => [t, TYPES[t] || t]))}
          <button type="button" className="tbtn" onClick={() => exporter(rows)} disabled={!rows.length}>Exporter en CSV</button>
        </>
      }
    >
      <div className="tblwrap">
        <table className="tbl tbl-compact">
          <thead>
            <tr><th className="n">Rang</th><th>Territoire</th><th>Action</th><th className="n">Nouveaux habitants à 1 km</th><th>Priorité</th></tr>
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
                <td className="n">{r.impact_incremental > 0 ? `+${fmt(r.impact_incremental)}` : "—"}</td>
                <td><Pill tone={levelClass(r.priorite)}>{r.priorite}</Pill></td>
              </tr>
            ))}
            {!rows.length && <tr><td colSpan={5} className="muted">Aucune action pour ces filtres.</td></tr>}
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
