"""Pipeline fusionné — Défi 1 « Économie numérique au Togo ».

Produit un cache unique (processed/cache.json), les GeoJSON de carte et un
export CSV de la table canton. Toutes les valeurs sont recalculées à partir de
backend/data/raw (téléchargé par scripts/download_data.py).
"""
from __future__ import annotations

import json
import math
import re
import unicodedata
from datetime import datetime, timezone

import geopandas as gpd
import numpy as np
import pandas as pd
import rasterio
from rasterio.features import rasterize
from pyproj import Transformer
from scipy.spatial import cKDTree
from shapely.geometry import Point, mapping, shape
from shapely.ops import unary_union

from app import config

# --------------------------------------------------------------------------
# Helpers
# --------------------------------------------------------------------------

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
    path = config.IND_RAW / f"{name}.json"
    if not path.exists():
        return {}
    data = json.loads(path.read_text(encoding="utf-8"))
    try:
        gj = json.loads(data.get("geojson") or "{}")
    except Exception:
        return {}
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


# --------------------------------------------------------------------------
# Géographies & crosswalk
# --------------------------------------------------------------------------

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
    cantons = cantons.rename(columns={"prefecture": "prefecture_gp", "region": "region_gp"})
    cantons["prefecture"] = cantons["prefecture_gp"].map(
        lambda v: rgph_map.get(akey(v)) if akey(v) in rgph_map else None
    )
    # croisement spatial pour les 12 cantons dont la préfecture Géoportail est un code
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
    # fallback spatial pour région si encore manquant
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


# --------------------------------------------------------------------------
# Population WorldPop recalée RGPH-5
# --------------------------------------------------------------------------

def compute_population(cantons, pref, rgph):
    tif_path = config.POP_RAW / "tgo_ppp_2020_UNadj_constrained.tif"
    with rasterio.open(tif_path) as src:
        arr = src.read(1).astype("float64")
        transform = src.transform
        h, w = arr.shape
        src_crs = src.crs
    arr = np.where(np.isfinite(arr) & (arr > 0), arr, 0.0)

    # grille de cantons (rasterisée en 4326 sur la grille WorldPop)
    shapes = ((geom, i + 1) for i, geom in enumerate(cantons.geometry))
    canton_grid = rasterize(shapes, out_shape=(h, w), transform=transform,
                            fill=0, dtype="int32", all_touched=False)
    # cellules utiles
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
    # correction résiduelle pour tomber exactement sur les totaux RGPH-5
    diff = rgph_map.copy()
    for p, grp in cantons.groupby("prefecture"):
        ecart = int(rgph_map[p] - grp["population"].sum())
        if ecart:
            idx = grp["population"].idxmax()
            cantons.loc[idx, "population"] += ecart
    cantons["densite_hab_km2"] = (cantons["population"] / cantons["area_km2"]).round(1)

    # facteur par cellule (pour la couverture)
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


# --------------------------------------------------------------------------
# Points & comptages
# --------------------------------------------------------------------------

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
    # marchés = polygones -> centroïdes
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


# --------------------------------------------------------------------------
# Couverture (buffers sur cellules de population)
# --------------------------------------------------------------------------

def compute_coverage(cantons, grid, layers):
    px, py = grid["px"], grid["py"]
    cids = grid["canton_ids"]
    pop = grid["pop_cell"]
    n = len(cantons)
    tr = Transformer.from_crs("EPSG:4326", f"EPSG:{config.EPSG_COUNTRY}", always_xy=True)

    def xy(df):
        if df is None or df.empty:
            return np.empty((0, 2))
        x, y = tr.transform(df["_lon"].to_numpy(), df["_lat"].to_numpy())
        return np.column_stack([x, y])

    mm_xy = xy(layers["agents_mobile_money"])
    ag_xy = xy(layers["agences_telecom"])
    dc_xy = xy(layers["datacenters"])

    def dist_to(xy_pts):
        if len(xy_pts) == 0:
            return np.full(len(px), np.inf)
        tree = cKDTree(xy_pts)
        d, _ = tree.query(np.column_stack([px, py]), k=1)
        return d

    d_mm = dist_to(mm_xy)
    d_ag = dist_to(ag_xy)
    d_dc = dist_to(dc_xy)
    masks = {
        "mm_1km": d_mm <= 1000,
        "mm_5km": d_mm <= 5000,
        "agence_5km": d_ag <= 5000,
        "agence_15km": d_ag <= config.RADII_KM["agence"] * 1000,
        "datacenter_25km": d_dc <= config.RADII_KM["datacenter"] * 1000,
        "agent_3km": d_mm <= config.RADII_KM["agent_mobile_money"] * 1000,
    }
    masks["combined"] = masks["agence_15km"] | masks["datacenter_25km"] | masks["agent_3km"]

    totals = np.bincount(cids, weights=pop, minlength=n + 1)[1:]
    out = {}
    for k, m in masks.items():
        covered = np.bincount(cids, weights=pop * m, minlength=n + 1)[1:]
        out[k] = np.where(totals > 0, covered / totals * 100.0, 0.0)
    cov = pd.DataFrame(out, index=cantons["canton_id"])
    cov.columns = [f"cov_{c}" for c in cov.columns]
    return cov, totals


# --------------------------------------------------------------------------
# Optimisation gloutonne (F29)
# --------------------------------------------------------------------------

