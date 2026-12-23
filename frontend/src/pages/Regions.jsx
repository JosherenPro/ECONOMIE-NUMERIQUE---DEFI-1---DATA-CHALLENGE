import { useMemo } from "react";
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip } from "recharts";
import { Panel, ChartTip } from "../components/ui";
import { fmt, dec, pct, compact } from "../format";
import { TERMES } from "../lexique";

const OPERATEURS = [
  ["n_mm_togocom", "Togocom seul", "var(--s1)"],
  ["n_mm_moov", "Moov seul", "var(--s2)"],
  ["n_mm_multi", "Togocom et Moov", "var(--s3)"],
  ["n_mm_nsp", "Non précisé", "var(--line-2)"],
];

function TickRegion({ x, y, payload, populations }) {
  return (
    <text x={x} y={y} textAnchor="middle" fontSize={10}>
      <tspan x={x} dy="0.8em" fill="var(--ink-3)">{payload.value}</tspan>
      <tspan x={x} dy="1.4em" fill="var(--ink-2)" fontWeight="600">{compact(populations[payload.value])}</tspan>
    </text>
  );
}

export default function Regions({ data, filters }) {
  const regions = useMemo(() => {
    if (filters.region) return data.summary.regions.filter((r) => r.region === filters.region);
    return [...data.summary.regions].sort((a, b) => b.population - a.population);
  }, [data.summary.regions, filters.region]);

  const operateursParRegion = regions.map(({ region }) => {
    const sub = data.cantons.filter((c) => c.region === region);
    return {
      region,
      ...Object.fromEntries(OPERATEURS.map(([k]) => [k, sub.reduce((s, c) => s + (Number(c[k]) || 0), 0)])),
    };
  });

  const populations = Object.fromEntries(regions.map((r) => [r.region, r.population]));
  const chartData = regions.map((r) => ({
    region: r.region,
    couverture: r.couverture_combinee_pct,
    mobile: r.couverture_mobile_ponderee_pct,
  }));
  const ecartMax = [...chartData].sort((a, b) => (b.couverture - b.mobile) - (a.couverture - a.mobile))[0];

  return (
    <div className="page is-active">
      <div className="grid">
        <div className="c6">
          <Panel
            title="Par région : population, réseau mobile et proximité d'un service"
            expandable
            aide={<><b>Sous chaque région</b>Son nombre d'habitants (RGPH-5 2022).<b>{TERMES.reseau.terme}</b>{TERMES.reseau.def}<b>{TERMES.service.terme}</b>{TERMES.service.def}</>}
            lecture={chartData.length > 1 && <>L'écart entre les deux mesures est le plus grand dans la région <b>{ecartMax.region}</b>.</>}
          >
            <ResponsiveContainer width="100%" height={300}>
              <BarChart data={chartData} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
                <CartesianGrid stroke="var(--grid)" vertical={false} />
                <XAxis dataKey="region" interval={0} height={38} tick={<TickRegion populations={populations} />} axisLine={false} tickLine={false} />
                <YAxis domain={[0, 100]} tick={{ fontSize: 10, fill: "var(--ink-3)" }} axisLine={false} tickLine={false} tickFormatter={(v) => `${v} %`} />
                <Tooltip content={<ChartTip formatter={(v) => pct(v)} />} />
                <Bar isAnimationActive={false} dataKey="mobile" name="Réseau mobile" fill="var(--s3)" radius={[2, 2, 0, 0]} maxBarSize={26} />
                <Bar isAnimationActive={false} dataKey="couverture" name="Près d'un service numérique" fill="var(--s1)" radius={[2, 2, 0, 0]} maxBarSize={26} />
              </BarChart>
            </ResponsiveContainer>
            <div className="legend">
              <span className="lg"><span className="key" style={{ background: "var(--s3)" }} />Réseau mobile</span>
              <span className="lg"><span className="key" style={{ background: "var(--s1)" }} />Près d'un service numérique</span>
            </div>
          </Panel>
        </div>

        <div className="c6">
          <Panel
            title="Points mobile money par région et opérateur"
            expandable
            aide={<><b>De quoi il s'agit</b>Chaque barre additionne les points d'une région, découpés par opérateur accepté.<b>Source</b>Registre des agents, Géoportail national.</>}
          >
            <ResponsiveContainer width="100%" height={300}>
              <BarChart data={operateursParRegion} layout="vertical" margin={{ top: 4, right: 12, left: 10, bottom: 0 }}>
                <CartesianGrid stroke="var(--grid)" horizontal={false} />
                <XAxis type="number" tick={{ fontSize: 10, fill: "var(--ink-3)" }} axisLine={false} tickLine={false} tickFormatter={(v) => compact(v)} />
                <YAxis type="category" dataKey="region" width={72} interval={0} tick={{ fontSize: 11, fill: "var(--ink-3)" }} axisLine={false} tickLine={false} />
                <Tooltip content={<ChartTip formatter={(v) => fmt(v)} />} />
                {OPERATEURS.map(([k, nom, couleur]) => (
                  <Bar key={k} isAnimationActive={false} dataKey={k} name={nom} stackId="a" fill={couleur} />
                ))}
              </BarChart>
            </ResponsiveContainer>
            <div className="legend">
              {OPERATEURS.map(([k, nom, couleur]) => (
                <span className="lg" key={k}><span className="key" style={{ background: couleur }} />{nom}</span>
              ))}
            </div>
          </Panel>
        </div>

        <div className="c12">
          <Panel title="Tableau comparatif des régions" aide={<><b>Calcul</b>Les totaux sont additionnés avant de calculer les ratios.<b>Source</b>RGPH-5 2022, Géoportail national.</>}>
            <div className="tblwrap">
              <table className="tbl tbl-compact">
                <thead>
                  <tr>
                    <th>Région</th>
                    <th className="n">Population</th>
                    <th className="n">Cantons</th>
                    <th className="n">Près d'un service (%)</th>
                    <th className="n">Réseau mobile (%)</th>
                    <th className="n">Agences</th>
                    <th className="n">Points mobile money</th>
                    <th className="n">Points pour 10 000 hab.</th>
                    <th className="n">Zones blanches</th>
                    <th className="n">Écoles</th>
                    <th className="n">Établissements de santé</th>
                    <th className="n">Indice d'accès numérique</th>
                    <th className="n">Score de priorité</th>
                  </tr>
                </thead>
                <tbody>
                  {regions.map((r) => (
                    <tr key={r.region}>
                      <td className="strong">{r.region}</td>
                      <td className="n">{fmt(r.population)}</td>
                      <td className="n">{fmt(r.n_cantons)}</td>
                      <td className="n">{pct(r.couverture_combinee_pct)}</td>
                      <td className="n">{pct(r.couverture_mobile_ponderee_pct)}</td>
                      <td className="n">{fmt(r.n_agences)}</td>
                      <td className="n">{fmt(r.n_mobile_money)}</td>
                      <td className="n">{dec(r.mm_pour_10k, 1)}</td>
                      <td className="n">{fmt(r.n_zones_blanches)}</td>
                      <td className="n">{fmt(r.n_ecoles)}</td>
                      <td className="n">{fmt(r.n_sante)}</td>
                      <td className="n">{dec(r.indice_acces, 1)}</td>
                      <td className="n">{dec(r.score_priorite, 1)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Panel>
        </div>
      </div>
    </div>
  );
}
