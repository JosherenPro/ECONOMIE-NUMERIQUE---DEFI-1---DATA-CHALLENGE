from __future__ import annotations

from pathlib import Path

BACKEND_DIR = Path(__file__).resolve().parents[1]
DATA_DIR = BACKEND_DIR / "data"
RAW_DIR = DATA_DIR / "raw"
PROCESSED_DIR = DATA_DIR / "processed"
GEO_RAW = RAW_DIR / "geodata"
IND_RAW = RAW_DIR / "indicators"
WB_RAW = RAW_DIR / "worldbank"
REF_RAW = DATA_DIR / "reference"  # suivi par git : fichiers non téléchargeables
POP_RAW = RAW_DIR / "population"

EPSG_COUNTRY = 32631
RADII_KM = {"agence": 15.0, "datacenter": 25.0, "agent_mobile_money": 3.0}
PROXIMITY_RADII_KM = {"mm_1km": 1.0, "mm_5km": 5.0, "agence_5km": 5.0}
ZONE_BLANCHE_COUVERTURE_MAX = 50.0
ZONE_BLANCHE_POP_MIN = 10_000
# Score de priorité F26 : clé -> (colonne du canton, libellé, poids)
SCORE_TERMES = {
    "sans_reseau": ("population_sans_reseau", "Habitants sans réseau mobile", 0.40),
    "loin_service": ("population_non_couverte", "Habitants loin d'un service", 0.30),
    "densite": ("densite_non_couverte", "Densité d'habitants loin d'un service", 0.15),
    "ecart_mm": ("ecart_service_mobile", "Retard en points mobile money", 0.15),
}
# Autres jeux de poids (mêmes clés, même ordre) pour tester la solidité du classement
SCORE_VARIANTES = {
    "Poids égaux": (0.25, 0.25, 0.25, 0.25),
    "Réseau mobile renforcé": (0.60, 0.20, 0.10, 0.10),
    "Éloignement des services renforcé": (0.20, 0.50, 0.15, 0.15),
    "Sans le retard en mobile money": (0.45, 0.35, 0.20, 0.0),
    "Sans le réseau mobile (ancienne formule)": (0.0, 0.50, 0.35, 0.15),
}
ECART_POPULATION_ALERTE_PCT = 25
SCENARIO_FACTORS = {"tendanciel": 0.90, "accelere": 0.74, "ambitieux": 0.52}
SCENARIO_INVEST_MUSD = {"tendanciel": 60, "accelere": 220, "ambitieux": 480}
SCENARIO_SITES = {"tendanciel": 150, "accelere": 450, "ambitieux": 900}
SCENARIO_CIBLE_PCT = {"tendanciel": 91, "accelere": 95, "ambitieux": 99}
