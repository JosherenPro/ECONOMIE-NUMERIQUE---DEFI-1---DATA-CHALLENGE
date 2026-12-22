import { useMemo } from "react";
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Cell } from "recharts";
import { Panel, Kpi, Gauge, BarList, ChartTip, Pill } from "../components/ui";
import { fmt, dec, pct, compact, levelClass, SERIES } from "../format";

export default function Regions({ data, filters }) {
  const regions = useMemo(() => {
    if (filters.region) return data.summary.regions.filter((r) => r.region === filters.region);
    return [...data.summary.regions].sort((a, b) => b.population - a.population);
  }, [data.summary.regions, filters.region]);

  const chartData = data.summary.regions.map((r) => ({
    region: r.region,
    couverture: r.couverture_combinee_pct,
    mobile: r.couverture_mobile_ponderee_pct,
    pop: Math.round(r.population / 1000),
  }));

  const rows = filters.region ? data.cantons.filter((c) => c.region === filters.region) : data.cantons;

  const operatorByRegion = useMemo(() => {
    const regs = filters.region ? [filters.region] : data.summary.regions.map((r) => r.region);
    return regs.map((reg) => {
      const sub = data.cantons.filter((c) => c.region === reg);
      const s = (k) => sub.reduce((a, c) => a + (Number(c[k]) || 0), 0);
      return { region: reg, Togocom: s("n_mm_togocom"), Moov: s("n_mm_moov"), Multi: s("n_mm_multi"), Nsp: s("n_mm_nsp") };
    });
  }, [data.cantons, data.summary.regions, filters.region]);

  return (
    <div className="page is-active">
      <div className="grid">
        <div className="c12">
          <div className="lead mb3">
            Les cinq régions du Togo présentent des trajectoires très contrastées : le Grand Lomé concentre l'essentiel
            des infrastructures, tandis que les régions Centrale, des Plateaux et des Savanes cumulent les zones blanches.
          </div>
        </div>

        {regions.map((r) => (
          <div className="c4" key={r.region}>
            <Panel
              title={r.region}
              note={`${fmt(r.n_cantons)} cantons · ${fmt(r.population)} hab.`}
            >
              <div style={{ display: "flex", gap: 18, alignItems: "center" }}>
                <Gauge value={r.couverture_combinee_pct} label="Couverture combinée" color="var(--s1)" />
                <div style={{ flex: 1, display: "flex", flexDirection: "column", gap: 10 }}>
                  <div>
                    <div className="eyebrow">Population</div>
                    <div style={{ fontFamily: "var(--f-display)", fontSize: 22, fontWeight: 600 }}>{fmt(r.population)}</div>
                  </div>
                  <div>
                    <div className="eyebrow">Points mobile money</div>
                    <div style={{ fontFamily: "var(--f-display)", fontSize: 22, fontWeight: 600 }}>{fmt(r.n_mobile_money)}</div>
                  </div>
                  <div>
                    <div className="eyebrow">Zones blanches</div>
                    <div style={{ fontFamily: "var(--f-display)", fontSize: 22, fontWeight: 600 }}>{fmt(r.n_zones_blanches)} <span style={{ fontSize: 12, color: "var(--ink-3)" }}>({compact(r.pop_zones_blanches)} hab.)</span></div>
                  </div>
                </div>
              </div>
              <div className="mt3" style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "4px 14px" }}>
                {[
                  ["Agences", fmt(r.n_agences)],
                  ["Cantons sans agence", fmt(data.cantons.filter((c) => c.region === r.region && !c.n_agences).length)],
                  ["Habitants / point MM", fmt(r.habitants_par_mm)],
                  ["Couverture mobile", pct(r.couverture_mobile_ponderee_pct)],
                  ["Écoles", fmt(r.n_ecoles)],
                  ["Formations sanitaires", fmt(r.n_sante)],
                  ["Indice d'accès", dec(r.indice_acces, 1)],
                  ["Score priorité", dec(r.score_priorite, 1)],
                ].map(([k, v]) => (
                  <div className="detail-kv" key={k}>
                    <span className="k">{k}</span>
                    <span className="v">{v}</span>
                  </div>
                ))}
              </div>
            </Panel>
          </div>
        ))}

        <div className="c7">
          <Panel title="Couverture mobile et combinée par région" note="Comparaison des deux mesures (pondérées par la population)." source="Géoportail · calculs pipeline">
            <ResponsiveContainer width="100%" height={300}>
              <BarChart data={chartData} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                <CartesianGrid stroke="var(--grid)" vertical={false} />
                <XAxis dataKey="region" tick={{ fontSize: 11, fill: "var(--ink-3)" }} axisLine={false} tickLine={false} />
                <YAxis domain={[0, 100]} tick={{ fontSize: 10, fill: "var(--ink-3)" }} axisLine={false} tickLine={false} tickFormatter={(v) => `${v} %`} />
                <Tooltip content={<ChartTip formatter={(v) => pct(v)} />} />
                <Bar isAnimationActive={false} dataKey="mobile" name="Mobile officielle" fill="var(--s3)" radius={[2, 2, 0, 0]} barSize={26} />
                <Bar isAnimationActive={false} dataKey="couverture" name="Combinée (buffers)" fill="var(--s1)" radius={[2, 2, 0, 0]} barSize={26} />
              </BarChart>
            </ResponsiveContainer>
            <div className="legend">
              <span className="lg"><span className="key" style={{ background: "var(--s3)" }} />Mobile officielle</span>
              <span className="lg"><span className="key" style={{ background: "var(--s1)" }} />Combinée</span>
            </div>
          </Panel>
        </div>

        <div className="c5">
          <Panel title="Répartition des points mobile money par opérateur" note="Catégories dédoublonnées : mono Togocom, mono Moov, multi-opérateurs, non précisé." source="19 788 points · registre opérateurs">
            <ResponsiveContainer width="100%" height={300}>
              <BarChart data={operatorByRegion} layout="vertical" margin={{ top: 4, right: 12, left: 10, bottom: 0 }}>
                <CartesianGrid stroke="var(--grid)" horizontal={false} />
                <XAxis type="number" tick={{ fontSize: 10, fill: "var(--ink-3)" }} axisLine={false} tickLine={false} tickFormatter={(v) => compact(v)} />
                <YAxis type="category" dataKey="region" width={72} tick={{ fontSize: 11, fill: "var(--ink-3)" }} axisLine={false} tickLine={false} />
                <Tooltip content={<ChartTip formatter={(v) => fmt(v)} />} />
                <Bar isAnimationActive={false} dataKey="Togocom" stackId="a" fill="var(--s1)" />
                <Bar isAnimationActive={false} dataKey="Moov" stackId="a" fill="var(--s2)" />
                <Bar isAnimationActive={false} dataKey="Multi" stackId="a" fill="var(--s3)" />
                <Bar isAnimationActive={false} dataKey="Nsp" stackId="a" fill="var(--line-2)" />
              </BarChart>
            </ResponsiveContainer>
            <div className="legend">
              <span className="lg"><span className="key" style={{ background: "var(--s1)" }} />Togocom seul</span>
              <span className="lg"><span className="key" style={{ background: "var(--s2)" }} />Moov seul</span>
              <span className="lg"><span className="key" style={{ background: "var(--s3)" }} />Multi</span>
              <span className="lg"><span className="key" style={{ background: "var(--line-2)" }} />NSP</span>
            </div>
          </Panel>
        </div>

        <div className="c12">
          <Panel title="Tableau comparatif des régions" note="Indicateurs agrégés par somme puis ratio (jamais moyenne de ratios)." source="RGPH-5 2022 · Géoportail national">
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
