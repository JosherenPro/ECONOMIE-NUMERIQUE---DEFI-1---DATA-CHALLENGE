import { useMemo, useState } from "react";
import {
  ResponsiveContainer, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Cell,
  ScatterChart, Scatter, ZAxis, LineChart, Line, ComposedChart,
} from "recharts";
import MapCantons from "../components/MapCantons";
import { Panel, Kpi, Gauge, BarList, Signal, ChartTip, Pill, StatLine } from "../components/ui";
import { filterCantons, aggCantons } from "../lib/agg";
import { fmt, dec, pct, compact, levelClass, SERIES } from "../format";

const REGION_COLORS = {
  Maritime: SERIES[0],
  Plateaux: SERIES[1],
  Centrale: SERIES[2],
  Kara: SERIES[3],
  Savanes: "#7c5cbf",
};

export default function Overview({ data, filters, setFilters, navigate }) {
  const { summary, cantons } = data;
  const [metric, setMetric] = useState("couverture_combinee_pct");
  const [selected, setSelected] = useState(null);
  const [overlay, setOverlay] = useState(false);

  const rows = useMemo(() => filterCantons(cantons, filters), [cantons, filters]);
  const agg = useMemo(() => aggCantons(rows), [rows]);
  const national = summary.national;
  const isNational = !filters.region && !filters.prefecture;
  const zones = useMemo(
    () => rows.filter((r) => r.zone_blanche).sort((a, b) => b.score_priorite - a.score_priorite),
    [rows]
  );

  const regionBars = useMemo(() => {
    const regs = filters.region
      ? summary.regions.filter((r) => r.region === filters.region)
      : summary.regions;
    return [...regs].sort((a, b) => b.couverture_combinee_pct - a.couverture_combinee_pct);
  }, [summary.regions, filters.region]);

  const sparkRegions = regionBars.map((r) => r.couverture_combinee_pct);
  const sparkPop = regionBars.map((r) => (r.population / Math.max(...regionBars.map((x) => x.population))) * 100);
  const sparkMm = regionBars.map((r) => (r.n_mobile_money / Math.max(...regionBars.map((x) => x.n_mobile_money))) * 100);
  const sparkZb = regionBars.map((r) => (r.n_zones_blanches / Math.max(1, ...regionBars.map((x) => x.n_zones_blanches))) * 100);

  const regionChart = regionBars.map((r) => ({
    region: r.region,
    population: Math.round(r.population / 1000),
    couverture: r.couverture_combinee_pct,
    mobile: r.couverture_mobile_ponderee_pct,
  }));

  const scatterRegions = useMemo(() => {
    const byReg = {};
    rows.forEach((c) => {
      const r = c.region || "Autre";
      if (!byReg[r]) byReg[r] = [];
      byReg[r].push({
        x: Math.max(1, c.densite_hab_km2 || 1),
        y: c.couverture_mobile_pct,
        z: Math.max(8, Math.sqrt(c.population || 1) / 8),
        canton: c.canton,
        population: c.population,
      });
    });
    return byReg;
  }, [rows]);

  const topCantons = useMemo(
    () => [...rows].sort((a, b) => b.population - a.population).slice(0, 10),
    [rows]
  );

  const signals = [
    {
      level: "Critique", tone: "crit",
      text: <>Seulement <b>{fmt(agg.n_agences)} agences télécom</b> pour {fmt(agg.population)} habitants, soit {dec(agg.agences_pour_100k, 2)} pour 100 000 hab.</>,
      value: `${fmt(agg.n_agences)}`,
    },
    {
      level: "Écart", tone: "ser",
      text: <><b>{fmt(agg.zones_blanches)} cantons</b> cumulent moins de 50 % de couverture mobile et plus de 10 000 habitants.</>,
      value: `${fmt(agg.pop_zones_blanches)} hab.`,
    },
    {
      level: "Inégalité", tone: "crit",
      text: <>Les 10 % de cantons les mieux dotés concentrent <b>{dec(national.top10_part_pct, 1)} %</b> des points mobile money (Gini {dec(national.gini_mm, 3)}).</>,
      value: `${dec(national.top10_part_pct, 1)} %`,
    },
    {
      level: "Parité", tone: "warn",
      text: <><b>{fmt(agg.mono_operateur)} cantons</b> ne dépendent que d'un seul opérateur mobile money ; {fmt(agg.alertes_parite)} sont en alerte de parité.</>,
      value: `${fmt(agg.alertes_parite)} alertes`,
    },
    {
      level: "Finance", tone: "warn",
      text: <><b>{compact(agg.habitants_gt10km_financier)} habitants</b> vivent à plus de 10 km d'un service financier ({pct(agg.part_gt10km_financier)}).</>,
      value: pct(agg.part_gt10km_financier),
    },
    {
      level: "Réseau", tone: "good",
      text: <><b>{fmt(agg.fibre_km)} km</b> de fibre enterrée et aérienne recensés ; {fmt(summary.new_layers.F35.cantons_fibre)} cantons desservis.</>,
      value: `${fmt(agg.fibre_km)} km`,
    },
  ];

  return (
    <div className="page is-active">
      <div className="grid">
        <div className="hero">
          <div>
            <div className="eyebrow">
              Population hors couverture combinée · {isNational ? "national" : filters.prefecture || filters.region}
            </div>
            <div className="hero-val" style={{ marginTop: 10 }}>
              {fmt(agg.population_non_couverte)}
              <span className="u">habitants</span>
            </div>
            <p className="hero-say">
              <b>{pct(agg.couverture_combinee)} de la population</b> vit à moins de 15 km d'une agence télécom,
              25 km d'un datacenter ou 3 km d'un point mobile money. Restent{" "}
              <b>{fmt(agg.zones_blanches)} zones blanches</b> ({compact(agg.pop_zones_blanches)} hab.) et{" "}
              <b>{fmt(agg.cantons_sans_agence)} cantons sans agence</b>.
            </p>
            <div className="chips-inline mt3">
              <span className="chip-static">RGPH-5 2022 · {fmt(agg.population)} hab.</span>
              <span className="chip-static">396 cantons</span>
              <span className="chip-static">39 préfectures · 5 régions</span>
              <span className="chip-static on">{fmt(agg.n_mm)} points mobile money</span>
            </div>
          </div>
          <div className="hero-right">
            <div className="eyebrow mb3">Couverture combinée par région</div>
            <div className="hero-bars">
              {regionBars.map((r) => (
                <div className="hero-bar-row" key={r.region}>
                  <div className="lbl">{r.region}</div>
                  <div className="track">
                    <span style={{ width: `${r.couverture_combinee_pct}%` }} className="accent" />
                  </div>
                  <div className="val">{dec(r.couverture_combinee_pct, 1)} %</div>
                </div>
              ))}
            </div>
            <div className="note-fig">
              Part de la population couverte par au moins une technologie (agence 15 km, datacenter 25 km, agent 3 km).
            </div>
          </div>
        </div>

        <div className="c12">
          <div className="grid">
            <div className="c3">
              <Kpi label="Population" value={fmt(agg.population)} unit="hab." tag="RGPH-5" note="Recalée WorldPop 2020 au canton" spark={sparkPop} />
            </div>
            <div className="c3">
              <Kpi label="Couverture combinée" value={dec(agg.couverture_combinee, 1)} unit="%" tag="Estimation" tagTone="est" note={`Mobile officielle : ${dec(agg.couverture_mobile, 1)} %`} spark={sparkRegions} />
            </div>
            <div className="c3">
              <Kpi label="Points mobile money" value={fmt(agg.n_mm)} unit="points" tag="Mesure" tagTone="ok" note={`${dec(agg.mm_pour_10k, 1)} pour 10 000 hab.`} spark={sparkMm} />
            </div>
            <div className="c3">
              <Kpi label="Zones blanches" value={fmt(agg.zones_blanches)} unit="cantons" tag="Priorité" tagTone="est" note={`${compact(agg.pop_zones_blanches)} habitants concernés`} spark={sparkZb} />
            </div>
          </div>
        </div>

        <div className="c8">
          <Panel
            title="Carte de la couverture"
            note="Chaque canton est coloré selon l'indicateur choisi. Cliquez pour voir le détail."
            source="Géoportail national PRISE 2021/2022 · calculs EPSG:32631"
            right={
              <div className="seg">
                {[
                  ["couverture_combinee_pct", "Combinée"],
                  ["couverture_mobile_pct", "Mobile"],
                  ["score_priorite", "Priorité"],
                  ["indice_acces", "Accès"],
                ].map(([k, l]) => (
                  <button key={k} aria-pressed={metric === k} onClick={() => setMetric(k)}>
                    {l}
                  </button>
                ))}
              </div>
            }
          >
            <div className="flex-between mb3">
              <div className="chips-inline">
                <button className={`chip ${overlay ? "" : "on"}`} onClick={() => setOverlay(false)}>Cantons</button>
                <button className={`chip ${overlay ? "on" : ""}`} onClick={() => setOverlay(true)}>+ Services & agences</button>
              </div>
              <button className="voir-plus" onClick={() => navigate("carte")}>Ouvrir la carte →</button>
            </div>
            <MapCantons
              metric={metric}
              filters={filters}
              overlays={{ agences: overlay, services: overlay }}
              onSelect={(p) => setSelected(p)}
              selectedId={selected?.canton_id}
              height={600}
            />
            {selected && (
              <div className="mt3" style={{ borderTop: "1px solid var(--line)", paddingTop: 12 }}>
                <div className="flex-between">
                  <div className="detail-head">
                    <h3>{selected.canton}</h3>
                    <div className="sub">{selected.prefecture} · {selected.region} · {selected.canton_id}</div>
                  </div>
                  <Pill tone={levelClass(selected.niveau_priorite)}>Priorité {selected.niveau_priorite}</Pill>
                </div>
                <div className="grid mt3" style={{ gridTemplateColumns: "repeat(4, minmax(0,1fr))" }}>
                  {[
                    ["Population", fmt(selected.population)],
                    ["Couverture combinée", pct(selected.couverture_combinee_pct)],
                    ["Points MM", fmt(selected.n_mobile_money)],
                    ["Score priorité", dec(selected.score_priorite, 1)],
                  ].map(([k, v]) => (
                    <div key={k}>
                      <div className="eyebrow">{k}</div>
                      <div style={{ fontFamily: "var(--f-display)", fontSize: 19, fontWeight: 600 }}>{v}</div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </Panel>
        </div>

        <div className="c4">
          <div className="grid" style={{ gridTemplateColumns: "1fr", gap: "var(--sp-4)" }}>
            <Panel title="Indicateurs clés" note="Jauges de synthèse du périmètre filtré.">
              <div className="gauge-grid">
                <Gauge value={agg.couverture_combinee} label="Couverture combinée" color="var(--s1)" />
                <Gauge value={agg.couverture_mobile} label="Couverture mobile" color="var(--s3)" />
                <Gauge value={Math.min(100, agg.cantons_sans_agence ? (agg.n - agg.cantons_sans_agence) / agg.n * 100 : 100)} label="Cantons avec agence" color="var(--accent)" />
                <Gauge value={Math.min(100, (agg.zones_blanches / Math.max(1, agg.n)) * 100)} label="Part cantons zones blanches" color="var(--crit)" />
              </div>
            </Panel>
            <Panel title="Repères du périmètre" note="Valeurs moyennes ou pondérées par la population.">
              <StatLine k="Population non couverte" v={fmt(agg.population_non_couverte)} />
              <StatLine k="Densité non couverte" v={`${dec(agg.population_non_couverte / Math.max(1, agg.n ? rows.reduce((s, r) => s + (r.area_km2 || 0), 0) : 1), 1)} hab./km²`} />
              <StatLine k="Indice d'accès moyen" v={dec(rows.length ? rows.reduce((s, r) => s + r.indice_acces, 0) / rows.length : 0, 1)} />
              <StatLine k="Score de priorité moyen" v={dec(rows.length ? rows.reduce((s, r) => s + r.score_priorite, 0) / rows.length : 0, 1)} />
              <StatLine k="Agents pour 1 000 hab." v={dec(agg.agents_pour_1000, 2)} />
              <StatLine k="Agences pour 100 000 hab." v={dec(agg.agences_pour_100k, 2)} />
              <StatLine k="Gini mobile money" v={dec(national.gini_mm, 3)} />
              <StatLine k="Part des 10 % mieux dotés" v={`${dec(national.top10_part_pct, 1)} %`} />
            </Panel>
          </div>
        </div>

        <div className="c12">
          <Panel title="Signaux" note="Ce que les chiffres disent en une ligne — sur le périmètre filtré.">
            <div className="signals-2">
              {signals.map((s, i) => (
                <Signal key={i} {...s} />
              ))}
            </div>
          </Panel>
        </div>

        <div className="c7">
          <Panel
            title="Population et couverture par région"
            note="Population en milliers (barres) et couverture combinée en % (courbe)."
            source="RGPH-5 2022 · Géoportail national"
          >
            <ResponsiveContainer width="100%" height={300}>
              <ComposedChart data={regionChart} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                <CartesianGrid stroke="var(--grid)" vertical={false} />
                <XAxis dataKey="region" tick={{ fontSize: 11, fill: "var(--ink-3)" }} axisLine={false} tickLine={false} />
                <YAxis yAxisId="left" tick={{ fontSize: 10, fill: "var(--ink-3)" }} axisLine={false} tickLine={false} tickFormatter={(v) => `${v} k`} />
                <YAxis yAxisId="right" orientation="right" domain={[0, 100]} tick={{ fontSize: 10, fill: "var(--ink-3)" }} axisLine={false} tickLine={false} tickFormatter={(v) => `${v} %`} />
                <Tooltip content={<ChartTip formatter={(v) => dec(v, 1)} />} />
                <Bar isAnimationActive={false} yAxisId="left" dataKey="population" name="Population (milliers)" fill="var(--s1)" radius={[2, 2, 0, 0]} barSize={34} />
                <Line isAnimationActive={false} yAxisId="right" type="monotone" dataKey="couverture" name="Couverture combinée (%)" stroke="var(--s2)" strokeWidth={2} dot={{ r: 3 }} />
              </ComposedChart>
            </ResponsiveContainer>
          </Panel>
        </div>

        <div className="c5">
          <Panel
            title="Densité et couverture mobile"
            note="Chaque point est un canton ; la taille suit la population. Axe des densités en échelle log."
            source="RGPH-5 2022 · WorldPop 2020 · Géoportail"
          >
            <ResponsiveContainer width="100%" height={300}>
              <ScatterChart margin={{ top: 8, right: 12, left: 0, bottom: 4 }}>
                <CartesianGrid stroke="var(--grid)" />
                <XAxis type="number" dataKey="x" scale="log" domain={[1, 12000]} ticks={[1, 10, 100, 1000, 10000]} tick={{ fontSize: 10, fill: "var(--ink-3)" }} axisLine={false} tickLine={false} tickFormatter={(v) => `${v}`} name="Densité (hab./km²)" />
                <YAxis type="number" dataKey="y" domain={[0, 100]} tick={{ fontSize: 10, fill: "var(--ink-3)" }} axisLine={false} tickLine={false} tickFormatter={(v) => `${v} %`} name="Couverture mobile" />
                <ZAxis type="number" dataKey="z" range={[14, 130]} />
                <Tooltip
                  cursor={{ strokeDasharray: "3 3" }}
                  content={({ active, payload }) => {
                    if (!active || !payload?.length) return null;
                    const p = payload[0].payload;
                    return (
                      <div className="chart-tip">
                        <div className="th">{p.canton}</div>
                        <div>Densité : <b>{fmt(p.x)} hab./km²</b></div>
                        <div>Couverture : <b>{dec(p.y, 1)} %</b></div>
                        <div>Population : <b>{fmt(p.population)}</b></div>
                      </div>
                    );
                  }}
                />
                {Object.entries(scatterRegions).map(([reg, pts]) => (
                  <Scatter isAnimationActive={false} key={reg} name={reg} data={pts} fill={REGION_COLORS[reg] || SERIES[0]} fillOpacity={0.65} />
                ))}
              </ScatterChart>
            </ResponsiveContainer>
            <div className="legend" style={{ paddingTop: 8 }}>
              {Object.keys(scatterRegions).map((reg) => (
                <span className="lg" key={reg}>
                  <span className="keydot" style={{ background: REGION_COLORS[reg] || SERIES[0] }} />
                  {reg}
                </span>
              ))}
            </div>
          </Panel>
        </div>

        <div className="c6">
          <Panel
            title="Cantons les plus peuplés"
            note="La concentration démographique ne suit pas celle des infrastructures."
            source="RGPH-5 2022 · WorldPop 2020 recalé"
            right={<button className="voir-plus" onClick={() => navigate("cantons")}>Tous les cantons →</button>}
          >
            <div className="tblwrap">
              <table className="tbl tbl-compact">
                <thead>
                  <tr>
                    <th>Canton</th>
                    <th>Préfecture</th>
                    <th className="n">Population</th>
                    <th className="n">Densité</th>
                    <th className="n">Couv.</th>
                  </tr>
                </thead>
                <tbody>
                  {topCantons.map((c) => (
                    <tr key={c.canton_id}>
                      <td className="strong">{c.canton}</td>
                      <td>{c.prefecture}</td>
                      <td className="n">{fmt(c.population)}</td>
                      <td className="n">{fmt(c.densite_hab_km2)}</td>
                      <td className="n">{dec(c.couverture_combinee_pct, 0)} %</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Panel>
        </div>

        <div className="c6">
          <Panel
            title="Zones blanches prioritaires"
            note="Cantons sous 50 % de couverture mobile, plus de 10 000 habitants, triés par score de priorité."
            source="Score F26 : 50 % population non couverte, 35 % densité, 15 % écart de service"
            right={<button className="voir-plus" onClick={() => navigate("cantons")}>Liste complète →</button>}
          >
            <div className="tblwrap">
              <table className="tbl tbl-compact">
                <thead>
                  <tr>
                    <th>Canton</th>
                    <th>Région</th>
                    <th className="n">Population</th>
                    <th className="n">Couv. mobile</th>
                    <th className="n">Score</th>
                  </tr>
                </thead>
                <tbody>
                  {zones.slice(0, 10).map((c) => (
                    <tr key={c.canton_id}>
                      <td className="strong">{c.canton}</td>
                      <td>{c.region}</td>
                      <td className="n">{fmt(c.population)}</td>
                      <td className="n">{dec(c.couverture_mobile_pct, 0)} %</td>
                      <td className="n">
                        <Pill tone={levelClass(c.niveau_priorite)}>{dec(c.score_priorite, 1)}</Pill>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Panel>
        </div>

        <div className="c7">
          <Panel
            title="Trajectoire 2026–2030 de la population en zone blanche"
            note="Trois scénarios d'investissement pour réduire la population hors couverture."
            source="Scénarios F31 — hypothèses : facteur annuel de réduction, cible de couverture"
          >
            <ResponsiveContainer width="100%" height={260}>
              <LineChart
                data={[2026, 2027, 2028, 2029, 2030].map((y) => {
                  const row = { year: y };
                  summary.scenarios.forEach((s) => {
                    row[s.nom] = s.serie.find((p) => p.year === y)?.population_zb ?? null;
                  });
                  return row;
                })}
                margin={{ top: 8, right: 12, left: 8, bottom: 0 }}
              >
                <CartesianGrid stroke="var(--grid)" vertical={false} />
                <XAxis dataKey="year" tick={{ fontSize: 11, fill: "var(--ink-3)" }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 10, fill: "var(--ink-3)" }} axisLine={false} tickLine={false} tickFormatter={(v) => compact(v)} />
                <Tooltip content={<ChartTip formatter={(v) => fmt(v)} />} />
                <Line isAnimationActive={false} type="monotone" dataKey="tendanciel" name="Tendanciel" stroke="var(--s4)" strokeWidth={2} dot={{ r: 3 }} />
                <Line isAnimationActive={false} type="monotone" dataKey="accelere" name="Accéléré" stroke="var(--s1)" strokeWidth={2} dot={{ r: 3 }} />
                <Line isAnimationActive={false} type="monotone" dataKey="ambitieux" name="Ambitieux" stroke="var(--s3)" strokeWidth={2} dot={{ r: 3 }} />
              </LineChart>
            </ResponsiveContainer>
            <div className="legend">
              <span className="lg"><span className="key" style={{ background: "var(--s4)" }} />Tendanciel · 91 % en 2030</span>
              <span className="lg"><span className="key" style={{ background: "var(--s1)" }} />Accéléré · 95 %</span>
              <span className="lg"><span className="key" style={{ background: "var(--s3)" }} />Ambitieux · 99 %</span>
            </div>
          </Panel>
        </div>

        <div className="c5">
          <Panel
            title="Concentration des points mobile money"
            note="Part cumulée des points par décile de cantons (courbe de Lorenz)."
            source="19 788 points dédoublonnés · Gini 0,766"
          >
            <ResponsiveContainer width="100%" height={260}>
              <LineChart data={summary.inequality?.lorenz || []} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
                <CartesianGrid stroke="var(--grid)" />
                <XAxis dataKey="part_cantons" tick={{ fontSize: 10, fill: "var(--ink-3)" }} axisLine={false} tickLine={false} tickFormatter={(v) => `${v} %`} />
                <YAxis domain={[0, 100]} tick={{ fontSize: 10, fill: "var(--ink-3)" }} axisLine={false} tickLine={false} tickFormatter={(v) => `${v} %`} />
                <Tooltip content={<ChartTip formatter={(v) => `${dec(v, 1)} %`} />} />
                <Line isAnimationActive={false} type="monotone" dataKey="part_points" name="Part cumulée des points" stroke="var(--s2)" strokeWidth={2} dot={false} />
              </LineChart>
            </ResponsiveContainer>
            <div className="callout mt3">
              <b>Gini {dec(national.gini_mm, 3)}</b> — les 10 % de cantons les mieux dotés captent{" "}
              {dec(national.top10_part_pct, 1)} % des points mobile money.
            </div>
          </Panel>
        </div>
      </div>
    </div>
  );
}