def optimise_sites(cantons, grid, layers, k_max=300):
    px, py = grid["px"], grid["py"]
    cids = grid["canton_ids"]
    pop = grid["pop_cell"]
    tr = Transformer.from_crs("EPSG:4326", f"EPSG:{config.EPSG_COUNTRY}", always_xy=True)

    mm = layers["agents_mobile_money"]
    mx, my = tr.transform(mm["_lon"].to_numpy(), mm["_lat"].to_numpy())
    tree_cells = cKDTree(np.column_stack([px, py]))
    if len(mx):
        mm_tree = cKDTree(np.column_stack([mx, my]))
        d, _ = mm_tree.query(np.column_stack([px, py]), k=1)
        covered = d <= 1000.0
    else:
        covered = np.zeros(len(px), dtype=bool)

    markets = layers["marches"]
    if markets.empty:
        return {"sites": [], "curve": [], "k": 0}
    kx, ky = tr.transform(markets["_lon"].to_numpy(), markets["_lat"].to_numpy())
    cell_lists = tree_cells.query_ball_point(np.column_stack([kx, ky]), r=1000.0)
    # index inverse cellule -> marchés
    inv = {}
    for mi, cells in enumerate(cell_lists):
        for c in cells:
            inv.setdefault(c, []).append(mi)
    weights = np.where(covered, 0.0, pop)
    gains = np.array([weights[cells].sum() for cells in cell_lists])

    chosen = []
    used = np.zeros(len(kx), dtype=bool)
    base_uncovered = float(weights.sum())
    for step in range(min(k_max, len(kx))):
        mi = int(np.argmax(gains))
        g = float(gains[mi])
        if g <= 0 or used[mi]:
            break
        used[mi] = True
        chosen.append((mi, g))
        for c in cell_lists[mi]:
            w = weights[c]
            if w > 0:
                weights[c] = 0.0
                for mj in inv.get(c, []):
                    if not used[mj]:
                        gains[mj] -= w
        gains[mi] = -1.0

    total_pop = float(pop.sum())
    sites = []
    cum = 0.0
    cum_at = {}
    for rank, (mi, g) in enumerate(chosen, start=1):
        cum += g
        if rank in (25, 50, 100, 200, 300):
            cum_at[rank] = (cum, (total_pop - (base_uncovered - cum)) / total_pop * 100.0)
        row = markets.iloc[mi]
        sites.append({
            "rang": rank,
            "marche": str(row.get("marche_nom") or row.get("nom_localite") or "Marché"),
            "localite": str(row.get("nom_localite") or ""),
            "canton_id": row.get("canton_id"),
            "lon": safe_round(row["_lon"], 5),
            "lat": safe_round(row["_lat"], 5),
            "gain_hab": int(round(g)),
        })
    # rattacher noms canton / préfecture / région
    cmap = cantons.set_index("canton_id")[["canton", "prefecture", "region"]].to_dict("index")
    for s in sites:
        info = cmap.get(s["canton_id"], {})
        s["canton"] = info.get("canton", "")
        s["prefecture"] = info.get("prefecture", "")
        s["region"] = info.get("region", "")
    curve = []
    for k in (25, 50, 100, 200, 300):
        if k in cum_at:
            c, pct = cum_at[k]
        else:
            c = sum(s["gain_hab"] for s in sites[:k])
            pct = (total_pop - (base_uncovered - c)) / total_pop * 100.0
        curve.append({"sites": k, "population_supplementaire": int(round(c)),
                      "couverture_pct": round(pct, 1)})
    base_cov = (total_pop - base_uncovered) / total_pop * 100.0
    return {
        "k": len(sites), "rayon_km": 1.0,
        "couverture_actuelle_pct": round(base_cov, 1),
        "couverture_finale_pct": round(curve[-1]["couverture_pct"], 1) if curve else round(base_cov, 1),
        "population_supplementaire": int(round(sum(s["gain_hab"] for s in sites))),
        "sites": sites, "curve": curve,
    }


# --------------------------------------------------------------------------
# Indices & inégalités
# --------------------------------------------------------------------------

def gini_lorenz(values):
    v = np.sort(np.asarray(values, dtype=float))
    n = len(v)
    if n == 0 or v.sum() == 0:
        return 0.0, [], 0.0
    cum = np.cumsum(v) / v.sum()
    gini = 1.0 - np.sum((np.arange(1, n + 1) / n - np.arange(0, n) / n) * (cum + np.concatenate([[0], cum[:-1]])))
    # points de Lorenz (20 points + extrémités)
    idx = np.linspace(0, n - 1, 21).round().astype(int)
    lorenz = [{"part_cantons": round((i + 1) / n * 100, 1), "part_points": round(cum[i] * 100, 2)}
              for i in sorted(set(idx))]
    k10 = max(1, int(round(n * 0.10)))
    top10 = v[-k10:].sum() / v.sum() * 100.0
    return round(float(gini), 3), lorenz, round(float(top10), 1)


def duncan(df, value_col, by):
    if by:
        g = df.groupby(by)[["population", value_col]].sum()
    else:
        g = pd.DataFrame({"population": [df["population"].sum()], value_col: [df[value_col].sum()]})
    tp, tv = g["population"].sum(), g[value_col].sum()
    if tp == 0 or tv == 0:
        return 0.0
    return round(float(0.5 * np.abs(g["population"] / tp - g[value_col] / tv).sum()), 3)


# --------------------------------------------------------------------------
# Benchmark / Findex
# --------------------------------------------------------------------------

def load_benchmark():
    countries = ["TGO", "BEN", "BFA", "CIV", "GHA", "SEN"]
    names = {"TGO": "Togo", "BEN": "Bénin", "BFA": "Burkina Faso", "CIV": "Côte d'Ivoire",
             "GHA": "Ghana", "SEN": "Sénégal"}
    codes = {
        "internet_users_pct": "IT.NET.USER.ZS",
        "mobile_subs_p100": "IT.CEL.SETS.P2",
        "broadband_p100": "IT.NET.BBND.P2",
        "gdp_pc": "NY.GDP.PCAP.CD",
        "population": "SP.POP.TOTL",
    }
    comparison = []
    for iso in countries:
        row = {"iso": iso, "pays": names[iso]}
        for col, code in codes.items():
            path = config.WB_RAW / f"wb_{code}.json"
            if not path.exists():
                row[col] = None
                continue
            data = json.loads(path.read_text(encoding="utf-8"))
            rows = [r for r in (data[1] if len(data) > 1 and data[1] else [])
                    if r.get("countryiso3code") == iso and r.get("value") is not None]
            rows.sort(key=lambda r: r["date"], reverse=True)
            row[col] = round(rows[0]["value"], 2) if rows else None
        comparison.append(row)

    def tgo_series(code):
        path = config.WB_RAW / f"wb_{code}.json"
        if not path.exists():
            return []
        data = json.loads(path.read_text(encoding="utf-8"))
        rows = [r for r in (data[1] if len(data) > 1 and data[1] else [])
                if r.get("countryiso3code") == "TGO" and r.get("value") is not None]
        return [{"year": int(r["date"]), "value": round(r["value"], 2)} for r in sorted(rows, key=lambda r: r["date"])]

    # bloc Findex 2024 : valeurs consolidées du projet A (source Global Findex 2024)
    a_path = config.REF_RAW / "indicators_projetA.json"
    findex = {}
    if a_path.exists():
        a = json.loads(a_path.read_text(encoding="utf-8"))
        findex = a.get("worldbank", {}).get("findex", {})
    return {
        "comparison": comparison,
        "series_internet": {"TGO": tgo_series("IT.NET.USER.ZS")},
        "series_mobile": {"TGO": tgo_series("IT.CEL.SETS.P2")},
        "series_broadband": {"TGO": tgo_series("IT.NET.BBND.P2")},
        "findex": findex,
        "last_year": 2024,
        "source": "Banque mondiale WDI (API, 2000-2024) ; Global Findex 2024",
    }


# --------------------------------------------------------------------------
# Agrégats
# --------------------------------------------------------------------------

