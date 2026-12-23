import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip } from "recharts";
import { Panel, ChartTip } from "../../components/ui";
import { aggCantons, uniq } from "../../lib/agg";
import { fmt, pct, compact } from "../../format";
import { TERMES } from "../../lexique";

const axe = { tick: { fontSize: 11, fill: "var(--ink-3)" }, axisLine: false, tickLine: false };

export default function PopulationCouverture({ rows, maille, right }) {
  const data = uniq(rows.map((r) => r[maille]))
    .map((nom) => {
      const a = aggCantons(rows.filter((r) => r[maille] === nom));
      return { nom, couverts: a.population - a.population_sans_reseau, sans: a.population_sans_reseau, part: a.couverture_mobile };
    })
    .sort((a, b) => b.sans - a.sans);
  const moins = [...data].sort((a, b) => a.part - b.part)[0];

  return (
    <Panel
      title={`Habitants avec et sans réseau mobile par ${maille === "region" ? "région" : "préfecture"}`}
      expandable
      right={right}
      aide={<><b>De quoi il s'agit</b>La barre entière est la population ; la partie orange, les habitants sans réseau mobile.<b>{TERMES.sansReseau.terme}</b>{TERMES.sansReseau.def}<b>{TERMES.reseau.terme}</b>{TERMES.reseau.def}</>}
      lecture={data.length > 1 && <>La couverture la plus faible est celle de <b>{moins.nom}</b> : {pct(moins.part)}.</>}
    >
      <ResponsiveContainer width="100%" height={Math.max(300, data.length * 28)}>
        <BarChart data={data} layout="vertical" margin={{ top: 4, right: 16, left: 0, bottom: 0 }}>
          <CartesianGrid stroke="var(--grid)" horizontal={false} />
          <XAxis type="number" {...axe} tickFormatter={(v) => compact(v)} />
          <YAxis type="category" dataKey="nom" width={96} interval={0} {...axe} />
          <Tooltip content={<ChartTip formatter={(v) => `${fmt(v)} hab.`} />} />
          <Bar isAnimationActive={false} dataKey="couverts" name="Couverts par le réseau mobile" stackId="a" fill="var(--s1)" maxBarSize={26} />
          <Bar isAnimationActive={false} dataKey="sans" name="Sans réseau mobile" stackId="a" fill="var(--s2)" maxBarSize={26} />
        </BarChart>
      </ResponsiveContainer>
      <div className="legend">
        <span className="lg"><span className="key" style={{ background: "var(--s1)" }} />Couverts par le réseau mobile</span>
        <span className="lg"><span className="key" style={{ background: "var(--s2)" }} />Sans réseau mobile</span>
      </div>
    </Panel>
  );
}
