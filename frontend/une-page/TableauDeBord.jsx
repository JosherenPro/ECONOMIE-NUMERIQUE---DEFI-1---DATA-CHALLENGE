import { useEffect, useMemo, useState } from "react";
import { Landmark, Smartphone, TriangleAlert, WifiOff } from "lucide-react";
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, LabelList } from "recharts";
import { COUCHES, COUCHES_SCORE, COUCHES_DEPART, Couche, PanneauCouches } from "./CouchesCarte";
import MapCantons from "../src/components/MapCantons";
import { Panel, ChartTip } from "../src/components/ui";
import { filterCantons, aggCantons, uniq, trier } from "../src/lib/agg";
import { fmt, dec, pct, compact } from "../src/format";
import { api } from "../src/api";
import { TERMES } from "../src/lexique";

const INDICATEURS = [
  ["couverture_mobile_pct", "Couverture du réseau mobile"],
  ["population_sans_reseau", "Habitants sans réseau mobile"],
  ["score_priorite", "Score de priorité"],
  ["couverture_combinee_pct", "Près d'un service numérique"],
  ["part_habitants_gt10km_financier_pct", "Loin d'un service financier"],
  ["indice_acces", "Indice d'accès numérique"],
  ["indice_services_proximite", "Indice des services publics"],
  ["part_fibre_terrestre_km", "Câbles fibre et cuivre"],
  ["population", "Population"],
];

const axe = { tick: { fontSize: 11, fill: "var(--ink-3)" }, axisLine: false, tickLine: false };
const SANS_CLAIR = "#f7bd9f"; // même orange, plus pâle : donnée à vérifier
const MAX_BARRES = 12;
const GRAND_ECRAN = window.innerWidth > 1100; // la fiche tient à côté du pays

function Carton({ ton, icone: Icone, valeur, unite, nom, note, alerte }) {
  return (
    <div className={`up-kpi ${ton}`}>
      <div>
        <div className="v">{valeur} {unite && <small>{unite}</small>}</div>
        <div className="l">{nom}</div>
        <div className="d">{note}</div>
        {alerte && <div className="d a">{alerte}</div>}
      </div>
      <Icone size={22} aria-hidden="true" />
    </div>
  );
}

// noms des services du canton ou du territoire filtré ; pour tout le pays, seulement les meilleurs emplacements proposés
function Lieux({ rows, sites, pays }) {
  const [points, setPoints] = useState(null);
  const charger = () => Promise.all([api("/data/points_agences.geojson"), api("/data/points_services.geojson")])
    .then(([a, s]) => setPoints([a, s].map((g) => g.features.map((f) => f.properties)))).catch(() => {});
  const cantons = new Map(rows.map((r) => [r.canton_id, r.canton]));
  const ici = (liste) => liste.filter((p) => cantons.has(p.canton_id));
  const groupes = [
    ...(points && !pays ? [
      ["Agences télécom", ici(points[0]).map((p) => [p.etab_nom, p.canton_id])],
      ["Banques, microfinances, distributeurs", ici(points[1]).filter((p) => ["banque", "microfinance", "distributeur"].includes(p.type)).map((p) => [p.etab_nom, p.canton_id])],
    ] : []),
    ["Où ouvrir des points mobile money", ici(sites).sort((a, b) => a.rang - b.rang).slice(0, 10).map((s) => [`${s.marche} (+${fmt(s.gain_hab)} hab.)`, s.canton_id])],
  ];
  return (
    <details className="up-lieux" onToggle={(e) => e.currentTarget.open && charger()}>
      <summary>{pays ? "10 meilleurs emplacements mobile money" : "Liste des lieux"}</summary>
      <div>
        {groupes.map(([nom, liste]) => (
          <section key={nom}>
            <b>{nom}</b>
            {liste.length ? <ul>{liste.map(([lieu, id], i) => <li key={i}>{lieu} <span>· {cantons.get(id)}</span></li>)}</ul> : <p>Aucun</p>}
          </section>
        ))}
      </div>
    </details>
  );
}

