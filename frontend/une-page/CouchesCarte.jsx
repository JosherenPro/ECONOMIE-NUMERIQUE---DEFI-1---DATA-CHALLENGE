import { useEffect, useState } from "react";
import L from "leaflet";
import { useMap } from "react-leaflet";
import { api } from "../src/api";
import { fmt } from "../src/format";

const LIEUX = {
  banque: "Banque", microfinance: "Microfinance", distributeur: "Distributeur de billets",
  poste: "Bureau de poste", ceet: "Agence d'électricité (CEET)", tde: "Agence d'eau (TdE)",
};
const services = (...types) => (p) => types.includes(p.type);
const lieu = (p) => [LIEUX[p.type], p.etab_nom];

// dense : trop de points pour le SVG, dessinés sur un canevas qui laisse passer la souris vers les cantons
export const COUCHES = [
  { cle: "zones", nom: "Zones blanches", couleur: "#d03b3b", url: "/data/cantons.geojson", contour: 2, filtre: (p) => p.zone_blanche },
  { cle: "regions", nom: "Limites des régions", couleur: "#0F1A16", url: "/data/regions.geojson", contour: 1.6 },
  { cle: "prefectures", nom: "Limites des préfectures", couleur: "#4A554F", url: "/data/prefectures.geojson", contour: 0.9 },
  { cle: "mm", nom: "Points mobile money", couleur: "#eda100", url: "/data/points_mobile_money.geojson", dense: true, rayon: 1.6 },
  { cle: "agences", dessus: true, nom: "Agences télécom", couleur: "#0F1A16", url: "/data/points_agences.geojson", rayon: 4.5, texte: (p) => [p.etab_nom] },
  { cle: "finance", nom: "Banques, microfinances, distributeurs", couleur: "#00c2d1", url: "/data/points_services.geojson", rayon: 3.2, filtre: services("banque", "microfinance", "distributeur"), texte: lieu },
  { cle: "publics", nom: "Poste, électricité, eau", couleur: "#7a4fd0", url: "/data/points_services.geojson", rayon: 3.8, filtre: services("poste", "ceet", "tde"), texte: lieu },
  { cle: "datacenters", nom: "Datacenters", couleur: "#d03b3b", url: "/data/points_datacenters.geojson", rayon: 7, texte: (p) => [p.etab_nom] },
  { cle: "sante", nom: "Établissements de santé", couleur: "#eb6834", url: "/data/points_sante.geojson", dense: true, rayon: 2 },
  { cle: "ecoles", nom: "Écoles primaires", couleur: "#8a6008", url: "/data/points_ecoles.geojson", dense: true, rayon: 1.6 },
  { cle: "sites", nom: "20 meilleurs emplacements mobile money proposés", max: 20, couleur: "#d6338a", rayon: 3.8, texte: (p) => [p.marche, `Proposition n° ${p.rang} sur 300`, `${fmt(p.gain_hab)} habitants de plus à moins de 1 km`] },
];

// carte du score : ses cantons sont déjà rouges, les zones blanches passent en violet
export const COUCHES_SCORE = COUCHES.map((c) => (c.cle === "zones" ? { ...c, couleur: "#5b1a9e", contour: 2.6 } : c));

export const COUCHES_DEPART = ["zones", "regions", "agences"];

const enPoints = (sites) => ({
  features: sites.map((s) => ({ type: "Feature", geometry: { type: "Point", coordinates: [s.lon, s.lat] }, properties: s })),
});

function volet(map, nom, z, souris) {
  const existant = map.getPane(nom);
  if (existant) return nom;
  const pane = map.createPane(nom);
  pane.style.zIndex = z;
  if (!souris) pane.style.pointerEvents = "none";
  return nom;
}

// noms de lieux issus de l'open data : écrits comme du texte, jamais comme du HTML
function bulle(lignes) {
  const div = document.createElement("div");
  lignes.filter(Boolean).forEach((l) => div.appendChild(document.createElement("div")).append(l));
  return div;
}

export function Couche({ couche, sites, cantons, filters }) {
  const map = useMap();
  const [geo, setGeo] = useState(null);

  useEffect(() => {
    let actif = true;
    if (!couche.url) setGeo(enPoints(sites));
    else api(couche.url).then((d) => actif && setGeo(d)).catch(() => {});
    return () => { actif = false; };
  }, [couche, sites]);

  useEffect(() => {
    if (!geo) return undefined;
    const { contour, dense, couleur, rayon, filtre, texte, max, dessus } = couche;
    const dansFiltre = (p) => (p.canton_id
      ? cantons.has(p.canton_id)
      : (!filters.region || p.region === filters.region) && (!filters.prefecture || !p.prefecture || p.prefecture === filters.prefecture));
    const features = geo.features.filter((f) => dansFiltre(f.properties) && (!filtre || filtre(f.properties))).slice(0, max); // sites déjà triés par rang
    const groupe = { type: "FeatureCollection", features };

    const pane = contour ? volet(map, "up-limites", 430) : dense ? volet(map, "up-denses", 440) : dessus ? volet(map, "up-dessus", 460, true) : volet(map, "up-points", 450, true);
    const renderer = dense ? L.canvas({ pane }) : undefined;
    const calque = L.geoJSON(groupe, contour
      ? { pane, interactive: false, style: { color: couleur, weight: contour, fill: false } }
      : {
          pane,
          interactive: !dense,
          pointToLayer: (_, latlng) => L.circleMarker(latlng, {
            pane, interactive: !dense, radius: rayon, fillColor: couleur, fillOpacity: 0.9,
            stroke: !dense, color: "#fff", weight: 1, ...(renderer && { renderer }),
          }),
          onEachFeature: (f, l) => texte && l.bindTooltip(() => bulle(texte(f.properties)), { direction: "auto" }),
        }).addTo(map);
    const avant = couche.cadre && features.length ? [map.getCenter(), map.getZoom()] : null;
    if (avant) map.fitBounds(calque.getBounds(), { maxZoom: 9.5, animate: false });
    return () => {
      calque.remove();
      if (avant && map.getPane("mapPane")) map.setView(...avant, { animate: false });
      renderer?.remove();
    };
  }, [map, geo, couche, cantons, filters.region, filters.prefecture]);

  return null;
}

export function PanneauCouches({ liste, actives, setActives }) {
  const basculer = (cle) => setActives(actives.includes(cle) ? actives.filter((c) => c !== cle) : [...actives, cle]);
  return (
    <details className="up-couches">
      <summary>Couches ({actives.length} sur {liste.length})</summary>
      {liste.map((c) => (
        <label key={c.cle}>
          <input type="checkbox" checked={actives.includes(c.cle)} onChange={() => basculer(c.cle)} />
          <i className={c.contour ? "trait" : ""} style={{ background: c.couleur }} />
          {c.nom}
        </label>
      ))}
    </details>
  );
}
