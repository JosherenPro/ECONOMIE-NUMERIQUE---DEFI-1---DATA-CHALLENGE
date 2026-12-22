import { ResponsiveContainer, LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip } from "recharts";
import { Panel, ChartTip, BarList } from "../../components/ui";
import { fmt, dec, pct, compact } from "../../format";

const SCENARIOS = [
  ["tendanciel", "Tendanciel", "var(--s4)"],
  ["accelere", "Accéléré", "var(--s1)"],
  ["ambitieux", "Ambitieux", "var(--s3)"],
];

const somme = (rows, k) => rows.reduce((s, r) => s + (Number(r[k]) || 0), 0);

export default function OverviewCharts({ summary, rows, filters, navigate }) {
  const regions = summary.regions
    .filter((r) => !filters.region || r.region === filters.region)
    .sort((a, b) => b.couverture_combinee_pct - a.couverture_combinee_pct);
  const moinsCouverte = regions[regions.length - 1];

  const operateurs = [
    ["Plusieurs opérateurs", "n_mm_multi", "var(--s3)"],
    ["Togocom seul", "n_mm_togocom", "var(--s1)"],
    ["Moov seul", "n_mm_moov", "var(--s2)"],
    ["Non précisé", "n_mm_nsp", "var(--line-2)"],
  ].map(([label, k, color]) => ({ label, color, value: somme(rows, k) }));
  const partMulti = (somme(rows, "n_mm_multi") / Math.max(1, somme(rows, "n_mobile_money"))) * 100;

  const maille = filters.region ? "prefecture" : "region";
  const eloignes = [...new Set(rows.map((r) => r[maille]))]
    .map((nom) => {
      const sub = rows.filter((r) => r[maille] === nom);
      return { label: nom, value: (somme(sub, "habitants_gt10km_financier") / Math.max(1, somme(sub, "population"))) * 100 };
    })
    .sort((a, b) => b.value - a.value);
  const loin = somme(rows, "habitants_gt10km_financier");

  const horizon = Object.fromEntries(summary.scenarios.map((s) => [s.nom, s.population_2030]));
  const trajectoire = (summary.scenarios[0]?.serie || []).map(({ year }) => ({
    year,
    ...Object.fromEntries(summary.scenarios.map((s) => [s.nom, s.serie.find((p) => p.year === year)?.population_zb])),
  }));

  const voir = (page) => <button type="button" className="voir-plus" onClick={() => navigate(page)}>Voir plus →</button>;

  return (
    <>
      <div className="c6">
        <Panel
          title="Couverture combinée par région"
          expandable
          right={voir("regions")}
          aide={<><b>Couverture combinée</b>Part des habitants à portée d'une agence, d'un datacenter ou d'un point mobile money. La population de chaque région est indiquée à côté de son nom.</>}
          lecture={moinsCouverte && <>La région la moins couverte est <b>{moinsCouverte.region}</b>.</>}
        >
          <BarList
            className="large"
            max={100}
            color="var(--accent)"
            items={regions.map((r) => ({ label: `${r.region} · ${compact(r.population)} hab.`, value: r.couverture_combinee_pct }))}
            format={(v) => pct(v)}
          />
        </Panel>
      </div>

      <div className="c6">
        <Panel
          title="Points mobile money par opérateur"
          expandable
          right={voir("operateurs")}
          aide={<><b>De quoi il s'agit</b>Chaque point est compté une seule fois selon les opérateurs qu'il accepte.</>}
          lecture={<><b>{dec(partMulti, 1)} %</b> des points acceptent plusieurs opérateurs.</>}
        >
          <BarList className="large" items={operateurs} />
        </Panel>
      </div>

      <div className="c6">
        <Panel
          title="Habitants loin d'un service financier"
          expandable
          right={voir("infrastructures")}
          aide={<><b>De quoi il s'agit</b>Part des habitants à plus de 10 km d'un service financier, par {filters.region ? "préfecture" : "région"}.<b>Source</b>Indicateurs cantonaux du Géoportail.</>}
          lecture={<><b>{compact(loin)} habitants</b>, soit {pct((loin / Math.max(1, somme(rows, "population"))) * 100)} de la population, vivent à plus de 10 km d'un service financier.</>}
        >
          <BarList className="large" color="var(--s2)" items={eloignes} format={(v) => pct(v)} />
        </Panel>
      </div>

      <div className="c6">
        <Panel
          title="Zone blanche : trajectoire 2030"
          expandable
          right={voir("recommandations")}
          aide={<><b>De quoi il s'agit</b>Habitants en zone blanche dans tout le pays, selon trois rythmes de baisse fixés par hypothèse.</>}
          lecture={<>En 2030, il en resterait <b>{fmt(horizon.tendanciel)}</b> au rythme tendanciel, <b>{fmt(horizon.accelere)}</b> en accéléré et <b>{fmt(horizon.ambitieux)}</b> en ambitieux : ce sont des hypothèses, pas des prévisions.</>}
        >
          <ResponsiveContainer width="100%" height={220}>
            <LineChart data={trajectoire} margin={{ top: 8, right: 12, left: 8, bottom: 0 }}>
              <CartesianGrid stroke="var(--grid)" vertical={false} />
              <XAxis dataKey="year" tick={{ fontSize: 11, fill: "var(--ink-3)" }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fontSize: 10, fill: "var(--ink-3)" }} axisLine={false} tickLine={false} tickFormatter={(v) => compact(v)} />
              <Tooltip content={<ChartTip formatter={(v) => `${fmt(v)} hab.`} />} />
              {SCENARIOS.map(([key, nom, couleur]) => (
                <Line key={key} isAnimationActive={false} type="monotone" dataKey={key} name={nom} stroke={couleur} strokeWidth={2} dot={{ r: 3 }} />
              ))}
            </LineChart>
          </ResponsiveContainer>
          <div className="legend">
            {SCENARIOS.map(([key, nom, couleur]) => (
              <span className="lg" key={key}><span className="key" style={{ background: couleur }} />{nom}</span>
            ))}
          </div>
        </Panel>
      </div>
    </>
  );
}