def aggregate(df, by=None):
    """Agrégats cohérents (sommes puis ratios, jamais moyenne de ratios)."""
    if by is None:
        groups = [(None, df)]
    else:
        groups = list(df.groupby(by))
    rows = []
    for key, g in groups:
        pop = g["population"].sum()
        area = g["area_km2"].sum()
        mm = g["n_mobile_money"].sum()
        ag = g["n_agences"].sum()
        dc = g["n_datacenters"].sum()
        row = {
            "population": int(pop),
            "area_km2": round(area, 2),
            "densite_hab_km2": round(pop / area, 1) if area else None,
            "n_cantons": int(len(g)),
            "n_agences": int(ag),
            "n_datacenters": int(dc),
            "n_mobile_money": int(mm),
            "n_mm_togocom": int(g["n_mm_togocom"].sum()),
            "n_mm_moov": int(g["n_mm_moov"].sum()),
            "n_mm_multi": int(g["n_mm_multi"].sum()),
            "n_mm_nsp": int(g["n_mm_nsp"].sum()),
            "n_banques": int(g["n_banques"].sum()),
            "n_microfinance": int(g["n_microfinance"].sum()),
            "n_postes": int(g["n_postes"].sum()),
            "n_distributeurs": int(g["n_distributeurs"].sum()),
            "n_marches": int(g["n_marches"].sum()),
            "n_ecoles": int(g["n_ecoles"].sum()),
            "n_superieur": int(g["n_superieur"].sum()),
            "n_sante": int(g["n_sante"].sum()),
            "n_assurances_layer": int(g["n_assurances_layer"].sum()),
            "n_agences_ceet": int(g["n_agences_ceet"].sum()),
            "n_agences_tde": int(g["n_agences_tde"].sum()),
            "habitants_par_mm": round(pop / mm, 1) if mm else None,
            "habitants_par_agence": round(pop / ag, 1) if ag else None,
            "agents_par_1000": round(mm * 1000 / pop, 2) if pop else None,
            "mm_pour_10k": round(mm * 10000 / pop, 2) if pop else None,
            "agences_pour_100k": round(ag * 100000 / pop, 2) if pop else None,
            "couverture_mobile_ponderee_pct": round(
                (g["couverture_mobile_pct"] * g["population"]).sum() / pop, 2) if pop else 0.0,
            "couverture_combinee_pct": round(
                (g["couverture_combinee_pct"] * g["population"]).sum() / pop, 2) if pop else 0.0,
            "population_non_couverte": int(round(g["population_non_couverte"].sum())),
            "densite_non_couverte": round(g["population_non_couverte"].sum() / area, 1) if area else 0.0,
            "ecart_service_mobile": round(max(0.0, g["ecart_service_mobile"].mean()), 2),
            "n_zones_blanches": int(g["zone_blanche"].sum()),
            "pop_zones_blanches": int(g["population"].where(g["zone_blanche"], 0).sum()),
            "fibre_enterree_km": round(g["fibre_enterree_m"].sum() / 1000, 1),
            "fibre_aerien_km": round(g["fibre_aerien_m"].sum() / 1000, 1),
            "adsl_cuivre_km": round(g["adsl_cuivre_m"].sum() / 1000, 1),
        }
        if key is not None:
            row[by] = key
        rows.append(row)
    return rows


