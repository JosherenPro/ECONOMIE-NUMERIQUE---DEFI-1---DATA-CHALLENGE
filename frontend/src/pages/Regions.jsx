import { useMemo } from "react";
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip } from "recharts";
import { Panel, ChartTip } from "../components/ui";
import { fmt, dec, pct } from "../format";

export default function Regions({ data, filters }) {
  const regions = useMemo(() => {
    if (filters.region) return data.summary.regions.filter((r) => r.region === filters.region);
    return [...data.summary.regions].sort((a, b) => b.population - a.population);
  }, [data.summary.regions, filters.region]);

  const chartData = regions.map((r) => ({
    region: r.region,
    couverture: r.couverture_combinee_pct,
    mobile: r.couverture_mobile_ponderee_pct,
  }));
  const ecartMax = [...chartData].sort((a, b) => (b.couverture - b.mobile) - (a.couverture - a.mobile))[0];

  return (
    <div className="page is-active">
      <div className="grid">
        <div className="c12">
          <Panel
            title="Couverture par région : réseau mobile et couverture combinée"
            expandable
            aide={<><b>Couverture du réseau mobile</b>Indicateur officiel du Géoportail, pondéré par la population.<b>Couverture combinée</b>Estimation : agence à moins de 15 km, datacenter à moins de 25 km ou point mobile money à moins de 3 km.</>}
            lecture={ecartMax && <>L'écart entre les deux mesures est le plus grand dans la région <b>{ecartMax.region}</b>.</>}
          >
            <ResponsiveContainer width="100%" height={300}>
              <BarChart data={chartData} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                <CartesianGrid stroke="var(--grid)" vertical={false} />
                <XAxis dataKey="region" tick={{ fontSize: 11, fill: "var(--ink-3)" }} axisLine={false} tickLine={false} />
                <YAxis domain={[0, 100]} tick={{ fontSize: 10, fill: "var(--ink-3)" }} axisLine={false} tickLine={false} tickFormatter={(v) => `${v} %`} />
                <Tooltip content={<ChartTip formatter={(v) => pct(v)} />} />
                <Bar isAnimationActive={false} dataKey="mobile" name="Réseau mobile" fill="var(--s3)" radius={[2, 2, 0, 0]} barSize={26} />
                <Bar isAnimationActive={false} dataKey="couverture" name="Combinée" fill="var(--s1)" radius={[2, 2, 0, 0]} barSize={26} />
              </BarChart>
            </ResponsiveContainer>
            <div className="legend">
              <span className="lg"><span className="key" style={{ background: "var(--s3)" }} />Réseau mobile</span>
              <span className="lg"><span className="key" style={{ background: "var(--s1)" }} />Combinée</span>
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
                    <th className="n">Couv. combinée</th>
                    <th className="n">Couv. mobile</th>
                    <th className="n">Agences</th>
                    <th className="n">Points MM</th>
                    <th className="n">MM / 10k hab.</th>
                    <th className="n">Zones blanches</th>
                    <th className="n">Écoles</th>
                    <th className="n">Santé</th>
                    <th className="n">Indice accès</th>
                    <th className="n">Score priorité</th>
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
