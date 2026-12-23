import { Kpi, Panel, Gauge } from "../../components/ui";
import { fmt, dec, pct } from "../../format";
import { TERMES } from "../../lexique";

export default function OverviewHero({ agg, perimetre }) {
  const n = Math.max(1, agg.n);
  const cantons = (nb) => (nb > 1 ? "cantons" : "canton");

  return (
    <div className="ov-gauche">
      <div className="hero">
        <div>
          <div className="eyebrow">Habitants en zone blanche · {perimetre}</div>
          <div className="hero-val" style={{ marginTop: 10 }}>
            {fmt(agg.pop_zones_blanches)}
            <span className="u">habitants</span>
          </div>
          <p className="hero-say">
            {agg.zones_blanches > 0
              ? <>Ils vivent dans <b>{fmt(agg.zones_blanches)} {cantons(agg.zones_blanches)}</b> d'au moins 10 000 habitants où le réseau mobile couvre moins d'une personne sur deux.</>
              : <>Aucune zone blanche dans ce périmètre.</>}{" "}
            Tous cantons réunis, le réseau mobile couvre <b>{pct(agg.couverture_mobile)}</b> des habitants.
          </p>
        </div>
      </div>

      <div className="kpi-trio">
        <Kpi label="Zones blanches à 0 %, à vérifier sur le terrain" value={fmt(agg.zones_blanches_a_verifier_n)} unit={cantons(agg.zones_blanches_a_verifier_n)} note={`${fmt(agg.zones_blanches_a_verifier_pop)} habitants`} />
        <Kpi label="Autres zones blanches, couvertes en partie" value={fmt(agg.zones_blanches - agg.zones_blanches_a_verifier_n)} unit={cantons(agg.zones_blanches - agg.zones_blanches_a_verifier_n)} note={`${fmt(agg.pop_zones_blanches - agg.zones_blanches_a_verifier_pop)} habitants`} />
        <Kpi label="À part : petits cantons peu couverts" value={fmt(agg.petits_cantons_peu_couverts_n)} unit={cantons(agg.petits_cantons_peu_couverts_n)} note={`${fmt(agg.petits_cantons_peu_couverts_pop)} habitants · moins de 10 000 par canton, hors zones blanches`} />
      </div>

      <div className="ov-kpis">
        <Kpi label="Population" value={fmt(agg.population)} unit="hab." note="Recensement RGPH-5 2022" />
        <Kpi label="Habitants sans réseau mobile" value={fmt(agg.population_sans_reseau)} unit="hab." note="Estimation, tous cantons réunis" />
        <Kpi label="Près d'un service numérique" value={pct(agg.couverture_combinee)} note={`Estimation · ${fmt(agg.population_non_couverte)} habitants en sont loin`} />
        <Kpi label="Points mobile money" value={fmt(agg.n_mm)} note={`${dec(agg.mm_pour_10k, 1)} pour 10 000 habitants`} />
      </div>

      <Panel
        title="Indicateurs clés"
        aide={<><b>{TERMES.reseau.terme}</b>{TERMES.reseau.def}<b>{TERMES.service.terme}</b>{TERMES.service.def}<b>Les deux autres jauges</b>Part des cantons du périmètre qui sont en zone blanche, ou qui ont une agence.</>}
      >
        <div className="quatre-wrap">
          <div className="gauge-grid quatre">
            <Gauge value={agg.couverture_mobile} label="Couverts par le réseau mobile" color="var(--s3)" />
            <Gauge value={(agg.zones_blanches / n) * 100} label="Cantons en zone blanche" color="var(--crit)" />
            <Gauge value={agg.couverture_combinee} label="Près d'un service numérique" color="var(--s1)" />
            <Gauge value={((agg.n - agg.cantons_sans_agence) / n) * 100} label="Cantons avec agence" />
          </div>
        </div>
      </Panel>
    </div>
  );
}