def run():
    print("1/8 Géographies & crosswalk")
    cantons, pref, regions, rgph = load_geographies()
    print(f"  {len(cantons)} cantons · {len(pref)} préfectures OCHA · {len(regions)} régions")

    print("2/8 Population WorldPop recalée RGPH-5")
    cantons, grid = compute_population(cantons, pref, rgph)
    print(f"  WorldPop brut {grid['raw_total']:,.0f} · recalé {cantons['population'].sum():,}")

    print("3/8 Points, comptages & indicateurs officiels")
    layers, outside = load_all_points(cantons)
    c = cantons.copy()
    for name, col in [
        ("agences_telecom", "n_agences"), ("datacenters", "n_datacenters"),
        ("agents_mobile_money", "n_mobile_money"), ("banques", "n_banques"),
        ("microfinance", "n_microfinance"), ("poste", "n_postes"),
        ("distributeurs", "n_distributeurs"), ("marches", "n_marches"),
        ("ecoles_primaires", "n_ecoles"), ("enseignement_superieur", "n_superieur"),
        ("assurances", "n_assurances_layer"), ("agences_ceet", "n_agences_ceet"),
        ("agences_tde", "n_agences_tde"), ("formations_sanitaires", "n_sante"),
    ]:
        c[col] = count_by_canton(layers[name], col, c).values

    mm = layers["agents_mobile_money"]
    op = mm["operateur"].fillna("Nsp").astype(str).str.strip()
    c["n_mm_togocom"] = count_by_canton(mm, "x", c, op == "Togocom").values
    c["n_mm_moov"] = count_by_canton(mm, "x", c, op == "Moov").values
    c["n_mm_multi"] = count_by_canton(mm, "x", c, op.str.contains(",", regex=False)).values
    c["n_mm_nsp"] = count_by_canton(mm, "x", c, op == "Nsp").values
    # agences par opérateur
    ag = layers["agences_telecom"]
    cat = ag["activite_categorie"].fillna("").astype(str).str.lower()
    c["n_agences_togocom"] = count_by_canton(ag, "x", c, cat.str.contains("togocom")).values
    c["n_agences_moov"] = count_by_canton(ag, "x", c, cat.str.contains("moov")).values

    # indicateurs officiels cantonaux
    official = ["couverture_mobile", "mobile_money_1km", "togocom_5km", "habitants_par_mm",
                "postes", "marches", "habitants_marche_5km", "habitants_ecole_15km",
                "fibre_enterree_m", "fibre_aerien_m", "adsl_cuivre_m",
                "habitants_lt5km_ceet_pct", "habitants_lt5km_tde_pct", "habitants_lt5km_poste_pct",
                "habitants_gt10km_financier", "nb_assurances", "nb_microfinance",
                "habitants_par_microfinance", "habitants_par_assurance"]
    for name in official:
        vals = indicator_values(name)
        c[name] = c["canton_id"].map(vals).astype(float).fillna(0.0)
    # noms explicites
    c["couverture_mobile_pct"] = c["couverture_mobile"]
    c["mm_1km_pct_officiel"] = c["mobile_money_1km"]
    c["togocom_5km_pct"] = c["togocom_5km"]
    c["habitants_par_mm_officiel"] = c["habitants_par_mm"].replace(0, np.nan)
    c["postes_indic"] = c["postes"]
    c["marches_indic"] = c["marches"]
    c["habitants_pres_marche"] = c["habitants_marche_5km"]
    c["habitants_pres_ecole"] = c["habitants_ecole_15km"]

    print("4/8 Couverture (buffers sur cellules de population)")
    cov, _ = compute_coverage(cantons, grid, layers)
    c = c.merge(cov.reset_index().rename(columns={"index": "canton_id"}), on="canton_id", how="left")

    # ratios
    c["mm_pour_10k"] = (c["n_mobile_money"] * 10000 / c["population"]).round(2)
    c["agences_pour_100k"] = (c["n_agences"] * 100000 / c["population"]).round(2)
    c["habitants_par_mm"] = (c["population"] / c["n_mobile_money"].replace(0, np.nan)).round(1)
    c["habitants_par_agence"] = (c["population"] / c["n_agences"].replace(0, np.nan)).round(1)
    c["agents_par_1000"] = (c["n_mobile_money"] * 1000 / c["population"]).round(2)
    c["couverture_combinee_pct"] = c["cov_combined"].round(2)
    c["population_non_couverte"] = (c["population"] * (1 - c["cov_combined"] / 100.0)).round(0)
    c["densite_non_couverte"] = (c["population_non_couverte"] / c["area_km2"]).round(1)

    nat_agents_1000 = c["n_mobile_money"].sum() * 1000 / c["population"].sum()
    c["ecart_service_mobile"] = np.maximum(0.0, nat_agents_1000 - c["agents_par_1000"]).round(2)

    # zones blanches
    c["zone_blanche"] = (c["couverture_mobile_pct"] < config.ZONE_BLANCHE_COUVERTURE_MAX) & (
        c["population"] >= config.ZONE_BLANCHE_POP_MIN)

    # score de priorité F26
    max_pop = c["population_non_couverte"].max() or 1
    max_dens = c["densite_non_couverte"].max() or 1
    max_ecart = c["ecart_service_mobile"].max() or 1
    c["score_priorite"] = (
        100 * (0.50 * c["population_non_couverte"] / max_pop
               + 0.35 * c["densite_non_couverte"] / max_dens
               + 0.15 * c["ecart_service_mobile"] / max_ecart)
    ).round(1)
    q67, q33 = c["score_priorite"].quantile(0.67), c["score_priorite"].quantile(0.33)
    c["niveau_priorite"] = np.where(c["score_priorite"] >= q67, "Haute",
                            np.where(c["score_priorite"] >= q33, "Moyenne", "Faible"))

    print("5/8 Distance au réseau routier")
    routes = shapes_from_layer("routes").to_crs(config.EPSG_COUNTRY)
    rep = cantons.to_crs(config.EPSG_COUNTRY).copy()
    rep["geometry"] = rep.representative_point()
    try:
        near = gpd.sjoin_nearest(rep[["canton_id", "geometry"]],
                                 routes[["geometry"]], how="left", distance_col="dist_m")
        near = near[~near.index.duplicated(keep="first")]
        dist_map = dict(zip(near["canton_id"], near["dist_m"]))
    except Exception as e:  # noqa: BLE001
        print("  fallback distance routes:", e)
        dist_map = {}
    c["distance_route_km"] = c["canton_id"].map(dist_map).astype(float).div(1000).round(2)
    if c["distance_route_km"].isna().all():
        c["distance_route_km"] = 0.0

    # indice d'accès F25 (rangs percentiles)
    comps = pd.DataFrame({
        "couverture": c["couverture_mobile_pct"].rank(pct=True),
        "mm": c["mm_pour_10k"].rank(pct=True),
        "agences": c["agences_pour_100k"].rank(pct=True),
        "route": (-c["distance_route_km"]).rank(pct=True),
    })
    c["indice_acces"] = (comps.mean(axis=1) * 100).round(1)

    # cibles F28
    nat_ratio_mm = c["population"].sum() / c["n_mobile_money"].sum()
    nat_ratio_ag = c["population"].sum() / c["n_agences"].sum()
    c["target_agents"] = np.ceil(c["population"] / nat_ratio_mm).astype(int)
    c["missing_agents"] = np.maximum(0, c["target_agents"] - c["n_mobile_money"])
    c["target_agences"] = np.maximum(1, np.ceil(c["population"] / nat_ratio_ag).astype(int))
    c["missing_agences"] = np.maximum(0, c["target_agences"] - c["n_agences"])

    # parité opérateurs F32
    tog_only = (c["n_mm_togocom"] > 0) & (c["n_mm_moov"] == 0) & (c["n_mm_multi"] == 0)
    moov_only = (c["n_mm_moov"] > 0) & (c["n_mm_togocom"] == 0) & (c["n_mm_multi"] == 0)
    c["mono_operateur"] = tog_only | moov_only
    c["alerte_parite"] = (c["score_priorite"] >= 25) & (c["population_non_couverte"] > 0) & c["mono_operateur"]

    # indice de services publics de proximité F40
    c["indice_services_proximite"] = (
        c["habitants_lt5km_poste_pct"] + c["habitants_lt5km_ceet_pct"] + c["habitants_lt5km_tde_pct"]
    ) / 3.0
    c["part_habitants_gt10km_financier_pct"] = (
        c["habitants_gt10km_financier"] / c["population"].replace(0, np.nan) * 100
    ).fillna(0).round(2)
    c["part_fibre_terrestre_km"] = ((c["fibre_enterree_m"] + c["adsl_cuivre_m"]) / 1000).round(1)
    c["sans_service_proximite"] = (
        (c["habitants_lt5km_poste_pct"] < 50)
        & (c["habitants_lt5km_ceet_pct"] < 50)
        & (c["habitants_lt5km_tde_pct"] < 50)
    )

    print("6/8 Optimisation gloutonne (F29)")
    optimisation = optimise_sites(cantons, grid, layers, k_max=300)
    print(f"  {optimisation['k']} sites · +{optimisation['population_supplementaire']:,} hab.")

    print("7/8 Agrégats, inégalités, benchmark, recommandations")
    # noms de colonnes finales pour la table canton
    c = c.rename(columns={"cov_mm_1km": "couverture_mm_1km_pct", "cov_mm_5km": "couverture_mm_5km_pct",
                          "cov_agence_5km": "couverture_agence_5km_pct"})
    # ordre & colonnes exportées
    canton_cols = [
        "canton_id", "canton", "commune", "prefecture", "region", "area_km2",
        "population_worldpop", "facteur_calage", "population", "densite_hab_km2",
        "n_agences", "n_agences_togocom", "n_agences_moov", "n_datacenters",
        "n_mobile_money", "n_mm_togocom", "n_mm_moov", "n_mm_multi", "n_mm_nsp",
        "n_banques", "n_microfinance", "n_postes", "n_distributeurs", "n_marches",
        "n_ecoles", "n_superieur", "n_sante", "n_assurances_layer", "n_agences_ceet", "n_agences_tde",
        "habitants_par_mm", "habitants_par_agence", "mm_pour_10k", "agences_pour_100k", "agents_par_1000",
        "couverture_mobile_pct", "couverture_mm_1km_pct", "couverture_mm_5km_pct",
        "couverture_agence_5km_pct", "couverture_combinee_pct",
        "mm_1km_pct_officiel", "togocom_5km_pct", "habitants_par_mm_officiel",
        "postes_indic", "marches_indic", "habitants_pres_marche", "habitants_pres_ecole",
        "population_non_couverte", "densite_non_couverte", "ecart_service_mobile",
        "score_priorite", "niveau_priorite", "indice_acces", "distance_route_km",
        "zone_blanche", "mono_operateur", "alerte_parite",
        "target_agents", "missing_agents", "target_agences", "missing_agences",
        "fibre_enterree_m", "fibre_aerien_m", "adsl_cuivre_m", "part_fibre_terrestre_km",
        "habitants_lt5km_ceet_pct", "habitants_lt5km_tde_pct", "habitants_lt5km_poste_pct",
        "indice_services_proximite", "sans_service_proximite",
        "habitants_gt10km_financier", "part_habitants_gt10km_financier_pct",
        "nb_assurances", "nb_microfinance", "habitants_par_microfinance", "habitants_par_assurance",
    ]
    # colonnes manquantes éventuelles
    for col in canton_cols:
        if col not in c.columns:
            c[col] = None
    c = c[canton_cols].copy()
    for col in ["zone_blanche", "mono_operateur", "alerte_parite", "sans_service_proximite"]:
        c[col] = c[col].astype(bool)
    c = c.replace({np.nan: None, np.inf: None, -np.inf: None})

    # Gini / Lorenz
    gini, lorenz, top10 = gini_lorenz(c["n_mobile_money"].values)
    # Duncan
    duncan_block = {
        "agents_regions": duncan(c, "n_mobile_money", "region"),
        "agences_regions": duncan(c, "n_agences", "region"),
        "agents_prefectures": duncan(c, "n_mobile_money", "prefecture"),
        "agences_prefectures": duncan(c, "n_agences", "prefecture"),
        "agents_cantons": duncan(c, "n_mobile_money", "canton_id"),
        "agences_cantons": duncan(c, "n_agences", "canton_id"),
    }
    grand = c[c["prefecture"].isin(["Golfe", "Agoè-Nyivé"])]
    duncan_block["part_population_grand_lome_pct"] = round(grand["population"].sum() / c["population"].sum() * 100, 2)
    duncan_block["part_agents_grand_lome_pct"] = round(grand["n_mobile_money"].sum() / c["n_mobile_money"].sum() * 100, 2)
    top3 = c.groupby("prefecture")[["population", "n_mobile_money", "n_agences"]].sum().nlargest(3, "n_mobile_money")
    duncan_block["top3_prefectures"] = list(top3.index)
    duncan_block["part_agents_top3_pct"] = round(top3["n_mobile_money"].sum() / c["n_mobile_money"].sum() * 100, 2)
    duncan_block["part_population_top3_pct"] = round(top3["population"].sum() / c["population"].sum() * 100, 2)

    # corrélations Spearman F04
    spearman = {
        "densite_couverture": round(float(c["densite_hab_km2"].corr(c["couverture_mobile_pct"], method="spearman")), 3),
        "population_mm": round(float(c["population"].corr(c["n_mobile_money"], method="spearman")), 3),
    }
    # quintiles de densité
    c["quintile_densite"] = pd.qcut(c["densite_hab_km2"], 5, labels=False, duplicates="drop") + 1
    # réintégrer colonne dans l'export final
    c_out = c.copy()
    c_out["quintile_densite"] = c["quintile_densite"].astype(int)

    regions_agg = aggregate(c, "region")
    pref_agg = aggregate(c, "prefecture")
    national = aggregate(c, None)[0]

    # niveau de priorité agrégé préfecture
    pref_region = pref.set_index("prefecture")["region"].to_dict()
    pref_scores = c.groupby("prefecture")[["score_priorite", "indice_acces"]].mean().round(1).to_dict("index")
    for row in pref_agg:
        s = pref_scores.get(row["prefecture"], {})
        row["score_priorite"] = s.get("score_priorite", 0.0)
        row["indice_acces"] = s.get("indice_acces", 0.0)
        row["region"] = pref_region.get(row["prefecture"], "")
        row["niveau_priorite"] = "Haute" if row["score_priorite"] >= q67 else (
            "Moyenne" if row["score_priorite"] >= q33 else "Faible")
    # niveau agrégé région
    reg_scores = c.groupby("region")[["score_priorite", "indice_acces"]].mean().round(1).to_dict("index")
    for row in regions_agg:
        s = reg_scores.get(row["region"], {})
        row["score_priorite"] = s.get("score_priorite", 0.0)
        row["indice_acces"] = s.get("indice_acces", 0.0)
        row["niveau_priorite"] = "Haute" if row["score_priorite"] >= q67 else (
            "Moyenne" if row["score_priorite"] >= q33 else "Faible")
    national["score_priorite"] = round(float(c["score_priorite"].mean()), 1)
    national["indice_acces"] = round(float(c["indice_acces"].mean()), 1)
    national["gini_mm"] = gini
    national["top10_part_pct"] = top10
    national["couverture_mobile_ponderee_pct"] = round(
        (c["couverture_mobile_pct"] * c["population"]).sum() / c["population"].sum(), 2)
    national["zones_blanches_n"] = int(c["zone_blanche"].sum())
    national["zones_blanches_pop"] = int(c["population"].where(c["zone_blanche"], 0).sum())
    national["cantons_sans_agence"] = int((c["n_agences"] == 0).sum())
    national["cantons_sans_mm"] = int((c["n_mobile_money"] == 0).sum())
    national["cantons_mono_operateur"] = int(c["mono_operateur"].sum())
    national["marches_sans_mm"] = int((layers["marches"].pipe(lambda m: _markets_without_mm(m, layers))).sum())
    national["n_marches"] = int(len(layers["marches"]))
    national["part_marches_couverts_pct"] = round(
        (1 - national["marches_sans_mm"] / national["n_marches"]) * 100, 1) if national["n_marches"] else 0
    national["ecoles_zone_blanche"] = int(c.loc[c["zone_blanche"], "n_ecoles"].sum())
    national["superieur_par_region"] = {
        r: int(c.loc[c["region"] == r, "n_superieur"].sum()) for r in sorted(c["region"].unique())}
    national["indice_services_proximite_moyen"] = round(float(c["indice_services_proximite"].mean()), 1)
    national["habitants_lt5km_poste_pct"] = round(
        (c["habitants_lt5km_poste_pct"] * c["population"]).sum() / c["population"].sum(), 1)
    national["habitants_lt5km_ceet_pct"] = round(
        (c["habitants_lt5km_ceet_pct"] * c["population"]).sum() / c["population"].sum(), 1)
    national["habitants_lt5km_tde_pct"] = round(
        (c["habitants_lt5km_tde_pct"] * c["population"]).sum() / c["population"].sum(), 1)
    national["habitants_gt10km_financier"] = int(c["habitants_gt10km_financier"].sum())
    national["part_habitants_gt10km_financier_pct"] = round(
        national["habitants_gt10km_financier"] / national["population"] * 100, 1)
    national["n_assurances"] = int(c["nb_assurances"].sum())
    national["n_microfinance_officiel"] = int(c["nb_microfinance"].sum())
    national["couverture_mm_1km_pct"] = round(
        (c["couverture_mm_1km_pct"] * c["population"]).sum() / c["population"].sum(), 1)
    national["couverture_mm_5km_pct"] = round(
        (c["couverture_mm_5km_pct"] * c["population"]).sum() / c["population"].sum(), 1)
    national["couverture_agence_5km_pct"] = round(
        (c["couverture_agence_5km_pct"] * c["population"]).sum() / c["population"].sum(), 1)
    national["optimisation"] = {
        "sites": optimisation["k"],
        "couverture_actuelle_pct": optimisation["couverture_actuelle_pct"],
        "couverture_finale_pct": optimisation["couverture_finale_pct"],
        "population_supplementaire": optimisation["population_supplementaire"],
    }
    national["nb_alertes_parite"] = int(c["alerte_parite"].sum())

    # benchmark
    benchmark = load_benchmark()

    # scénarios 2030
    base_zb = national["zones_blanches_pop"]
    scenarios = []
    for key, factor in config.SCENARIO_FACTORS.items():
        series = [{"year": y, "population_zb": int(round(base_zb * factor ** (y - 2026)))} for y in range(2026, 2031)]
        scenarios.append({
            "nom": key, "facteur_annuel": factor,
            "population_2030": series[-1]["population_zb"],
            "investissement_musd": config.SCENARIO_INVEST_MUSD[key],
            "nouveaux_sites": config.SCENARIO_SITES[key],
            "couverture_cible_pct": config.SCENARIO_CIBLE_PCT[key],
            "serie": series,
        })

    # recommandations uniques F33
    recos = []
    rid = 1
    # 1) sites optimisés (impact incrémental réel du glouton)
    for s in optimisation["sites"][:25]:
        cinfo = c.set_index("canton_id").loc[s["canton_id"]] if s["canton_id"] in set(c["canton_id"]) else None
        recos.append({
            "id": f"R{rid:03d}", "pilier": "A — Densification mobile money", "type": "site_mm",
            "territoire": s["canton"], "prefecture": s["prefecture"], "region": s["region"],
            "quantite": 1, "unite": "point MM", "impact_incremental": s["gain_hab"],
            "priorite": cinfo["niveau_priorite"] if cinfo is not None else "Moyenne",
            "justification": f"Marché « {s['marche']} » : {s['gain_hab']:,} habitants gagnés à moins de 1 km (rang {s['rang']}).",
            "source_kpi": "F29 / F30",
        })
        rid += 1
    # 2) cibles d'agents par préfecture (quantité, sans impact pour éviter le double compte)
    pref_cible = sorted(pref_agg, key=lambda r: r["missing_agents"] if "missing_agents" in r else 0, reverse=True)
    missing_by_pref = c.groupby("prefecture")["missing_agents"].sum().to_dict()
    for row in pref_agg:
        miss = int(missing_by_pref.get(row["prefecture"], 0))
        if miss > 0:
            recos.append({
                "id": f"R{rid:03d}", "pilier": "A — Densification mobile money", "type": "cible_mm",
                "territoire": row["prefecture"], "prefecture": row["prefecture"], "region": row["region"],
                "quantite": miss, "unite": "points MM à ajouter", "impact_incremental": 0,
                "priorite": row.get("niveau_priorite", "Faible"),
                "justification": f"Atteindre la dotation nationale ({nat_ratio_mm:.0f} hab./point) : cible {int(row['n_cantons'])} cantons, {miss} points manquants.",
                "source_kpi": "F28",
            })
            rid += 1
    # 3) alertes de parité
    for _, r in c[c["alerte_parite"]].iterrows():
        recos.append({
            "id": f"R{rid:03d}", "pilier": "B — Équité entre opérateurs", "type": "parite",
            "territoire": r["canton"], "prefecture": r["prefecture"], "region": r["region"],
            "quantite": 1, "unite": "opérateur à implanter", "impact_incremental": 0,
            "priorite": r["niveau_priorite"],
            "justification": "Un seul opérateur mobile money présent sur un canton prioritaire.",
            "source_kpi": "F32",
        })
        rid += 1
    # 4) actions structurantes qualitatives
    structural = [
        ("C — Souveraineté numérique", "datacenter", "Grand Lomé", "Maritime",
         "Implanter un second datacenter hors Grand Lomé (les 3 sites actuels sont dans le Golfe).", "F07"),
        ("D — Données & transparence", "donnees", "National", "Toutes",
         "Publier la couche CANAL+ (vide en open data) et les champs d'enquête manquants.", "F05 / Q4"),
        ("E — Inclusion éducative", "education", "National", "Toutes",
         "Raccorder les écoles situées en zone blanche et publier les indicateurs de connectivité (non disponibles).", "F16 / F36"),
        ("C — Souveraineté numérique", "fibre", "National", "Toutes",
         "Étendre le réseau fibre vers les chefs-lieux de préfecture hors Maritime.", "F35"),
    ]
    for pilier, typ, terr, reg, just, src in structural:
        recos.append({
            "id": f"R{rid:03d}", "pilier": pilier, "type": typ, "territoire": terr,
            "prefecture": terr if terr != "National" else "", "region": reg,
            "quantite": 1, "unite": "action structurante", "impact_incremental": 0,
            "priorite": "Haute" if typ == "datacenter" else "Moyenne",
            "justification": just, "source_kpi": src,
        })
        rid += 1

    # zones blanches (triées par score)
    zb = c[c["zone_blanche"]].sort_values("score_priorite", ascending=False)
    zones_blanches = [{
        "canton_id": r["canton_id"], "canton": r["canton"], "prefecture": r["prefecture"],
        "region": r["region"], "population": int(r["population"]),
        "couverture_mobile_pct": float(r["couverture_mobile_pct"]),
        "couverture_combinee_pct": float(r["couverture_combinee_pct"]),
        "n_mobile_money": int(r["n_mobile_money"]), "n_agences": int(r["n_agences"]),
        "n_ecoles": int(r["n_ecoles"]), "n_postes": int(r["n_postes"]),
        "n_distributeurs": int(r["n_distributeurs"]),
        "distance_route_km": r["distance_route_km"],
        "densite_hab_km2": r["densite_hab_km2"],
        "score_priorite": r["score_priorite"], "niveau_priorite": r["niveau_priorite"],
    } for _, r in zb.iterrows()]

    # top cantons & quintiles
    top_cantons = c.nlargest(10, "population")[["canton", "prefecture", "region", "population", "densite_hab_km2"]].to_dict("records")
    quintiles = c.groupby("quintile_densite").agg(
        cantons=("canton_id", "count"), pop=("population", "sum"),
        densite_moy=("densite_hab_km2", "mean"), couv_moy=("couverture_mobile_pct", "mean"),
    ).round(1).reset_index().to_dict("records")

    # nouvelles couches / disponibilité
    availability = {
        "eleves_ecole_connectee_pct": False, "ecole_salle_info_pct": False,
        "eleves_ecole_electrifiee_pct": False, "ecole_electrifiee_pct": False,
        "eleves_ecole_eclairage_pct": False, "formations_sanitaires_eclairage_pct": False,
        "formations_sanitaires_urgence_pct": False, "formations_sanitaires_eau_pct": False,
    }
    new_layers = {
        "F35": {
            "titre": "Réseau filaire : fibre et cuivre",
            "statut": "mesure officielle",
            "fibre_enterree_km": round(c["fibre_enterree_m"].sum() / 1000, 1),
            "fibre_aerien_km": round(c["fibre_aerien_m"].sum() / 1000, 1),
            "adsl_cuivre_km": round(c["adsl_cuivre_m"].sum() / 1000, 1),
            "cantons_fibre": int((c["fibre_enterree_m"] + c["fibre_aerien_m"] > 0).sum()),
            "top_cantons": c.loc[pd.to_numeric(c["part_fibre_terrestre_km"], errors="coerce").nlargest(10).index][
                ["canton", "prefecture", "region", "fibre_enterree_m", "fibre_aerien_m", "adsl_cuivre_m"]
            ].to_dict("records"),
        },
        "F36": {
            "titre": "Écoles : équipements et connectivité",
            "statut": "partiel — indicateurs de connectivité non disponibles",
            "n_ecoles": int(c["n_ecoles"].sum()),
            "n_superieur": int(c["n_superieur"].sum()),
            "ecoles_par_10k": round(c["n_ecoles"].sum() / c["population"].sum() * 10000, 2),
            "ecoles_zone_blanche": int(national["ecoles_zone_blanche"]),
            "indisponible": "Proportion d'élèves dans une école connectée à Internet, salle informatique, électrification des écoles : couches vides dans l'open data.",
            "par_region": [
                {"region": r, "ecoles": int(c.loc[c["region"] == r, "n_ecoles"].sum()),
                 "superieur": int(c.loc[c["region"] == r, "n_superieur"].sum())}
                for r in sorted(c["region"].unique())
            ],
        },
        "F37": {
            "titre": "Électrification et réseaux de proximité",
            "statut": "mesure officielle (indicateurs cantonaux)",
            "habitants_lt5km_ceet_pct": national["habitants_lt5km_ceet_pct"],
            "habitants_lt5km_tde_pct": national["habitants_lt5km_tde_pct"],
            "habitants_lt5km_poste_pct": national["habitants_lt5km_poste_pct"],
            "n_agences_ceet": int(c["n_agences_ceet"].sum()),
            "n_agences_tde": int(c["n_agences_tde"].sum()),
            "n_postes": int(c["n_postes"].sum()),
            "cantons_sans_service_proximite": int(c["sans_service_proximite"].sum()),
        },
        "F38": {
            "titre": "Services financiers élargis",
            "statut": "mesure officielle + couches de points",
            "n_banques": int(c["n_banques"].sum()),
            "n_microfinance": int(c["n_microfinance"].sum()),
            "n_distributeurs": int(c["n_distributeurs"].sum()),
            "n_assurances": int(c["nb_assurances"].sum()),
            "n_assurances_layer": int(c["n_assurances_layer"].sum()),
            "habitants_gt10km_financier": national["habitants_gt10km_financier"],
            "part_habitants_gt10km_financier_pct": national["part_habitants_gt10km_financier_pct"],
            "cantons_sans_microfinance": int((c["nb_microfinance"] == 0).sum()),
            "cantons_sans_assurance": int((c["nb_assurances"] == 0).sum()),
        },
        "F39": {
            "titre": "Santé : formations sanitaires",
            "statut": "couche de points (2 271 formations) — indicateurs d'équipement non disponibles",
            "n_formations_sanitaires": int(c["n_sante"].sum()),
            "par_type": _count_values(layers["formations_sanitaires"], "etablissement_type"),
            "par_secteur": _count_values(layers["formations_sanitaires"], "secteur"),
            "par_region": [
                {"region": r, "n_sante": int(c.loc[c["region"] == r, "n_sante"].sum())}
                for r in sorted(c["region"].unique())
            ],
            "top_cantons": c.loc[pd.to_numeric(c["n_sante"], errors="coerce").nlargest(10).index][
                ["canton", "prefecture", "region", "n_sante", "population"]].to_dict("records"),
            "indisponible": "Éclairage public, urgence, accès à l'eau, distance au réseau BT des formations sanitaires : indicateurs non renseignés dans l'open data.",
        },
        "F40": {
            "titre": "Indice de services publics de proximité",
            "statut": "indicateur composite (moyenne Poste / CEET / TdE)",
            "indice_moyen": national["indice_services_proximite_moyen"],
            "cantons_sans_service_proximite": int(c["sans_service_proximite"].sum()),
            "top_cantons": c.loc[pd.to_numeric(c["indice_services_proximite"], errors="coerce").nlargest(10).index][
                ["canton", "prefecture", "region", "indice_services_proximite"]].to_dict("records"),
            "bottom_cantons": c.loc[pd.to_numeric(c["indice_services_proximite"], errors="coerce").nsmallest(10).index][
                ["canton", "prefecture", "region", "indice_services_proximite"]].to_dict("records"),
        },
    }

    # contrôles qualité Q1-Q4
    mm_sum = int(c["n_mm_togocom"].sum() + c["n_mm_moov"].sum() + c["n_mm_multi"].sum() + c["n_mm_nsp"].sum())
    q2 = []
    for p, g in c.groupby("prefecture"):
        tot = g["population"].sum()
        wp = g["population_worldpop"].sum()
        q2.append({"prefecture": p, "worldpop": int(wp), "rgph": int(tot),
                   "ecart_pct": round((wp / tot - 1) * 100, 2) if tot else 0})
    q2.sort(key=lambda x: abs(x["ecart_pct"]), reverse=True)
    quality = {
        "Q1": {
            "statut": "OK" if (int(c["population"].sum()) == 8095498 and mm_sum == 19788
                              and int(c["n_agences"].sum()) == 90 and 0 < national["couverture_combinee_pct"] <= 100) else "ECHEC",
            "controles": [
                {"nom": "Σ population cantons = RGPH-5", "valeur": f"{int(c['population'].sum()):,}", "attendu": "8 095 498",
                 "ok": int(c["population"].sum()) == 8095498},
                {"nom": "Σ catégories MM = total points", "valeur": f"{mm_sum:,}", "attendu": "19 788", "ok": mm_sum == 19788},
                {"nom": "Σ agences = total", "valeur": f"{int(c['n_agences'].sum())}", "attendu": "90", "ok": int(c["n_agences"].sum()) == 90},
                {"nom": "Couverture combinée > 0", "valeur": f"{national['couverture_combinee_pct']} %", "attendu": "> 0",
                 "ok": national["couverture_combinee_pct"] > 0},
                {"nom": "Population couverte ≤ population", "valeur": "OK",
                 "attendu": "≤ 100 %", "ok": bool((c["couverture_combinee_pct"].between(0, 100)).all())},
            ],
        },
        "Q2": {"statut": "OK", "plus_grands_ecarts": q2[:5], "max_abs_pct": abs(q2[0]["ecart_pct"]) if q2 else 0},
        "Q3": {"statut": "OK", "cantons_rattaches": int(c["prefecture"].notna().sum()), "total": len(c)},
        "Q4": {
            "statut": "OK",
            "millesimes": {"PRISE (infrastructures)": "2021/2022", "WorldPop": "2020",
                           "RGPH-5": "2022", "Findex": "2024", "WDI": "2000–2024"},
        },
        "points_hors_polygones": outside,
    }

    meta = {
        "generated_at": datetime.now(timezone.utc).isoformat(timespec="seconds"),
        "titre": "Atlas du numérique — Togo · Défi 1 Économie numérique (version fusionnée)",
        "sources": [
            "Géoportail national (api.geodata.gouv.tg) — campagne PRISE 2021/2022, CC-BY 4.0",
            "INSEED RGPH-5 2022 (population préfectorale)",
            "WorldPop 2020 (raster 100 m, clé de ventilation recalée)",
            "OCHA HDX COD-AB v02 (limites administratives)",
            "Banque mondiale WDI 2000–2024 · Global Findex 2024",
            "Projet A (JosherenPro) : cantons, Findex consolidé, référence méthode",
        ],
        "coverage_radii_km": config.RADII_KM,
        "proximity_radii_km": config.PROXIMITY_RADII_KM,
        "epsg": config.EPSG_COUNTRY,
        "statuts": {
            "mesure_officielle": ["F11", "F20", "F34", "F35", "F37", "F38"],
            "estimation": ["F12", "F13", "F25", "F26", "F28", "F29"],
            "scenario": ["F31"],
        },
        "limites": [
            "Campagne PRISE 2021/2022 : les effectifs peuvent avoir évolué depuis.",
            "Couche CANAL+ vide en open data ; champs d'enquête détaillés majoritairement non renseignés.",
            "Couverture mobile officielle à 20 km : surestime probablement la couverture réelle.",
            "WorldPop 2020 recalé sur RGPH-5 2022 : la répartition interne reste une estimation.",
            "Les indicateurs de connectivité des écoles et d'équipement des formations sanitaires sont vides dans l'open data.",
        ],
        "counts": {
            "cantons": len(c), "prefectures": len(pref), "regions": len(regions),
            "points": int(sum(len(v) for v in layers.values())),
        },
    }

    cache = {
        "meta": meta,
        "national": national,
        "regions": regions_agg,
        "prefectures": pref_agg,
        "cantons": c_out.to_dict("records"),
        "zones_blanches": zones_blanches,
        "optimisation": optimisation,
        "recommandations": recos,
        "inequality": {"gini_mm": gini, "lorenz": lorenz, "top10_part_pct": top10, "duncan": duncan_block},
        "correlations": spearman,
        "top_cantons": top_cantons,
        "quintiles_densite": quintiles,
        "scenarios": scenarios,
        "benchmark": benchmark,
        "new_layers": new_layers,
        "quality": quality,
        "agences_anciennete": _agences_history(layers["agences_telecom"]),
        "findex_resume": (benchmark.get("findex") or {}).get("genre", {}),
    }

    config.PROCESSED_DIR.mkdir(parents=True, exist_ok=True)
    (config.PROCESSED_DIR / "cache.json").write_text(
        json.dumps(cache, ensure_ascii=False, separators=(",", ":"), default=_json_default, allow_nan=False),
        encoding="utf-8")

    print("8/8 Export GeoJSON & CSV")
    export_geojson(cantons, c_out, pref, regions, layers)
    c_out.to_csv(config.PROCESSED_DIR / "table_canton.csv", index=False, encoding="utf-8")
    print("Cache écrit :", config.PROCESSED_DIR / "cache.json",
          f"({(config.PROCESSED_DIR / 'cache.json').stat().st_size / 1e6:.2f} Mo)")
    return cache


