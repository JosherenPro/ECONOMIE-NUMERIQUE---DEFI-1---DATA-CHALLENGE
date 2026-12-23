"""Contrôle des sorties du pipeline : .venv/bin/python backend/test_pipeline.py"""
import json
import math
from pathlib import Path

DONNEES = Path(__file__).parent / "data" / "processed"
cache = json.loads((DONNEES / "cache.json").read_text(encoding="utf-8"))
cantons, nat, recos = cache["cantons"], cache["national"], cache["recommandations"]
zb = [c for c in cantons if c["zone_blanche"]]


def somme(cle, lignes=cantons):
    return sum(c[cle] for c in lignes)


# parts entre 0 et 100
for ligne in [nat, *cache["regions"], *cache["prefectures"], *cantons]:
    for cle, v in ligne.items():
        if cle.endswith("_pct") and v is not None:
            assert 0 <= v <= 100, (ligne.get("canton"), cle, v)

# totaux et cohérence national = somme des cantons
assert len(cantons) == len({c["canton_id"] for c in cantons}) == 396
assert somme("population") == nat["population"] == 8_095_498
for cle in ("population_sans_reseau", "population_non_couverte", "n_mobile_money", "n_agences"):
    for lignes in (cantons, cache["regions"], cache["prefectures"]):
        assert somme(cle, lignes) == nat[cle], cle
assert somme("habitants_gt10km_financier_cale") == nat["habitants_gt10km_financier"]
assert somme("gt10km_financier_plafonne") == nat["cantons_gt10km_plafonnes_n"]
for champ, cle in [("zone_blanche", "zones_blanches"), ("zone_blanche_a_verifier", "zones_blanches_a_verifier"),
                   ("petit_canton_peu_couvert", "petits_cantons_peu_couverts")]:
    groupe = [c for c in cantons if c[champ]]
    assert (len(groupe), somme("population", groupe)) == (nat[f"{cle}_n"], nat[f"{cle}_pop"]), cle

# score recalculable à partir des champs publiés
TERMES = {"sans_reseau": "population_sans_reseau", "loin_service": "population_non_couverte",
          "densite": "densite_non_couverte", "ecart_mm": "ecart_service_mobile"}
poids = {p["cle"]: p["poids_pct"] for p in cache["score_priorite"]["poids"]}
assert poids == {"sans_reseau": 40, "loin_service": 30, "densite": 15, "ecart_mm": 15}
maxi = {col: max(c[col] for c in cantons) for col in TERMES.values()}
for c in cantons:
    score = sum(poids[cle] * c[col] / maxi[col] for cle, col in TERMES.items())
    assert math.isclose(score, c["score_priorite"], abs_tol=0.0501), (c["canton"], score)
assert math.isclose(sum(p["contribution_moyenne_pct"] for p in cache["score_priorite"]["poids"]), 100, abs_tol=0.2)
assert len(cache["score_priorite"]["sensibilite"]) >= 4

# niveaux
assert zb and all(c["niveau_priorite"] != "Faible" for c in zb)
assert all(r["niveau_priorite"] is None for r in cache["regions"])
assert {p["niveau_priorite"] for p in cache["prefectures"]} == {"Haute", "Moyenne", "Faible"}

# une recommandation par zone blanche, en tête ; un indicateur de suivi partout
tete = recos[:len(zb)]
assert all(r["type"] == "zone_blanche" for r in tete)
assert all(r["type"] != "zone_blanche" for r in recos[len(zb):])
assert sorted((r["territoire"], r["prefecture"], r["quantite"]) for r in tete) == sorted(
    (c["canton"], c["prefecture"], c["population_sans_reseau"]) for c in zb)
assert [r["quantite"] for r in tete] == sorted((r["quantite"] for r in tete), reverse=True)
assert all(r["indicateur_suivi"] for r in recos)
assert sum(r["type"] == "genre" for r in recos) == 1

# contrôles qualité
q2 = cache["quality"]["Q2"]
assert "Mô" in {a["prefecture"] for a in q2["alertes"]} and q2["statut"] == "ALERTE"
assert cache["quality"]["Q1"]["statut"] == "OK"

print(f"OK : {len(cantons)} cantons, {len(zb)} zones blanches, {len(recos)} recommandations")

# ratio sans dénominateur : absent, jamais 0
import csv
with open(DONNEES / "table_canton.csv", encoding="utf-8-sig") as f:
    for ligne in csv.DictReader(f):
        for cle in ("habitants_par_mm", "habitants_par_microfinance", "habitants_par_assurance"):
            assert ligne[cle] == "" or float(ligne[cle]) > 0, (ligne["canton"], cle)
