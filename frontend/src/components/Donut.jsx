import { ResponsiveContainer, PieChart, Pie, Cell, Tooltip } from "recharts";
import { ChartTip } from "./ui";
import { fmt, dec } from "../format";

export default function Donut({ items }) {
  const total = Math.max(1, items.reduce((s, d) => s + d.value, 0));
  const part = (v) => `${dec((v / total) * 100, 1)} %`;
  return (
    <div className="donut">
      <div className="donut-rond">
        <ResponsiveContainer width="100%" height={220}>
          <PieChart>
            <Pie isAnimationActive={false} data={items.filter((d) => d.value > 0)} dataKey="value" nameKey="label" innerRadius={58} outerRadius={90} paddingAngle={2} stroke="var(--surface)" strokeWidth={2}>
              {items.filter((d) => d.value > 0).map((d) => <Cell key={d.label} fill={d.color} />)}
            </Pie>
            <Tooltip content={<ChartTip formatter={(v) => `${fmt(v)} (${part(v)})`} />} />
          </PieChart>
        </ResponsiveContainer>
      </div>
      <div className="donut-legende">
        {items.map((d) => (
          <span className="lg" key={d.label}>
            <span className="keydot" style={{ background: d.color }} />
            <span>{d.label} : <b>{fmt(d.value)}</b> ({part(d.value)})</span>
          </span>
        ))}
      </div>
    </div>
  );
}