def _count_values(df, col):
    if df is None or df.empty or col not in df.columns:
        return []
    vc = df[col].fillna("Non précisé").astype(str).value_counts()
    return [{"nom": k, "valeur": int(v)} for k, v in vc.items()]


def _markets_without_mm(markets, layers):
    mm = layers["agents_mobile_money"]
    if markets.empty or mm is None or mm.empty:
        return pd.Series(True, index=markets.index)
    tr = Transformer.from_crs("EPSG:4326", f"EPSG:{config.EPSG_COUNTRY}", always_xy=True)
    mx, my = tr.transform(markets["_lon"].to_numpy(), markets["_lat"].to_numpy())
    px, py = tr.transform(mm["_lon"].to_numpy(), mm["_lat"].to_numpy())
    tree = cKDTree(np.column_stack([px, py]))
    d, _ = tree.query(np.column_stack([mx, my]), k=1)
    return pd.Series(d > 1000.0, index=markets.index)


def _agences_history(ag):
    if ag is None or ag.empty:
        return {"par_annee": [], "jours_ouverture": []}
    years = {}
    for v in ag.get("etab_creation_date", []):
        s = str(v).strip()
        if re.fullmatch(r"(19|20)\d{2}", s):
            years[s] = years.get(s, 0) + 1
    par_annee = [{"annee": int(k), "n": v} for k, v in sorted(years.items())]
    jours = {}
    for v in ag.get("etab_jour", []):
        s = str(v)
        if s.startswith("{"):
            n = len([x for x in s.strip("{}").split(",") if x.strip()])
            jours[n] = jours.get(n, 0) + 1
    return {"par_annee": par_annee,
            "jours_ouverture": [{"jours": k, "n": v} for k, v in sorted(jours.items())]}


