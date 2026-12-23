# Atlas du numérique — Togo · Défi 1 « Économie numérique »

Tableau de bord fusionné du Défi 1 : couverture numérique, mobile money, opérateurs,
services financiers, équipements et zones blanches à la maille **canton (396)**,
avec agrégats **préfecture (39)** et **région (5)**.

- **Backend** : FastAPI + pipeline Python géospatial reproductible.
- **Frontend** : React 19 + Vite + Leaflet + Recharts, design repris de l'Atlas Énergie-Forêt.
- **Données** : Géoportail national (PRISE 2021/2022), RGPH-5 2022, WorldPop 2020,
  OCHA HDX, Banque mondiale WDI + Global Findex 2024.

## Démarrage rapide

```bash
# 1) Environnement Python
python -m venv .venv
.venv/Scripts/activate            # Windows (bash) — ou source .venv/bin/activate
pip install -r backend/requirements.txt

# 2) Télécharger les données brutes (déjà présent dans backend/data/raw)
PYTHONPATH=backend python backend/scripts/download_data.py

# 3) Construire le cache fusionné, les GeoJSON et l'export CSV
PYTHONPATH=backend python -m app.pipeline

# 4) Lancer l'API + le site (build React déjà dans frontend/dist)
PYTHONPATH=backend python -m uvicorn app.main:app --host 127.0.0.1 --port 8000
# → http://127.0.0.1:8000
```

Pour développer le frontend avec rechargement à chaud :

```bash
cd frontend
npm install
npm run dev        # http://127.0.0.1:5173, proxy /api et /data vers :8000
npm run build      # régénère frontend/dist
```

## Déploiement (Vercel)

Le site en ligne est une copie statique : les réponses de l'API sont écrites en fichiers.
Un `git push` ne redéploie pas, il faut relancer :

```bash
cd frontend && npm run build && cd ..
PYTHONPATH=backend python backend/scripts/exporter_statique.py
cd build/site && vercel deploy --prod
```

## Pages du site

| Page | Contenu |
|---|---|
| Vue d'ensemble | Population hors couverture, 4 indicateurs, carte, proximité d'un service par région, distance aux services financiers, trajectoire 2030 |
| Carte interactive | 396 cantons, métriques commutables, couches agences / services / mobile money / santé, fiche canton |
| Régions | Couverture mobile et habitants près d'un service numérique, tableau comparatif des 5 régions |
| Préfectures | Tableau triable des 39 préfectures, préfectures prioritaires |
| Cantons & zones blanches | Onglet Graphiques (population et couverture, habitants hors couverture, niveaux de couverture, zones blanches) ; onglet Tableau (classement, filtres, équipements des zones blanches, export CSV) |
| Opérateurs & mobile money | Catégories d'opérateurs, cantons à un seul opérateur, courbe de Lorenz, agences |
| Infrastructures & proximité | Câbles fibre et cuivre, écoles, poste, électricité, eau, services financiers, santé, indice des services publics |
| Comparaison avec les voisins | Données Banque mondiale sur 6 pays, évolution au Togo, Findex 2024 et écarts entre femmes, hommes et zones rurales |
| Recommandations | Quatre priorités, liste des actions (export CSV), meilleurs emplacements de nouveaux points, scénarios 2030 |
| Méthodologie & qualité | Sources, téléchargements, indicateurs F01–F40, limites, contrôles Q1–Q4 |
| Lexique | Définitions des termes, sigles et indices, avec recherche |

## API

| Route | Description |
|---|---|
| `GET /api/summary` | Synthèse nationale, régions, préfectures, inégalités, scénarios, qualité |
| `GET /api/cantons` | Table canton complète (filtres `region`, `prefecture`, `niveau`, `zone_blanche`, `q`) |
| `GET /api/zones-blanches` | Zones blanches triées par score de priorité |
| `GET /api/optimisation` | Optimisation gloutonne F29 (sites, courbe) |
| `GET /api/recommandations` | Recommandations F33 |
| `GET /api/benchmark` | WDI + Findex 2024 |
| `GET /api/infrastructures` | Couches F35–F40 |
| `GET /api/methodologie` | Sources, contrôles Q1–Q4, scénarios |
| `GET /api/export/canton.csv` | Export table canton |
| `GET /api/export/indicateurs.json` | Export agrégats |
| `GET /data/*.geojson` | GeoJSON de carte (cantons, préfectures, régions, points) |

## Structure

```
backend/
  scripts/download_data.py   téléchargement automatique des données brutes
  app/config.py              constantes, rayons, seuils, scénarios
  app/pipeline.py            pipeline fusionné (D10, F01–F40, Q1–Q4, exports)
  app/main.py                API FastAPI + service du build React
  data/raw/                  données brutes (ignorées par git, re-téléchargeables)
  data/processed/            cache.json, GeoJSON, table_canton.csv (générés)
frontend/
  src/App.jsx                navigation, filtres globaux, thème clair/sombre
  src/pages/                 10 pages du tableau de bord
  src/components/            carte Leaflet, KPI, jauges, barres, panneaux
  src/styles/                design system (tokens de l'Atlas Énergie-Forêt)
KPI_FUSION.md / KPI_DICTIONARY.md / ANALYSE_DONNEES.md   référentiels du défi
```

## Étapes du calcul

1. Téléchargement des couches Géoportail, WorldPop, WDI et références (`scripts/download_data.py`).
2. Construction de la maille canton (396) et correspondance 51 préfectures Géoportail ↔ 39 OCHA.
3. Ventilation de WorldPop 2020 sur les cantons, recalage sur les totaux RGPH-5 2022.
4. Rattachement des points aux cantons (aucun dédoublonnage), classement des opérateurs mobile money.
5. Zones d'influence en EPSG:32631, pondérées par la population des cellules.
6. Indicateurs F01–F40, scores de priorité, cibles, inégalités, optimisation gloutonne.
7. Contrôles Q1–Q4, écriture du cache JSON, des GeoJSON et du CSV.

## Choix méthodologiques clés

- **Maille canton** : 396 cantons ; crosswalk 51 préfectures Géoportail ↔ 39 préfectures OCHA/RGPH-5.
- **Population** : WorldPop 2020 (raster 100 m) ventilé au canton puis recalé exactement
  sur les totaux RGPH-5 2022 par préfecture (Σ = 8 095 498).
- **Couverture** : buffers en EPSG:32631 pondérés par la population des cellules
  (agence 15 km, datacenter 25 km, agent mobile money 3 km), ce qui corrige le bug
  `couverture_combinee_pct = 0` d'Atlas.
- **Statuts** : mesure officielle / estimation / scénario explicites sur chaque KPI.
- **Indicateurs absents** (connectivité écoles, équipement des formations sanitaires) :
  affichés « non disponible », aucune imputation.
- **Contrôles Q1–Q4** recalculés à chaque exécution et exposés dans l'API et la page Méthodologie.

## Livrables

- `backend/data/processed/table_canton.csv` — table canton complète (76 colonnes) pour le coéquipier.
- `backend/data/processed/cache.json` — agrégats et indicateurs pour le rapport.
- `backend/data/processed/*.geojson` — couches cartographiques.
- Archive du dépôt ≤ 20 Mo (données brutes exclues, re-téléchargeables par script).
