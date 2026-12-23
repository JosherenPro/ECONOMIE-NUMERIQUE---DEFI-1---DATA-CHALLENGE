import { useEffect, useMemo, useState } from "react";
import L from "leaflet";
import { MapContainer, TileLayer, GeoJSON, CircleMarker, Tooltip, useMap } from "react-leaflet";
import "leaflet/dist/leaflet.css";
import { api } from "../api";
import { coverageColor, priorityColor, fmt, dec, pct } from "../format";

const BASE = {
  couverture_combinee_pct: {
    label: "Près d'un service numérique",
    color: (v) => coverageColor(v),
    fmt: (v) => pct(v),
    ramp: ["#cde2fb", "#9ec5f4", "#6da7ec", "#3987e5", "#256abf", "#184f95", "#0d366b"],
    min: 0,
    max: 100,
  },
  couverture_mobile_pct: {
    label: "Couverture du réseau mobile",
    color: (v) => coverageColor(v),
    fmt: (v) => pct(v),
    ramp: ["#cde2fb", "#9ec5f4", "#6da7ec", "#3987e5", "#256abf", "#184f95", "#0d366b"],
    min: 0,
    max: 100,
  },
  score_priorite: {
    label: "Score de priorité",
    color: (v, p) => priorityColor(p.niveau_priorite),
    fmt: (v) => dec(v, 1),
    ramp: ["#1baf7a", "#eda100", "#d03b3b"],
    min: "Faible",
    max: "Haute",
  },
  indice_acces: {
    label: "Indice d'accès numérique",
    color: (v) => coverageColor(v),
    fmt: (v) => dec(v, 0),
    ramp: ["#cde2fb", "#9ec5f4", "#6da7ec", "#3987e5", "#256abf", "#184f95", "#0d366b"],
    min: 0,
    max: 100,
  },
  population: {
    label: "Population",
    color: (v) => coverageColor(Math.min(100, Math.sqrt((Number(v) || 0) / 400000) * 100)),
    fmt: (v) => fmt(v),
    ramp: ["#cde2fb", "#9ec5f4", "#6da7ec", "#3987e5", "#256abf", "#184f95", "#0d366b"],
    min: 0,
    max: 400000,
  },
  part_fibre_terrestre_km: {
    label: "Longueur de câbles fibre et cuivre (km)",
    color: (v) => coverageColor(Math.min(100, Math.sqrt((Number(v) || 0) / 700) * 100)),
    fmt: (v) => `${dec(v, 1)} km`,
    ramp: ["#cde2fb", "#9ec5f4", "#6da7ec", "#3987e5", "#256abf", "#184f95", "#0d366b"],
    min: 0,
    max: 700,
  },
  indice_services_proximite: {
    label: "Indice des services publics",
    color: (v) => coverageColor(v),
    fmt: (v) => dec(v, 0),
    ramp: ["#cde2fb", "#9ec5f4", "#6da7ec", "#3987e5", "#256abf", "#184f95", "#0d366b"],
    min: 0,
    max: 100,
  },
  population_sans_reseau: {
    label: "Habitants sans réseau mobile",
    color: (v) => coverageColor(Math.min(100, (Number(v) || 0) / 400)),
    fmt: (v) => `${fmt(v)} hab.`,
    ramp: ["#cde2fb", "#9ec5f4", "#6da7ec", "#3987e5", "#256abf", "#184f95", "#0d366b"],
    min: 0,
    max: "40 000 et plus",
  },
  part_habitants_gt10km_financier_pct: {
    label: "Habitants à plus de 10 km d'un service financier",
    color: (v) => coverageColor(v),
    fmt: (v) => pct(v),
    ramp: ["#cde2fb", "#9ec5f4", "#6da7ec", "#3987e5", "#256abf", "#184f95", "#0d366b"],
    min: "0 %",
    max: "100 %",
  },
};

