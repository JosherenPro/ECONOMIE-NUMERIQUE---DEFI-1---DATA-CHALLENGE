"""Construit la version statique du site (Vercel) dans build/site.

L'API ne fait que lire des données figées : chaque route est donc écrite en
fichier, à partir des mêmes fonctions que le serveur.

    cd frontend && npm run build && npm run build:une-page && cd ..
    PYTHONPATH=backend python backend/scripts/exporter_statique.py
    cd build/site && vercel deploy --prod
"""
from __future__ import annotations

import json
import shutil

from app import config, main

RACINE = config.BACKEND_DIR.parent
SITE = RACINE / "build" / "site"


def ecrire(chemin: str, contenu: bytes) -> None:
    fichier = SITE / chemin
    fichier.parent.mkdir(parents=True, exist_ok=True)
    fichier.write_bytes(contenu)


def en_json(objet) -> bytes:
    return json.dumps(objet, ensure_ascii=False, separators=(",", ":"), allow_nan=False).encode()


def exporter() -> None:
    SITE.mkdir(parents=True, exist_ok=True)
    # .vercel garde le lien avec le projet d'une construction à l'autre
    for ancien in SITE.iterdir():
        if ancien.name != ".vercel":
            shutil.rmtree(ancien) if ancien.is_dir() else ancien.unlink()

    shutil.copytree(RACINE / "frontend" / "dist", SITE, dirs_exist_ok=True)
    shutil.copytree(RACINE / "frontend" / "une-page" / "dist", SITE / "une-page")
    shutil.copytree(config.PROCESSED_DIR, SITE / "data", dirs_exist_ok=True,
                    ignore=shutil.ignore_patterns("cache.json", "table_canton.csv"))

    routes = {
        "health": main.health(),
        "summary": main.summary(),
        "cantons": main.cantons(None, None, None, None, None),
        "zones-blanches": main.zones_blanches(),
        "optimisation": main.optimisation(),
        "recommandations": main.recommandations(),
        "inequality": main.inequality(),
        "benchmark": main.benchmark(),
        "methodologie": main.methodologie(),
        "infrastructures": main.infrastructures(),
    }
    # « _api » : Vercel réserve le dossier « api » aux fonctions serveur
    for nom, contenu in routes.items():
        ecrire(f"_api/{nom}.json", en_json(contenu))
    ecrire("_api/export/canton.csv", main.export_canton_csv().body)
    ecrire("_api/export/indicateurs.json", main.export_indicateurs().body)

    ecrire("vercel.json", en_json({
        "rewrites": [
            {"source": "/api/export/:fichier", "destination": "/_api/export/:fichier"},
            {"source": "/api/:nom", "destination": "/_api/:nom.json"},
        ],
        "headers": [{
            "source": "/api/export/canton.csv",
            "headers": [{"key": "Content-Disposition",
                         "value": 'attachment; filename="table_canton_togo.csv"'}],
        }],
    }))
    print(f"Site statique écrit dans {SITE}")


if __name__ == "__main__":
    exporter()
