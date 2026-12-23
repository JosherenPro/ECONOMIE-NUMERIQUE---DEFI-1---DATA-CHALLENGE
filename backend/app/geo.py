"""Chargement des géographies, population WorldPop/RGPH-5 et couches ponctuelles."""
from __future__ import annotations

import json
import math
import unicodedata

import geopandas as gpd
import numpy as np
import pandas as pd
import rasterio
from pyproj import Transformer
from rasterio.features import rasterize
from shapely.geometry import Point, shape

from app import config


def akey(value) -> str:
    if value is None:
        return ""
    text = str(value).lower().strip().replace("-", " ").replace("_", " ")
    text = unicodedata.normalize("NFD", text)
    text = "".join(c for c in text if unicodedata.category(c) != "Mn")
    return " ".join(text.split())


ALIASES = {
    "lome commune": "Golfe",
    "naki ouest": "Kpendjal-Ouest",
    "plaine du mo": "Mô",
    "agoe nyive": "Agoè-Nyivé",
    "akebou": "Akébou",
    "anie": "Anié",
    "ave": "Avé",
    "cinkasse": "Cinkassé",
    "keran": "Kéran",
    "kpele": "Kpélé",
    "tandjoare": "Tandjoaré",
    "tone": "Tône",
    "kpendjal ouest": "Kpendjal-Ouest",
}

# Cantons dont la source ne donne que le code, ou le nom d'un voisin : (nom, commune),
# repris du champ canton_nom_bdd des équipements du Géoportail situés dans le polygone.
CANTONS_CORRIGES = {
    "A02007012": ("Edzi", "Avé 1"),
    "A03010021": ("Agbétiko", "Bas-Mono 2"),
    "A05020035": ("Gbodjomé", "Lacs 3"),
    "A08031079": ("Gamé-Sèva", "Zio 3"),
    "B03039111": ("Avédjè", "Amou 3"),
    "B07047134": ("Hahomégbé", "Haho 1"),
    "B07050139": ("Akpakpakpé", "Haho 4"),
    "B12064187": ("Klabé-Efoukpa", "Wawa 3"),
    "C03071221": ("Kériadé", "Sotouboua 2"),
    "D05094296": ("Défalé", "Doufelgou 2"),
    "E01101325": ("Cinkassé", "Cinkassé 1"),
    "E04110348": ("Loko", "Oti 2"),
    # Ces deux cantons portaient le nom de leur voisin ci-dessus.
    "B12064183": ("Zogbégan", "Wawa 3"),
    "D05093296": ("Anima", "Doufelgou 2"),
}


def read_geojson(path):
    return gpd.read_file(path)


def features_to_gdf(path):
    data = json.loads(path.read_text(encoding="utf-8"))
    feats = data.get("features", [])
    rows, geoms = [], []
    for f in feats:
        p = f.get("properties") or {}
        g = f.get("geometry")
        if not g:
            continue
        rows.append(p)
        geoms.append(shape(g))
    if not rows:
        return gpd.GeoDataFrame(columns=["geometry"], geometry="geometry", crs="EPSG:4326")
    return gpd.GeoDataFrame(rows, geometry=geoms, crs="EPSG:4326")


def points_from_layer(name):
    """GeoJSON points -> DataFrame lon/lat + properties (sans géométrie)."""
    data = json.loads((config.GEO_RAW / f"{name}.geojson").read_text(encoding="utf-8"))
    rows = []
    for i, f in enumerate(data.get("features", [])):
        g = f.get("geometry") or {}
        if g.get("type") != "Point":
            continue
        lon, lat = g["coordinates"][:2]
        p = dict(f.get("properties") or {})
        p["_lon"] = float(lon)
        p["_lat"] = float(lat)
        p["_i"] = i
        rows.append(p)
    return pd.DataFrame(rows)


def shapes_from_layer(name):
    """Polygones/lignes (marchés, routes) -> GeoDataFrame."""
    return features_to_gdf(config.GEO_RAW / f"{name}.geojson")


def indicator_values(name):
    # un fichier absent ou illisible doit arrêter le calcul : sinon il donnerait des 0 partout
    data = json.loads((config.IND_RAW / f"{name}.json").read_text(encoding="utf-8"))
    gj = json.loads(data.get("geojson") or "{}")
    out = {}
    for f in gj.get("features", []):
        p = f.get("properties") or {}
        cid = p.get("canton_id") or p.get("canton_id_bdd")
        val = p.get("valeur")
        if cid and val is not None:
            out[str(cid)] = float(val)
    return out


def safe_round(x, n=2):
    if x is None:
        return None
    try:
        if math.isnan(x) or math.isinf(x):
            return None
    except TypeError:
        return None
    return round(float(x), n)


