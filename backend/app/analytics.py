"""Indices d'inégalité, benchmark WDI/Findex, agrégats et helpers analytiques."""
from __future__ import annotations

import json
import math
import re
import unicodedata

import numpy as np
import pandas as pd

from app import config


def gini_lorenz(values):
    v = np.sort(np.asarray(values, dtype=float))
    n = len(v)
    if n == 0 or v.sum() == 0:
        return 0.0, [], 0.0
    cum = np.cumsum(v) / v.sum()
    gini = 1.0 - np.sum((np.arange(1, n + 1) / n - np.arange(0, n) / n) * (cum + np.concatenate([[0], cum[:-1]])))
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


def score_priorite(df, poids):
    """F26 : somme pondérée des termes, chacun rapporté à son maximum (0 à 100)."""
    return pd.DataFrame({
        cle: 100 * poids[cle] * df[col] / (df[col].max() or 1)
        for cle, (col, _, _) in config.SCORE_TERMES.items()
    })


def solidite_score(df):
    """Part réelle de chaque terme dans le score moyen, et effet d'autres jeux de poids."""
    poids = {cle: p for cle, (_, _, p) in config.SCORE_TERMES.items()}
    parts = score_priorite(df, poids)
    retenu = parts.sum(axis=1)
    top20 = set(retenu.nlargest(20).index)
    sensibilite = []
    for nom, valeurs in config.SCORE_VARIANTES.items():
        variante = dict(zip(poids, valeurs))
        autre = score_priorite(df, variante).sum(axis=1)
        sensibilite.append({
            "nom": nom, "poids": {cle: round(p * 100) for cle, p in variante.items()},
            "spearman": round(float(retenu.corr(autre, method="spearman")), 3),
            "top20_communs": len(top20 & set(autre.nlargest(20).index)),
        })
    return {
        "poids": [{"cle": cle, "libelle": libelle, "poids_pct": round(p * 100),
                   "contribution_moyenne_pct": round(float(parts[cle].mean() / retenu.mean() * 100), 1)}
                  for cle, (_, libelle, p) in config.SCORE_TERMES.items()],
        "sensibilite": sensibilite,
    }


def niveaux(scores):
    """Trois groupes de taille voisine, avec des seuils propres à la série donnée."""
    q67, q33 = scores.quantile(0.67), scores.quantile(0.33)
    return np.where(scores >= q67, "Haute", np.where(scores >= q33, "Moyenne", "Faible"))


def cible_agences(prefectures, national):
    """F28 : agences cibles par préfecture (au moins une), à la dotation nationale."""
    habitants_par_agence = national["population"] / national["n_agences"]
    for p in prefectures:
        p["target_agences"] = max(1, math.ceil(p["population"] / habitants_par_agence))
        p["missing_agences"] = max(0, p["target_agences"] - p["n_agences"])


def aggregate(df, by=None):
    """Agrégats cohérents (sommes puis ratios, jamais moyenne de ratios)."""
    groups = [(None, df)] if by is None else list(df.groupby(by))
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
            "population_sans_reseau": int(g["population_sans_reseau"].sum()),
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


def _normalize_label(s: str) -> str:
    s = re.sub(r"\s*/\s*", "/", s.strip())
    s = re.sub(r"\s+", " ", s)
    return s


def _canonical_key(s: str) -> str:
    s = unicodedata.normalize("NFKD", s).encode("ascii", "ignore").decode("ascii")
    s = re.sub(r"[/\s]+", " ", s.strip().lower())
    return s


def _count_values(df, col, normalize_key=False):
    if df is None or df.empty or col not in df.columns:
        return []
    raw = df[col].fillna("Non précisé").astype(str).map(_normalize_label)
    if not normalize_key:
        vc = raw.value_counts()
        return [{"nom": k, "valeur": int(v)} for k, v in vc.items()]
    groups = {}
    for val in raw:
        key = _canonical_key(val)
        groups.setdefault(key, {})
        groups[key][val] = groups[key].get(val, 0) + 1
    merged = []
    for variants in groups.values():
        total = sum(variants.values())
        best = max(
            variants.items(),
            key=lambda kv: (kv[1], not kv[0].isupper(), any(ord(ch) > 127 for ch in kv[0])),
        )[0]
        merged.append({"nom": best, "valeur": int(total)})
    merged.sort(key=lambda x: (-x["valeur"], x["nom"]))
    return merged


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
    return {
        "par_annee": par_annee,
        "jours_ouverture": [{"jours": k, "n": v} for k, v in sorted(jours.items())],
    }
