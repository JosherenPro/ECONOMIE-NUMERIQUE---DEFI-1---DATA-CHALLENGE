import { ResponsiveContainer, LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip } from "recharts";
import { Panel, Kpi, ChartTip } from "../components/ui";
import { fmt, dec, pct } from "../format";
import RecoSynthese from "./recommandations/RecoSynthese";
import RecoTable from "./recommandations/RecoTable";
import RecoScenarios from "./recommandations/RecoScenarios";

export default function Recommandations({ data }) {
  const recos = data.recommandations;
  const opt = data.optimisation;

  const sitesListes = recos.filter((r) => r.type === "site_mm");
  const partListes = opt.population_supplementaire
    ? (sitesListes.reduce((s, r) => s + r.impact_incremental, 0) / opt.population_supplementaire) * 100
    : 0;

  return (
    <div className="page is-active">
      <div className="grid">
        <div className="c12">
          <div className="kpi-trio">
            <Kpi label="Actions proposées" value={fmt(recos.length)} note="Détaillées dans le tableau ci-dessous" />
            <Kpi label={`Habitants gagnés avec ${fmt(opt.k)} nouveaux sites`} value={`+${fmt(opt.population_supplementaire)}`} note="Nouveaux habitants à moins de 1 km d'un point mobile money" />
            <Kpi label="Population à moins de 1 km d'un point mobile money" value={`${dec(opt.couverture_actuelle_pct, 1)} → ${pct(opt.couverture_finale_pct)}`} note={`Aujourd'hui, puis avec les ${fmt(opt.k)} sites`} />
          </div>
        </div>

        <div className="c12">
          <RecoSynthese data={data} />
        </div>

        <div className="c12">
          <RecoTable recos={recos} sites={opt.sites || []} />
        </div>

        <div className="c12">
          <Panel
            title="Habitants couverts selon le nombre de nouveaux sites"
            expandable
            aide={<><b>De quoi il s'agit</b>Part de la population à moins de 1 km d'un point mobile money, en ajoutant des points sur des marchés, du plus utile au moins utile.<b>Source</b>{fmt(data.summary.national.n_marches)} marchés du Géoportail national, rayon de {dec(opt.rayon_km, 1)} km.</>}
            lecture={<>Les <b>{fmt(sitesListes.length)} premiers sites</b>, ceux du tableau, apportent {dec(partListes, 0)} % du gain total : ensuite, chaque marché ajouté rapporte de moins en moins.</>}
          >
            <ResponsiveContainer width="100%" height={240}>
              <LineChart data={opt.curve || []} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
                <CartesianGrid stroke="var(--grid)" vertical={false} />
                <XAxis
                  type="number"
                  dataKey="sites"
                  domain={[0, "dataMax"]}
                  ticks={(opt.curve || []).map((d) => d.sites)}
                  tick={{ fontSize: 10, fill: "var(--ink-3)" }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis domain={["auto", "auto"]} tick={{ fontSize: 10, fill: "var(--ink-3)" }} axisLine={false} tickLine={false} tickFormatter={(v) => `${dec(v, 1)} %`} />
                <Tooltip content={<ChartTip formatter={(v) => pct(v)} />} />
                <Line isAnimationActive={false} type="monotone" dataKey="couverture_pct" name="Population à 1 km" stroke="var(--s1)" strokeWidth={2} dot={{ r: 3 }} />
              </LineChart>
            </ResponsiveContainer>
          </Panel>
        </div>

        <div className="c12">
          <RecoScenarios scenarios={data.summary.scenarios} />
        </div>
      </div>
    </div>
  );
}
