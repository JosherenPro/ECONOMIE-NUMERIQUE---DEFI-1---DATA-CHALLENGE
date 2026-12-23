"""API FastAPI — Atlas du numérique · Togo (Défi 1, version fusionnée).

Sert le cache produit par app.pipeline, les GeoJSON de carte et le build du
frontend React. Lancer depuis la racine du dépôt :

    PYTHONPATH=backend uvicorn app.main:app --reload --port 8000
"""
from __future__ import annotations

import csv
import io
import json
from pathlib import Path

from fastapi import FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, JSONResponse, Response
from fastapi.staticfiles import StaticFiles

from app import config
from app.analytics import cible_agences

app = FastAPI(
    title="Atlas du numérique — Togo · Défi 1",
    description="Économie numérique au Togo : couverture, mobile money, opérateurs, "
                "services financiers, proximité et zones blanches.",
    version="1.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)

CACHE_PATH = config.PROCESSED_DIR / "cache.json"
_cache: dict | None = None


def get_cache() -> dict:
    global _cache
    if _cache is None:
        if not CACHE_PATH.exists():
            raise HTTPException(
                status_code=503,
                detail="Cache absent : exécuter `python -m app.pipeline` d'abord.",
            )
        _cache = json.loads(CACHE_PATH.read_text(encoding="utf-8"))
        # même règle que le pipeline, pour un cache produit avant qu'elle change
        cible_agences(_cache["prefectures"], _cache["national"])
    return _cache


def _num(v):
    try:
        return float(v)
    except (TypeError, ValueError):
        return None


@app.get("/api/health")
def health():
    return {"status": "ok", "cache": CACHE_PATH.exists()}


@app.get("/api/summary")
def summary():
    c = get_cache()
    return {
        "meta": c["meta"],
        "national": c["national"],
        "regions": c["regions"],
        "prefectures": c["prefectures"],
        "top_cantons": c["top_cantons"],
        "quintiles_densite": c["quintiles_densite"],
        "correlations": c["correlations"],
        "scenarios": c["scenarios"],
        "quality": c["quality"],
        "score_priorite": c["score_priorite"],
        "new_layers": c["new_layers"],
        "agences_anciennete": c["agences_anciennete"],
        "findex_resume": c["findex_resume"],
        "inequality": {
            "gini_mm": c["inequality"]["gini_mm"],
            "lorenz": c["inequality"]["lorenz"],
            "top10_part_pct": c["inequality"]["top10_part_pct"],
            "duncan": c["inequality"]["duncan"],
        },
    }


@app.get("/api/cantons")
def cantons(
    region: str | None = Query(default=None),
    prefecture: str | None = Query(default=None),
    niveau: str | None = Query(default=None),
    zone_blanche: bool | None = Query(default=None),
    q: str | None = Query(default=None),
):
    c = get_cache()["cantons"]
    out = c
    if region:
        out = [r for r in out if r.get("region") == region]
    if prefecture:
        out = [r for r in out if r.get("prefecture") == prefecture]
    if niveau:
        out = [r for r in out if r.get("niveau_priorite") == niveau]
    if zone_blanche is not None:
        out = [r for r in out if bool(r.get("zone_blanche")) == zone_blanche]
    if q:
        ql = q.lower()
        out = [r for r in out if ql in str(r.get("canton", "")).lower()
               or ql in str(r.get("prefecture", "")).lower()]
    return {"count": len(out), "cantons": out}


@app.get("/api/zones-blanches")
def zones_blanches():
    c = get_cache()
    return {"count": len(c["zones_blanches"]), "zones": c["zones_blanches"]}


@app.get("/api/optimisation")
def optimisation():
    return get_cache()["optimisation"]


@app.get("/api/recommandations")
def recommandations():
    c = get_cache()
    recos = c["recommandations"]
    piliers: dict[str, int] = {}
    for r in recos:
        piliers[r["pilier"]] = piliers.get(r["pilier"], 0) + 1
    return {"count": len(recos), "piliers": piliers, "recommandations": recos}


@app.get("/api/inequality")
def inequality():
    return get_cache()["inequality"]


@app.get("/api/benchmark")
def benchmark():
    return get_cache()["benchmark"]


@app.get("/api/methodologie")
def methodologie():
    c = get_cache()
    return {
        "meta": c["meta"],
        "quality": c["quality"],
        "score_priorite": c["score_priorite"],
        "correlations": c["correlations"],
        "scenarios": c["scenarios"],
        "agences_anciennete": c["agences_anciennete"],
        "findex_resume": c["findex_resume"],
    }


@app.get("/api/infrastructures")
def infrastructures():
    c = get_cache()
    return {
        "new_layers": c["new_layers"],
        "national": {
            k: c["national"].get(k) for k in [
                "n_ecoles", "n_superieur", "n_sante", "n_banques", "n_microfinance",
                "n_postes", "n_distributeurs", "n_assurances", "n_assurances_layer",
                "n_agences_ceet", "n_agences_tde", "fibre_enterree_km", "fibre_aerien_km",
                "adsl_cuivre_km", "habitants_lt5km_poste_pct", "habitants_lt5km_ceet_pct",
                "habitants_lt5km_tde_pct", "indice_services_proximite_moyen",
                "cantons_sans_service_proximite",
                "habitants_gt10km_financier", "part_habitants_gt10km_financier_pct",
                "zones_blanches_n", "zones_blanches_pop", "ecoles_zone_blanche",
                "zones_blanches_a_verifier_n", "zones_blanches_a_verifier_pop",
                "petits_cantons_peu_couverts_n", "petits_cantons_peu_couverts_pop",
                "population_sans_reseau", "cantons_gt10km_plafonnes_n",
                "part_marches_couverts_pct", "marches_sans_mm", "n_marches",
                "cantons_sans_agence", "cantons_sans_mm", "cantons_mono_operateur",
                "nb_alertes_parite",
            ]
        },
        "regions": c["regions"],
    }


@app.get("/api/export/canton.csv")
def export_canton_csv():
    path = config.PROCESSED_DIR / "table_canton.csv"
    if not path.exists():
        raise HTTPException(status_code=404, detail="Export indisponible")
    # un export antérieur porte encore une cible d'agences par canton : F28 la calcule par préfecture
    with path.open(encoding="utf-8", newline="") as f:
        lignes = list(csv.reader(f))
    gardees = [i for i, nom in enumerate(lignes[0]) if nom not in ("target_agences", "missing_agences")]
    sortie = io.StringIO()
    csv.writer(sortie, lineterminator="\n").writerows([[ligne[i] for i in gardees] for ligne in lignes])
    return Response(sortie.getvalue(), media_type="text/csv",
                    headers={"Content-Disposition": 'attachment; filename="table_canton_togo.csv"'})


@app.get("/api/export/indicateurs.json")
def export_indicateurs():
    c = get_cache()
    return JSONResponse({
        "meta": c["meta"],
        "national": c["national"],
        "regions": c["regions"],
        "prefectures": c["prefectures"],
        "new_layers": c["new_layers"],
        "quality": c["quality"],
        "score_priorite": c["score_priorite"],
        "benchmark": c["benchmark"],
    })


# --- fichiers géographiques & données statiques ---------------------------
if config.PROCESSED_DIR.exists():
    app.mount("/data", StaticFiles(directory=str(config.PROCESSED_DIR)), name="data")

# --- version « une page » (frontend/une-page), à côté du site complet ------
UNE_PAGE_DIST = config.BACKEND_DIR.parent / "frontend" / "une-page" / "dist"
if UNE_PAGE_DIST.exists():
    app.mount("/une-page", StaticFiles(directory=str(UNE_PAGE_DIST), html=True), name="une-page")

# --- frontend React (build Vite) ------------------------------------------
FRONTEND_DIST = config.BACKEND_DIR.parent / "frontend" / "dist"
if FRONTEND_DIST.exists():
    app.mount("/assets", StaticFiles(directory=str(FRONTEND_DIST / "assets")), name="assets")

    @app.get("/")
    def index():
        return FileResponse(FRONTEND_DIST / "index.html")

    @app.get("/{full_path:path}")
    def spa(full_path: str):
        if full_path.startswith(("api/", "data/")):
            raise HTTPException(status_code=404)
        candidate = FRONTEND_DIST / full_path
        if candidate.is_file():
            return FileResponse(candidate)
        return FileResponse(FRONTEND_DIST / "index.html")
