# Atlas du numérique — Togo · Défi 1 « Économie numérique »

Tableau de bord fusionné du Défi 1 : couverture numérique, mobile money, opérateurs,
services financiers, équipements et zones blanches à la maille **canton (396)**,
avec agrégats **préfecture (39)** et **région (5)**.

- **Backend** : FastAPI + pipeline Python géospatial reproductible.
- **Frontend** : React 19 + Vite + Leaflet + Recharts, design repris de l'Atlas Énergie-Forêt.
- **Données** : Géoportail national (PRISE 2021/2022), RGPH-5 2022, WorldPop 2020,
  OCHA HDX, Banque mondiale WDI + Global Findex 2024.

## Démarrage rapide

Le dépôt contient déjà les données calculées et le site construit. Pour voir le tableau de
bord, les étapes 1 et 2 suffisent. Toutes les commandes se lancent depuis la racine du dépôt.

**Linux et macOS**

```bash
# 1) Environnement Python
python3 -m venv .venv
.venv/bin/pip install -r backend/requirements.txt

# 2) Lancer le site et l'API : http://127.0.0.1:8000
PYTHONPATH=backend .venv/bin/python -m uvicorn app.main:app --host 127.0.0.1 --port 8000
```

**Windows (PowerShell)**

```powershell
# 1) Environnement Python
py -m venv .venv
.venv\Scripts\pip install -r backend\requirements.txt

# 2) Lancer le site et l'API : http://127.0.0.1:8000
$env:PYTHONPATH = "backend"
.venv\Scripts\python -m uvicorn app.main:app --host 127.0.0.1 --port 8000
```

Si le port 8000 est déjà pris, changez le numéro après `--port`.

## Refaire les calculs

Les données brutes ne sont pas dans le dépôt : `download_data.py` les télécharge dans
`backend/data/raw/`. Les fichiers qui ne se téléchargent pas (recensement par préfecture,
limites administratives) sont suivis dans `backend/data/reference/`.

```bash
# Linux et macOS
.venv/bin/python backend/scripts/download_data.py        # données brutes
PYTHONPATH=backend .venv/bin/python -m app.pipeline      # cache, GeoJSON et CSV
.venv/bin/python backend/test_pipeline.py                # contrôle des résultats
```

```powershell
# Windows (PowerShell)
.venv\Scripts\python backend\scripts\download_data.py
$env:PYTHONPATH = "backend"
.venv\Scripts\python -m app.pipeline
.venv\Scripts\python backend\test_pipeline.py
```

Le test lit les données calculées, sans les modifier. Il fonctionne donc aussi sans les données brutes.

