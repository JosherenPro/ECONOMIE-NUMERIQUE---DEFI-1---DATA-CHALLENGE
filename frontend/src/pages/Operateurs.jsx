import { useMemo } from "react";
import {
  ResponsiveContainer, BarChart, Bar, LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip,
} from "recharts";
import { Panel, Kpi, ChartTip, BarList } from "../components/ui";
import { filterCantons } from "../lib/agg";
import { fmt, dec, compact, SERIES } from "../format";
import { TERMES, defScore } from "../lexique";

const axe = { tick: { fontSize: 10, fill: "var(--ink-3)" }, axisLine: false, tickLine: false };

export default function Operateurs({ data, filters }) {
  const rows = useMemo(() => filterCantons(data.cantons, filters), [data.cantons, filters]);
  const inegalite = data.summary.inequality;

  const somme = (liste, k) => liste.reduce((a, c) => a + (Number(c[k]) || 0), 0);
  const total = somme(rows, "n_mobile_money");
  const part = (k) => dec((somme(rows, k) / Math.max(1, total)) * 100, 1);
  const operateurs = [
    ["Togocom et Moov", "n_mm_multi", SERIES[2]],
    ["Togocom seul", "n_mm_togocom", SERIES[0]],
    ["Moov seul", "n_mm_moov", SERIES[1]],
    ["Non précisé", "n_mm_nsp", "var(--line-2)"],
  ].map(([label, k, color]) => ({ label, color, value: somme(rows, k) }));

  const parRegion = [...new Set(rows.map((c) => c.region))].sort().map((region) => {
    const sub = rows.filter((c) => c.region === region);
    return {
      region,
      Togocom: somme(sub, "n_mm_togocom"),
      Moov: somme(sub, "n_mm_moov"),
      Multi: somme(sub, "n_mm_multi"),
      Nsp: somme(sub, "n_mm_nsp"),
      total: somme(sub, "n_mobile_money"),
    };
  });
  const premiere = [...parRegion].sort((a, b) => b.total - a.total)[0];
  const mono = rows.filter((c) => c.mono_operateur).sort((a, b) => b.score_priorite - a.score_priorite);

  const annees = data.summary.agences_anciennete?.par_annee || [];
  const jours = data.summary.agences_anciennete?.jours_ouverture || [];

  return (
    <div className="page is-active">
      <div className="grid">
        <div className="c4 tiers"><Kpi label="Points mobile money" value={fmt(total)} note="Recensés au Géoportail" /></div>
        <div className="c4 tiers"><Kpi label="Cantons à un seul opérateur" value={fmt(mono.length)} unit="cantons" note="Togocom ou Moov uniquement" /></div>
        <div className="c4 tiers"><Kpi label="Agences télécom" value={fmt(somme(rows, "n_agences"))} unit="agences" note={`Togocom ${fmt(somme(rows, "n_agences_togocom"))} · Moov ${fmt(somme(rows, "n_agences_moov"))}`} /></div>

        <div className="c5">
          <Panel
            title="Points mobile money par opérateur"
            expandable
            aide={<><b>De quoi il s'agit</b>Chaque point est classé une seule fois selon les opérateurs qu'il accepte.<b>Source</b>Registre des agents, Géoportail national.</>}
            lecture={<><b>{part("n_mm_multi")} %</b> des points acceptent Togocom et Moov ; {part("n_mm_togocom")} % ne prennent que Togocom et {part("n_mm_moov")} % que Moov.</>}
          >
            <BarList className="large" items={operateurs} />
          </Panel>
        </div>

        <div className="c7">
          <Panel
            title="Points mobile money par région et opérateur"
            expandable
            aide={<><b>De quoi il s'agit</b>Chaque barre additionne les points d'une région, découpés par opérateur accepté.<b>Source</b>Registre des agents, Géoportail national.</>}
            lecture={premiere && <>La région <b>{premiere.region}</b> compte le plus de points.</>}
          >
            <ResponsiveContainer width="100%" height={260}>
              <BarChart data={parRegion} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                <CartesianGrid stroke="var(--grid)" vertical={false} />
                <XAxis dataKey="region" {...axe} />
                <YAxis {...axe} tickFormatter={(v) => compact(v)} />
                <Tooltip content={<ChartTip formatter={(v) => fmt(v)} />} />
                <Bar isAnimationActive={false} dataKey="Togocom" stackId="a" fill={SERIES[0]} barSize={38} />
                <Bar isAnimationActive={false} dataKey="Moov" stackId="a" fill={SERIES[1]} />
                <Bar isAnimationActive={false} dataKey="Multi" name="Togocom et Moov" stackId="a" fill={SERIES[2]} />
                <Bar isAnimationActive={false} dataKey="Nsp" name="Non précisé" stackId="a" fill="var(--line-2)" radius={[2, 2, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
            <div className="legend">
              <span className="lg"><span className="key" style={{ background: SERIES[0] }} />Togocom seul</span>
              <span className="lg"><span className="key" style={{ background: SERIES[1] }} />Moov seul</span>
              <span className="lg"><span className="key" style={{ background: SERIES[2] }} />Togocom et Moov</span>
              <span className="lg"><span className="key" style={{ background: "var(--line-2)" }} />Non précisé</span>
            </div>
          </Panel>
        </div>

        <div className="c6">
          <Panel
            title="Cantons à un seul opérateur"
            aide={<><b>De quoi il s'agit</b>Cantons où les points mobile money ne sont rattachés qu'à Togocom, ou qu'à Moov.<b>{TERMES.score.terme}</b>{defScore(data.summary.score_priorite)}<b>Cantons signalés</b>Un seul opérateur, des habitants loin d'un service numérique et un score d'au moins 25.</>}
            lecture="Classés du plus au moins prioritaire."
          >
            <div className="tblwrap table-scroll">
              <table className="tbl tbl-compact">
                <thead>
                  <tr><th>Canton</th><th className="n">Population</th><th className="n">Points Togocom</th><th className="n">Points Moov</th><th className="n">Score de priorité</th></tr>
                </thead>
                <tbody>
                  {mono.map((c) => (
                    <tr key={c.canton_id}>
                      <td><span className="strong">{c.canton}</span><div className="muted">{c.prefecture}</div></td>
                      <td className="n">{fmt(c.population)}</td>
                      <td className="n">{fmt(c.n_mm_togocom)}</td>
                      <td className="n">{fmt(c.n_mm_moov)}</td>
                      <td className="n">{dec(c.score_priorite, 1)}</td>
                    </tr>
                  ))}
                  {!mono.length && <tr><td colSpan={5} className="muted">Aucun canton à un seul opérateur dans ce périmètre.</td></tr>}
                </tbody>
              </table>
            </div>
          </Panel>
        </div>

        <div className="c6">
          <Panel
            title="Concentration des points mobile money"
            expandable
            aide={<><b>{TERMES.lorenz.terme}</b>{TERMES.lorenz.def}<b>{TERMES.gini.terme}</b>{TERMES.gini.def}<b>Périmètre</b>Tout le pays.</>}
            lecture={<>Les 10 % de cantons les mieux dotés détiennent <b>{dec(inegalite.top10_part_pct, 1)} %</b> des points (indice de Gini : {dec(inegalite.gini_mm, 3)} sur 1).</>}
          >
            <ResponsiveContainer width="100%" height={260}>
              <LineChart data={inegalite.lorenz || []} margin={{ top: 8, right: 12, left: 8, bottom: 16 }}>
                <CartesianGrid stroke="var(--grid)" />
                <XAxis type="number" dataKey="part_cantons" domain={[0, 100]} {...axe} tickFormatter={(v) => `${dec(v, 0)} %`} label={{ value: "Part des cantons, du moins au mieux doté", position: "insideBottom", offset: -10, fontSize: 11, fill: "var(--ink-2)" }} />
                <YAxis domain={[0, 100]} {...axe} tickFormatter={(v) => `${v} %`} label={{ value: "Part des points", angle: -90, position: "insideLeft", offset: 0, fontSize: 11, fill: "var(--ink-2)", style: { textAnchor: "middle" } }} />
                <Tooltip content={<ChartTip formatter={(v) => `${dec(v, 1)} %`} />} />
                <Line isAnimationActive={false} type="monotone" dataKey="part_points" name="Part cumulée des points" stroke="var(--s2)" strokeWidth={2} dot={false} />
              </LineChart>
            </ResponsiveContainer>
          </Panel>
        </div>

        <div className="c6">
          <Panel
            title="Année d'ouverture des agences télécom"
            expandable
            aide={<><b>De quoi il s'agit</b>Année de création déclarée pendant la campagne PRISE, pour tout le pays.<b>Source</b>Géoportail national.</>}
            lecture={<>L'année n'est renseignée que pour <b>{fmt(annees.reduce((s, h) => s + (Number(h.n) || 0), 0))} agences</b>.</>}
          >
            <ResponsiveContainer width="100%" height={240}>
              <BarChart data={annees} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                <CartesianGrid stroke="var(--grid)" vertical={false} />
                <XAxis dataKey="annee" {...axe} />
                <YAxis allowDecimals={false} {...axe} />
                <Tooltip content={<ChartTip formatter={(v) => `${v} agences`} />} />
                <Bar isAnimationActive={false} dataKey="n" name="Agences" fill="var(--s1)" radius={[2, 2, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </Panel>
        </div>

        <div className="c6">
          <Panel
            title="Jours d'ouverture des agences"
            expandable
            aide={<><b>De quoi il s'agit</b>Nombre de jours déclarés ouverts par semaine, pour tout le pays.<b>Source</b>Géoportail national.</>}
            lecture={<>Les jours d'ouverture sont renseignés pour <b>{fmt(jours.reduce((s, j) => s + j.n, 0))} agences</b>.</>}
          >
            <BarList
              items={jours.map((j) => ({ label: `${j.jours} jours / semaine`, value: j.n, color: "var(--s3)" }))}
              format={(v) => `${v} agences`}
            />
          </Panel>
        </div>
      </div>
    </div>
  );
}