// sans canton choisi, la fiche donne les totaux du territoire
function Fiche({ canton: c, agg, territoire, fermer, children }) {
  const v = c || agg;
  const lignes = [
    ["Population", fmt(v.population)],
    ["Réseau mobile", c?.couverture_mobile_pct === 0 ? "0 % (à vérifier)" : pct(c ? c.couverture_mobile_pct : agg.couverture_mobile)],
    c ? ["Score de priorité", dec(c.score_priorite, 1)] : ["Cantons", fmt(agg.n)],
    ["Mobile money", fmt(c ? c.n_mobile_money : agg.n_mm)],
    ["Agences télécom", fmt(v.n_agences)],
    ["Banques et microfin.", fmt(v.n_banques + v.n_microfinance)],
    ["Écoles", fmt(v.n_ecoles)],
    ["Santé", fmt(v.n_sante)],
  ];
  return (
    <div className="up-fiche">
      <div className="t">
        {c
          ? <span><b>{c.canton}</b> · {c.prefecture}, {c.region}{c.zone_blanche && " · zone blanche"}{c.zone_blanche_a_verifier && " à vérifier"}</span>
          : <span><b>{territoire}</b> · cliquez un canton pour lire ses chiffres</span>}
        {c && <button type="button" onClick={fermer} aria-label="Fermer la fiche">×</button>}
      </div>
      <dl>{lignes.map(([k, val]) => <div key={k}><dt>{k}</dt><dd>{val}</dd></div>)}</dl>
      {children}
    </div>
  );
}

const popAZero = (rows) => rows.reduce((s, r) => s + (r.couverture_mobile_pct === 0 ? r.population : 0), 0);

function Definition({ terme }) {
  return <><b>{terme.terme}</b>{terme.def}</>;
}

