"""Export des fichiers JSON et GeoJSON produits par le pipeline."""
from __future__ import annotations

import json
import math

import numpy as np
import pandas as pd

from app import config


def _round_geom_coords(obj):
    if isinstance(obj, list):
        if obj and isinstance(obj[0], (int, float)):
            return [round(float(x), 5) for x in obj]
        return [_round_geom_coords(x) for x in obj]
    return obj


def _json_default(o):
    if isinstance(o, np.integer):
        return int(o)
    if isinstance(o, np.floating):
        return None if not np.isfinite(o) else float(o)
    if isinstance(o, np.bool_):
        return bool(o)
    if hasattr(o, "item"):
        return o.item()
    raise TypeError(type(o))


def _write_json(path, obj):
    path.write_text(
        json.dumps(obj, ensure_ascii=False, separators=(",", ":"), default=_json_default, allow_nan=False),
        encoding="utf-8",
    )


def export_geojson(cantons, c_out, pref, regions, layers):
    out = config.PROCESSED_DIR
    props_cols = [
        "canton_id", "canton", "prefecture", "region", "population", "densite_hab_km2",
        "couverture_mobile_pct", "couverture_combinee_pct", "score_priorite",
        "niveau_priorite", "indice_acces", "zone_blanche", "n_mobile_money", "n_agences",
        "n_ecoles", "n_sante", "fibre_enterree_m", "fibre_aerien_m", "adsl_cuivre_m",
        "part_fibre_terrestre_km", "indice_services_proximite", "habitants_gt10km_financier",
        "part_habitants_gt10km_financier_pct", "habitants_gt10km_financier_cale", "gt10km_financier_plafonne",
        "population_sans_reseau", "zone_blanche_a_verifier", "petit_canton_peu_couvert",
    ]
    gj = json.loads(cantons.to_json())
    by_id = c_out.set_index("canton_id").to_dict("index")
    feats = []
    for f in gj["features"]:
        cid = str(f["properties"]["canton_id"])
        p = by_id.get(cid, {})
        props = {k: p.get(k) for k in props_cols}
        props["canton_id"] = cid
        feats.append({
            "type": "Feature",
            "properties": props,
            "geometry": {
                "type": f["geometry"]["type"],
                "coordinates": _round_geom_coords(f["geometry"]["coordinates"]),
            },
        })
    _write_json(out / "cantons.geojson", {"type": "FeatureCollection", "features": feats})

    pref_agg = json.loads((out / "cache.json").read_text(encoding="utf-8"))
    pref_map = {r["prefecture"]: r for r in pref_agg["prefectures"]}
    reg_map = {r["region"]: r for r in pref_agg["regions"]}
    pj = json.loads(pref.to_json())
    for f in pj["features"]:
        name = f["properties"]["prefecture"]
        f["properties"].update(pref_map.get(name, {}))
        f["geometry"]["coordinates"] = _round_geom_coords(f["geometry"]["coordinates"])
    _write_json(out / "prefectures.geojson", pj)
    rj = json.loads(regions.to_json())
    for f in rj["features"]:
        f["properties"].update(reg_map.get(f["properties"]["region"], {}))
        f["geometry"]["coordinates"] = _round_geom_coords(f["geometry"]["coordinates"])
    _write_json(out / "regions.geojson", rj)

    def export_points(name, cols, out_name):
        df = layers.get(name)
        if df is None or df.empty:
            _write_json(out / f"{out_name}.geojson", {"type": "FeatureCollection", "features": []})
            return
        pt_feats = []
        for _, r in df.iterrows():
            props = {}
            for col in cols:
                if col in df.columns:
                    v = r.get(col)
                    props[col] = None if pd.isna(v) else (v.item() if hasattr(v, "item") else v)
            pt_feats.append({
                "type": "Feature",
                "properties": props,
                "geometry": {"type": "Point", "coordinates": [round(float(r["_lon"]), 5), round(float(r["_lat"]), 5)]},
            })
        _write_json(out / f"{out_name}.geojson", {"type": "FeatureCollection", "features": pt_feats})

    export_points("agences_telecom", ["etab_nom", "activite_categorie", "canton_id", "etab_jour", "etab_creation_date"], "points_agences")
    export_points("datacenters", ["etab_nom", "canton_id", "terrain"], "points_datacenters")
    export_points("agents_mobile_money", ["operateur", "canton_id"], "points_mobile_money")
    export_points("formations_sanitaires", ["nom_fs", "etablissement_type", "secteur", "canton_id"], "points_sante")
    export_points("ecoles_primaires", ["etablissement_nom", "canton_id"], "points_ecoles")

    services = []
    for name, label, cols in [
        ("banques", "banque", ["etab_nom", "canton_id"]),
        ("microfinance", "microfinance", ["etab_nom", "canton_id"]),
        ("poste", "poste", ["etab_nom", "canton_id"]),
        ("distributeurs", "distributeur", ["etab_nom", "canton_id"]),
        ("assurances", "assurance", ["etab_nom", "canton_id"]),
        ("agences_ceet", "ceet", ["etab_nom", "canton_id"]),
        ("agences_tde", "tde", ["etab_nom", "canton_id"]),
        ("marches", "marche", ["marche_nom", "nom_localite", "canton_id"]),
        ("enseignement_superieur", "superieur", ["etab_nom", "canton_id"]),
    ]:
        df = layers.get(name)
        if df is None or df.empty:
            continue
        for _, r in df.iterrows():
            props = {"type": label}
            for col in cols:
                v = r.get(col)
                if isinstance(v, float) and math.isnan(v):
                    v = None
                props[col] = v.item() if hasattr(v, "item") else v
            services.append({
                "type": "Feature",
                "properties": props,
                "geometry": {"type": "Point", "coordinates": [round(float(r["_lon"]), 5), round(float(r["_lat"]), 5)]},
            })
    _write_json(out / "points_services.geojson", {"type": "FeatureCollection", "features": services})
