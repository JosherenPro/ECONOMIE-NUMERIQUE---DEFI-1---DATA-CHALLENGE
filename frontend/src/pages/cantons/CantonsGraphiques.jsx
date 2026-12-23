import {
  ResponsiveContainer, ScatterChart, Scatter, XAxis, YAxis, ZAxis, CartesianGrid, Tooltip,
} from "recharts";
import { Panel, BarList } from "../../components/ui";
import { fmt, pct, compact } from "../../format";
import { TERMES } from "../../lexique";

const NIVEAUX = [
  ["Haute", "var(--crit)"],
  ["Moyenne", "var(--warn)"],
  ["Faible", "var(--s3)"],
];

const CLASSES = [
  ["Moins de 50 %", 0, 50, "var(--crit)"],
  ["50 à 75 %", 50, 75, "var(--warn)"],
  ["75 à 90 %", 75, 90, "var(--s1)"],
  ["90 % et plus", 90, Infinity, "var(--s3)"],
];

const axe = { tick: { fontSize: 10, fill: "var(--ink-3)" }, axisLine: false, tickLine: false };
const titreAxe = { fontSize: 11, fill: "var(--ink-2)" };
const somme = (rows, k) => rows.reduce((s, r) => s + (Number(r[k]) || 0), 0);

function Bulle({ active, payload }) {
  if (!active || !payload?.length) return null;
  const c = payload[0].payload;
  return (
    <div className="chart-tip">
      <div className="th">{c.canton} · {c.prefecture}</div>
      <div>Population : <b>{fmt(c.population)}</b></div>
      <div>Près d'un service numérique : <b>{pct(c.couverture_combinee_pct)}</b></div>
      <div>Priorité : <b>{c.niveau_priorite}</b></div>
    </div>
  );
}

export default function CantonsGraphiques({ cantons, parPrefecture }) {
  const nonCouverts = [...cantons].sort((a, b) => b.population_non_couverte - a.population_non_couverte).slice(0, 10);

  const classes = CLASSES.map(([label, min, max, color]) => ({
    label,
    color,
    value: cantons.filter((c) => c.couverture_combinee_pct >= min && c.couverture_combinee_pct < max).length,
  }));

  const maille = parPrefecture ? "prefecture" : "region";
  const zones = cantons.filter((c) => c.zone_blanche);
  const zonesParMaille = [...new Set(zones.map((c) => c[maille]))]
    .map((nom) => {
      const sub = zones.filter((c) => c[maille] === nom);
      return { label: `${nom} · ${sub.length} canton${sub.length > 1 ? "s" : ""}`, nom, value: somme(sub, "population") };
    })
    .sort((a, b) => b.value - a.value);

  return (
    <>
      <div className="c8">
        <Panel
          title="Population et proximité d'un service, canton par canton"
          expandable
          aide={<><b>De quoi il s'agit</b>Un point par canton. L'axe des populations est logarithmique ; la couleur donne le niveau de priorité.<b>{TERMES.service.terme}</b>{TERMES.service.def}</>}
          lecture={<>En bas à droite, <b>beaucoup d'habitants et peu d'habitants près d'un service</b> : c'est là qu'agir en premier.</>}
        >
          <ResponsiveContainer width="100%" height={360}>
            <ScatterChart margin={{ top: 8, right: 12, left: 8, bottom: 18 }}>
              <CartesianGrid stroke="var(--grid)" />
              <XAxis type="number" dataKey="population" name="Population" scale="log" domain={["dataMin", "dataMax"]} ticks={[1000, 3000, 10000, 30000, 100000, 300000]} tickFormatter={(v) => compact(v)} label={{ value: "Habitants (échelle logarithmique)", position: "insideBottom", offset: -12, ...titreAxe }} {...axe} />
              <YAxis type="number" dataKey="couverture_combinee_pct" name="Près d'un service numérique" domain={[0, 100]} tickFormatter={(v) => `${v} %`} label={{ value: "Habitants près d'un service (%)", angle: -90, position: "insideLeft", offset: 0, style: { textAnchor: "middle" }, ...titreAxe }} {...axe} />
              <ZAxis range={[28, 28]} />
              <Tooltip cursor={{ strokeDasharray: "3 3" }} content={<Bulle />} />
              {NIVEAUX.map(([niveau, color]) => (
                <Scatter key={niveau} isAnimationActive={false} name={niveau} data={cantons.filter((c) => c.niveau_priorite === niveau)} fill={color} fillOpacity={0.7} />
              ))}
            </ScatterChart>
          </ResponsiveContainer>
          <div className="legend">
            {NIVEAUX.map(([niveau, color]) => (
              <span className="lg" key={niveau}><span className="keydot" style={{ background: color }} />Priorité {niveau.toLowerCase()}</span>
            ))}
          </div>
        </Panel>
      </div>

      <div className="c4">
        <Panel
          title="Le plus d'habitants loin d'un service numérique"
          expandable
          aide={<><b>De quoi il s'agit</b>Les dix cantons qui comptent le plus d'habitants loin d'un service numérique.<b>{TERMES.service.terme}</b>{TERMES.service.def}</>}
          lecture={nonCouverts.length > 0 && <><b>{nonCouverts[0].canton}</b> ({nonCouverts[0].prefecture}) arrive en tête.</>}
        >
          <BarList
            color="var(--crit)"
            items={nonCouverts.map((c) => ({ label: c.canton, value: c.population_non_couverte }))}
          />
        </Panel>
      </div>

      <div className="c6">
        <Panel
          title="Cantons selon la part d'habitants près d'un service"
          expandable
          aide={<><b>De quoi il s'agit</b>Nombre de cantons selon la part de leurs habitants près d'un service numérique.<b>{TERMES.service.terme}</b>{TERMES.service.def}</>}
          lecture={<>Les cantons sous 50 % abritent <b>{compact(somme(cantons.filter((c) => c.couverture_combinee_pct < 50), "population"))} habitants</b>.</>}
        >
          <BarList className="large" items={classes} />
        </Panel>
      </div>

      <div className="c6">
        <Panel
          title={`Habitants en zone blanche par ${parPrefecture ? "préfecture" : "région"}`}
          expandable
          aide={<><b>{TERMES.zoneBlanche.terme}</b>{TERMES.zoneBlanche.def}</>}
          lecture={zonesParMaille.length > 0 && <><b>{zonesParMaille[0].nom}</b> en compte le plus d'habitants.</>}
        >
          {zonesParMaille.length > 0
            ? <BarList className="large" color="var(--s2)" items={zonesParMaille} />
            : <div className="muted">Aucune zone blanche dans ce périmètre.</div>}
        </Panel>
      </div>
    </>
  );
}
