import {
  ResponsiveContainer, ComposedChart, Bar, Line, ScatterChart, Scatter,
  XAxis, YAxis, ZAxis, CartesianGrid, Tooltip,
} from "recharts";
import { Panel, ChartTip } from "../../components/ui";
import { aggCantons } from "../../lib/agg";
import { fmt, dec, pct, SERIES } from "../../format";

const REGION_COLORS = {
  Maritime: SERIES[0],
  Plateaux: SERIES[1],
  Centrale: SERIES[2],
  Kara: SERIES[3],
  Savanes: "#7c5cbf",
};

const axe = { tick: { fontSize: 10, fill: "var(--ink-3)" }, axisLine: false, tickLine: false };

export function PopulationCouverture({ rows, maille, right }) {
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
      title={`Population et couverture par ${nomMaille}`}
      expandable
      right={right}
      aide={<><b>De quoi il s'agit</b>Population en milliers (barres) et couverture combinée en % (courbe).<b>Couverture combinée</b>Estimation : part des habitants à portée d'une agence, d'un datacenter ou d'un point mobile money.</>}
      lecture={moins && <>La couverture la plus faible est celle de <b>{moins.nom}</b> : {pct(moins.couverture)}.</>}
    >
      <ResponsiveContainer width="100%" height={300}>
        <ComposedChart data={data} margin={{ top: 8, right: 0, left: 0, bottom: 0 }}>
          <CartesianGrid stroke="var(--grid)" vertical={false} />
          <XAxis dataKey="nom" {...axe} />
          <YAxis yAxisId="left" {...axe} tickFormatter={(v) => `${fmt(v)} k`} />
          <YAxis yAxisId="right" orientation="right" domain={[0, 100]} {...axe} tickFormatter={(v) => `${v} %`} />
          <Tooltip content={<ChartTip formatter={(v, p) => (p?.dataKey === "population" ? `${fmt(v)} k` : pct(v))} />} />
          <Bar isAnimationActive={false} yAxisId="left" dataKey="population" name="Population (milliers)" fill="var(--s1)" radius={[2, 2, 0, 0]} maxBarSize={34} />
          <Line isAnimationActive={false} yAxisId="right" type="monotone" dataKey="couverture" name="Couverture combinée (%)" stroke="var(--s2)" strokeWidth={2} dot={{ r: 3 }} />
        </ComposedChart>
      </ResponsiveContainer>
      <div className="legend">
        <span className="lg"><span className="key" style={{ background: "var(--s1)" }} />Population (milliers)</span>
        <span className="lg"><span className="key" style={{ background: "var(--s2)" }} />Couverture combinée (%)</span>
      </div>
    </Panel>
  );
}

function Bulle({ active, payload }) {
  if (!active || !payload?.length) return null;
  const c = payload[0].payload;
  return (
    <div className="chart-tip">
      <div className="th">{c.canton}</div>
      <div>Densité : <b>{fmt(c.densite)} hab./km²</b></div>
      <div>Couverture mobile : <b>{dec(c.couverture, 1)} %</b></div>
      <div>Population : <b>{fmt(c.population)}</b></div>
    </div>
  );
}

export function DensiteCouverture({ rows }) {
  const regions = [...new Set(rows.map((r) => r.region))].sort();
  const points = rows.map((c) => ({
    canton: c.canton,
    region: c.region,
    densite: Math.max(1, c.densite_hab_km2 || 1),
    couverture: c.couverture_mobile_pct,
    population: c.population,
  }));

  return (
    <Panel
      title="Densité et couverture mobile"
      expandable
      aide={<><b>De quoi il s'agit</b>Chaque point est un canton ; sa taille suit la population. L'axe des densités est logarithmique.<b>Source</b>RGPH-5 2022, WorldPop 2020, Géoportail national.</>}
    >
      <ResponsiveContainer width="100%" height={300}>
        <ScatterChart margin={{ top: 8, right: 12, left: 0, bottom: 16 }}>
          <CartesianGrid stroke="var(--grid)" />
          <XAxis type="number" dataKey="densite" name="Densité" scale="log" domain={[1, 12000]} ticks={[1, 10, 100, 1000, 10000]} tickFormatter={(v) => fmt(v)} label={{ value: "Habitants au km²", position: "insideBottom", offset: -10, fontSize: 11, fill: "var(--ink-2)" }} {...axe} />
          <YAxis type="number" dataKey="couverture" name="Couverture mobile" domain={[0, 100]} tickFormatter={(v) => `${v} %`} {...axe} />
          <ZAxis type="number" dataKey="population" range={[14, 130]} />
          <Tooltip cursor={{ strokeDasharray: "3 3" }} content={<Bulle />} />
          {regions.map((r) => (
            <Scatter isAnimationActive={false} key={r} name={r} data={points.filter((p) => p.region === r)} fill={REGION_COLORS[r] || SERIES[0]} fillOpacity={0.65} />
          ))}
        </ScatterChart>
      </ResponsiveContainer>
      <div className="legend">
        {regions.map((r) => (
          <span className="lg" key={r}><span className="keydot" style={{ background: REGION_COLORS[r] || SERIES[0] }} />{r}</span>
        ))}
      </div>
    </Panel>
  );
}
