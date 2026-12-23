import {
  ResponsiveContainer, ComposedChart, Bar, Line, XAxis, YAxis, CartesianGrid, Tooltip,
} from "recharts";
import { Panel, ChartTip } from "../../components/ui";
import { aggCantons } from "../../lib/agg";
import { fmt, pct } from "../../format";
import { TERMES } from "../../lexique";

const axe = { tick: { fontSize: 10, fill: "var(--ink-3)" }, axisLine: false, tickLine: false };

export default function PopulationCouverture({ rows, maille, right }) {
  const nomMaille = maille === "region" ? "région" : "préfecture";
  const data = [...new Set(rows.map((r) => r[maille]))]
    .map((nom) => {
      const a = aggCantons(rows.filter((r) => r[maille] === nom));
      return { nom, population: Math.round(a.population / 1000), couverture: a.couverture_combinee };
    })
    .sort((a, b) => b.couverture - a.couverture);
  const moins = data[data.length - 1];

  return (
    <Panel
      title={`Population et proximité d'un service numérique par ${nomMaille}`}
      expandable
      right={right}
      aide={<><b>De quoi il s'agit</b>Population en milliers (barres) et part des habitants près d'un service numérique, en % (courbe).<b>{TERMES.service.terme}</b>{TERMES.service.def}</>}
      lecture={moins && <>La part la plus faible est celle de <b>{moins.nom}</b> : {pct(moins.couverture)}.</>}
    >
      <ResponsiveContainer width="100%" height={300}>
        <ComposedChart data={data} margin={{ top: 8, right: 0, left: 0, bottom: 0 }}>
          <CartesianGrid stroke="var(--grid)" vertical={false} />
          <XAxis dataKey="nom" {...axe} />
          <YAxis yAxisId="left" {...axe} tickFormatter={(v) => `${fmt(v)} k`} />
          <YAxis yAxisId="right" orientation="right" domain={[0, 100]} {...axe} tickFormatter={(v) => `${v} %`} />
          <Tooltip content={<ChartTip formatter={(v, p) => (p?.dataKey === "population" ? `${fmt(v)} k` : pct(v))} />} />
          <Bar isAnimationActive={false} yAxisId="left" dataKey="population" name="Population (milliers)" fill="var(--s1)" radius={[2, 2, 0, 0]} maxBarSize={34} />
          <Line isAnimationActive={false} yAxisId="right" type="monotone" dataKey="couverture" name="Près d'un service numérique (%)" stroke="var(--s2)" strokeWidth={2} dot={{ r: 3 }} />
        </ComposedChart>
      </ResponsiveContainer>
      <div className="legend">
        <span className="lg"><span className="key" style={{ background: "var(--s1)" }} />Population (milliers)</span>
        <span className="lg"><span className="key" style={{ background: "var(--s2)" }} />Près d'un service numérique (%)</span>
      </div>
    </Panel>
  );
}
