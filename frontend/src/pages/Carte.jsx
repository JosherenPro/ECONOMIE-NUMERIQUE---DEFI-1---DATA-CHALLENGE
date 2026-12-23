import { useMemo, useState } from "react";
import MapCantons from "../components/MapCantons";
import { Panel, Pill, StatLine } from "../components/ui";
import { filterCantons } from "../lib/agg";
import { fmt, dec, pct, levelClass } from "../format";
import { TERMES } from "../lexique";

const METRICS = [
  ["couverture_combinee_pct", "Près d'un service numérique"],
  ["couverture_mobile_pct", "Réseau mobile"],
  ["score_priorite", "Score de priorité"],
  ["indice_acces", "Indice d'accès numérique"],
  ["population", "Population"],
  ["part_fibre_terrestre_km", "Câbles fibre et cuivre"],
  ["indice_services_proximite", "Poste, électricité, eau"],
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
            aide={<><b>Mode d'emploi</b>Choisissez un indicateur, puis cliquez un canton pour ouvrir sa fiche. Les filtres région et préfecture réduisent la carte.<b>{TERMES.service.terme}</b>{TERMES.service.def}<b>Source</b>Géoportail national.</>}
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
                ["services", "Banques, poste, électricité, eau, marchés…"],
                ["mobile_money", `Points mobile money (${fmt(data.summary.national.n_mobile_money)})`],
                ["sante", `Établissements de santé (${fmt(data.summary.national.n_sante)})`],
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
                  Cliquez un canton sur la carte. {TERMES.zoneBlanche.terme} : {TERMES.zoneBlanche.def.charAt(0).toLowerCase() + TERMES.zoneBlanche.def.slice(1)}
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
                      {detail.zone_blanche && <Pill tone="haute">{detail.zone_blanche_a_verifier ? "Zone blanche à vérifier" : "Zone blanche"}</Pill>}
                      {detail.petit_canton_peu_couvert && <Pill tone="moyenne">Petit canton peu couvert</Pill>}
                      {detail.mono_operateur && <Pill tone="moyenne">Un seul opérateur</Pill>}
                    </div>
                  </div>
                  <StatLine k="Code canton" v={detail.canton_id} />
                  <StatLine k="Population" v={`${fmt(detail.population)} hab.`} />
                  <StatLine k="Superficie" v={`${fmt(detail.area_km2)} km²`} />
                  <StatLine k="Densité" v={`${fmt(detail.densite_hab_km2)} hab./km²`} />
                  <StatLine k="Couverture du réseau mobile" v={pct(detail.couverture_mobile_pct)} />
                  <StatLine k="Habitants sans réseau mobile" v={fmt(detail.population_sans_reseau)} />
                  <StatLine k="Près d'un service numérique" v={pct(detail.couverture_combinee_pct)} />
                  <StatLine k="Habitants loin d'un service numérique" v={fmt(detail.population_non_couverte)} />
                  <StatLine k="Points mobile money" v={fmt(detail.n_mobile_money)} />
                  <StatLine k="dont Togocom seul" v={fmt(detail.n_mm_togocom)} />
                  <StatLine k="dont Moov seul" v={fmt(detail.n_mm_moov)} />
                  <StatLine k="dont Togocom et Moov" v={fmt(detail.n_mm_multi)} />
                  <StatLine k="Agences télécom" v={fmt(detail.n_agences)} />
                  <StatLine k="Écoles primaires" v={fmt(detail.n_ecoles)} />
                  <StatLine k="Établissements de santé" v={fmt(detail.n_sante)} />
                  <StatLine k="Câbles fibre et cuivre" v={`${dec(detail.part_fibre_terrestre_km, 1)} km`} />
                  <StatLine k="Indice d'accès numérique" v={dec(detail.indice_acces, 1)} />
                  <StatLine k="Score de priorité" v={dec(detail.score_priorite, 1)} />
                  <StatLine k="Points mobile money à ajouter" v={fmt(detail.missing_agents)} />
                  <StatLine k="Distance à la route" v={`${dec(detail.distance_route_km, 2)} km`} />
                </>
              )}
            </Panel>
        </div>
      </div>
    </div>
  );
}