def load_geographies():
    rgph = pd.read_csv(config.REF_RAW / "prefectures_population_rgph5_2022.csv")
    rgph["key"] = rgph["prefecture"].map(akey)
    rgph_map = dict(zip(rgph["key"], rgph["prefecture"]))
    rgph["canon"] = rgph["prefecture"]

    ocha = read_geojson(config.REF_RAW / "togo_admin2_boundaries.geojson")
    if ocha.crs is None:
        ocha = ocha.set_crs("EPSG:4326")
    ocha["adm2_key"] = ocha["adm2_name"].map(akey)
    ocha["canon"] = ocha["adm2_key"].map(
        lambda k: rgph_map.get(akey(ALIASES.get(k, k)))
    )
    ocha = ocha[ocha["canon"].notna()].copy()
    ocha["region"] = ocha["adm1_name"].str.strip()
    pref = ocha.dissolve(by="canon", aggfunc={"region": "first"}).reset_index()
    pref = pref.rename(columns={"canon": "prefecture"})
    pref = pref.merge(rgph[["prefecture", "population_total", "population_male", "population_female"]],
                      on="prefecture", how="left")
    pref_proj = pref.to_crs(config.EPSG_COUNTRY)
    pref["area_km2"] = (pref_proj.geometry.area / 1e6).round(2)
    pref["densite"] = (pref["population_total"] / pref["area_km2"]).round(1)
    pref = pref[["prefecture", "region", "population_total", "population_male",
                 "population_female", "area_km2", "densite", "geometry"]]

    regions = pref.dissolve(by="region", aggfunc={"population_total": "sum"}).reset_index()
    reg_proj = regions.to_crs(config.EPSG_COUNTRY)
    regions["area_km2"] = (reg_proj.geometry.area / 1e6).round(2)
    regions["densite"] = (regions["population_total"] / regions["area_km2"]).round(1)

    cantons = read_geojson(config.REF_RAW / "cantons_projetA.geojson")
    if cantons.crs is None:
        cantons = cantons.set_crs("EPSG:4326")
    cantons = cantons[["canton_id", "canton", "commune", "prefecture", "region", "geometry"]].copy()
    for cid, noms in CANTONS_CORRIGES.items():
        cantons.loc[cantons["canton_id"] == cid, ["canton", "commune"]] = noms
    cantons = cantons.rename(columns={"prefecture": "prefecture_gp", "region": "region_gp"})
    cantons["prefecture"] = cantons["prefecture_gp"].map(
        lambda v: rgph_map.get(akey(v)) if akey(v) in rgph_map else None
    )
    missing = cantons["prefecture"].isna()
    if missing.any():
        pts = cantons.loc[missing].to_crs(config.EPSG_COUNTRY).copy()
        pts["geometry"] = pts.representative_point()
        right = pref.to_crs(config.EPSG_COUNTRY)[["prefecture", "geometry"]].rename(
            columns={"prefecture": "pref_name"})
        joined = gpd.sjoin(pts, right, predicate="within", how="left")
        joined = joined[~joined.index.duplicated(keep="first")]
        cantons.loc[missing, "prefecture"] = joined["pref_name"].values
    cantons["region"] = cantons["prefecture"].map(
        pref.set_index("prefecture")["region"].to_dict()
    )
    if cantons["region"].isna().any():
        miss = cantons["region"].isna()
        pts = cantons.loc[miss].to_crs(config.EPSG_COUNTRY).copy()
        pts["geometry"] = pts.representative_point()
        right = pref.to_crs(config.EPSG_COUNTRY)[["prefecture", "region", "geometry"]].rename(
            columns={"prefecture": "pref_name", "region": "reg_name"})
        j = gpd.sjoin(pts, right, predicate="within", how="left")
        j = j[~j.index.duplicated(keep="first")]
        cantons.loc[miss, "prefecture"] = j["pref_name"].values
        cantons.loc[miss, "region"] = j["reg_name"].values
    assert cantons["prefecture"].notna().all(), "crosswalk incomplet"
    cproj = cantons.to_crs(config.EPSG_COUNTRY)
    cantons["area_km2"] = (cproj.geometry.area / 1e6).round(2)
    cantons = cantons[["canton_id", "canton", "commune", "prefecture", "region",
                       "prefecture_gp", "area_km2", "geometry"]]
    return cantons, pref, regions, rgph