## Développer le site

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
cd frontend && npm run build && npm run build:une-page && cd ..
PYTHONPATH=backend .venv/bin/python backend/scripts/exporter_statique.py
cd build/site && vercel deploy --prod
```

## Version « une page » (format Géoportail)

Dans `frontend/une-page/` : un onglet Tableau de bord (3 colonnes, 2 lignes, carte à droite) et un
onglet Méthode et données. Elle réutilise les composants de `frontend/src` et les mêmes données.
Le serveur la sert à l'adresse http://127.0.0.1:8000/une-page/, à côté du site complet.

```bash
cd frontend
npm run dev:une-page      # http://127.0.0.1:5174/une-page/
npm run build:une-page    # régénère frontend/une-page/dist
```

## Pages du site

| Page | Contenu |
|---|---|
| Vue d'ensemble | Habitants en zone blanche, zones à vérifier, petits cantons peu couverts, carte, habitants avec et sans réseau mobile, distance aux services financiers, trajectoire 2030 |
| Carte interactive | 396 cantons, indicateur au choix, couches agences, services, mobile money et santé, fiche canton |
| Régions | Graphique et tableau comparatif des 5 régions |
| Préfectures | Onglets Graphiques, Tableau et Comparer (deux préfectures côte à côte) |
| Cantons & zones blanches | Onglets Graphiques et Tableau, filtres zones blanches, à vérifier et petits cantons, export CSV |
| Opérateurs & mobile money | Points par opérateur, cantons à un seul opérateur, courbe de Lorenz, agences |
| Infrastructures & proximité | Fibre et cuivre, écoles, poste, électricité, eau, services financiers, santé, indice des services publics |
| Comparaison avec les voisins | Banque mondiale sur 6 pays, Findex 2024, écarts entre femmes et hommes |
| Recommandations | Six priorités, zones blanches à vérifier et à couvrir, liste des actions, exports CSV, nouveaux points, scénarios 2030 |
| Méthodologie & qualité | Sources, téléchargements, indicateurs F01 à F40, poids et essais du score, limites, contrôles Q1 à Q4 |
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
  scripts/download_data.py      télécharge les données brutes
  scripts/exporter_statique.py  écrit la copie statique du site dans build/site
  app/config.py                 constantes, rayons, seuils, poids du score, scénarios
  app/pipeline.py               calcul des indicateurs F01 à F40, contrôles, exports
  app/main.py                   API FastAPI et service du site construit
  test_pipeline.py              contrôle des résultats
  data/raw/                     données brutes (hors dépôt, à télécharger)
  data/reference/               fichiers de référence suivis par git
  data/processed/               cache.json, GeoJSON, table_canton.csv (calculés)
frontend/
  src/App.jsx                   navigation, filtres, thème clair ou sombre
  src/pages/                    les 11 pages
  src/components/               carte, indicateurs, barres, panneaux
  dist/                         site construit
docs/
  rapport/Rapport_Defi1.pptx    rapport du défi
  rapport/Rapport_Defi1.pdf     le même rapport en PDF
  NOTE_RAPPORT.md               chiffres et messages pour le rapport
  dictionnaire_kpi/generer.mjs  génère le dictionnaire des KPI
  PLAN_CORRECTION.md            état du projet avant corrections
  historique/                   documents anciens, valeurs périmées
Dictionnaire_KPI_Defi1.pdf      sens, calcul et limites des 40 indicateurs
```

Pour régénérer le dictionnaire (Node, Chrome et `npm install` dans `frontend/` requis), lancez
l'API puis :

```bash
API=http://127.0.0.1:8000 node docs/dictionnaire_kpi/generer.mjs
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
- **Noms de cantons** : 12 cantons sans nom (code seul) et 2 homonymes erronés dans la couche
  des limites sont renommés d'après le canton déclaré par les équipements du Géoportail situés
  dans chaque polygone (`CANTONS_CORRIGES` dans `backend/app/geo.py`).
- **Population** : WorldPop 2020 (raster 100 m) ventilé au canton puis recalé exactement
  sur les totaux RGPH-5 2022 par préfecture (Σ = 8 095 498).
- **Près d'un service numérique** : part des habitants à moins de 15 km d'une agence, 25 km d'un
  datacenter ou 3 km d'un point mobile money, en EPSG:32631. Ce n'est pas la couverture du
  réseau mobile, qui vient du Géoportail.
- **Zone blanche** : couverture mobile sous 50 % et au moins 10 000 habitants. Celles à 0 % sont
  « à vérifier », car ce zéro peut être une donnée non renseignée.
- **Score de priorité** : habitants sans réseau mobile (40 %), habitants loin d'un service (30 %),
  densité de ces habitants (15 %), retard en points mobile money (15 %). Poids choisis par
  l'équipe ; leur effet réel et les essais avec d'autres poids sont dans la page Méthodologie.
- **Statuts** : mesure officielle / estimation / scénario explicites sur chaque KPI.
- **Indicateurs absents** (connectivité écoles, équipement des formations sanitaires) :
  affichés « non disponible », aucune imputation.
- **Contrôles Q1–Q4** recalculés à chaque exécution. Q2, Q3 et Q4 sont en alerte aujourd'hui ; le
  détail est dans la page Méthodologie et dans le dictionnaire.

## Livrables

- `docs/rapport/Rapport_Defi1.pptx` : rapport du défi.
- `Dictionnaire_KPI_Defi1.pdf` : dictionnaire des indicateurs.
- `backend/data/processed/table_canton.csv` : table canton complète (396 lignes, 80 colonnes).
- `backend/data/processed/cache.json` : agrégats et indicateurs pour le rapport.
- `backend/data/processed/*.geojson` : couches cartographiques.
- Archive du dépôt ≤ 20 Mo (données brutes exclues, re-téléchargeables par script).
