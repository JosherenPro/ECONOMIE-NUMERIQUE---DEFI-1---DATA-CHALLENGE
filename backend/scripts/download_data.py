#!/usr/bin/env python3
"""Télécharge toutes les sources du dashboard fusionné (Défi 1 — Économie numérique Togo).

Rejouable : chaque fichier est mis en cache dans backend/data/raw et n'est
retéléchargé que s'il manque (option --force pour tout reprendre).
Les fichiers non téléchargeables sont suivis par git dans backend/data/reference.
Un échec est listé à la fin et donne un code de sortie non nul.
"""
from __future__ import annotations

import argparse
import json
import sys
import time
import urllib.parse
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
RAW = ROOT / "data" / "raw"
GEO = RAW / "geodata"
IND = RAW / "indicators"
POP = RAW / "population"
WB = RAW / "worldbank"
REF = ROOT / "data" / "reference"
for d in (GEO, IND, POP, WB):
    d.mkdir(parents=True, exist_ok=True)

API = "https://api.geodata.gouv.tg"
UA = {"User-Agent": "Mozilla/5.0", "Accept": "application/json"}

# 6 couches officielles du défi + 8 couches d'appui (projet A) + nouvelles couches
LAYERS = {
    # défi
    "agences_telecom": "6623b2aa-2874-462c-8e18-4f8a62d6da94",
    "agences_moov": "1be809a4-63c4-4aa9-bf05-b8248352facc",
    "agences_togocom": "95780ce6-5cb3-4ce6-9595-684c97715efc",
    "agences_canalplus": "ab3579f9-ed68-4142-8436-54c2ab7ddc95",
    "datacenters": "7fe2e639-b4ba-45dc-92aa-edf127e16b6b",
    "agents_mobile_money": "725f5fc0-4a66-49ff-9ef4-a04d004471b9",
    # appui
    "routes": "3a3e53d2-87fa-4d77-8817-509829da2ac4",
    "marches": "84f82419-704b-42e0-9e51-9df615993774",
    "banques": "0c0c6836-5b72-4fa8-b51a-9c50747f653d",
    "microfinance": "2832ec59-6d59-4e9e-a97c-b9dde949855e",
    "poste": "7ed2a138-f01a-48c4-98a8-70722afc1c28",
    "ecoles_primaires": "0867ed24-5f1f-4ceb-b176-cb4880516185",
    "distributeurs": "a09759ff-82cb-4088-b007-19bda9831db5",
    "enseignement_superieur": "d4e2af36-665d-423c-af10-3e64afaeca10",
    # nouvelles couches (F35-F40)
    "agences_tde": "3c95759a-34a6-4bd0-922d-b08e93d00f56",
    "agences_ceet": "60b400c7-4566-46fc-95ad-6a1144fdb282",
    "assurances": "576510d7-7cf0-437c-82e6-10cf60de181f",
    "formations_sanitaires": "e0b325d6-9c1b-4a90-9bdc-6b9cb3562122",
    "ecoles_electrification": "28729eac-722f-4de2-8b88-eea4c0e8e89e",
}

