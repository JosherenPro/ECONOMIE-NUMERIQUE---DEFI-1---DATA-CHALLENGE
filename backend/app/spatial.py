"""Calculs spatiaux : buffers de couverture, marchés hors MM et optimisation gloutonne (F29)."""
from __future__ import annotations

import numpy as np
import pandas as pd
from pyproj import Transformer
from scipy.spatial import cKDTree

from app import config
from app.geo import safe_round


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


def optimise_sites(cantons, grid, layers, k_max=300):
    px, py = grid["px"], grid["py"]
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
    inv = {}
    for mi, cells in enumerate(cell_lists):
        for c in cells:
            inv.setdefault(c, []).append(mi)
    weights = np.where(covered, 0.0, pop)
    gains = np.array([weights[cells].sum() for cells in cell_lists])

    chosen = []
    used = np.zeros(len(kx), dtype=bool)
    base_uncovered = float(weights.sum())
    for _ in range(min(k_max, len(kx))):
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
