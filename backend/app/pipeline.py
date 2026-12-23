"""Pipeline fusionné — Défi 1 « Économie numérique au Togo ».

Produit un cache unique (processed/cache.json), les GeoJSON de carte et un
export CSV de la table canton. Toutes les valeurs sont recalculées à partir de
backend/data/raw (téléchargé par scripts/download_data.py) et de
backend/data/reference (suivi par git).

Les étapes sont découpées en modules thématiques :
- app.geo       : géographies, population WorldPop/RGPH-5, rattachement des points
- app.spatial   : buffers de couverture, optimisation gloutonne F29, marchés sans MM
- app.analytics : Gini/Lorenz, Duncan, benchmark WDI/Findex, agrégations & comptages
- app.export    : sérialisation JSON et export GeoJSON
"""
from __future__ import annotations

import json
import math
from datetime import datetime, timezone

import geopandas as gpd
import numpy as np
import pandas as pd

from app import config
from app.analytics import (
    _agences_history,
    _canonical_key,
    _count_values,
    _normalize_label,
    aggregate,
    cible_agences,
    duncan,
    gini_lorenz,
    load_benchmark,
    niveaux,
    score_priorite,
    solidite_score,
)
from app.export import _json_default, _round_geom_coords, _write_json, export_geojson
from app.geo import (
    akey,
    attach_canton,
    compute_population,
    count_by_canton,
    features_to_gdf,
    indicator_values,
    load_all_points,
    load_geographies,
    points_from_layer,
    read_geojson,
    safe_round,
    shapes_from_layer,
)
from app.spatial import _markets_without_mm, compute_coverage, optimise_sites


def milliers(n):
    """Entier avec l'espace insécable comme séparateur de milliers (usage français)."""
    return f"{n:,}".replace(",", "\u00a0")


