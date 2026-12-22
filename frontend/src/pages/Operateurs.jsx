import { useMemo } from "react";
import {
  ResponsiveContainer, PieChart, Pie, Cell, Tooltip, BarChart, Bar, XAxis, YAxis, CartesianGrid,
} from "recharts";
import { Panel, Kpi, ChartTip, Pill, BarList } from "../components/ui";
import { filterCantons } from "../lib/agg";
import { fmt, dec, pct, compact, SERIES } from "../format";

export default function Operateurs({ data, filters }) {
  const rows = useMemo(() => filterCantons(data.cantons, filters), [data.cantons, filters]);
  const nat = data.summary.national;

  const totals = useMemo(() => {
    const s = (k) => rows.reduce((a, c) => a + (Number(c[k]) || 0), 0);
    return {
      togocom: s("n_mm_togocom"),
      moov: s("n_mm_moov"),
      multi: s("n_mm_multi"),
      nsp: s("n_mm_nsp"),
      total: s("n_mobile_money"),
      ag_togocom: s("n_agences_togocom"),
      ag_moov: s("n_agences_moov"),
      ag_total: s("n_agences"),
    };
  }, [rows]);

  const pie = [
    { name: "Multi-opérateurs", value: totals.multi, color: SERIES[2] },
    { name: "Togocom seul", value: totals.togocom, color: SERIES[0] },
    { name: "Non précisé", value: totals.nsp, color: "var(--line-2)" },
    { name: "Moov seul", value: totals.moov, color: SERIES[1] },
  ].filter((d) => d.value > 0);

  const mono = useMemo(
    () => rows.filter((c) => c.mono_operateur).sort((a, b) => b.population - a.population),
    [rows]
  );
  const alerts = useMemo(
    () => rows.filter((c) => c.alerte_parite).sort((a, b) => b.score_priorite - a.score_priorite),
    [rows]
  );

  const byRegion = useMemo(() => {
    const regs = [...new Set(rows.map((c) => c.region))].sort();
    return regs.map((reg) => {
      const sub = rows.filter((c) => c.region === reg);
      const s = (k) => sub.reduce((a, c) => a + (Number(c[k]) || 0), 0);
      return { region: reg, Togocom: s("n_mm_togocom"), Moov: s("n_mm_moov"), Multi: s("n_mm_multi"), Nsp: s("n_mm_nsp") };
    });
  }, [rows]);

  const hist = data.summary.agences_anciennete?.par_annee || [];
  const jours = data.summary.agences_anciennete?.jours_ouverture || [];

  return (
    <div className="page is-active">
      <div className="grid">
        <div className="c3"><Kpi label="Points mobile money" value={fmt(totals.total)} unit="points" tag="Mesure" tagTone="ok" note="Registre dédoublonné" /></div>
        <div className="c3"><Kpi label="Cantons mono-opérateur" value={fmt(rows.filter((c) => c.mono_operateur).length)} unit="cantons" tag="Parité" tagTone="est" note="Un seul opérateur présent" /></div>
        <div className="c3"><Kpi label="Alertes de parité" value={fmt(alerts.length)} unit="cantons" tag="F32" tagTone="est" note="Prioritaires et mono-opérateur" /></div>
        <div className="c3"><Kpi label="Agences télécom" value={fmt(totals.ag_total)} unit="agences" tag="Mesure" tagTone="ok" note={`Togocom ${fmt(totals.ag_togocom)} · Moov ${fmt(totals.ag_moov)}`} /></div>

        <div className="c5">
          <Panel title="Répartition des points mobile money" note="Chaque point est classé une seule fois selon les opérateurs acceptés." source="19 788 points · catégories opérateurs">
            <div style={{ display: "flex", alignItems: "center", gap: 16, flexWrap: "wrap" }}>
              <ResponsiveContainer width="100%" height={240}>
                <PieChart>
                  <Pie isAnimationActive={false} data={pie} dataKey="value" nameKey="name" innerRadius={62} outerRadius={92} paddingAngle={2} stroke="var(--surface)" strokeWidth={2}>
                    {pie.map((d) => <Cell key={d.name} fill={d.color} />)}
                  </Pie>
                  <Tooltip content={<ChartTip formatter={(v) => `${fmt(v)} (${dec((v / totals.total) * 100, 1)} %)`} />} />
                </PieChart>
              </ResponsiveContainer>
              <div style={{ display: "flex", flexDirection: "column", gap: 7, fontSize: 12.5 }}>
                {pie.map((d) => (
                  <span className="lg" key={d.name}>
                    <span className="keydot" style={{ background: d.color }} />
                    {d.name} — <b>{fmt(d.value)}</b> ({dec((d.value / totals.total) * 100, 1)} %)
                  </span>
                ))}
              </div>
            </div>
            <div className="callout mt3">
              <b>{dec((totals.multi / totals.total) * 100, 1)} %</b> des points acceptent plusieurs opérateurs, ce qui limite
              le risque d'enfermement, mais <b>{fmt(totals.moov)}</b> points restent réservés à Moov seul contre{" "}
              <b>{fmt(totals.togocom)}</b> à Togocom seul.
            </div>
          </Panel>
        </div>

        <div className="c7">
          <Panel title="Points mobile money par région et opérateur" note="Empilement des catégories d'opérateurs." source="Registre opérateurs · Géoportail">
            <ResponsiveContainer width="100%" height={300}>
              <BarChart data={byRegion} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                <CartesianGrid stroke="var(--grid)" vertical={false} />
                <XAxis dataKey="region" tick={{ fontSize: 11, fill: "var(--ink-3)" }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 10, fill: "var(--ink-3)" }} axisLine={false} tickLine={false} tickFormatter={(v) => compact(v)} />
                <Tooltip content={<ChartTip formatter={(v) => fmt(v)} />} />
                <Bar isAnimationActive={false} dataKey="Togocom" stackId="a" fill={SERIES[0]} barSize={38} />
                <Bar isAnimationActive={false} dataKey="Moov" stackId="a" fill={SERIES[1]} />
                <Bar isAnimationActive={false} dataKey="Multi" stackId="a" fill={SERIES[2]} />
                <Bar isAnimationActive={false} dataKey="Nsp" stackId="a" fill="var(--line-2)" radius={[2, 2, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
            <div className="legend">
              <span className="lg"><span className="key" style={{ background: SERIES[0] }} />Togocom seul</span>
              <span className="lg"><span className="key" style={{ background: SERIES[1] }} />Moov seul</span>
              <span className="lg"><span className="key" style={{ background: SERIES[2] }} />Multi</span>
              <span className="lg"><span className="key" style={{ background: "var(--line-2)" }} />NSP</span>
            </div>
          </Panel>
        </div>

        <div className="c6">
          <Panel title="Alertes de parité (F32)" note="Cantons prioritaires (score ≥ 25) sans couverture complète et mono-opérateur." source="F32 · score F26">
            {!alerts.length ? (
              <div className="muted" style={{ fontSize: 13 }}>
                Aucune alerte dans ce périmètre : la règle F32 exige un score de priorité ≥ 25, une population
                non couverte et un seul opérateur présent. Les 12 cantons mono-opérateur restent sous ce seuil
                (le plus proche : Nali, Oti-Sud, score 24,6) et sont listés ci-dessous comme cibles de rééquilibrage.
              </div>
            ) : (
              <div className="tblwrap table-scroll">
                <table className="tbl tbl-compact">
                  <thead>
                    <tr><th>Canton</th><th>Préfecture</th><th>Région</th><th className="n">Population</th><th className="n">Points MM</th><th>Opérateur</th><th className="n">Score</th></tr>
                  </thead>
                  <tbody>
                    {alerts.map((c) => (
                      <tr key={c.canton_id}>
                        <td className="strong">{c.canton}</td>
                        <td>{c.prefecture}</td>
                        <td>{c.region}</td>
                        <td className="n">{fmt(c.population)}</td>
                        <td className="n">{fmt(c.n_mobile_money)}</td>
                        <td>{c.n_mm_moov > 0 ? "Moov" : "Togocom"}</td>
                        <td className="n">{dec(c.score_priorite, 1)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Panel>
        </div>

        <div className="c6">
          <Panel title="Cantons mono-opérateur" note="Cantons où un seul opérateur mobile money est présent (hors multi)." source="Catégories opérateurs dédoublonnées">
            <div className="tblwrap table-scroll">
              <table className="tbl tbl-compact">
                <thead>
                  <tr><th>Canton</th><th>Préfecture</th><th className="n">Population</th><th className="n">Points MM</th><th className="n">Togocom</th><th className="n">Moov</th></tr>
                </thead>
                <tbody>
                  {mono.slice(0, 40).map((c) => (
                    <tr key={c.canton_id}>
                      <td className="strong">{c.canton}</td>
                      <td>{c.prefecture}</td>
                      <td className="n">{fmt(c.population)}</td>
                      <td className="n">{fmt(c.n_mobile_money)}</td>
                      <td className="n">{fmt(c.n_mm_togocom)}</td>
                      <td className="n">{fmt(c.n_mm_moov)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Panel>
        </div>

        <div className="c6">
          <Panel title="Ancienneté des agences télécom" note="Année de création déclarée dans la campagne PRISE (90 agences)." source="Géoportail national · etab_creation_date">
            {hist.length ? (
              <ResponsiveContainer width="100%" height={240}>
                <BarChart data={hist} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                  <CartesianGrid stroke="var(--grid)" vertical={false} />
                  <XAxis dataKey="annee" tick={{ fontSize: 10, fill: "var(--ink-3)" }} axisLine={false} tickLine={false} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 10, fill: "var(--ink-3)" }} axisLine={false} tickLine={false} />
                  <Tooltip content={<ChartTip formatter={(v) => `${v} agences`} />} />
                  <Bar isAnimationActive={false} dataKey="n" name="Agences" fill="var(--s1)" radius={[2, 2, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            ) : <div className="muted">Données non renseignées.</div>}
          </Panel>
        </div>

        <div className="c6">
          <Panel title="Jours d'ouverture des agences" note="Nombre de jours déclarés ouverts par semaine." source="Géoportail national · etab_jour">
            <BarList
              items={jours.map((j) => ({ label: `${j.jours} jours / semaine`, value: j.n, color: "var(--s3)" }))}
              format={(v) => `${v} agences`}
            />
            <div className="note-fig mt3">
              {fmt(jours.reduce((s, j) => s + j.n, 0))} agences renseignées · {jours.find((j) => j.jours === 7)?.n || 0} ouvertes 7 jours sur 7.
            </div>
          </Panel>
        </div>
      </div>
    </div>
  );
}
