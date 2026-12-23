import { Kpi, Panel, Gauge } from "../../components/ui";
import { fmt, dec, pct, compact } from "../../format";
import { TERMES } from "../../lexique";

export default function OverviewHero({ agg, perimetre }) {
  const n = Math.max(1, agg.n);

  return (
    <div className="ov-gauche">
      <div className="hero">
        <div>
          <div className="eyebrow">Habitants loin d'un service numérique · {perimetre}</div>
          <div className="hero-val" style={{ marginTop: 10 }}>
            {fmt(agg.population_non_couverte)}
            <span className="u">habitants</span>
          </div>
          <p className="hero-say">
            Ils vivent à plus de 15 km d'une agence télécom, à plus de 25 km d'un datacenter et à plus de 3 km d'un
            point mobile money. Par ailleurs, <b>{fmt(agg.cantons_sans_agence)} cantons</b> n'ont aucune agence télécom.
          </p>
        </div>
      </div>

      <div className="ov-kpis">
        <Kpi label="Population" value={fmt(agg.population)} unit="hab." note="Recensement RGPH-5 2022" />
        <Kpi label="Près d'un service numérique" value={pct(agg.couverture_combinee)} note={`Estimation · couverts par le réseau mobile : ${pct(agg.couverture_mobile)}`} />
        <Kpi label="Points mobile money" value={fmt(agg.n_mm)} note={`${dec(agg.mm_pour_10k, 1)} pour 10 000 habitants`} />
        <Kpi label="Zones blanches" value={fmt(agg.zones_blanches)} unit="cantons" note={`${compact(agg.pop_zones_blanches)} habitants concernés`} />
      </div>

      <Panel
        title="Indicateurs clés"
        aide={<><b>{TERMES.service.terme}</b>{TERMES.service.def}<b>{TERMES.reseau.terme}</b>{TERMES.reseau.def}<b>Les deux autres jauges</b>Part des cantons du périmètre qui ont une agence, ou qui sont en zone blanche.</>}
      >
        <div className="quatre-wrap">
          <div className="gauge-grid quatre">
            <Gauge value={agg.couverture_combinee} label="Près d'un service numérique" color="var(--s1)" />
            <Gauge value={agg.couverture_mobile} label="Couverts par le réseau mobile" color="var(--s3)" />
            <Gauge value={((agg.n - agg.cantons_sans_agence) / n) * 100} label="Cantons avec agence" />
            <Gauge value={(agg.zones_blanches / n) * 100} label="Cantons en zone blanche" color="var(--crit)" />
          </div>
        </div>
      </Panel>
    </div>
  );
}