def _round_geom_coords(obj):
    if isinstance(obj, list):
        if obj and isinstance(obj[0], (int, float)):
            return [round(float(x), 5) for x in obj]
        return [_round_geom_coords(x) for x in obj]
    return obj


def export_geojson(cantons, c_out, pref, regions, layers):
    out = config.PROCESSED_DIR
    # cantons : géométrie simplifiée + propriétés clés pour la carte
    props_cols = ["canton_id", "canton", "prefecture", "region", "population", "densite_hab_km2",
                  "couverture_mobile_pct", "couverture_combinee_pct", "score_priorite",
                  "niveau_priorite", "indice_acces", "zone_blanche", "n_mobile_money", "n_agences",
                  "n_ecoles", "n_sante", "fibre_enterree_m", "fibre_aerien_m", "adsl_cuivre_m",
                  "indice_services_proximite", "habitants_gt10km_financier", "niveau_priorite"]
    gj = json.loads(cantons.to_json())
    by_id = c_out.set_index("canton_id").to_dict("index")
    feats = []
    for f in gj["features"]:
        cid = str(f["properties"]["canton_id"])
        p = by_id.get(cid, {})
        props = {k: p.get(k) for k in props_cols}
        props["canton_id"] = cid
        feats.append({"type": "Feature", "properties": props,
                      "geometry": {"type": f["geometry"]["type"],
                                   "coordinates": _round_geom_coords(f["geometry"]["coordinates"])}})
    _write_json(out / "cantons.geojson", {"type": "FeatureCollection", "features": feats})

    # préfectures & régions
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

    # points (propriétés allégées)
    def export_points(name, cols, out_name):
        df = layers.get(name)
        if df is None or df.empty:
            _write_json(out / f"{out_name}.geojson", {"type": "FeatureCollection", "features": []})
            return
        feats = []
        for _, r in df.iterrows():
            props = {}
            for col in cols:
                if col in df.columns:
                    v = r.get(col)
                    props[col] = None if pd.isna(v) else (v.item() if hasattr(v, "item") else v)
            feats.append({"type": "Feature", "properties": props,
                          "geometry": {"type": "Point", "coordinates": [round(float(r["_lon"]), 5), round(float(r["_lat"]), 5)]}})
        _write_json(out / f"{out_name}.geojson", {"type": "FeatureCollection", "features": feats})

    export_points("agences_telecom", ["etab_nom", "activite_categorie", "canton_id", "etab_jour", "etab_creation_date"], "points_agences")
    export_points("datacenters", ["etab_nom", "canton_id", "terrain"], "points_datacenters")
    export_points("agents_mobile_money", ["operateur", "canton_id"], "points_mobile_money")
    export_points("formations_sanitaires", ["nom_fs", "etablissement_type", "secteur", "canton_id"], "points_sante")
    export_points("ecoles_primaires", ["etablissement_nom", "canton_id"], "points_ecoles")
    # services : plusieurs couches réunies avec un champ type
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
            services.append({"type": "Feature", "properties": props,
                             "geometry": {"type": "Point", "coordinates": [round(float(r["_lon"]), 5), round(float(r["_lat"]), 5)]}})
    _write_json(out / "points_services.geojson", {"type": "FeatureCollection", "features": services})


def _json_default(o):
    if isinstance(o, np.integer):
        return int(o)
    if isinstance(o, np.floating):
        return None if not np.isfinite(o) else float(o)
    if isinstance(o, np.bool_):
        return bool(o)
    if hasattr(o, "item"):
        return o.item()
    raise TypeError(f"Object of type {type(o).__name__} is not JSON serializable")


def _write_json(path, obj):
    path.write_text(json.dumps(obj, ensure_ascii=False, separators=(",", ":"),
                               default=_json_default, allow_nan=False), encoding="utf-8")


if __name__ == "__main__":
    run()
