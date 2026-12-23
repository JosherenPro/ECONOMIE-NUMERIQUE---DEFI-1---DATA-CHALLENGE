import { ResponsiveContainer, LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip } from "recharts";
import { Panel, ChartTip, BarList } from "../../components/ui";
import { aggCantons, uniq } from "../../lib/agg";
import PopulationCouverture from "./CouvertureCharts";
import { fmt, dec, pct, compact } from "../../format";
import { TERMES } from "../../lexique";

const SCENARIOS = [
  ["tendanciel", "Tendanciel", "var(--s4)"],
  ["accelere", "Accéléré", "var(--s1)"],
  ["ambitieux", "Ambitieux", "var(--s3)"],
];

export default function OverviewCharts({ summary, rows, filters, navigate }) {
  const maille = filters.region || filters.prefecture ? "prefecture" : "region";
  const eloignes = uniq(rows.map((r) => r[maille]))
    .map((nom) => ({ label: nom, value: aggCantons(rows.filter((r) => r[maille] === nom)).part_gt10km_financier }))
    .sort((a, b) => b.value - a.value);
  const agg = aggCantons(rows);

  const horizon = Object.fromEntries(summary.scenarios.map((s) => [s.nom, s.population_2030]));
  const scenarios = SCENARIOS.map(([key, nom, couleur]) => {
    const facteur = summary.scenarios.find((s) => s.nom === key)?.facteur_annuel;
    return [key, facteur ? `${nom} (−${dec((1 - facteur) * 100, 0)} % par an)` : nom, couleur];
  });
  const trajectoire = (summary.scenarios[0]?.serie || []).map(({ year }) => ({
    year,
    ...Object.fromEntries(summary.scenarios.map((s) => [s.nom, s.serie.find((p) => p.year === year)?.population_zb])),
  }));

  const voir = (page) => <button type="button" className="voir-plus" onClick={() => navigate(page)}>Voir plus →</button>;

  return (
    <>
      <div className="c7">
        <PopulationCouverture rows={rows} maille={maille} right={voir("regions")} />
      </div>

      <div className="c5">
        <Panel
          title="Habitants loin d'un service financier"
          expandable
          right={voir("infrastructures")}
          aide={<><b>De quoi il s'agit</b>Part des habitants à plus de 10 km d'un service financier, par {maille === "region" ? "région" : "préfecture"}. Les parts officielles sont ramenées au recensement et limitées à 100 %.<b>{TERMES.servicesFinanciers.terme}</b>{TERMES.servicesFinanciers.def}<b>Source</b>Indicateurs cantonaux du Géoportail.</>}
          lecture={<><b>{compact(agg.habitants_gt10km_financier)} habitants</b>, soit {pct(agg.part_gt10km_financier)} de la population, vivent à plus de 10 km d'un service financier.</>}
        >
          <BarList className="large" color="var(--s2)" max={100} items={eloignes} format={(v) => pct(v)} />
        </Panel>
      </div>

      <div className="c12">
        <Panel
          title="Zone blanche au niveau national : trajectoire 2030"
          expandable
          right={voir("recommandations")}
          aide={<><b>De quoi il s'agit</b>Habitants en zone blanche dans tout le pays, selon trois rythmes de baisse fixés par hypothèse.<b>{TERMES.zoneBlanche.terme}</b>{TERMES.zoneBlanche.def}</>}
          lecture={<>En 2030, il en resterait <b>{fmt(horizon.tendanciel)}</b> au rythme tendanciel, <b>{fmt(horizon.accelere)}</b> en accéléré et <b>{fmt(horizon.ambitieux)}</b> en ambitieux : ce sont des hypothèses, pas des prévisions.</>}
        >
          <ResponsiveContainer width="100%" height={220}>
            <LineChart data={trajectoire} margin={{ top: 8, right: 12, left: 8, bottom: 0 }}>
              <CartesianGrid stroke="var(--grid)" vertical={false} />
              <XAxis dataKey="year" tick={{ fontSize: 11, fill: "var(--ink-3)" }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fontSize: 10, fill: "var(--ink-3)" }} axisLine={false} tickLine={false} tickFormatter={(v) => compact(v)} />
              <Tooltip content={<ChartTip formatter={(v) => `${fmt(v)} hab.`} />} />
              {scenarios.map(([key, nom, couleur]) => (
                <Line key={key} isAnimationActive={false} type="monotone" dataKey={key} name={nom} stroke={couleur} strokeWidth={2} dot={{ r: 3 }} />
              ))}
            </LineChart>
          </ResponsiveContainer>
          <div className="legend">
            {scenarios.map(([key, nom, couleur]) => (
              <span className="lg" key={key}><span className="key" style={{ background: couleur }} />{nom}</span>
            ))}
          </div>
        </Panel>
      </div>
    </>
  );
}