def limite_couverture_nulle(cantons):
    nuls = cantons["couverture_mobile_pct"] == 0
    return (
        f"À l'inverse, {int(nuls.sum())} cantons sont à 0 % de couverture alors que "
        f"{int((nuls & (cantons['n_mobile_money'] > 0)).sum())} d'entre eux ont des points mobile money, "
        f"et {int((nuls & cantons['zone_blanche']).sum())} des {int(cantons['zone_blanche'].sum())} zones blanches "
        "sont dans ce cas : ces 0 sont peut-être des valeurs non renseignées."
    )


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
    # ratio sans dénominateur (aucune microfinance, aucune assurance) : case vide, pas 0
    for col in ["habitants_par_microfinance", "habitants_par_assurance"]:
        c[col] = c[col].replace(0, np.nan)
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
    c["zone_blanche_a_verifier"] = c["zone_blanche"] & (c["couverture_mobile_pct"] == 0)
    c["petit_canton_peu_couvert"] = (c["couverture_mobile_pct"] < config.ZONE_BLANCHE_COUVERTURE_MAX) & (
        c["population"] < config.ZONE_BLANCHE_POP_MIN)
    c["population_sans_reseau"] = (c["population"] * (1 - c["couverture_mobile_pct"] / 100)).round(0).astype(int)

    # score de priorité F26
    poids = {cle: p for cle, (_, _, p) in config.SCORE_TERMES.items()}
    c["score_priorite"] = score_priorite(c, poids).sum(axis=1).round(1)
    c["niveau_priorite"] = niveaux(c["score_priorite"])
    solidite = solidite_score(c)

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

    # cibles F28 (points mobile money ; les agences se calculent par préfecture)
    nat_ratio_mm = c["population"].sum() / c["n_mobile_money"].sum()
    c["target_agents"] = np.ceil(c["population"] / nat_ratio_mm).astype(int)
    c["missing_agents"] = np.maximum(0, c["target_agents"] - c["n_mobile_money"])

    # parité opérateurs F32
    tog_only = (c["n_mm_togocom"] > 0) & (c["n_mm_moov"] == 0) & (c["n_mm_multi"] == 0)
    moov_only = (c["n_mm_moov"] > 0) & (c["n_mm_togocom"] == 0) & (c["n_mm_multi"] == 0)
    c["mono_operateur"] = tog_only | moov_only
    c["alerte_parite"] = (c["score_priorite"] >= 25) & (c["population_non_couverte"] > 0) & c["mono_operateur"]

    # indice de services publics de proximité F40
    c["indice_services_proximite"] = (
        c["habitants_lt5km_poste_pct"] + c["habitants_lt5km_ceet_pct"] + c["habitants_lt5km_tde_pct"]
    ) / 3.0
    # F38 : l'effectif officiel n'est pas recalé sur le RGPH-5, sa part se prend donc sur WorldPop non recalé
    part_brute = (c["habitants_gt10km_financier"] / c["population_worldpop"].replace(0, np.nan) * 100).fillna(0)
    c["gt10km_financier_plafonne"] = part_brute > 100
    c["part_habitants_gt10km_financier_pct"] = part_brute.clip(upper=100).round(2)
    c["habitants_gt10km_financier_cale"] = (
        c["part_habitants_gt10km_financier_pct"] / 100 * c["population"]).round(0).astype(int)
    c["part_fibre_terrestre_km"] = ((c["fibre_enterree_m"] + c["fibre_aerien_m"] + c["adsl_cuivre_m"]) / 1000).round(1)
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
        "population_sans_reseau", "population_non_couverte", "densite_non_couverte", "ecart_service_mobile",
        "score_priorite", "niveau_priorite", "indice_acces", "distance_route_km",
        "zone_blanche", "zone_blanche_a_verifier", "petit_canton_peu_couvert", "mono_operateur", "alerte_parite",
        "target_agents", "missing_agents",
        "fibre_enterree_m", "fibre_aerien_m", "adsl_cuivre_m", "part_fibre_terrestre_km",
        "habitants_lt5km_ceet_pct", "habitants_lt5km_tde_pct", "habitants_lt5km_poste_pct",
        "indice_services_proximite", "sans_service_proximite",
        "habitants_gt10km_financier", "part_habitants_gt10km_financier_pct",
        "gt10km_financier_plafonne", "habitants_gt10km_financier_cale",
        "nb_assurances", "nb_microfinance", "habitants_par_microfinance", "habitants_par_assurance",
    ]
    # colonnes manquantes éventuelles
    for col in canton_cols:
        if col not in c.columns:
            c[col] = None
    c = c[canton_cols].copy()
    for col in ["zone_blanche", "zone_blanche_a_verifier", "petit_canton_peu_couvert", "mono_operateur",
                "alerte_parite", "sans_service_proximite", "gt10km_financier_plafonne"]:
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

    # F28 agences : cible par préfecture, pas par canton
    cible_agences(pref_agg, national)

    # niveau de priorité agrégé préfecture
    pref_region = pref.set_index("prefecture")["region"].to_dict()
    pref_scores = c.groupby("prefecture")[["score_priorite", "indice_acces"]].agg(lambda s: round(float(s.mean()), 1)).to_dict("index")
    for row in pref_agg:
        s = pref_scores.get(row["prefecture"], {})
        row["score_priorite"] = s.get("score_priorite", 0.0)
        row["indice_acces"] = s.get("indice_acces", 0.0)
        row["region"] = pref_region.get(row["prefecture"], "")
    for row, niveau in zip(pref_agg, niveaux(pd.Series([r["score_priorite"] for r in pref_agg]))):
        row["niveau_priorite"] = str(niveau)
    # score agrégé région, sans niveau : cinq moyennes trop proches pour être classées
    reg_scores = c.groupby("region")[["score_priorite", "indice_acces"]].agg(lambda s: round(float(s.mean()), 1)).to_dict("index")
    for row in regions_agg:
        s = reg_scores.get(row["region"], {})
        row["score_priorite"] = s.get("score_priorite", 0.0)
        row["indice_acces"] = s.get("indice_acces", 0.0)
        row["niveau_priorite"] = None
    national["score_priorite"] = round(float(c["score_priorite"].mean()), 1)
    national["indice_acces"] = round(float(c["indice_acces"].mean()), 1)
    national["gini_mm"] = gini
    national["top10_part_pct"] = top10
    national["couverture_mobile_ponderee_pct"] = round(
        (c["couverture_mobile_pct"] * c["population"]).sum() / c["population"].sum(), 2)
    national["zones_blanches_n"] = int(c["zone_blanche"].sum())
    national["zones_blanches_pop"] = int(c["population"].where(c["zone_blanche"], 0).sum())
    for nom, col in [("zones_blanches_a_verifier", "zone_blanche_a_verifier"),
                     ("petits_cantons_peu_couverts", "petit_canton_peu_couvert")]:
        national[f"{nom}_n"] = int(c[col].sum())
        national[f"{nom}_pop"] = int(c.loc[c[col], "population"].sum())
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
    national["cantons_sans_service_proximite"] = int(c["sans_service_proximite"].sum())
    national["habitants_lt5km_poste_pct"] = round(
        (c["habitants_lt5km_poste_pct"] * c["population"]).sum() / c["population"].sum(), 1)
    national["habitants_lt5km_ceet_pct"] = round(
        (c["habitants_lt5km_ceet_pct"] * c["population"]).sum() / c["population"].sum(), 1)
    national["habitants_lt5km_tde_pct"] = round(
        (c["habitants_lt5km_tde_pct"] * c["population"]).sum() / c["population"].sum(), 1)
    national["habitants_gt10km_financier"] = int(c["habitants_gt10km_financier_cale"].sum())
    national["cantons_gt10km_plafonnes_n"] = int(c["gt10km_financier_plafonne"].sum())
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
    # 0) zones blanches : le sujet du défi, donc en premier
    for _, r in c[c["zone_blanche"]].sort_values("population_sans_reseau", ascending=False).iterrows():
        if r["zone_blanche_a_verifier"]:
            just = ("Couverture officielle de 0 %, peut-être une valeur non renseignée : vérifier d'abord sur le "
                    "terrain, puis couvrir le canton si l'absence de réseau est confirmée.")
        else:
            couv = f"{r['couverture_mobile_pct']:.1f}".replace(".", ",")
            just = (f"Couverture mobile de {couv} % : couvrir les {milliers(int(r['population_sans_reseau']))} "
                    "habitants encore sans réseau.")
        recos.append({
            "id": f"R{rid:03d}", "pilier": "F — Couverture du réseau mobile", "type": "zone_blanche",
            "territoire": r["canton"], "prefecture": r["prefecture"], "region": r["region"],
            "quantite": int(r["population_sans_reseau"]), "unite": "habitants à couvrir", "impact_incremental": 0,
            "priorite": r["niveau_priorite"], "justification": just, "source_kpi": "F11 / F14",
        })
        rid += 1
    # 1) sites optimisés (impact incrémental réel du glouton)
    for s in optimisation["sites"][:25]:
        cinfo = c.set_index("canton_id").loc[s["canton_id"]] if s["canton_id"] in set(c["canton_id"]) else None
        recos.append({
            "id": f"R{rid:03d}", "pilier": "A — Densification mobile money", "type": "site_mm",
            "territoire": s["canton"], "prefecture": s["prefecture"], "region": s["region"],
            "quantite": 1, "unite": "point MM", "impact_incremental": s["gain_hab"],
            "priorite": cinfo["niveau_priorite"] if cinfo is not None else "Moyenne",
            "justification": f"Marché « {s['marche']} » : {milliers(s['gain_hab'])} habitants gagnés à moins de 1 km (rang {s['rang']}).",
            "source_kpi": "F29 / F30",
        })
        rid += 1
    # 2) cibles d'agents par préfecture (quantité, sans impact pour éviter le double compte)
    manques = c[c["missing_agents"] > 0].groupby("prefecture")["missing_agents"].agg(["sum", "count"])
    for row in pref_agg:
        miss, n_cantons = map(int, manques.loc[row["prefecture"]]) if row["prefecture"] in manques.index else (0, 0)
        if miss > 0:
            recos.append({
                "id": f"R{rid:03d}", "pilier": "A — Densification mobile money", "type": "cible_mm",
                "territoire": row["prefecture"], "prefecture": row["prefecture"], "region": row["region"],
                "quantite": miss, "unite": "points MM à ajouter", "impact_incremental": 0,
                "priorite": row.get("niveau_priorite", "Faible"),
                "justification": f"Atteindre la dotation nationale ({nat_ratio_mm:.0f} hab./point) : il manque {milliers(miss)} points, répartis sur {n_cantons} canton{'s' if n_cantons > 1 else ''}.",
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
    findex = benchmark["findex"]["genre"]
    pct = lambda v: f"{v:.1f}".replace(".", ",")  # noqa: E731
    structural = [
        ("C — Souveraineté numérique", "datacenter", "Hors Grand Lomé", "Toutes",
         f"Étudier l'implantation d'un {national['n_datacenters'] + 1}e datacenter hors du Grand Lomé : les "
         f"{national['n_datacenters']} centres existants sont tous dans la préfecture du Golfe. "
         "Le site reste à choisir par une étude.", "F07"),
        ("G — Égalité femmes-hommes", "genre", "National", "Toutes",
         f"Aider les femmes à ouvrir et utiliser un compte mobile money : {pct(findex['compte_mobile_femmes'])} % "
         f"en ont un, contre {pct(findex['compte_mobile_hommes'])} % des hommes "
         f"({pct(findex['ecart_mobile'])} points d'écart).", "Findex 2024"),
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
            "prefecture": "", "region": reg,
            "quantite": 1, "unite": "action structurante", "impact_incremental": 0,
            "priorite": "Haute" if typ in ("datacenter", "genre") else "Moyenne",
            "justification": just, "source_kpi": src,
        })
        rid += 1
    suivi = {
        "zone_blanche": "Part des habitants du canton couverts par le réseau mobile (%)",
        "site_mm": "Point mobile money ouvert et actif à moins de 1 km du marché (oui / non)",
        "cible_mm": "Nombre de points mobile money encore manquants dans la préfecture",
        "parite": "Nombre d'opérateurs mobile money présents dans le canton",
        "datacenter": "Nombre de datacenters en service hors du Grand Lomé",
        "donnees": "Nombre de couches et d'indicateurs encore vides dans l'open data",
        "education": "Part des écoles des zones blanches raccordées à Internet (%)",
        "fibre": "Nombre de chefs-lieux de préfecture hors Maritime reliés à la fibre",
        "genre": "Écart entre hommes et femmes ayant un compte mobile money (points)",
    }
    for r in recos:
        r["indicateur_suivi"] = suivi[r["type"]]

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
        "population_sans_reseau": int(r["population_sans_reseau"]), "a_verifier": bool(r["zone_blanche_a_verifier"]),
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
                ["canton", "prefecture", "region", "fibre_enterree_m", "fibre_aerien_m", "adsl_cuivre_m", "part_fibre_terrestre_km"]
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
            "par_secteur": _count_values(layers["formations_sanitaires"], "secteur", normalize_key=True),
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
    q2_alertes = [e for e in q2 if abs(e["ecart_pct"]) > config.ECART_POPULATION_ALERTE_PCT]
    # Q3 : le centre de chaque canton doit tomber dans sa préfecture selon les limites OCHA
    centres = cantons.to_crs(config.EPSG_COUNTRY)[["canton", "prefecture", "geometry"]]
    centres["geometry"] = centres.representative_point()
    centres = gpd.sjoin(centres, pref.to_crs(config.EPSG_COUNTRY)[["prefecture", "geometry"]].rename(
        columns={"prefecture": "prefecture_ocha"}), predicate="within", how="left")
    ailleurs = centres[centres["prefecture"] != centres["prefecture_ocha"]]
    rattachement_complet = (c["canton_id"].is_unique and c["prefecture"].notna().all()
                            and c["prefecture"].nunique() == len(pref) and c["region"].nunique() == len(regions))
    q3_details = []
    if not rattachement_complet:
        q3_details.append("Des cantons sont en double, sans préfecture, ou une préfecture n'a aucun canton.")
    if len(ailleurs):
        q3_details.append("Cantons dont le centre tombe dans une autre préfecture selon les limites OCHA : " + ", ".join(
            f"{x.canton} (classé en {x.prefecture}, situé en {x.prefecture_ocha})" for x in ailleurs.itertuples()) + ".")
    # Q4 : couches et indicateurs demandés au Géoportail mais livrés sans aucune valeur
    couches_vides = [nom for nom, df in layers.items() if df.empty]
    indicateurs_vides = sorted(f.stem for f in config.IND_RAW.glob("*.json") if not indicator_values(f.stem))
    quality = {
        "Q1": {
            "statut": "OK" if (int(c["population"].sum()) == 8095498 and mm_sum == 19788
                              and int(c["n_agences"].sum()) == 90 and 0 < national["couverture_combinee_pct"] <= 100) else "ECHEC",
            "controles": [
                {"nom": "Σ population cantons = RGPH-5", "valeur": milliers(int(c['population'].sum())), "attendu": "8 095 498",
                 "ok": int(c["population"].sum()) == 8095498},
                {"nom": "Σ catégories MM = total points", "valeur": milliers(mm_sum), "attendu": "19 788", "ok": mm_sum == 19788},
                {"nom": "Σ agences = total", "valeur": f"{int(c['n_agences'].sum())}", "attendu": "90", "ok": int(c["n_agences"].sum()) == 90},
                {"nom": "Couverture combinée > 0", "valeur": f"{national['couverture_combinee_pct']} %".replace(".", ","), "attendu": "> 0",
                 "ok": national["couverture_combinee_pct"] > 0},
                {"nom": "Population couverte ≤ population", "valeur": "OK",
                 "attendu": "≤ 100 %", "ok": bool((c["couverture_combinee_pct"].between(0, 100)).all())},
            ],
        },
        "Q2": {"statut": "ALERTE" if q2_alertes else "OK", "seuil_pct": config.ECART_POPULATION_ALERTE_PCT,
               "alertes": q2_alertes, "plus_grands_ecarts": q2[:5], "max_abs_pct": abs(q2[0]["ecart_pct"]) if q2 else 0},
        "Q3": {"statut": "ALERTE" if q3_details else "OK", "detail": " ".join(q3_details),
               "cantons_rattaches": int(c["prefecture"].notna().sum()), "total": len(c)},
        "Q4": {
            "statut": "ALERTE" if couches_vides or indicateurs_vides else "OK",
            "detail": (f"Sans aucune valeur dans l'open data : {len(couches_vides)} couche(s) de points et "
                       f"{len(indicateurs_vides)} indicateur(s) par canton."
                       if couches_vides or indicateurs_vides else ""),
            "couches_vides": couches_vides, "indicateurs_vides": indicateurs_vides,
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
        ],
        "coverage_radii_km": config.RADII_KM,
        "proximity_radii_km": config.PROXIMITY_RADII_KM,
        "epsg": config.EPSG_COUNTRY,
        "statuts": {
            "mesure_officielle": ["F11", "F20", "F34", "F35", "F37"],
            "estimation": ["F12", "F13", "F25", "F26", "F28", "F29", "F38"],
            "scenario": ["F31"],
        },
        "limites": [
            "Campagne PRISE 2021/2022 : les effectifs peuvent avoir évolué depuis.",
            "Couverture du réseau mobile mesurée à 20 km : elle surestime probablement l'usage réel.",
            limite_couverture_nulle(c),
            f"Distance aux services financiers : dans {national['cantons_gt10km_plafonnes_n']} cantons, l'effectif officiel "
            "dépasse la population WorldPop ; la part y est plafonnée à 100 %.",
            "WorldPop 2020 recalé sur RGPH-5 2022 : la répartition par canton reste une estimation.",
            "Vides ou presque dans l'open data : couche CANAL+, connectivité des écoles, équipement des centres de santé, champs d'enquête détaillés.",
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
        "score_priorite": solidite,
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



if __name__ == "__main__":
    run()
