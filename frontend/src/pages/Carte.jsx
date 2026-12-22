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
        <div className="carte-large">
          <Panel
            title="Carte des cantons"
            expandable
            aide={<><b>Mode d'emploi</b>Choisissez un indicateur, puis cliquez un canton pour ouvrir sa fiche. Les filtres région et préfecture réduisent la carte.<b>Source</b>Géoportail national.</>}
            lecture={<><b>{fmt(rows.length)} cantons</b> affichés.</>}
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
                ["agences", `Agences télécom (${fmt(data.summary.national.n_agences)})`],
                ["services", "Banques, poste, CEET, TdE, marchés…"],
                ["mobile_money", `Points mobile money (${fmt(data.summary.national.n_mobile_money)})`],
                ["sante", `Formations sanitaires (${fmt(data.summary.national.n_sante)})`],
              ].map(([k, l]) => (
                <button key={k} className={`chip ${overlays[k] ? "on" : ""}`} aria-pressed={overlays[k]} onClick={() => toggle(k)}>
                  {l}
                </button>
              ))}
            </div>
          </Panel>
        </div>

        <div className="carte-fiche">
            <Panel title="Fiche canton">
              {!detail && (
                <div className="muted" style={{ fontSize: 13 }}>
                  Cliquez un canton sur la carte. Une zone blanche est un canton sous 50 % de couverture du réseau
                  mobile avec au moins 10 000 habitants.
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
                  <StatLine k="Points mobile money à ajouter" v={fmt(detail.missing_agents)} />
                  <StatLine k="Distance route" v={`${dec(detail.distance_route_km, 2)} km`} />
                </>
              )}
            </Panel>
        </div>
      </div>
    </div>
  );
}
