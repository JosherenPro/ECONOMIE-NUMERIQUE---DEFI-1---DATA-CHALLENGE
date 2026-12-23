import { Panel, Kpi, BarList, Gauge, Pill } from "../../components/ui";
import { fmt, dec, pct, compact } from "../../format";
import { TERMES, nomSante } from "../../lexique";

export function InfraF38Tab({ nl, nat, cantons }) {
  const total = Math.max(1, cantons.length);
  return (
    <>
      <div className="c3"><Kpi label="Banques" value={fmt(nl.F38.n_banques)} unit="agences" note="Recensées par le Géoportail" /></div>
      <div className="c3"><Kpi label="Microfinance" value={fmt(nl.F38.n_microfinance)} unit="implantations" note="Recensées par le Géoportail" /></div>
      <div className="c3"><Kpi label="Distributeurs de billets" value={fmt(nl.F38.n_distributeurs)} unit="appareils" note="Automates bancaires" /></div>
      <div className="c3"><Kpi label="Habitants à plus de 10 km d'un service financier" value={compact(nl.F38.habitants_gt10km_financier)} unit="hab." note={`Estimation · ${pct(nl.F38.part_habitants_gt10km_financier_pct)} de la population`} /></div>
      <div className="c6">
        <Panel
          title="Cantons sans microfinance ni assurance"
          expandable
          aide={<><b>De quoi il s'agit</b>Part des cantons sans aucune implantation locale.<b>Source</b>Indicateurs cantonaux du Géoportail.</>}
          lecture={<><b>{fmt(nl.F38.cantons_sans_microfinance)} cantons</b> n'ont aucune microfinance et <b>{fmt(nl.F38.cantons_sans_assurance)}</b> aucune assurance.</>}
        >
          <div className="gauge-grid">
            <Gauge value={(nl.F38.cantons_sans_microfinance / total) * 100} label="Cantons sans microfinance" color="var(--s2)" />
            <Gauge value={(nl.F38.cantons_sans_assurance / total) * 100} label="Cantons sans assurance" color="var(--crit)" />
          </div>
        </Panel>
      </div>
      <div className="c6">
        <Panel
          title="Lieux de services financiers recensés"
          expandable
          aide={<><b>De quoi il s'agit</b>Nombre d'implantations par type de service.<b>Source</b>Géoportail national.</>}
          lecture="Un même lieu peut servir plusieurs cantons voisins : les compter ne suffit pas à mesurer l'accès."
        >
          <BarList
            items={[
              { label: "Banques", value: nl.F38.n_banques, color: "var(--s1)" },
              { label: "Microfinance", value: nl.F38.n_microfinance, color: "var(--s3)" },
              { label: "Distributeurs de billets", value: nl.F38.n_distributeurs, color: "var(--s4)" },
              { label: "Assurances", value: nl.F38.n_assurances, color: "var(--s2)" },
              { label: "Bureaux de poste", value: nat.n_postes, color: "var(--accent)" },
            ]}
            format={(v) => `${fmt(v)} lieux`}
          />
        </Panel>
      </div>
    </>
  );
}

export function InfraF39Tab({ nl, cantons }) {
  const topRegion = [...(nl.F39.par_region || [])].sort((a, b) => b.n_sante - a.n_sante)[0];
  const type = (nl.F39.par_type || [])[0];
  const secteur = (nl.F39.par_secteur || [])[0];
  return (
    <>
      <div className="c3"><Kpi label="Établissements de santé" value={fmt(nl.F39.n_formations_sanitaires)} unit="établissements" note="Recensés par le Géoportail" /></div>
      <div className="c3"><Kpi label="Type le plus fréquent" value={type ? nomSante(type.nom) : "—"} note={`${fmt(type?.valeur || 0)} établissements`} /></div>
      <div className="c3"><Kpi label="Secteur le plus fréquent" value={secteur ? nomSante(secteur.nom) : "—"} note={`${fmt(secteur?.valeur || 0)} établissements`} /></div>
      <div className="c3"><Kpi label="Cantons avec un établissement" value={fmt(cantons.filter((c) => c.n_sante > 0).length)} unit="cantons" note={`${fmt(cantons.filter((c) => !c.n_sante).length)} sans aucun`} /></div>
      <div className="c6">
        <Panel
          title="Établissements de santé par type"
          expandable
          aide={<><b>De quoi il s'agit</b>Les douze types les plus nombreux.<b>{TERMES.usp.terme}</b>{TERMES.usp.def}<b>Source</b>Géoportail national.</>}
        >
          <BarList items={(nl.F39.par_type || []).slice(0, 12).map((t) => ({ label: nomSante(t.nom), value: t.valeur }))} format={(v) => fmt(v)} />
        </Panel>
      </div>
      <div className="c6">
        <Panel
          title="Établissements de santé par région et par secteur"
          expandable
          aide={<><b>Source</b>Géoportail national.</>}
          lecture={topRegion && <>La région <b>{topRegion.region}</b> en compte le plus.</>}
        >
          <div className="eyebrow mb3">Par région</div>
          <BarList items={(nl.F39.par_region || []).map((r) => ({ label: r.region, value: r.n_sante, color: "var(--s2)" }))} format={(v) => fmt(v)} />
          <div className="eyebrow mt4 mb3">Par secteur</div>
          <BarList items={(nl.F39.par_secteur || []).map((r) => ({ label: nomSante(r.nom), value: r.valeur, color: "var(--s3)" }))} format={(v) => fmt(v)} />
        </Panel>
      </div>
      <div className="c6">
        <Panel title="Cantons avec le plus d'établissements de santé" aide={<><b>De quoi il s'agit</b>Nombre d'établissements de santé par canton.</>}>
          <div className="tblwrap">
            <table className="tbl tbl-compact">
              <thead><tr><th>Canton</th><th>Préfecture</th><th>Région</th><th className="n">Établissements</th><th className="n">Population</th></tr></thead>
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
          title="Équipement et accès des établissements de santé"
          aide={<><b>De quoi il s'agit</b>Indicateurs prévus par le Géoportail mais publiés vides.</>}
          lecture="Aucune valeur n'est estimée."
        >
          <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            {[
              ["Établissements de santé éclairés", "formations_sanitaires_eclairage_pct"],
              ["Établissements avec service d'urgence", "formations_sanitaires_urgence_pct"],
              ["Établissements avec accès à l'eau", "formations_sanitaires_eau_pct"],
              ["Population à plus de 2 km du réseau électrique basse tension", "formations_sanitaires_gt2km_bt"],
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

export function InfraF40Tab({ nl, nat, cantons }) {
  // Trop de cantons ont un indice de 0 pour les classer par indice : on les classe par population.
  const sansAcces = cantons.filter((c) => c.indice_services_proximite === 0).sort((a, b) => b.population - a.population);
  const habitantsSansAcces = sansAcces.reduce((s, c) => s + (Number(c.population) || 0), 0);
  const complets = cantons.filter((c) => c.indice_services_proximite >= 99.95).length;
  return (
    <>
      <div className="c3"><Kpi label="Indice moyen des services publics" value={dec(nl.F40.indice_moyen, 1)} unit="/ 100" note="Moyenne Poste, CEET et TdE" /></div>
      <div className="c3"><Kpi label="Cantons éloignés des trois services" value={fmt(nl.F40.cantons_sans_service_proximite)} unit="cantons" note="Moins de 50 % à 5 km des trois" /></div>
      <div className="c3"><Kpi label="Habitants à moins de 5 km de la Poste" value={dec(nat.habitants_lt5km_poste_pct, 1)} unit="%" note="National" /></div>
      <div className="c3"><Kpi label="Habitants à moins de 5 km de la CEET" value={dec(nat.habitants_lt5km_ceet_pct, 1)} unit="%" note="National" /></div>
      <div className="c12">
        <Panel
          title="Cantons sans aucun accès : les plus peuplés"
          expandable
          aide={<><b>De quoi il s'agit</b>Cantons d'indice 0 : aucun habitant à moins de 5 km d'une agence de la Poste, de la CEET ou de la TdE. Les dix plus peuplés sont affichés.<b>{TERMES.indiceServices.terme}</b>{TERMES.indiceServices.def}</>}
          lecture={<><b>{fmt(sansAcces.length)} cantons</b> sont dans ce cas, soit <b>{compact(habitantsSansAcces)} habitants</b>. À l'opposé, {fmt(complets)} cantons ont un indice de 100.</>}
        >
          <BarList className="large" items={sansAcces.slice(0, 10).map((c) => ({ label: `${c.canton} · ${c.prefecture}`, value: c.population, color: "var(--crit)" }))} format={(v) => fmt(v)} />
        </Panel>
      </div>
    </>
  );
}