export default function TableauDeBord({ data, filters }) {
  const [indicateur, setIndicateur] = useState("couverture_mobile_pct");
  const [vue, setVue] = useState("territoire");
  const [couches, setCouches] = useState(COUCHES_DEPART);
  const [choisi, setChoisi] = useState(null);
  const [cadre, setCadre] = useState(false); // un canton pris dans le tableau est recentré, pas un canton cliqué

  const rows = useMemo(() => filterCantons(data.cantons, filters), [data, filters]);
  const agg = useMemo(() => aggCantons(rows), [rows]);
  const national = useMemo(() => aggCantons(data.cantons), [data]);
  const pays = (v) => (filters.region || filters.prefecture ? ` · Togo : ${v}` : "");
  const aZero = data.cantons.filter((r) => r.couverture_mobile_pct === 0);
  const popZero = popAZero(rows);
  const { poids } = data.summary.score_priorite;
  const choisir = (id, cadrer = false) => { setChoisi(id); setCadre(cadrer); };
  useEffect(() => setChoisi(null), [filters.region, filters.prefecture]);
  const zones = useMemo(() => trier(rows.filter((c) => c.zone_blanche), { key: "score_priorite", dir: -1 }), [rows]);
  const idsCantons = useMemo(() => new Set(rows.map((c) => c.canton_id)), [rows]);
  const detail = rows.find((c) => c.canton_id === choisi);

  const idChoisi = detail?.canton_id;
  const selection = useMemo(
    () => idChoisi && { url: "/data/cantons.geojson", couleur: "#ffce00", contour: 4, cadre, filtre: (p) => p.canton_id === idChoisi },
    [idChoisi, cadre]
  );

  // une maille plus fine que le filtre : pays → régions → préfectures → cantons
  const maille = filters.prefecture ? "canton" : filters.region ? "prefecture" : "region";
  const nomMaille = { canton: "canton", prefecture: "préfecture", region: "région" }[maille];
  const territoires = useMemo(
    () => uniq(rows.map((r) => r[maille])).map((nom) => {
      const siens = rows.filter((r) => r[maille] === nom);
      const a = aggCantons(siens);
      const zero = popAZero(siens);
      return { nom, population: a.population, couverts: a.population - a.population_sans_reseau, sans: a.population_sans_reseau - zero, zero,
        partHorsZero: a.population > zero ? (100 * (a.population_sans_reseau - zero)) / (a.population - zero) : null, part: 100 - a.couverture_mobile, mm: a.mm_pour_10k };
    }),
    [rows, maille]
  );
  const parPopulation = trier(territoires, { key: "population", dir: -1 }).slice(0, MAX_BARRES);
  const parPart = trier(parPopulation, { key: "part", dir: -1 });
  const tronque = territoires.length > MAX_BARRES && `Les ${MAX_BARRES} ${nomMaille}s les plus peuplés, sur ${territoires.length}.`;

  const somme = (cle) => rows.reduce((s, r) => s + (Number(r[cle]) || 0), 0);
  const barresMM = vue === "territoire"
    ? trier(parPopulation.map((t) => ({ nom: t.nom, valeur: t.mm })), { key: "valeur", dir: -1 })
    : [
        { nom: "Togocom et Moov", valeur: somme("n_mm_multi") },
        { nom: "Togocom seul", valeur: somme("n_mm_togocom") },
        { nom: "Moov seul", valeur: somme("n_mm_moov") },
        { nom: "Non précisé", valeur: somme("n_mm_nsp") },
      ];
  const seuil = (niveau) => Math.min(...data.cantons.filter((c) => c.niveau_priorite === niveau).map((c) => c.score_priorite));
  const formatMM = (v) => (vue === "territoire" ? dec(v, 1) : `${fmt(v)} (${pct(agg.n_mm ? (100 * v) / agg.n_mm : 0, 0)})`.replace(/ /g, "\u00a0"));

  return (
    <main className="up-grille">
      <section className="up-kpis" aria-label="Chiffres clés">
        <Carton ton="rouge" icone={WifiOff} valeur={fmt(agg.population_sans_reseau)} nom="Habitants sans réseau mobile"
          note={`${pct(100 - agg.couverture_mobile)} de la population${pays(pct(100 - national.couverture_mobile))}`}
          alerte={popZero > 0 && `dont ${fmt(popZero)} à vérifier (cantons à 0 %)`} />
        <Carton ton="orange" icone={TriangleAlert} valeur={fmt(agg.zones_blanches)} unite={agg.zones_blanches > 1 ? "cantons" : "canton"} nom="Zones blanches"
          note={`${fmt(agg.pop_zones_blanches)} habitants${pays(`${fmt(national.zones_blanches)} cantons`)}`} />
        <Carton ton="bleu" icone={Smartphone} valeur={dec(agg.mm_pour_10k, 1)} nom="Points mobile money pour 10 000 hab."
          note={`${fmt(agg.n_mm)} points${pays(dec(national.mm_pour_10k, 1))}`} />
        <Carton ton="vert" icone={Landmark} valeur={pct(agg.part_gt10km_financier)} nom="À plus de 10 km d'un service financier"
          note={`${fmt(agg.habitants_gt10km_financier)} habitants${pays(pct(national.part_gt10km_financier))}`} />
      </section>

      <Panel
        className="up-table"
        title="Zones blanches prioritaires"
        aide={<><Definition terme={TERMES.zoneBlanche} /><Definition terme={TERMES.aVerifier} />
          {`${fmt(aZero.filter((c) => c.n_mobile_money > 0).length)} des ${fmt(aZero.length)} cantons à 0 % du pays ont pourtant des points mobile money.`}
          <b>{TERMES.score.terme}</b>Plus il est haut, plus le canton est à traiter en premier. Il additionne : {poids.map((p) => `${p.libelle.toLowerCase()} (${dec(p.poids_pct, 0)} %)`).join(", ")}.</>}
        lecture={zones.length > 0 && <>Tri par score de priorité.{zones.some((z) => z.zone_blanche_a_verifier) &&  " * 0 % à vérifier avant d'agir."}</>}
      >
        {zones.length === 0 ? <p className="muted">Aucune zone blanche dans ce territoire.</p> : (
          <table className="tbl tbl-compact">
            <thead><tr><th>Canton</th><th className="n">Habitants</th><th className="n">Réseau</th><th className="n">Score</th></tr></thead>
            <tbody>
              {zones.map((z) => (
                <tr key={z.canton_id} onClick={() => choisir(z.canton_id, true)} className={z.canton_id === choisi ? "ligne-choisie" : ""}>
                  <td>
                    <button type="button" className="up-lien">{z.canton}</button>
                    <small>{z.prefecture}</small>
                  </td>
                  <td className="n">{fmt(z.population)}</td>
                  <td className="n">{pct(z.couverture_mobile_pct, 0)}{z.zone_blanche_a_verifier && "*"}</td>
                  <td className="n">{dec(z.score_priorite, 0)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Panel>

      <Panel
        className="up-g1"
        title={`Habitants avec et sans réseau mobile par ${nomMaille}`}
        aide={<><Definition terme={TERMES.reseau} /><Definition terme={TERMES.sansReseau} />
          <b>Sans réseau, donnée douteuse</b>Habitants des cantons où la source indique 0 % de couverture. Ce zéro peut être réel ou venir d'une case non remplie. {fmt(aZero.filter((c) => c.n_mobile_money > 0).length)} de ces {fmt(aZero.length)} cantons ont pourtant des points mobile money : à vérifier sur le terrain.</>}
        lecture={(parPart.length > 1 && parPart[0].part - parPart[1].part >= 0.1 || tronque) && <>
          {parPart.length > 1 && parPart[0].part - parPart[1].part >= 0.1 && <><b>{parPart[0].nom}</b> est le territoire le plus touché  : {pct(parPart[0].part)} des habitants sans réseau{parPart[0].zero > 0 && (parPart[0].partHorsZero === null ? ", mais tous ses cantons sont à 0 % : à vérifier" : `, ou ${pct(parPart[0].partHorsZero)} sans compter les cantons à 0 %`)}. </>}{tronque}
        </>}
      >
        <div className="legend">
          <span className="lg"><span className="key" style={{ background: "var(--s1)" }} />Avec réseau</span>
          <span className="lg"><span className="key" style={{ background: "var(--s2)" }} />Sans réseau</span>
          <span className="lg"><span className="key" style={{ background: SANS_CLAIR }} />Sans réseau, donnée douteuse</span>
        </div>
        <div className="up-graphe">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={parPart} layout="vertical" margin={{ top: 0, right: 52, left: 0, bottom: 0 }}>
              <CartesianGrid stroke="var(--grid)" horizontal={false} />
              <XAxis type="number" {...axe} tickFormatter={compact} />
              <YAxis type="category" dataKey="nom" width={96} interval={0} {...axe} />
              <Tooltip content={<ChartTip formatter={(v) => `${fmt(v)} hab.`} />} />
              <Bar isAnimationActive={false} dataKey="couverts" name="Avec réseau" stackId="a" fill="var(--s1)" maxBarSize={26} />
              <Bar isAnimationActive={false} dataKey="sans" name="Sans réseau" stackId="a" fill="var(--s2)" maxBarSize={26} />
              <Bar isAnimationActive={false} dataKey="zero" name="Sans réseau, donnée douteuse" stackId="a" fill={SANS_CLAIR} maxBarSize={26}>
                <LabelList dataKey="part" position="right" formatter={(v) => pct(v).replace(" ", "\u00a0")} style={{ fontSize: 11, fill: "var(--ink)" }} />
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </Panel>

      <Panel
        className="up-g2"
        title={vue === "territoire" ? "Points mobile money pour 10 000 habitants" : "Points mobile money par opérateur"}
        lecture={vue === "territoire" && tronque}
        right={
          <div className="seg">
            <button type="button" aria-pressed={vue === "territoire"} onClick={() => setVue("territoire")}>Par {nomMaille}</button>
            <button type="button" aria-pressed={vue === "operateur"} onClick={() => setVue("operateur")}>Par opérateur</button>
          </div>
        }
      >
        <div className="up-graphe">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={barresMM} layout="vertical" margin={{ top: 0, right: vue === "territoire" ? 52 : 92, left: 0, bottom: 0 }}>
              <XAxis type="number" hide />
              <YAxis type="category" dataKey="nom" width={110} interval={0} {...axe} />
              <Tooltip cursor={{ fill: "var(--surface-2)" }} content={<ChartTip formatter={formatMM} />} />
              <Bar isAnimationActive={false} dataKey="valeur" name={vue === "territoire" ? "Points pour 10 000 hab." : "Points"} fill="var(--s1)" maxBarSize={26}>
                <LabelList dataKey="valeur" position="right" formatter={formatMM} style={{ fontSize: 11, fill: "var(--ink)" }} />
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </Panel>

      <Panel
        className="up-carte"
        title="Carte par canton"
        expandable
        aide={<><Definition terme={TERMES.reseau} /><Definition terme={TERMES.service} /><b>Priorité</b>Score de 0 à 100. Rouge : à partir de {dec(seuil("Haute"), 1)}. Orange : à partir de {dec(seuil("Moyenne"), 1)}. Vert : en dessous. Un petit canton peut être en rouge : regardez aussi sa population.</>}
        right={
          <select className="fs" aria-label="Indicateur de la carte" value={indicateur} onChange={(e) => setIndicateur(e.target.value)}>
            {INDICATEURS.map(([cle, nom]) => <option key={cle} value={cle}>{nom}</option>)}
          </select>
        }
      >
        <MapCantons metric={indicateur} filters={filters} selectedId={detail?.canton_id} onSelect={(p) => choisir(p.canton_id)} zoomPays={8} margeDroite={GRAND_ECRAN ? 215 : 0}>
          {(indicateur === "score_priorite" ? COUCHES_SCORE : COUCHES).filter((c) => couches.includes(c.cle)).map((c) => (
            <Couche key={c.cle} couche={c} sites={data.optimisation.sites} cantons={idsCantons} filters={filters} />
          ))}
          {selection && <Couche couche={selection} cantons={idsCantons} filters={filters} />}
        </MapCantons>
        <PanneauCouches liste={indicateur === "score_priorite" ? COUCHES_SCORE : COUCHES} actives={couches} setActives={setCouches} />
        <Fiche canton={detail} agg={agg} territoire={filters.prefecture || filters.region || "Togo"} fermer={() => setChoisi(null)}>
          <Lieux rows={detail ? [detail] : rows} sites={data.optimisation.sites} pays={!detail && !filters.region && !filters.prefecture} />
        </Fiche>
      </Panel>
    </main>
  );
}
