import { useMemo, useState } from "react";
import MapCantons from "../components/MapCantons";
import { Panel, Pill, StatLine } from "../components/ui";
import { filterCantons } from "../lib/agg";
import { fmt, dec, pct, levelClass } from "../format";

const METRICS = [
  ["couverture_combinee_pct", "Couverture combinée"],
  ["couverture_mobile_pct", "Couverture mobile"],
  ["score_priorite", "Score de priorité"],
  ["indice_acces", "Indice d'accès"],
  ["population", "Population"],
  ["part_fibre_terrestre_km", "Fibre & cuivre"],
  ["indice_services_proximite", "Services de proximité"],
];

export default function Carte({ data, filters, setFilters }) {
  const [metric, setMetric] = useState("couverture_combinee_pct");
  const [selected, setSelected] = useState(null);
  const [overlays, setOverlays] = useState({ agences: true, services: false, mobile_money: false, sante: false });
  const rows = useMemo(() => filterCantons(data.cantons, filters), [data.cantons, filters]);

  const toggle = (k) => setOverlays((o) => ({ ...o, [k]: !o[k] }));

  const detail = selected
    ? data.cantons.find((c) => c.canton_id === selected.canton_id) || selected
    : null;

  return (
    <div className="page is-active">
      <div className="grid">
        <div className="c9">
          <Panel
            title="Carte interactive des 396 cantons"
            note={`${fmt(rows.length)} cantons affichés selon les filtres. Cliquez un canton pour ouvrir sa fiche.`}
            source="Limites cantonales : projet A / Géoportail · attributs : pipeline fusionné"
          >
            <div className="flex-between mb3">
              <div className="chips-inline">
                {METRICS.map(([k, l]) => (
                  <button key={k} className={`chip ${metric === k ? "on" : ""}`} aria-pressed={metric === k} onClick={() => setMetric(k)}>
                    {l}
                  </button>
                ))}
              </div>
            </div>
            <MapCantons
              metric={metric}
              filters={filters}
              overlays={overlays}
              onSelect={(p) => setSelected(p)}
              selectedId={selected?.canton_id}
              height={600}
            />
            <div className="chips-inline mt3">
              {[
                ["agences", "Agences télécom (90)"],
                ["services", "Banques, poste, CEET, TdE, marchés…"],
                ["mobile_money", "Points mobile money (19 788)"],
                ["sante", "Formations sanitaires (2 271)"],
              ].map(([k, l]) => (
                <button key={k} className={`chip ${overlays[k] ? "on" : ""}`} aria-pressed={overlays[k]} onClick={() => toggle(k)}>
                  {l}
                </button>
              ))}
            </div>
          </Panel>
        </div>

        <div className="c3">
          <div className="grid" style={{ gridTemplateColumns: "1fr", gap: "var(--sp-4)" }}>
            <Panel title="Fiche canton" note={detail ? "Détail du canton sélectionné." : "Sélectionnez un canton sur la carte."}>
              {!detail && (
                <div className="muted" style={{ fontSize: 13 }}>
                  Utilisez le filtre région ou préfecture pour réduire la carte, puis cliquez sur un canton.
                  Les zones blanches sont les cantons sous 50 % de couverture mobile avec plus de 10 000 habitants.
                </div>
              )}
              {detail && (
                <>
                  <div className="detail-head mb3">
                    <h3>{detail.canton}</h3>
                    <div className="sub">
                      {detail.commune ? `${detail.commune} · ` : ""}{detail.prefecture} · {detail.region}
                    </div>
                    <div className="chips-inline mt3">
                      <Pill tone={levelClass(detail.niveau_priorite)}>Priorité {detail.niveau_priorite}</Pill>
                      {detail.zone_blanche && <Pill tone="haute">Zone blanche</Pill>}
                      {detail.mono_operateur && <Pill tone="moyenne">Mono-opérateur</Pill>}
                    </div>
                  </div>
                  <StatLine k="Code canton" v={detail.canton_id} />
                  <StatLine k="Population" v={`${fmt(detail.population)} hab.`} />
                  <StatLine k="Superficie" v={`${fmt(detail.area_km2)} km²`} />
                  <StatLine k="Densité" v={`${fmt(detail.densite_hab_km2)} hab./km²`} />
                  <StatLine k="Couverture mobile" v={pct(detail.couverture_mobile_pct)} />
                  <StatLine k="Couverture combinée" v={pct(detail.couverture_combinee_pct)} />
                  <StatLine k="Population non couverte" v={fmt(detail.population_non_couverte)} />
                  <StatLine k="Points mobile money" v={fmt(detail.n_mobile_money)} />
                  <StatLine k="dont Togocom / Moov / multi" v={`${fmt(detail.n_mm_togocom)} / ${fmt(detail.n_mm_moov)} / ${fmt(detail.n_mm_multi)}`} />
                  <StatLine k="Agences télécom" v={fmt(detail.n_agences)} />
                  <StatLine k="Écoles primaires" v={fmt(detail.n_ecoles)} />
                  <StatLine k="Formations sanitaires" v={fmt(detail.n_sante)} />
                  <StatLine k="Fibre + cuivre" v={`${dec(detail.part_fibre_terrestre_km, 1)} km`} />
                  <StatLine k="Indice d'accès" v={dec(detail.indice_acces, 1)} />
                  <StatLine k="Score de priorité" v={dec(detail.score_priorite, 1)} />
                  <StatLine k="Agents à ajouter (cible)" v={fmt(detail.missing_agents)} />
                  <StatLine k="Distance route" v={`${dec(detail.distance_route_km, 2)} km`} />
                </>
              )}
            </Panel>

            <Panel title="Légende des statuts" note="Chaque indicateur porte son statut de production.">
              <div style={{ display: "flex", flexDirection: "column", gap: 8, fontSize: 12.5, color: "var(--ink-2)" }}>
                <div><Pill tone="info">Mesure officielle</Pill> &nbsp;couverture mobile, mobile money 1 km, fibre, proximité, services financiers.</div>
                <div><Pill tone="moyenne">Estimation</Pill> &nbsp;couverture combinée par buffers, score de priorité, indice d'accès, cibles.</div>
                <div><Pill tone="neutre">Scénario</Pill> &nbsp;trajectoires 2030, investissement et nombre de sites.</div>
              </div>
            </Panel>
          </div>
        </div>
      </div>
    </div>
  );
}