def compute_population(cantons, pref, rgph):
    tif_path = config.POP_RAW / "tgo_ppp_2020_UNadj_constrained.tif"
    with rasterio.open(tif_path) as src:
        arr = src.read(1).astype("float64")
        transform = src.transform
        h, w = arr.shape
        src_crs = src.crs
    arr = np.where(np.isfinite(arr) & (arr > 0), arr, 0.0)

    shapes = ((geom, i + 1) for i, geom in enumerate(cantons.geometry))
    canton_grid = rasterize(shapes, out_shape=(h, w), transform=transform,
                            fill=0, dtype="int32", all_touched=False)
    mask = arr > 0
    rows, cols = np.nonzero(mask)
    vals = arr[rows, cols]
    cids = canton_grid[rows, cols]
    valid = cids > 0
    rows, cols, vals, cids = rows[valid], cols[valid], vals[valid], cids[valid]

    xs, ys = rasterio.transform.xy(transform, rows, cols, offset="center")
    tr = Transformer.from_crs(src_crs, f"EPSG:{config.EPSG_COUNTRY}", always_xy=True)
    px, py = tr.transform(np.asarray(xs), np.asarray(ys))

    wp_canton = np.bincount(cids, weights=vals, minlength=len(cantons) + 1)[1:]
    cantons = cantons.copy()
    cantons["population_worldpop"] = wp_canton.round(0)
    rgph_map = rgph.set_index("prefecture")["population_total"].to_dict()
    pref_wp = cantons.groupby("prefecture")["population_worldpop"].sum()
    factors = {p: rgph_map[p] / pref_wp[p] if pref_wp[p] > 0 else 1.0 for p in pref_wp.index}
    cantons["facteur_calage"] = cantons["prefecture"].map(factors).round(6)
    cantons["population"] = (cantons["population_worldpop"] * cantons["facteur_calage"]).round(0).astype(int)
    for p, grp in cantons.groupby("prefecture"):
        ecart = int(rgph_map[p] - grp["population"].sum())
        if ecart:
            idx = grp["population"].idxmax()
            cantons.loc[idx, "population"] += ecart
    cantons["densite_hab_km2"] = (cantons["population"] / cantons["area_km2"]).round(1)

    cell_factor = np.ones(len(cantons) + 1)
    for i, (_, r) in enumerate(cantons.iterrows()):
        cell_factor[i + 1] = r["facteur_calage"]
    pop_cell = vals * cell_factor[cids]

    grid = {
        "canton_ids": cids.astype("int32"),
        "pop_cell": pop_cell,
        "px": px, "py": py,
        "raw_total": float(vals.sum()),
    }
    return cantons, grid


def attach_canton(df, cantons):
    """Assigne chaque point à un canton (within, puis nearest pour les exclus)."""
    gdf = gpd.GeoDataFrame(
        df.copy(),
        geometry=[Point(lon, lat) for lon, lat in zip(df["_lon"], df["_lat"])],
        crs="EPSG:4326",
    )
    j = gpd.sjoin(gdf, cantons[["canton_id", "geometry"]], predicate="within", how="left")
    j = j[~j.index.duplicated(keep="first")]
    outside = j["canton_id"].isna()
    n_out = int(outside.sum())
    if n_out:
        jn = gpd.sjoin_nearest(gdf.loc[outside], cantons[["canton_id", "geometry"]], how="left")
        jn = jn[~jn.index.duplicated(keep="first")]
        j.loc[outside, "canton_id"] = jn["canton_id"].values
    return pd.DataFrame(j.drop(columns="geometry")), n_out


def load_all_points(cantons):
    layers = {}
    outside_report = {}
    for name in ["agences_telecom", "agences_moov", "agences_togocom", "agences_canalplus",
                 "datacenters", "agents_mobile_money", "banques", "microfinance", "poste",
                 "distributeurs", "assurances", "agences_ceet", "agences_tde",
                 "ecoles_primaires", "enseignement_superieur", "formations_sanitaires"]:
        df = points_from_layer(name)
        if df.empty:
            layers[name] = df
            outside_report[name] = 0
            continue
        df, n_out = attach_canton(df, cantons)
        layers[name] = df
        outside_report[name] = n_out
    marches = shapes_from_layer("marches")
    cent = marches.to_crs(config.EPSG_COUNTRY).geometry.centroid.to_crs("EPSG:4326")
    marches["_lon"] = cent.x.values
    marches["_lat"] = cent.y.values
    mdf = pd.DataFrame(marches.drop(columns="geometry"))
    mg = gpd.GeoDataFrame(mdf, geometry=[Point(x, y) for x, y in zip(mdf["_lon"], mdf["_lat"])],
                          crs="EPSG:4326")
    j = gpd.sjoin(mg, cantons[["canton_id", "geometry"]], predicate="within", how="left")
    j = j[~j.index.duplicated(keep="first")]
    outside = j["canton_id"].isna()
    if outside.any():
        jn = gpd.sjoin_nearest(mg.loc[outside], cantons[["canton_id", "geometry"]], how="left")
        jn = jn[~jn.index.duplicated(keep="first")]
        j.loc[outside, "canton_id"] = jn["canton_id"].values
    outside_report["marches"] = int(outside.sum())
    layers["marches"] = pd.DataFrame(j.drop(columns="geometry"))
    return layers, outside_report


def count_by_canton(df, col_name, cantons, condition=None):
    if df is None or df.empty:
        return pd.Series(0, index=cantons["canton_id"], name=col_name)
    sub = df if condition is None else df[condition]
    s = sub.groupby("canton_id").size().reindex(cantons["canton_id"], fill_value=0)
    s.name = col_name
    return s