function MapResizer() {
  const map = useMap();
  useEffect(() => {
    const el = map.getContainer();
    if (!el || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(() => map.invalidateSize({ animate: false }));
    ro.observe(el);
    return () => ro.disconnect();
  }, [map]);
  return null;
}

function MapAutoFit({ geo, region, prefecture, zoomPays, margeDroite }) {
  const map = useMap();
  useEffect(() => {
    if (!geo?.features?.length) return;
    const matching = (region || prefecture)
      ? geo.features.filter((f) => {
          const p = f.properties || {};
          return (!region || p.region === region) && (!prefecture || p.prefecture === prefecture);
        })
      : geo.features;
    if (!matching.length) return;
    const bounds = L.geoJSON({ type: "FeatureCollection", features: matching }).getBounds();
    if (bounds.isValid()) {
      map.fitBounds(bounds, {
        paddingTopLeft: [20, 20],
        paddingBottomRight: [20 + margeDroite, 20],
        maxZoom: prefecture ? 11 : region ? 9 : zoomPays,
        animate: false,
      });
    }
  }, [geo, region, prefecture, zoomPays, margeDroite, map]);
  return null;
}

export default function MapCantons({
  metric = "couverture_combinee_pct",
  filters = {},
  onSelect,
  height = 440,
  overlays = {},
  selectedId,
  showLegend = true,
  className = "",
  zoomPays = 7,
  margeDroite = 0,
  children,
}) {
  const [geo, setGeo] = useState(null);
  const [points, setPoints] = useState({});
  const cfg = BASE[metric] || BASE.couverture_combinee_pct;

  useEffect(() => {
    let alive = true;
    api("/data/cantons.geojson").then((d) => alive && setGeo(d)).catch(() => {});
    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
    let alive = true;
    const need = [];
    if (overlays.agences) need.push(["agences", "/data/points_agences.geojson"]);
    if (overlays.services) need.push(["services", "/data/points_services.geojson"]);
    if (overlays.mobile_money) need.push(["mm", "/data/points_mobile_money.geojson"]);
    if (overlays.sante) need.push(["sante", "/data/points_sante.geojson"]);
    need.forEach(([k, url]) => {
      if (points[k]) return;
      api(url)
        .then((d) => {
          if (alive) setPoints((p) => ({ ...p, [k]: d }));
        })
        .catch(() => {});
    });
    return () => {
      alive = false;
    };
  }, [overlays.agences, overlays.services, overlays.mobile_money, overlays.sante, points]);

  const style = useMemo(
    () => (feature) => {
      const p = feature.properties;
      const inFilter =
        (!filters.region || p.region === filters.region) &&
        (!filters.prefecture || p.prefecture === filters.prefecture);
      const isSelected = selectedId && p.canton_id === selectedId;
      return {
        fillColor: inFilter ? cfg.color(p[metric], p) : "#E9EFEB",
        fillOpacity: inFilter ? 0.82 : 0.25,
        color: isSelected ? "#0B4A3F" : "rgba(255,255,255,.75)",
        weight: isSelected ? 2.4 : 0.5,
        opacity: inFilter ? 1 : 0.4,
      };
    },
    [metric, filters.region, filters.prefecture, selectedId, cfg]
  );

  const onEachFeature = (feature, layer) => {
    const p = feature.properties;
    layer.bindTooltip(
      `<b>${p.canton}</b><br/>${p.prefecture} · ${p.region}<br/>${cfg.label} : ${cfg.fmt(p[metric])}` +
        `<br/>Population : ${fmt(p.population)} hab.`,
      { sticky: true }
    );
    layer.on({
      click: () => onSelect && onSelect(p),
      mouseover: (e) => e.target.setStyle({ weight: 1.6, color: "#0B4A3F" }),
      mouseout: (e) => {
        if (!(selectedId && p.canton_id === selectedId)) e.target.setStyle({ weight: 0.5, color: "rgba(255,255,255,.75)" });
      },
    });
  };

  return (
    <div
      className={`map-wrap ${height >= 600 ? "tall" : ""} ${className}`}
      style={{ "--map-h": `${height}px` }}
    >
      <MapContainer
        center={[8.55, 1.05]}
        zoom={7}
        zoomSnap={0.25}
        minZoom={5}
        maxZoom={12}
        scrollWheelZoom={true}
        style={{ height: "100%", width: "100%" }}
        whenReady={() => {}}
      >
        <MapResizer />
        <MapAutoFit geo={geo} region={filters.region} prefecture={filters.prefecture} zoomPays={zoomPays} margeDroite={margeDroite} />
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
          url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        {geo && (
          <GeoJSON
            key={`${metric}-${filters.region}-${filters.prefecture}-${selectedId}`}
            data={geo}
            style={style}
            onEachFeature={onEachFeature}
          />
        )}
        {overlays.mobile_money && points.mm && (
          <PointsLayer data={points.mm} radius={1.6} color="#2a78d6" />
        )}
        {overlays.sante && points.sante && (
          <PointsLayer data={points.sante} radius={2.2} color="#eb6834" />
        )}
        {overlays.services && points.services && (
          <PointsLayer
            data={points.services}
            radius={2.6}
            color="#1baf7a"
            types={Array.isArray(overlays.services) ? overlays.services : null}
          />
        )}
        {overlays.agences && points.agences && (
          <PointsLayer data={points.agences} radius={4} color="#0B4A3F" />
        )}
        {children}
        {showLegend && (
          <div className="map-legend">
            <div className="lg-title">{cfg.label}</div>
            <div className="ramp">
              {cfg.ramp.map((c) => (
                <i key={c} style={{ background: c }} />
              ))}
            </div>
            <div className="ramp-lbl">
              <span>{cfg.min}</span>
              <span>{cfg.max}</span>
            </div>
            {overlays.agences && (
              <div className="dot-line">
                <i style={{ background: "#0B4A3F" }} /> Agences télécom
              </div>
            )}
            {overlays.services && (
              <div className="dot-line">
                <i style={{ background: "#1baf7a" }} />{" "}
                {Array.isArray(overlays.services)
                  ? "Bureaux : poste, électricité (CEET), eau (TdE)"
                  : "Services (banques, poste, électricité, eau…)"}
              </div>
            )}
            {overlays.mobile_money && (
              <div className="dot-line">
                <i style={{ background: "#2a78d6" }} /> Points mobile money
              </div>
            )}
            {overlays.sante && (
              <div className="dot-line">
                <i style={{ background: "#eb6834" }} /> Établissements de santé
              </div>
            )}
          </div>
        )}
      </MapContainer>
    </div>
  );
}

const OPERATEURS = { Nsp: "Opérateur non précisé", "Moov, Togocom": "Togocom et Moov" };

function PointsLayer({ data, radius, color, types = null }) {
  const raw = data.features || [];
  const feats = types ? raw.filter((f) => types.includes(f.properties?.type)) : raw;
  return (
    <>
      {feats.map((f, i) => {
        const [lon, lat] = f.geometry.coordinates;
        const p = f.properties || {};
        const tip = p.etab_nom || p.nom_fs || p.marche_nom || p.type || OPERATEURS[p.operateur] || p.operateur || "Point";
        return (
          <CircleMarker
            key={i}
            center={[lat, lon]}
            radius={radius}
            pathOptions={{ color, fillColor: color, fillOpacity: 0.75, weight: 0.4 }}
          >
            {i < 400 && <Tooltip direction="top" offset={[0, -4]}>{tip}</Tooltip>}
          </CircleMarker>
        );
      })}
    </>
  );
}
