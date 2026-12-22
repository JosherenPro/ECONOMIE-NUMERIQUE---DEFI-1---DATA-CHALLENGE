import { useMemo, useState } from "react";
import { ResponsiveContainer, LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip } from "recharts";
import { Panel, Kpi, ChartTip, Pill, StatLine } from "../components/ui";
import { fmt, dec, pct, compact, levelClass, SERIES } from "../format";

export default function Recommandations({ data }) {
  const recos = data.recommandations;
  const opt = data.optimisation;
  const [pilier, setPilier] = useState("");
  const [priorite, setPriorite] = useState("");
  const [type, setType] = useState("");

  const piliers = useMemo(() => [...new Set(recos.map((r) => r.pilier))].sort(), [recos]);
  const types = useMemo(() => [...new Set(recos.map((r) => r.type))].sort(), [recos]);

  const rows = useMemo(
    () =>
      recos.filter((r) => {
        if (pilier && r.pilier !== pilier) return false;
        if (priorite && r.priorite !== priorite) return false;
        if (type && r.type !== type) return false;
        return true;
      }),
    [recos, pilier, priorite, type]
  );

  const sites = opt.sites || [];
  const totalGain = recos.reduce((s, r) => s + (r.impact_incremental || 0), 0);

  return (
    <div className="page is-active">
      <div className="grid">
        <div className="c3"><Kpi label="Recommandations" value={fmt(recos.length)} unit="actions" tag="F33" tagTone="ok" note={`${piliers.length} piliers · ${types.length} types`} /></div>
        <div className="c3"><Kpi label="Sites optimisés (glouton)" value={fmt(opt.k)} unit="sites" tag="F29" tagTone="est" note={`Rayon ${dec(opt.rayon_km, 1)} km autour d'un marché`} /></div>
        <div className="c3"><Kpi label="Population supplémentaire couverte" value={compact(opt.population_supplementaire)} unit="hab." tag="F29" tagTone="est" note={`Couverture ${pct(opt.couverture_actuelle_pct)} → ${pct(opt.couverture_finale_pct)}`} /></div>
        <div className="c3"><Kpi label="Impact cumulé des sites" value={compact(totalGain)} unit="hab." tag="F29 / F30" tagTone="est" note="Habitants à moins de 1 km d'un point MM" /></div>

        <div className="c12">
          <Panel
            title="Recommandations priorisées"
            note="Chaque action est rattachée à un territoire, un pilier et un KPI source. Les impacts incrémentaux ne sont comptés qu'une fois."
            source="F28 cibles d'agents · F29 optimisation gloutonne · F32 parité · F33 synthèse"
            right={
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                <select className="fs" value={pilier} onChange={(e) => setPilier(e.target.value)}>
                  <option value="">Tous les piliers</option>
                  {piliers.map((p) => <option key={p} value={p}>{p}</option>)}
                </select>
                <select className="fs" value={priorite} onChange={(e) => setPriorite(e.target.value)}>
                  <option value="">Toutes priorités</option>
                  <option value="Haute">Haute</option>
                  <option value="Moyenne">Moyenne</option>
                  <option value="Faible">Faible</option>
                </select>
                <select className="fs" value={type} onChange={(e) => setType(e.target.value)}>
                  <option value="">Tous les types</option>
                  {types.map((t) => <option key={t} value={t}>{t}</option>)}
                </select>
              </div>
            }
          >
            <div className="reco-grid">
              {rows.slice(0, 40).map((r, i) => (
                <div className="reco" key={r.id}>
                  <div>
                    <div className="reco-tete">
                      <span className="reco-rang">{i + 1}</span>
                      <span className="reco-titre">{r.territoire}</span>
                      <span className="reco-dom">{r.pilier}</span>
                      <Pill tone={levelClass(r.priorite)}>{r.priorite}</Pill>
                    </div>
                    <p>{r.justification}</p>
                    <p className="mono muted">
                      {r.prefecture ? `${r.prefecture} · ${r.region}` : r.region} · source {r.source_kpi}
                    </p>
                  </div>
                  <div className="reco-preuve">
                    <div><b>{fmt(r.quantite)}</b>{r.unite}</div>
                    {r.impact_incremental > 0 && (
                      <div><b className="up">+{fmt(r.impact_incremental)}</b>habitants à 1 km</div>
                    )}
                    <div><b>{r.priorite}</b>priorité</div>
                    <div><b>{r.id}</b>identifiant</div>
                  </div>
                </div>
              ))}
              {!rows.length && <div className="muted mt3">Aucune recommandation pour ces filtres.</div>}
            </div>
            {rows.length > 40 && (
              <div className="note-fig">Affichage des 40 premières recommandations sur {rows.length} filtrées.</div>
            )}
          </Panel>
        </div>

        <div className="c12">
          <div className="reco-side">
            <Panel
              title="Courbe d'optimisation (F29)"
              note="Couverture cumulée de la population à moins de 1 km d'un point mobile money en ajoutant des sites sur des marchés."
              source="Algorithme glouton sur 1 078 marchés · rayon 1 km"
            >
              <ResponsiveContainer width="100%" height={240}>
                <LineChart data={opt.curve || []} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
                  <CartesianGrid stroke="var(--grid)" vertical={false} />
                  <XAxis dataKey="sites" tick={{ fontSize: 10, fill: "var(--ink-3)" }} axisLine={false} tickLine={false} />
                  <YAxis domain={["auto", "auto"]} tick={{ fontSize: 10, fill: "var(--ink-3)" }} axisLine={false} tickLine={false} tickFormatter={(v) => `${v} %`} />
                  <Tooltip content={<ChartTip formatter={(v) => pct(v)} />} />
                  <Line isAnimationActive={false} type="monotone" dataKey="couverture_pct" name="Couverture (%)" stroke="var(--s1)" strokeWidth={2} dot={{ r: 3 }} />
                </LineChart>
              </ResponsiveContainer>
              <div className="callout mt3">
                <b>{opt.k} sites</b> ajoutés sur les marchés les plus peuplés hors couverture 1 km font passer la
                couverture de <b>{pct(opt.couverture_actuelle_pct)}</b> à <b>{pct(opt.couverture_finale_pct)}</b>,
                soit <b>+{fmt(opt.population_supplementaire)} habitants</b>.
              </div>
            </Panel>

            <Panel title="Répartition par pilier" note="Nombre de recommandations par pilier.">
              {piliers.map((p) => {
                const n = recos.filter((r) => r.pilier === p).length;
                return (
                  <div className="detail-kv" key={p}>
                    <span className="k" style={{ fontSize: 12 }}>{p}</span>
                    <span className="v">{n}</span>
                  </div>
                );
              })}
            </Panel>

            <Panel title="Top 15 sites optimisés" note="Marchés classés par gain incrémental d'habitants à moins de 1 km." source="F29 · optimisation gloutonne">
              <div className="tblwrap table-scroll" style={{ maxHeight: 320 }}>
                <table className="tbl tbl-compact">
                  <thead><tr><th>#</th><th>Marché</th><th>Canton</th><th className="n">Gain hab.</th></tr></thead>
                  <tbody>
                    {sites.slice(0, 15).map((s) => (
                      <tr key={s.rang}>
                        <td className="n">{s.rang}</td>
                        <td className="strong">{s.marche}</td>
                        <td>{s.canton}</td>
                        <td className="n">+{fmt(s.gain_hab)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Panel>
          </div>
        </div>
      </div>
    </div>
  );
}
