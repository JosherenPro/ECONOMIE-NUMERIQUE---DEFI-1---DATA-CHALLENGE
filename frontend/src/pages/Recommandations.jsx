import { ResponsiveContainer, LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip } from "recharts";
import { Panel, Kpi, ChartTip } from "../components/ui";
import { fmt, dec, pct } from "../format";
import { TERMES } from "../lexique";
import RecoSynthese from "./recommandations/RecoSynthese";
import RecoZones from "./recommandations/RecoZones";
import RecoTable from "./recommandations/RecoTable";
import RecoScenarios from "./recommandations/RecoScenarios";

export default function Recommandations({ data }) {
  const recos = data.recommandations;
  const opt = data.optimisation;

  const nat = data.summary.national;
  const sitesListes = recos.filter((r) => r.type === "site_mm");
  const partListes = opt.population_supplementaire
    ? (sitesListes.reduce((s, r) => s + r.impact_incremental, 0) / opt.population_supplementaire) * 100
    : 0;

  return (
    <div className="page is-active">
      <div className="grid">
        <div className="c12">
          <div className="kpi-trio">
            <Kpi label="Habitants à couvrir dans les zones blanches" value={fmt(data.zones.reduce((s, z) => s + z.population_sans_reseau, 0))} note={`${fmt(data.zones.length)} cantons, dont ${fmt(nat.zones_blanches_a_verifier_n)} à vérifier d'abord`} />
            <Kpi label="Actions proposées" value={fmt(recos.length)} note="Détaillées dans le tableau ci-dessous" />
            <Kpi label={`Habitants rapprochés par ${fmt(opt.k)} nouveaux points`} value={`+${fmt(opt.population_supplementaire)}`} note="Nouveaux habitants à moins de 1 km d'un point mobile money" />
            <Kpi label="Population à moins de 1 km d'un point mobile money" value={`${dec(opt.couverture_actuelle_pct, 1)} → ${pct(opt.couverture_finale_pct)}`} note={`Aujourd'hui, puis avec les ${fmt(opt.k)} nouveaux points`} />
          </div>
        </div>

        <div className="c12">
          <RecoSynthese data={data} />
        </div>

        <div className="c12">
          <RecoZones zones={data.zones} />
        </div>

        <div className="c12">
          <RecoTable recos={recos} sites={opt.sites || []} />
        </div>

        <div className="c12">
          <Panel
            title="Habitants à moins de 1 km d'un point, selon le nombre de points ajoutés"
            expandable
            aide={<><b>De quoi il s'agit</b>Part de la population à moins de 1 km d'un point mobile money, en ajoutant des points sur des marchés, du plus utile au moins utile.<b>{TERMES.pointMm.terme}</b>{TERMES.pointMm.def}<b>Source</b>{fmt(data.summary.national.n_marches)} marchés du Géoportail national, rayon de {dec(opt.rayon_km, 1)} km.</>}
            lecture={<>Les <b>{fmt(sitesListes.length)} premiers points</b>, ceux du tableau, apportent {dec(partListes, 0)} % du gain total : ensuite, chaque marché ajouté rapporte de moins en moins.</>}
          >
            <ResponsiveContainer width="100%" height={260}>
              <LineChart data={opt.curve || []} margin={{ top: 8, right: 12, left: 0, bottom: 16 }}>
                <CartesianGrid stroke="var(--grid)" vertical={false} />
                <XAxis
                  type="number"
                  dataKey="sites"
                  domain={[0, "dataMax"]}
                  ticks={(opt.curve || []).map((d) => d.sites)}
                  tick={{ fontSize: 10, fill: "var(--ink-3)" }}
                  axisLine={false}
                  tickLine={false}
                  label={{ value: "Nombre de points ajoutés", position: "insideBottom", offset: -10, fontSize: 11, fill: "var(--ink-2)" }}
                />
                <YAxis domain={["auto", "auto"]} tick={{ fontSize: 10, fill: "var(--ink-3)" }} axisLine={false} tickLine={false} tickFormatter={(v) => `${dec(v, 1)} %`} />
                <Tooltip content={<ChartTip formatter={(v) => pct(v)} />} />
                <Line isAnimationActive={false} type="monotone" dataKey="couverture_pct" name="Habitants à moins de 1 km d'un point" stroke="var(--s1)" strokeWidth={2} dot={{ r: 3 }} />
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