# Indicateurs cantonaux officiels : 8 du projet A + nouveaux thèmes
INDICATORS = {
    # officiels déjà exploités par A
    "couverture_mobile": "96778cb8-ab62-49ba-89fc-0523b28e3940",
    "mobile_money_1km": "97c18765-9718-4442-bd6f-afd6fc55b8d9",
    "togocom_5km": "5d114893-80d9-4def-812b-922ce06ea5ea",
    "habitants_par_mm": "23956a46-c877-465a-a99d-3407d4a68534",
    "postes": "29d275ae-644c-46d8-9d76-7b31abc40b5d",
    "marches": "6594dab3-31e6-4d3e-b88c-aede2c02c6a8",
    "habitants_marche_5km": "aaf7912a-2933-43ec-9dbb-30dbdba086f5",
    "habitants_ecole_15km": "bedf3a05-7143-4ae9-9513-d2cfd572383d",
    # F35 fibre et cuivre
    "fibre_enterree_m": "7e0c5e6e-c9c9-42e0-a018-40c16b7cb7e9",
    "fibre_aerien_m": "673277c2-27d2-4810-af0f-1f0f85a84b08",
    "adsl_cuivre_m": "cf38d779-48fe-42bd-baf4-76bb7995a850",
    # F36 connectivité des écoles
    "eleves_ecole_connectee_pct": "0b44020d-d850-4ea5-a187-47ec132e5626",
    "ecole_salle_info_pct": "6adc77f3-ec03-4858-8b47-c6f98913414a",
    "eleves_ecole_electrifiee_pct": "b9fdddff-321c-460a-8283-a4989872dc68",
    "ecole_electrifiee_pct": "f02b6242-e4c7-42c9-8514-e4c0a6e60ffa",
    "eleves_ecole_eclairage_pct": "7c1a9163-001f-4507-b3e3-b11d9c99efbd",
    # F37 électrification
    "habitants_lt5km_ceet_pct": "10b6e8b0-9d0b-42f2-a9c3-9c5d705f9d35",
    "habitants_lt5km_tde_pct": "1481235a-d519-4cc0-b156-2a2f65e99d11",
    "habitants_lt5km_poste_pct": "08bd3620-968c-42a7-ac0a-f41287556f05",
    # F38 services financiers
    "habitants_gt10km_financier": "eeb39404-dd63-4e8e-99a5-48c029ae1326",
    "nb_assurances": "bbe14846-34a6-4fa8-b3d7-1ce35e6962f8",
    "nb_microfinance": "48504f88-4862-4717-93ea-4565325ff700",
    "habitants_par_microfinance": "1d424990-ff87-47ed-848a-f95c35b3d154",
    "habitants_par_assurance": "438061a9-8bea-40dd-b1a7-0e0b34c7258b",
    # F40 santé
    "formations_sanitaires_gt2km_bt": "dea77b69-f103-462b-b19b-8dd34718c112",
    "formations_sanitaires_eclairage_pct": "8d39d085-c19c-49e7-9966-99e970471f4a",
    "formations_sanitaires_urgence_pct": "e792d128-9ec7-471b-93f2-2eee431e8d3c",
    "formations_sanitaires_eau_pct": "7923ddf4-3107-4715-b292-d3d456f4b3db",
}

WB_INDICATORS = [
    "IT.NET.USER.ZS", "IT.CEL.SETS.P2", "IT.NET.BBND.P2", "IT.MLT.MAIN.P2",
    "SP.POP.TOTL", "NY.GDP.PCAP.CD",
    "FX.OWN.TOTL.ZS", "FX.OWN.TOTL.FE.ZS", "FX.OWN.TOTL.MA.ZS",
    "mobileaccount.t.d", "mobileaccount.t.d.1", "mobileaccount.t.d.2",
    "mobileaccount.t.d.3", "mobileaccount.t.d.9", "fin14a", "g20.any", "fin17b",
]
WB_COUNTRIES = "TGO;BEN;BFA;CIV;GHA;SEN"

WORLDPOP_URL = (
    "https://data.worldpop.org/GIS/Population/Global_2000_2020_Constrained/"
    "2020/maxar_v1/TGO/tgo_ppp_2020_UNadj_constrained.tif"
)


def http_json(url: str, payload: dict | None = None, timeout: int = 180):
    data = json.dumps(payload).encode() if payload is not None else None
    headers = dict(UA)
    if data is not None:
        headers["Content-Type"] = "application/json"
    req = urllib.request.Request(url, data=data, headers=headers,
                                 method="POST" if data is not None else "GET")
    with urllib.request.urlopen(req, timeout=timeout) as r:
        return json.loads(r.read().decode("utf-8"))


def download_layer(name: str, uuid: str, force: bool) -> int:
    out = GEO / f"{name}.geojson"
    if out.exists() and not force:
        return len(json.loads(out.read_text(encoding="utf-8")).get("features", []))
    fc = http_json(f"{API}/app/1/get_couche_file", {
        "couche": uuid, "niveau_hierarchic": "PAYS",
        "niveau_hierarchic_id": "A", "sortie": "JSON",
    })
    n = len(fc["features"])  # une réponse d'erreur n'a pas ce champ : ne pas la mettre en cache
    out.write_text(json.dumps(fc, ensure_ascii=False), encoding="utf-8")
    print(f"  couche {name:26s} {n:6d} entités")
    return n


