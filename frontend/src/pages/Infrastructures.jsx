import { useState } from "react";
import { Panel, Kpi, BarList, Gauge, Pill } from "../components/ui";
import MapCantons from "../components/MapCantons";
import { fmt, dec, pct, compact } from "../format";

const TABS = [
  ["overview", "Vue d'ensemble"],
  ["F35", "F35 · Fibre & cuivre"],
  ["F36", "F36 · Écoles"],
  ["F37", "F37 · Électrification"],
  ["F38", "F38 · Services financiers"],
  ["F39", "F39 · Santé"],
  ["F40", "F40 · Proximité"],
];

function Notice({ children }) {
  return (
    <div className="notice mt3">
      <span>ⓘ</span>
      <div>{children}</div>
    </div>
  );
}

export default function Infrastructures({ data, filters }) {
  const [tab, setTab] = useState("overview");
  const nl = data.infrastructures.new_layers;
  const nat = data.infrastructures.national;
  const n = data.summary.national;

  return (
    <div className="page is-active">
      <div className="grid">
        <div className="c12">
          <div className="lead mb3">
            Six thèmes d'infrastructures et de services de proximité complètent la lecture « mobile money » :
            réseau filaire, écoles, électrification, services financiers élargis, santé et services publics de proximité.
            Les couches vides de l'open data sont signalées comme non disponibles, sans imputation.
          </div>
          <div className="tabs-row">
            {TABS.map(([k, l]) => (
              <button key={k} className={tab === k ? "on" : ""} onClick={() => setTab(k)}>{l}</button>
            ))}
          </div>
        </div>

        {tab === "overview" && (
          <>
            <div className="c3"><Kpi label="Réseau filaire terrestre" value={fmt(nl.F35.fibre_enterree_km + nl.F35.fibre_aerien_km + nl.F35.adsl_cuivre_km)} unit="km" tag="Mesure" tagTone="ok" note={`Fibre enterrée ${fmt(nl.F35.fibre_enterree_km)} km`} /></div>
            <div className="c3"><Kpi label="Écoles primaires" value={fmt(nl.F36.n_ecoles)} unit="écoles" tag="Mesure" tagTone="ok" note={`${fmt(nl.F36.ecoles_zone_blanche)} en zone blanche`} /></div>
            <div className="c3"><Kpi label="Formations sanitaires" value={fmt(nl.F39.n_formations_sanitaires)} unit="sites" tag="Mesure" tagTone="ok" note="Couche de points 2 271" /></div>
            <div className="c3"><Kpi label="Habitants > 10 km financier" value={compact(nl.F38.habitants_gt10km_financier)} unit="hab." tag="Estimation" tagTone="est" note={pct(nl.F38.part_habitants_gt10km_financier_pct)} /></div>

            <div className="c12">
              <div className="grid">
                {[
                  ["F35", "Fibre & cuivre", `${fmt(nl.F35.fibre_enterree_km + nl.F35.fibre_aerien_km)} km de fibre`, `${fmt(nl.F35.cantons_fibre)} cantons desservis · ${fmt(nl.F35.adsl_cuivre_km)} km de cuivre ADSL`, "ok"],
                  ["F36", "Écoles", `${fmt(nl.F36.n_ecoles)} écoles primaires`, `${fmt(nl.F36.n_superieur)} établissements d'enseignement supérieur · ${fmt(nl.F36.ecoles_par_10k)} écoles / 10k hab.`, "partiel"],
                  ["F37", "Électrification & proximité", `${dec(nat.habitants_lt5km_ceet_pct, 1)} % à < 5 km d'une agence CEET`, `${dec(nat.habitants_lt5km_tde_pct, 1)} % à < 5 km d'une agence TdE · ${fmt(nat.n_agences_ceet + nat.n_agences_tde)} agences`, "ok"],
                  ["F38", "Services financiers", `${fmt(nl.F38.n_banques)} banques · ${fmt(nl.F38.n_microfinance)} microfinances`, `${fmt(nl.F38.n_distributeurs)} distributeurs · ${fmt(nl.F38.n_assurances)} assurances`, "ok"],
                  ["F39", "Santé", `${fmt(nl.F39.n_formations_sanitaires)} formations sanitaires`, "Répartition par type, secteur et région disponible", "partiel"],
                  ["F40", "Services de proximité", `Indice moyen ${dec(nl.F40.indice_moyen, 1)} / 100`, `${fmt(nl.F40.cantons_sans_service_proximite)} cantons sous 50 % sur les trois réseaux`, "composite"],
                ].map(([k, title, big, sub, st]) => (
                  <div className="c4" key={k}>
                    <div className="theme-card" style={{ height: "100%" }}>
                      <div className="flex-between">
                        <h3>{title}</h3>
                        <span className="statut">{st === "ok" ? "Mesure officielle" : st === "partiel" ? "Partiel" : "Composite"}</span>
                      </div>
                      <div className="big">{big}</div>
                      <p>{sub}</p>
                      <div><button className="voir-plus" onClick={() => setTab(k)}>Ouvrir le thème →</button></div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="c7">
              <Panel title="Indice de services publics de proximité (F40)" note="Moyenne des parts de population à moins de 5 km d'une agence Poste, CEET et TdE." source="Indicateurs cantonaux officiels Géoportail">
                <MapCantons metric="indice_services_proximite" filters={filters} height={420} overlays={{ services: true }} />
              </Panel>
            </div>
            <div className="c5">
              <Panel title="Accès aux réseaux de proximité" note="Part de la population à moins de 5 km d'une agence." source="Géoportail national · indicateurs cantonaux">
                <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
                  <div>
                    <div className="eyebrow mb3">Poste</div>
                    <div className="track" style={{ height: 12 }}><span className="accent" style={{ width: `${nat.habitants_lt5km_poste_pct}%` }} /></div>
                    <div className="mono muted mt3">{dec(nat.habitants_lt5km_poste_pct, 1)} % · {fmt(nat.n_postes)} agences</div>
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
                <Notice>
                  <b>{fmt(nat.cantons_sans_service_proximite)} cantons</b> cumulent moins de 50 % de population à moins de 5 km
                  sur les trois réseaux (Poste, CEET, TdE).
                </Notice>
              </Panel>
            </div>
          </>
        )}

        {tab === "F35" && (
          <>
            <div className="c3"><Kpi label="Fibre enterrée" value={fmt(nl.F35.fibre_enterree_km)} unit="km" tag="Mesure" tagTone="ok" note="Réseau souterrain" /></div>
            <div className="c3"><Kpi label="Fibre aérienne" value={fmt(nl.F35.fibre_aerien_km)} unit="km" tag="Mesure" tagTone="ok" note="Réseau sur poteaux" /></div>
            <div className="c3"><Kpi label="Cuivre ADSL" value={fmt(nl.F35.adsl_cuivre_km)} unit="km" tag="Mesure" tagTone="ok" note="Réseau cuivre" /></div>
            <div className="c3"><Kpi label="Cantons desservis" value={fmt(nl.F35.cantons_fibre)} unit="cantons" tag="F35" tagTone="ok" note="Au moins un segment fibre" /></div>
            <div className="c7">
              <Panel title="Top cantons — fibre et cuivre" note="Longueur de réseau filaire terrestre (fibre enterrée + cuivre ADSL) par canton." source="Géoportail national · indicateurs fibre_enterree_m, fibre_aerien_m, adsl_cuivre_m">
                <BarList
                  items={(nl.F35.top_cantons || []).map((c) => ({ label: c.canton, value: c.part_fibre_terrestre_km ?? ((c.fibre_enterree_m + c.adsl_cuivre_m) / 1000) }))}
                  format={(v) => `${dec(v, 1)} km`}
                  color="var(--s1)"
                />
              </Panel>
            </div>
            <div className="c5">
              <Panel title="Couverture filaire" note="Cantons colorés selon la longueur de fibre terrestre + cuivre." source="Géoportail national">
                <MapCantons metric="part_fibre_terrestre_km" filters={filters} height={420} />
              </Panel>
            </div>
            <div className="c12">
              <Panel title="Détail par canton" note="Les 10 cantons les mieux dotés en réseau filaire." source="Indicateurs cantonaux officiels">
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
        )}

        {tab === "F36" && (
          <>
            <div className="c3"><Kpi label="Écoles primaires" value={fmt(nl.F36.n_ecoles)} unit="écoles" tag="Mesure" tagTone="ok" note="Couche de points Géoportail" /></div>
            <div className="c3"><Kpi label="Écoles / 10 000 hab." value={dec(nl.F36.ecoles_par_10k, 2)} tag="Estimation" tagTone="est" note="Ratio national" /></div>
            <div className="c3"><Kpi label="Écoles en zone blanche" value={fmt(nl.F36.ecoles_zone_blanche)} unit="écoles" tag="Priorité" tagTone="est" note={`${dec((nl.F36.ecoles_zone_blanche / nl.F36.n_ecoles) * 100, 1)} % du parc`} /></div>
            <div className="c3"><Kpi label="Enseignement supérieur" value={fmt(nl.F36.n_superieur)} unit="établissements" tag="Mesure" tagTone="ok" note="Répartition régionale disponible" /></div>
            <div className="c6">
              <Panel title="Écoles et enseignement supérieur par région" note="Effectifs de la couche de points." source="Géoportail national · couches écoles_primaires, enseignement_superieur">
                <BarList items={(nl.F36.par_region || []).map((r) => ({ label: r.region, value: r.ecoles }))} format={(v) => `${fmt(v)} écoles`} />
                <div className="mt4">
                  <BarList items={(nl.F36.par_region || []).map((r) => ({ label: r.region, value: r.superieur, color: "var(--s2)" }))} format={(v) => `${fmt(v)} sup.`} />
                </div>
              </Panel>
            </div>
            <div className="c6">
              <Panel title="Connectivité et équipement des écoles" note="État de disponibilité des indicateurs dans l'open data." source="Couches d'indicateurs Géoportail — vides">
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
                <Notice>{nl.F36.indisponible} Une couche « électrification des écoles » (28 055 entités) existe mais ne fournit pas de taux agrégé exploitable par canton.</Notice>
              </Panel>
            </div>
          </>
        )}

        {tab === "F37" && (
          <>
            <div className="c3"><Kpi label="Population à < 5 km d'une agence CEET" value={dec(nl.F37.habitants_lt5km_ceet_pct, 1)} unit="%" tag="Mesure" tagTone="ok" note={`${fmt(nl.F37.n_agences_ceet)} agences CEET`} /></div>
            <div className="c3"><Kpi label="Population à < 5 km d'une agence TdE" value={dec(nl.F37.habitants_lt5km_tde_pct, 1)} unit="%" tag="Mesure" tagTone="ok" note={`${fmt(nl.F37.n_agences_tde)} agences TdE`} /></div>
            <div className="c3"><Kpi label="Population à < 5 km d'un bureau de poste" value={dec(nl.F37.habitants_lt5km_poste_pct, 1)} unit="%" tag="Mesure" tagTone="ok" note={`${fmt(nl.F37.n_postes)} bureaux de poste`} /></div>
            <div className="c3"><Kpi label="Cantons sans service de proximité" value={fmt(nl.F37.cantons_sans_service_proximite)} unit="cantons" tag="F40" tagTone="est" note="Moins de 50 % sur Poste, CEET et TdE" /></div>
            <div className="c6">
              <Panel title="Accès aux réseaux de proximité" note="Part de la population à moins de 5 km d'une agence." source="Indicateurs cantonaux officiels">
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
                <Notice>
                  Les pourcentages sont calculés par le Géoportail à partir des couches d'agences et de la population.
                  Ils décrivent l'accès géographique, pas la qualité ni la continuité du service.
                </Notice>
              </Panel>
            </div>
            <div className="c6">
              <Panel title="Cantons les moins bien desservis" note="Indice composite F40 : moyenne des parts Poste, CEET et TdE." source="F40 · indice de services publics de proximité">
                <BarList
                  items={(nl.F40.bottom_cantons || []).map((c) => ({ label: c.canton, value: c.indice_services_proximite, color: "var(--crit)" }))}
                  format={(v) => dec(v, 1)}
                />
              </Panel>
            </div>
          </>
        )}

        {tab === "F38" && (
          <>
            <div className="c3"><Kpi label="Banques" value={fmt(nl.F38.n_banques)} unit="agences" tag="Mesure" tagTone="ok" note="Couche de points" /></div>
            <div className="c3"><Kpi label="Microfinance" value={fmt(nl.F38.n_microfinance)} unit="sites" tag="Mesure" tagTone="ok" note={`${fmt(nl.F38.cantons_sans_microfinance)} cantons sans site`} /></div>
            <div className="c3"><Kpi label="Distributeurs" value={fmt(nl.F38.n_distributeurs)} unit="DAB" tag="Mesure" tagTone="ok" note="Automates bancaires" /></div>
            <div className="c3"><Kpi label="Habitants > 10 km financier" value={compact(nl.F38.habitants_gt10km_financier)} unit="hab." tag="Estimation" tagTone="est" note={pct(nl.F38.part_habitants_gt10km_financier_pct)} /></div>
            <div className="c6">
              <Panel title="Cantons sans microfinance ni assurance" note="Couverture géographique des services financiers élargis." source="Indicateurs cantonaux officiels · couches banques, microfinance, assurances">
                <div className="gauge-grid">
                  <Gauge value={((396 - nl.F38.cantons_sans_microfinance) / 396) * 100} label="Cantons avec microfinance" color="var(--s3)" />
                  <Gauge value={((396 - nl.F38.cantons_sans_assurance) / 396) * 100} label="Cantons avec assurance" color="var(--s1)" />
                </div>
                <div className="callout mt4">
                  <b>{fmt(nl.F38.cantons_sans_microfinance)} cantons</b> n'ont aucun site de microfinance et{" "}
                  <b>{fmt(nl.F38.cantons_sans_assurance)}</b> aucune assurance, alors que la microfinance est souvent
                  le seul point d'accès formel au crédit hors des villes.
                </div>
              </Panel>
            </div>
            <div className="c6">
              <Panel title="Services financiers élargis" note="Synthèse des couches de points." source="Géoportail national">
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
                <Notice>
                  Les 69 assurances et 412 sites de microfinance sont des couches ponctuelles : un site peut desservir
                  plusieurs cantons voisins. La part de population à plus de 10 km d'un service financier
                  ({pct(nl.F38.part_habitants_gt10km_financier_pct)}) est l'indicateur d'accessibilité de référence.
                </Notice>
              </Panel>
            </div>
          </>
        )}

        {tab === "F39" && (
          <>
            <div className="c3"><Kpi label="Formations sanitaires" value={fmt(nl.F39.n_formations_sanitaires)} unit="sites" tag="Mesure" tagTone="ok" note="Couche de points Géoportail" /></div>
            <div className="c3"><Kpi label="Par type" value={(nl.F39.par_type || [])[0]?.nom || "—"} tag="Top type" tagTone="ok" note={`${fmt((nl.F39.par_type || [])[0]?.valeur || 0)} formations`} /></div>
            <div className="c3"><Kpi label="Par secteur" value={(nl.F39.par_secteur || [])[0]?.nom || "—"} tag="Top secteur" tagTone="ok" note={`${fmt((nl.F39.par_secteur || [])[0]?.valeur || 0)} formations`} /></div>
            <div className="c3"><Kpi label="Cantons avec formation" value={fmt(data.cantons.filter((c) => c.n_sante > 0).length)} unit="cantons" tag="F39" tagTone="ok" note={`${fmt(data.cantons.filter((c) => !c.n_sante).length)} sans formation`} /></div>
            <div className="c6">
              <Panel title="Formations sanitaires par type" note="Répartition des 2 271 formations de la couche de points." source="Géoportail national · formations_sanitaires">
                <BarList items={(nl.F39.par_type || []).slice(0, 12).map((t) => ({ label: t.nom, value: t.valeur }))} format={(v) => fmt(v)} />
              </Panel>
            </div>
            <div className="c6">
              <Panel title="Formations sanitaires par région" note="Effectif de la couche de points par région." source="Géoportail national">
                <BarList items={(nl.F39.par_region || []).map((r) => ({ label: r.region, value: r.n_sante, color: "var(--s2)" }))} format={(v) => fmt(v)} />
                <div className="mt4">
                  <BarList items={(nl.F39.par_secteur || []).map((r) => ({ label: r.nom, value: r.valeur, color: "var(--s3)" }))} format={(v) => fmt(v)} />
                </div>
              </Panel>
            </div>
            <div className="c6">
              <Panel title="Cantons les mieux dotés" note="Nombre de formations sanitaires par canton." source="Couche de points formations_sanitaires">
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
              <Panel title="Équipement et accès des formations sanitaires" note="Indicateurs non renseignés dans l'open data." source="Couches d'indicateurs — 0 entité">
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
                <Notice>{nl.F39.indisponible}</Notice>
              </Panel>
            </div>
          </>
        )}

        {tab === "F40" && (
          <>
            <div className="c3"><Kpi label="Indice moyen de proximité" value={dec(nl.F40.indice_moyen, 1)} unit="/ 100" tag="Composite" tagTone="est" note="Moyenne Poste / CEET / TdE" /></div>
            <div className="c3"><Kpi label="Cantons sans service de proximité" value={fmt(nl.F40.cantons_sans_service_proximite)} unit="cantons" tag="Priorité" tagTone="est" note="Moins de 50 % sur les trois" /></div>
            <div className="c3"><Kpi label="Population < 5 km Poste" value={dec(nat.habitants_lt5km_poste_pct, 1)} unit="%" tag="Mesure" tagTone="ok" note="National pondéré" /></div>
            <div className="c3"><Kpi label="Population < 5 km CEET" value={dec(nat.habitants_lt5km_ceet_pct, 1)} unit="%" tag="Mesure" tagTone="ok" note="National pondéré" /></div>
            <div className="c6">
              <Panel title="Cantons les mieux dotés" note="Indice F40 par canton (moyenne des parts à moins de 5 km)." source="F40 · indicateurs cantonaux officiels">
                <BarList items={(nl.F40.top_cantons || []).map((c) => ({ label: c.canton, value: c.indice_services_proximite, color: "var(--s3)" }))} format={(v) => dec(v, 1)} />
              </Panel>
            </div>
            <div className="c6">
              <Panel title="Cantons les moins bien dotés" note="Indice F40 par canton — priorité aux services publics de proximité." source="F40">
                <BarList items={(nl.F40.bottom_cantons || []).map((c) => ({ label: c.canton, value: c.indice_services_proximite, color: "var(--crit)" }))} format={(v) => dec(v, 1)} />
              </Panel>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
