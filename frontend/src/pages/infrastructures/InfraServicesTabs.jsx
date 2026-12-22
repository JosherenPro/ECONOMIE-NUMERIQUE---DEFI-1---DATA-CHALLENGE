import { Panel, Kpi, BarList, Gauge, Pill } from "../../components/ui";
import { fmt, dec, pct, compact } from "../../format";

export function InfraF38Tab({ nl, nat, cantons }) {
  const total = Math.max(1, cantons.length);
  return (
    <>
      <div className="c3"><Kpi label="Banques" value={fmt(nl.F38.n_banques)} unit="agences" note="Recensées par le Géoportail" /></div>
      <div className="c3"><Kpi label="Microfinance" value={fmt(nl.F38.n_microfinance)} unit="sites" note="Recensés par le Géoportail" /></div>
      <div className="c3"><Kpi label="Distributeurs" value={fmt(nl.F38.n_distributeurs)} unit="DAB" note="Automates bancaires" /></div>
      <div className="c3"><Kpi label="Habitants à plus de 10 km d'un service financier" value={compact(nl.F38.habitants_gt10km_financier)} unit="hab." note={`Estimation · ${pct(nl.F38.part_habitants_gt10km_financier_pct)} de la population`} /></div>
      <div className="c6">
        <Panel
          title="Cantons sans microfinance ni assurance"
          expandable
          aide={<><b>De quoi il s'agit</b>Part des cantons sans aucune implantation locale.<b>Source</b>Indicateurs cantonaux du Géoportail.</>}
          lecture={<><b>{fmt(nl.F38.cantons_sans_microfinance)} cantons</b> n'ont aucun site de microfinance et <b>{fmt(nl.F38.cantons_sans_assurance)}</b> aucune assurance.</>}
        >
          <div className="gauge-grid">
            <Gauge value={(nl.F38.cantons_sans_microfinance / total) * 100} label="Cantons sans microfinance" color="var(--s2)" />
            <Gauge value={(nl.F38.cantons_sans_assurance / total) * 100} label="Cantons sans assurance" color="var(--crit)" />
          </div>
        </Panel>
      </div>
      <div className="c6">
        <Panel
          title="Sites financiers recensés"
          expandable
          aide={<><b>De quoi il s'agit</b>Nombre de sites par type de service.<b>Source</b>Géoportail national.</>}
          lecture="Un site peut desservir plusieurs cantons voisins : compter les sites ne suffit pas à mesurer l'accès."
        >
          <BarList
            items={[
              { label: "Banques", value: nl.F38.n_banques, color: "var(--s1)" },
              { label: "Microfinance", value: nl.F38.n_microfinance, color: "var(--s3)" },
              { label: "Distributeurs", value: nl.F38.n_distributeurs, color: "var(--s4)" },
              { label: "Assurances", value: nl.F38.n_assurances, color: "var(--s2)" },
              { label: "Bureaux de poste", value: nat.n_postes, color: "var(--accent)" },
            ]}
            format={(v) => `${fmt(v)} sites`}
          />
        </Panel>
      </div>
    </>
  );
}

export function InfraF39Tab({ nl, cantons }) {
  const topRegion = [...(nl.F39.par_region || [])].sort((a, b) => b.n_sante - a.n_sante)[0];
  return (
    <>
      <div className="c3"><Kpi label="Formations sanitaires" value={fmt(nl.F39.n_formations_sanitaires)} unit="sites" note="Recensées par le Géoportail" /></div>
      <div className="c3"><Kpi label="Type le plus fréquent" value={(nl.F39.par_type || [])[0]?.nom || "—"} note={`${fmt((nl.F39.par_type || [])[0]?.valeur || 0)} formations`} /></div>
      <div className="c3"><Kpi label="Secteur le plus fréquent" value={(nl.F39.par_secteur || [])[0]?.nom || "—"} note={`${fmt((nl.F39.par_secteur || [])[0]?.valeur || 0)} formations`} /></div>
      <div className="c3"><Kpi label="Cantons avec une formation" value={fmt(cantons.filter((c) => c.n_sante > 0).length)} unit="cantons" note={`${fmt(cantons.filter((c) => !c.n_sante).length)} sans aucune`} /></div>
      <div className="c6">
        <Panel
          title="Formations sanitaires par type"
          expandable
          aide={<><b>De quoi il s'agit</b>Les douze types les plus nombreux.<b>Source</b>Géoportail national.</>}
        >
          <BarList items={(nl.F39.par_type || []).slice(0, 12).map((t) => ({ label: t.nom, value: t.valeur }))} format={(v) => fmt(v)} />
        </Panel>
      </div>
      <div className="c6">
        <Panel
          title="Formations sanitaires par région et par secteur"
          expandable
          aide={<><b>Source</b>Géoportail national.</>}
          lecture={topRegion && <>La région <b>{topRegion.region}</b> en compte le plus.</>}
        >
          <div className="eyebrow mb3">Par région</div>
          <BarList items={(nl.F39.par_region || []).map((r) => ({ label: r.region, value: r.n_sante, color: "var(--s2)" }))} format={(v) => fmt(v)} />
          <div className="eyebrow mt4 mb3">Par secteur</div>
          <BarList items={(nl.F39.par_secteur || []).map((r) => ({ label: r.nom, value: r.valeur, color: "var(--s3)" }))} format={(v) => fmt(v)} />
        </Panel>
      </div>
      <div className="c6">
        <Panel title="Cantons les mieux dotés" aide={<><b>De quoi il s'agit</b>Nombre de formations sanitaires par canton.</>}>
          <div className="tblwrap">
            <table className="tbl tbl-compact">
              <thead><tr><th>Canton</th><th>Préfecture</th><th>Région</th><th className="n">Formations</th><th className="n">Population</th></tr></thead>
              <tbody>
                {(nl.F39.top_cantons || []).map((c) => (
                  <tr key={c.canton + c.prefecture}>
                    <td className="strong">{c.canton}</td><td>{c.prefecture}</td><td>{c.region}</td>
                    <td className="n">{fmt(c.n_sante)}</td><td className="n">{fmt(c.population)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Panel>
      </div>
      <div className="c6">
        <Panel
          title="Équipement et accès des formations sanitaires"
          aide={<><b>De quoi il s'agit</b>Indicateurs prévus par le Géoportail mais publiés vides.</>}
          lecture="Aucune valeur n'est estimée."
        >
          <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            {[
              ["Formations sanitaires éclairées", "formations_sanitaires_eclairage_pct"],
              ["Formations avec service d'urgence", "formations_sanitaires_urgence_pct"],
              ["Formations avec accès à l'eau", "formations_sanitaires_eau_pct"],
              ["Population à plus de 2 km du réseau BT", "formations_sanitaires_gt2km_bt"],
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

export function InfraF40Tab({ nl, nat }) {
  const best = (nl.F40.top_cantons || [])[0];
  const worst = (nl.F40.bottom_cantons || [])[0];
  return (
    <>
      <div className="c3"><Kpi label="Indice moyen de proximité" value={dec(nl.F40.indice_moyen, 1)} unit="/ 100" note="Moyenne Poste, CEET et TdE" /></div>
      <div className="c3"><Kpi label="Cantons sans service de proximité" value={fmt(nl.F40.cantons_sans_service_proximite)} unit="cantons" note="Moins de 50 % sur les trois" /></div>
      <div className="c3"><Kpi label="Habitants à moins de 5 km de la Poste" value={dec(nat.habitants_lt5km_poste_pct, 1)} unit="%" note="National" /></div>
      <div className="c3"><Kpi label="Habitants à moins de 5 km de la CEET" value={dec(nat.habitants_lt5km_ceet_pct, 1)} unit="%" note="National" /></div>
      <div className="c6">
        <Panel
          title="Cantons les mieux dotés"
          expandable
          aide={<><b>Indice de proximité</b>Moyenne des trois parts d'habitants à moins de 5 km (Poste, CEET, TdE).</>}
          lecture={best && <><b>{best.canton}</b> est le canton le mieux desservi.</>}
        >
          <BarList items={(nl.F40.top_cantons || []).map((c) => ({ label: c.canton, value: c.indice_services_proximite, color: "var(--s3)" }))} format={(v) => dec(v, 1)} />
        </Panel>
      </div>
      <div className="c6">
        <Panel
          title="Cantons les moins bien dotés"
          expandable
          aide={<><b>Indice de proximité</b>Même calcul, classé du plus faible au plus fort.</>}
          lecture={worst && <><b>{worst.canton}</b> est le canton où agir en premier pour ces services.</>}
        >
          <BarList items={(nl.F40.bottom_cantons || []).map((c) => ({ label: c.canton, value: c.indice_services_proximite, color: "var(--crit)" }))} format={(v) => dec(v, 1)} />
        </Panel>
      </div>
    </>
  );
}