def download_indicator(name: str, ind_id: str, force: bool) -> int:
    out = IND / f"{name}.json"
    if out.exists() and not force:
        data = json.loads(out.read_text(encoding="utf-8"))
        return len(json.loads(data.get("geojson") or "{}").get("features", []))
    url = f"{API}/app/1/get_indicateur_calcules_sur_couche?indicateur_id={ind_id}"
    data = http_json(url)
    n = len(json.loads(data["geojson"] or "{}").get("features", []))
    out.write_text(json.dumps(data, ensure_ascii=False), encoding="utf-8")
    print(f"  indicateur {name:32s} {n:4d} cantons  min={data.get('min_value')} max={data.get('max_value')}")
    return n


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--force", action="store_true")
    args = ap.parse_args()
    force = args.force
    manifest: dict = {"layers": {}, "indicators": {}, "sources": {}}
    echecs: list[str] = []

    def echec(nom: str, e: Exception) -> None:
        echecs.append(nom)
        print(f"  ERR {nom}: {e!r}")

    print("1/7 Couches Géoportail")
    for name, uuid in LAYERS.items():
        try:
            manifest["layers"][name] = download_layer(name, uuid, force)
        except Exception as e:  # noqa: BLE001
            echec(f"couche {name}", e)
        time.sleep(0.2)

    print("2/7 Subdivisions administratives")
    sub = GEO / "subdivisions.json"
    try:
        if not sub.exists() or force:
            data = http_json(f"{API}/app/regions/geos/")
            sub.write_text(json.dumps(data, ensure_ascii=False), encoding="utf-8")
        print(f"  subdivisions.json {sub.stat().st_size / 1e6:.1f} Mo")
    except Exception as e:  # noqa: BLE001
        echec("subdivisions", e)

    print("3/7 Indicateurs cantonaux officiels")
    for name, ind_id in INDICATORS.items():
        try:
            manifest["indicators"][name] = download_indicator(name, ind_id, force)
        except Exception as e:  # noqa: BLE001
            manifest["indicators"][name] = 0
            echec(f"indicateur {name}", e)
        time.sleep(0.15)

    print("4/7 Catalogue open data")
    cfg = GEO / "open_data_config.json"
    try:
        if not cfg.exists() or force:
            data = http_json(f"{API}/app/get_open_data_config")
            cfg.write_text(json.dumps(data, ensure_ascii=False), encoding="utf-8")
    except Exception as e:  # noqa: BLE001
        echec("catalogue", e)

    print("5/7 WorldPop 2020")
    tif = POP / "tgo_ppp_2020_UNadj_constrained.tif"
    try:
        if not tif.exists() or force:
            req = urllib.request.Request(WORLDPOP_URL, headers={"User-Agent": "Mozilla/5.0"})
            with urllib.request.urlopen(req, timeout=300) as r:
                tif.write_bytes(r.read())
        print(f"  WorldPop {tif.stat().st_size / 1e6:.1f} Mo")
    except Exception as e:  # noqa: BLE001
        echec("WorldPop", e)

    print("6/7 Banque mondiale / Findex")
    for code in WB_INDICATORS:
        out = WB / f"wb_{code}.json"
        if out.exists() and not force:
            continue
        url = (f"https://api.worldbank.org/v2/country/{WB_COUNTRIES}/indicator/{code}"
               f"?format=json&per_page=3000&date=2000:2024")
        try:
            out.write_text(json.dumps(http_json(url), ensure_ascii=False), encoding="utf-8")
        except Exception as e:  # noqa: BLE001
            echec(f"Banque mondiale {code}", e)
        time.sleep(0.2)

    print("7/7 Fichiers de référence suivis par git")
    for fname in ("prefectures_population_rgph5_2022.csv", "togo_admin1_boundaries.geojson",
                  "togo_admin2_boundaries.geojson", "cantons_projetA.geojson",
                  "indicators_projetA.json"):
        if (REF / fname).exists():
            print(f"  {fname}: ok")
        else:
            echec(f"référence {fname}", FileNotFoundError(REF / fname))

    (RAW / "manifest.json").write_text(json.dumps(manifest, ensure_ascii=False, indent=2), encoding="utf-8")
    if echecs:
        print(f"ÉCHEC : {len(echecs)} élément(s) manquant(s) : {', '.join(echecs)}", file=sys.stderr)
        return 1
    print("Terminé. Manifeste :", RAW / "manifest.json")
    return 0


if __name__ == "__main__":
    sys.exit(main())
