import { Panel, Kpi } from "../../components/ui";
import MapCantons from "../../components/MapCantons";
import { fmt, dec, pct, compact } from "../../format";
import { TERMES } from "../../lexique";

export default function InfraOverviewTab({ nl, nat, filters }) {
  return (
    <>
      <div className="c3"><Kpi label="Câbles fibre et cuivre" value={fmt(nl.F35.fibre_enterree_km + nl.F35.fibre_aerien_km + nl.F35.adsl_cuivre_km)} unit="km" note="Longueur totale au sol et sur poteaux" /></div>
      <div className="c3"><Kpi label="Écoles primaires" value={fmt(nl.F36.n_ecoles)} unit="écoles" note={`${fmt(nl.F36.ecoles_zone_blanche)} en zone blanche`} /></div>
      <div className="c3"><Kpi label="Établissements de santé" value={fmt(nl.F39.n_formations_sanitaires)} unit="établissements" note="Hôpitaux, centres et unités de soins" /></div>
      <div className="c3"><Kpi label="Habitants à plus de 10 km d'un service financier" value={compact(nl.F38.habitants_gt10km_financier)} unit="hab." note={`Estimation · ${pct(nl.F38.part_habitants_gt10km_financier_pct)} de la population`} /></div>

      <div className="c7">
        <Panel
          title="Indice des services publics, canton par canton"
          expandable
          aide={<><b>{TERMES.indiceServices.terme}</b>{TERMES.indiceServices.def}<b>Source</b>Indicateurs cantonaux du Géoportail.</>}
          lecture="Plus un canton est foncé, plus ses habitants sont proches de la Poste, de la CEET et de la TdE."
        >
          <MapCantons metric="indice_services_proximite" filters={filters} height={420} overlays={{ services: ["poste", "ceet", "tde"] }} />
        </Panel>
      </div>
      <div className="c5">
        <Panel
          title="Habitants à moins de 5 km de la Poste, de la CEET et de la TdE"
          expandable
          aide={<><b>De quoi il s'agit</b>Part de la population à moins de 5 km, pour chacun des trois réseaux.<b>{TERMES.ceet.terme}</b>{TERMES.ceet.def}<b>{TERMES.tde.terme}</b>{TERMES.tde.def}</>}
          lecture={<><b>{fmt(nl.F40.cantons_sans_service_proximite)} cantons</b> restent sous 50 % sur les trois réseaux à la fois.</>}
        >
          <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
            <div>
              <div className="eyebrow mb3">Poste</div>
              <div className="track" style={{ height: 12 }}><span className="accent" style={{ width: `${nat.habitants_lt5km_poste_pct}%` }} /></div>
              <div className="mono muted mt3">{dec(nat.habitants_lt5km_poste_pct, 1)} % · {fmt(nat.n_postes)} bureaux</div>
            </div>
            <div>
              <div className="eyebrow mb3">CEET (électricité)</div>
              <div className="track" style={{ height: 12 }}><span style={{ width: `${nat.habitants_lt5km_ceet_pct}%`, background: "var(--s4)" }} /></div>
              <div className="mono muted mt3">{dec(nat.habitants_lt5km_ceet_pct, 1)} % · {fmt(nat.n_agences_ceet)} agences</div>
            </div>
            <div>
              <div className="eyebrow mb3">TdE (eau)</div>
              <div className="track" style={{ height: 12 }}><span style={{ width: `${nat.habitants_lt5km_tde_pct}%`, background: "var(--s1)" }} /></div>
              <div className="mono muted mt3">{dec(nat.habitants_lt5km_tde_pct, 1)} % · {fmt(nat.n_agences_tde)} agences</div>
            </div>
          </div>
        </Panel>
      </div>
    </>
  );
}
