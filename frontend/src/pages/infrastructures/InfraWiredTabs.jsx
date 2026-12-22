import { Panel, Kpi, BarList, Pill } from "../../components/ui";
import MapCantons from "../../components/MapCantons";
import { fmt, dec } from "../../format";

export function InfraF35Tab({ nl, filters }) {
  const top = nl.F35.top_cantons || [];
  return (
    <>
      <div className="c3"><Kpi label="Fibre enterrée" value={fmt(nl.F35.fibre_enterree_km)} unit="km" note="Réseau souterrain" /></div>
      <div className="c3"><Kpi label="Fibre aérienne" value={fmt(nl.F35.fibre_aerien_km)} unit="km" note="Réseau sur poteaux" /></div>
      <div className="c3"><Kpi label="Cuivre ADSL" value={fmt(nl.F35.adsl_cuivre_km)} unit="km" note="Réseau cuivre" /></div>
      <div className="c3"><Kpi label="Cantons avec de la fibre" value={fmt(nl.F35.cantons_fibre)} unit="cantons" note="Au moins un segment" /></div>
      <div className="c7">
        <Panel
          title="Les dix cantons les plus câblés"
          expandable
          aide={<><b>De quoi il s'agit</b>Longueur de fibre enterrée, de fibre aérienne et de cuivre ADSL additionnées.<b>Source</b>Indicateurs cantonaux du Géoportail.</>}
          lecture={top.length > 0 && <><b>{top[0].canton}</b> arrive en tête du réseau filaire.</>}
        >
          <BarList
            items={top.map((c) => ({ label: c.canton, value: c.part_fibre_terrestre_km ?? ((c.fibre_enterree_m + c.fibre_aerien_m + c.adsl_cuivre_m) / 1000) }))}
            format={(v) => `${dec(v, 1)} km`}
            color="var(--s1)"
          />
        </Panel>
      </div>
      <div className="c5">
        <Panel
          title="Réseau filaire par canton"
          expandable
          aide={<><b>De quoi il s'agit</b>Cantons colorés selon la longueur totale de fibre et de cuivre.<b>Source</b>Géoportail national.</>}
          lecture="Plus un canton est foncé, plus il compte de kilomètres de câble."
        >
          <MapCantons metric="part_fibre_terrestre_km" filters={filters} height={420} />
        </Panel>
      </div>
      <div className="c12">
        <Panel title="Détail des dix cantons" aide={<><b>Unité</b>Longueurs en mètres.</>}>
          <div className="tblwrap">
            <table className="tbl tbl-compact">
              <thead><tr><th>Canton</th><th>Préfecture</th><th>Région</th><th className="n">Fibre enterrée (m)</th><th className="n">Fibre aérienne (m)</th><th className="n">Cuivre ADSL (m)</th></tr></thead>
              <tbody>
                {(nl.F35.top_cantons || []).map((c) => (
                  <tr key={c.canton + c.prefecture}>
                    <td className="strong">{c.canton}</td><td>{c.prefecture}</td><td>{c.region}</td>
                    <td className="n">{fmt(c.fibre_enterree_m)}</td>
                    <td className="n">{fmt(c.fibre_aerien_m)}</td>
                    <td className="n">{fmt(c.adsl_cuivre_m)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Panel>
      </div>
    </>
  );
}

export function InfraF36Tab({ nl }) {
  const byRegion = nl.F36.par_region || [];
  const topRegion = [...byRegion].sort((a, b) => b.ecoles - a.ecoles)[0];
  return (
    <>
      <div className="c3"><Kpi label="Écoles primaires" value={fmt(nl.F36.n_ecoles)} unit="écoles" note="Recensées par le Géoportail" /></div>
      <div className="c3"><Kpi label="Écoles pour 10 000 habitants" value={dec(nl.F36.ecoles_par_10k, 2)} note="Moyenne nationale" /></div>
      <div className="c3"><Kpi label="Écoles en zone blanche" value={fmt(nl.F36.ecoles_zone_blanche)} unit="écoles" note={`${dec((nl.F36.ecoles_zone_blanche / nl.F36.n_ecoles) * 100, 1)} % des écoles`} /></div>
      <div className="c3"><Kpi label="Enseignement supérieur" value={fmt(nl.F36.n_superieur)} unit="établissements" note="Détail par région ci-dessous" /></div>
      <div className="c6">
        <Panel
          title="Écoles et enseignement supérieur par région"
          expandable
          aide={<><b>De quoi il s'agit</b>Barres bleues : écoles primaires. Barres orange : établissements supérieurs.<b>Source</b>Géoportail national.</>}
          lecture={topRegion && <>La région <b>{topRegion.region}</b> compte le plus d'écoles primaires.</>}
        >
          <BarList items={byRegion.map((r) => ({ label: r.region, value: r.ecoles }))} format={(v) => `${fmt(v)} écoles`} />
          <div className="mt4">
            <BarList items={byRegion.map((r) => ({ label: r.region, value: r.superieur, color: "var(--s2)" }))} format={(v) => `${fmt(v)} sup.`} />
          </div>
        </Panel>
      </div>
      <div className="c6">
        <Panel
          title="Connectivité et équipement des écoles"
          aide={<><b>De quoi il s'agit</b>Indicateurs prévus par le Géoportail mais publiés vides.</>}
          lecture="Aucune valeur n'est estimée. La couche « électrification des écoles » (28 055 entités) ne donne pas de taux exploitable par canton."
        >
          <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            {[
              ["Élèves dans une école connectée à Internet", "eleves_ecole_connectee_pct"],
              ["Écoles disposant d'une salle informatique", "ecole_salle_info_pct"],
              ["Élèves dans une école électrifiée", "eleves_ecole_electrifiee_pct"],
              ["Écoles électrifiées", "ecole_electrifiee_pct"],
              ["Élèves avec éclairage", "eleves_ecole_eclairage_pct"],
            ].map(([label, key]) => (
              <div className="flex-between" key={key} style={{ borderBottom: "1px solid var(--line)", paddingBottom: 7 }}>
                <span style={{ fontSize: 13 }}>{label}</span>
                <Pill tone="neutre">Non disponible</Pill>
              </div>
            ))}
          </div>
        </Panel>
      </div>
    </>
  );
}

export function InfraF37Tab({ nl }) {
  const worst = (nl.F40.bottom_cantons || [])[0];
  return (
    <>
      <div className="c3"><Kpi label="Habitants à moins de 5 km d'une agence CEET" value={dec(nl.F37.habitants_lt5km_ceet_pct, 1)} unit="%" note={`${fmt(nl.F37.n_agences_ceet)} agences (électricité)`} /></div>
      <div className="c3"><Kpi label="Habitants à moins de 5 km d'une agence TdE" value={dec(nl.F37.habitants_lt5km_tde_pct, 1)} unit="%" note={`${fmt(nl.F37.n_agences_tde)} agences (eau)`} /></div>
      <div className="c3"><Kpi label="Habitants à moins de 5 km d'un bureau de poste" value={dec(nl.F37.habitants_lt5km_poste_pct, 1)} unit="%" note={`${fmt(nl.F37.n_postes)} bureaux de poste`} /></div>
      <div className="c3"><Kpi label="Cantons sans service de proximité" value={fmt(nl.F37.cantons_sans_service_proximite)} unit="cantons" note="Moins de 50 % sur Poste, CEET et TdE" /></div>
      <div className="c6">
        <Panel
          title="Accès aux trois réseaux"
          expandable
          aide={<><b>De quoi il s'agit</b>Part de la population à moins de 5 km d'une agence.<b>Source</b>Indicateurs cantonaux du Géoportail.</>}
          lecture="Ces parts mesurent la distance, pas la qualité ni la continuité du service."
        >
          <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
            {[
              ["Poste", nl.F37.habitants_lt5km_poste_pct, "var(--accent)"],
              ["CEET", nl.F37.habitants_lt5km_ceet_pct, "var(--s4)"],
              ["TdE", nl.F37.habitants_lt5km_tde_pct, "var(--s1)"],
            ].map(([label, val, color]) => (
              <div key={label}>
                <div className="flex-between mb3"><span style={{ fontSize: 13 }}>{label}</span><b className="mono">{dec(val, 1)} %</b></div>
                <div className="track" style={{ height: 12 }}><span style={{ width: `${val}%`, background: color }} /></div>
              </div>
            ))}
          </div>
        </Panel>
      </div>
      <div className="c6">
        <Panel
          title="Cantons les moins bien desservis"
          expandable
          aide={<><b>Indice de proximité</b>Moyenne des trois parts d'habitants à moins de 5 km (Poste, CEET, TdE).</>}
          lecture={worst && <><b>{worst.canton}</b> est le canton le moins bien desservi.</>}
        >
          <BarList
            items={(nl.F40.bottom_cantons || []).map((c) => ({ label: c.canton, value: c.indice_services_proximite, color: "var(--crit)" }))}
            format={(v) => dec(v, 1)}
          />
        </Panel>
      </div>
    </>
  );
}
