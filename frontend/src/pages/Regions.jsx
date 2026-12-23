import { useMemo } from "react";
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip } from "recharts";
import { Panel, ChartTip, Gauge, StatLine } from "../components/ui";
import { fmt, dec, pct, compact } from "../format";
import { TERMES } from "../lexique";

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
        {regions.map((r) => (
          <div className={filters.region ? "c5" : "c4"} key={r.region}>
            <Panel title={r.region}>
              <div className="region-anneau">
                <Gauge value={r.couverture_combinee_pct} label="Près d'un service numérique" color="var(--s1)" />
                <div className="region-chiffres">
                  <StatLine k="Population" v={compact(r.population)} />
                  <StatLine k="Points mobile money" v={fmt(r.n_mobile_money)} />
                  <StatLine k="Zones blanches" v={fmt(r.n_zones_blanches)} />
                </div>
              </div>
            </Panel>
          </div>
        ))}

        <div className={filters.region ? "c7" : "c4"}>
          <Panel
            title="Par région : réseau mobile et proximité d'un service"
            expandable
            aide={<><b>{TERMES.reseau.terme}</b>{TERMES.reseau.def}<b>{TERMES.service.terme}</b>{TERMES.service.def}</>}
            lecture={chartData.length > 1 && <>L'écart entre les deux mesures est le plus grand dans la région <b>{ecartMax.region}</b>.</>}
          >
            <ResponsiveContainer width="100%" height={200}>
              <BarChart data={chartData} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
                <CartesianGrid stroke="var(--grid)" vertical={false} />
                <XAxis dataKey="region" interval={0} tick={{ fontSize: 10, fill: "var(--ink-3)" }} axisLine={false} tickLine={false} />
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
