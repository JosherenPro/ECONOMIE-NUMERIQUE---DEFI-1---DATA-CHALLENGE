# Note de synthèse pour le rapport (≤ 10 diapositives)

Tous les chiffres proviennent de `backend/data/processed/cache.json` (généré par
`PYTHONPATH=backend python -m app.pipeline`) et de `table_canton.csv`.

## Chiffres clés (nationaux)

| Indicateur | Valeur | Statut |
|---|---|---|
| Population (RGPH-5 2022, recalée au canton) | 8 095 498 hab. | Mesure |
| Cantons / préfectures / régions | 396 / 39 / 5 | Maille |
| Couverture combinée (agence 15 km, datacenter 25 km, agent MM 3 km) | 90,06 % | Estimation |
| Couverture mobile officielle (pondérée) | 87,13 % | Mesure officielle |
| Population hors couverture combinée | 804 411 hab. | Estimation |
| Points mobile money (sans dédoublonnage) | 19 788 | Mesure officielle |
| Agences télécom | 90 | Mesure officielle |
| Cantons sans agence télécom | 352 | Mesure |
| Zones blanches (couv. mobile < 50 %, pop ≥ 10 000) | 38 cantons · 788 216 hab. | Priorisation F26 |
| Gini des points mobile money | 0,766 | Estimation |
| Part des points MM dans les 10 % de cantons les mieux dotés | 69,9 % | Estimation |
| Cantons mono-opérateur / alertes de parité F32 | 12 / 0 (seuil de score ≥ 25 non atteint, max mono-opérateur 24,6) | Mesure / Estimation |
| Population à plus de 10 km d'un service financier | 1 478 357 hab. (18,3 %) | Estimation |
| Fibre enterrée / aérienne / cuivre ADSL | 2 162,3 / 3 071,1 / 432,7 km | Mesure officielle |
| Écoles primaires (dont zones blanches) | 8 165 (857) | Mesure officielle |
| Formations sanitaires | 2 271 | Mesure officielle |
| Indice moyen de services de proximité (F40) | 18,6 / 100 | Composite |
| Cantons sans service de proximité (< 50 % Poste/CEET/TdE) | 288 | Estimation |
| Optimisation F29 : 300 sites sur marchés | +222 021 hab. couverts à 1 km | Estimation |
| Écart de genre compte financier (Findex 2024) | 24,6 pts (F 45,35 % / H 70,0 %) | Mesure officielle |
| Abonnés mobiles / 100 hab. (WDI 2024) | 92,5 | Mesure officielle |

## Par région (couverture combinée / population / zones blanches)

| Région | Population | Couverture combinée | Zones blanches | Pop. zones blanches | Points MM | Agences |
|---|---:|---:|---:|---:|---:|---:|
| Maritime | 3 534 991 | 98,83 % | 2 | 26 193 | 8 986 | 51 |
| Plateaux | 1 635 946 | 81,24 % | 8 | 151 406 | 3 080 | 12 |
| Savanes | 1 143 520 | 86,07 % | 8 | 186 513 | 2 679 | 6 |
| Kara | 985 512 | 86,23 % | 8 | 138 407 | 2 951 | 10 |
| Centrale | 795 529 | 79,74 % | 12 | 285 697 | 2 092 | 11 |

## Scénarios 2030 (F31)

| Scénario | Population en zone blanche 2030 | Investissement | Nouveaux sites | Cible couverture |
|---|---:|---:|---:|---:|
| Tendanciel | 517 149 hab. | 60 M USD | 150 | 91 % |
| Accéléré | 236 359 hab. | 220 M USD | 450 | 95 % |
| Ambitieux | 57 631 hab. | 480 M USD | 900 | 99 % |

## Messages à retenir

1. La couverture géographique est élevée (90 %) mais très inégalitaire : 10 % des
   cantons captent 70 % des points mobile money (Gini 0,766).
2. Les zones blanches sont concentrées dans les régions Centrale, Plateaux et Savanes,
   avec 38 cantons représentant près de 790 000 habitants.
3. Les services financiers formels restent éloignés pour 1,48 million d'habitants ;
   270 cantons n'ont aucun site de microfinance.
4. Le réseau filaire est dense (plus de 5 200 km fibre) mais la connectivité des
   écoles et l'équipement des formations sanitaires ne sont pas publiés : alerte
   transparence (Q4).
5. Trois scénarios chiffrés permettent d'arbitrer l'investissement (60 à 480 M USD).

## Fichiers pour le rapport

- `backend/data/processed/table_canton.csv` : table canton complète.
- `backend/data/processed/cache.json` : tous les agrégats et séries.
- `backend/data/processed/cantons.geojson`, `prefectures.geojson`, `regions.geojson` : cartes.
- Site : `http://127.0.0.1:8000` après lancement (voir `README.md`).
