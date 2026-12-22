from __future__ import annotations

from pathlib import Path

BACKEND_DIR = Path(__file__).resolve().parents[1]
DATA_DIR = BACKEND_DIR / "data"
RAW_DIR = DATA_DIR / "raw"
PROCESSED_DIR = DATA_DIR / "processed"
GEO_RAW = RAW_DIR / "geodata"
IND_RAW = RAW_DIR / "indicators"
WB_RAW = RAW_DIR / "worldbank"
REF_RAW = RAW_DIR / "reference"
POP_RAW = RAW_DIR / "population"

EPSG_COUNTRY = 32631
RADII_KM = {"agence": 15.0, "datacenter": 25.0, "agent_mobile_money": 3.0}
PROXIMITY_RADII_KM = {"mm_1km": 1.0, "mm_5km": 5.0, "agence_5km": 5.0}
ZONE_BLANCHE_COUVERTURE_MAX = 50.0
ZONE_BLANCHE_POP_MIN = 10_000
SCENARIO_FACTORS = {"tendanciel": 0.90, "accelere": 0.74, "ambitieux": 0.52}
SCENARIO_INVEST_MUSD = {"tendanciel": 60, "accelere": 220, "ambitieux": 480}
SCENARIO_SITES = {"tendanciel": 150, "accelere": 450, "ambitieux": 900}
SCENARIO_CIBLE_PCT = {"tendanciel": 91, "accelere": 95, "ambitieux": 99}
