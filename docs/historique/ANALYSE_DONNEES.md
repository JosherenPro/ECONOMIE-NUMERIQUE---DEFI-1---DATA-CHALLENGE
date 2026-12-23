# Analyse des données et des deux projets — Défi 1 « Économie numérique au Togo »

> **Document historique, valeurs anciennes.** Il décrit le travail d'avant la fusion. Pour les valeurs et définitions actuelles, voir [le dictionnaire des KPI](../../Dictionnaire_KPI_Defi1.pdf) et [le README](../../README.md).

> **Objet.** État des lieux avant fusion : ce que demande le défi, ce que la plateforme met à disposition, ce que chacun des deux projets a fait des données, ce qui reste inexploité, et ce que le développeur doit retenir de la documentation.
>
> **Équipe.** Documentation : vous · Développement : votre coéquipier.
> **Projet A** (vous) : dépôt [JosherenPro/togo-ai-lab-challenges, `eco_num/def1`](https://github.com/JosherenPro/togo-ai-lab-challenges/tree/main/eco_num/def1) · application [eco-num.streamlit.app](https://eco-num.streamlit.app/).
> **Projet B** (coéquipier) : dépôt [thedoombee/Atlasdunumerique](https://github.com/thedoombee/Atlasdunumerique) · application [atlasdunumerique.vercel.app](https://atlasdunumerique.vercel.app/).
>
> **Ce qui a été consulté.** Dossier local `def1` (code, données brutes, `DEFI.md`, `README.md`, `open_data_config.json`, `indicators.json`) ; README et `coverage_model.py` du dépôt B sur GitHub. **Non consultés** : la page du défi sur datalab.gouv.tg (elle ne contient que le titre et des métadonnées dans sa version lisible hors navigateur), le dépôt A sur GitHub (accès refusé aux robots, remplacé par la copie locale) et les deux applications en ligne.
>
> **Documents liés** : `Dictionnaire_KPI_Defi1.pdf` (à la racine du dépôt) (fiche de chaque KPI) · `KPI_FUSION.md` (choix A/B) · `KPI_DASHBOARDS.md` (absent du dépôt) (analyse détaillée des deux projets).

---

## 1. Cadre officiel du défi (d'après `DEFI.md`)

**Problème.** Le Togo veut faire du numérique un levier d'inclusion. Les agences des opérateurs (Togocom, Moov, CANAL+) et les centres de données sont concentrés en Maritime, tandis que de nombreux cantons du Centre, des Savanes et de la Kara cumulent faible couverture mobile et éloignement des points de service. Il faut produire un tableau de bord de diagnostic et des recommandations pour prioriser l'extension de la connectivité.

**Cinq objectifs officiels**
1. Cartographier la répartition spatiale des agences d'opérateurs et des centres de données.
2. Analyser la couverture des services numériques (mobile money) et son adéquation avec la population.
3. Mettre en regard la localisation des infrastructures et la densité démographique par subdivision.
4. Évaluer la couverture du réseau mobile et identifier les zones blanches.
5. Proposer des recommandations ciblées.

**Livrables et règles**

| Livrable | Format | Contrainte |
|---|---|---|
| Tableau de bord interactif | `.zip` (Power BI `.pbix` ou Python) | ≤ 20 Mo |
| Rapport de restitution | PowerPoint | ≤ 10 diapositives |
| Code source (bonus) | GitHub public | reproductible |

Trois soumissions maximum par participant ; formats acceptés PPTX et DOCX.

**Critères d'évaluation (20 points)**

| Critère | Points |
|---|---|
| Pertinence des analyses, compréhension des données, qualité des conclusions | **8** |
| Ergonomie, clarté visuelle, navigation | 4 |
| Richesse des interactions, filtres, fluidité | 4 |
| Structure, méthodologie et qualité rédactionnelle du rapport | 4 |

**Calendrier indiqué dans `DEFI.md`** : lancement 7 septembre 2026, clôture 14 septembre 2026 à 23 h UTC, résultats 18 septembre 2026. Ces dates sont passées : si une nouvelle phase ou une nouvelle échéance existe pour la version fusionnée, elle n'apparaît dans aucun des fichiers consultés.

**À retenir pour la fusion** : 12 points sur 20 (8 pour les analyses, 4 pour la méthodologie du rapport) portent sur la qualité de l'analyse et de la méthodologie. Un référentiel de KPI documenté et sans anomalie pèse donc directement sur la note.

---

## 2. Données de la plateforme (Géoportail national)

Le fichier `data/raw/geodata/open_data_config.json` est la configuration de l'API `api.geodata.gouv.tg` pour l'espace du défi. Il décrit tout ce que la plateforme expose.

| Rubrique | Open data | Non open data |
|---|---|---|
| Couches géographiques | **177** | 277 |
| Indicateurs calculés | **239** | 130 |
| Subdivisions | 5 niveaux | — |

- **Source de collecte** : campagne PRISE 2021/2022 pour les 177 couches open data.
- **Licence** (indiquée dans le README de A) : CC-BY 4.0 pour le Géoportail, WorldPop et la Banque mondiale.
- **Couches du défi** : agences Télécom, Moov, Togocom, CANAL+, datacenters, agents mobile money.
- **Limites connues de ces données** : couche CANAL+ vide ; champs d'enquête détaillés (personnel, genre, électricité) majoritairement non renseignés ; l'indicateur de couverture mobile à 20 km surestime la couverture réelle.
- **Données externes ajoutées par les équipes** : WorldPop 2020 (raster), Banque mondiale WDI et Global Findex 2024 (projet A) ; INSEED RGPH-5 2022 et OCHA COD-AB (projet B).

---

## 3. Ce que chaque projet a fait des données

### 3.1 Projet A — dashboard Streamlit (maille canton)

| Aspect | Contenu |
|---|---|
| Données plateforme | 6 couches du défi + 8 couches d'appui (banques, microfinance, poste, distributeurs, marchés, écoles primaires, enseignement supérieur, routes) = **14 couches sur 177** ; **8 indicateurs cantonaux** sur 239 ; subdivisions (396 cantons, 51 préfectures, 5 régions) |
| Données externes | WorldPop 2020 (100 m), Banque mondiale WDI (6 pays, 2000–2024), Global Findex 2024 |
| Traitement | Pipeline `src/analyze.py` : jointure spatiale points → cantons, statistiques zonales sur le raster, buffers rasterisés (1 km et 5 km), Gini et Lorenz, optimisation gloutonne, distance à la route, zones blanches, scénarios |
| Sorties | `data/processed/indicators.json` (39 colonnes par canton + agrégats), dashboard à 10–11 onglets en 3 langues (français, anglais, éwé), rapport PowerPoint et PDF |
| Chiffres clés | 396 cantons ; 8 260 805 hab. ; 90 agences ; 19 788 points MM ; couverture 88,5 % ; **34 cantons / 694 317 hab. en zone blanche** ; 300 sites optimisés (+214 319 hab.) ; Gini 0,767 |

**Forces** : maille fine ; indicateurs officiels recoupés par un recalcul sur raster ; large couverture thématique (services d'appui, genre, benchmark, scénarios) ; classification correcte des opérateurs (mono, multi, non précisé) ; pipeline reproductible `raw → processed → dashboard`.
**Limites** : population WorldPop 2020 non officielle (+2,0 % par rapport au recensement) ; moyennes régionales non pondérées ; recommandations surtout qualitatives ; indicateur à 20 km optimiste ; petites différences entre sommes cantonales et totaux (marchés 1 075 / 1 078, écoles 8 139 / 8 165).

### 3.2 Projet B — Atlas du numérique (maille préfecture)

| Aspect | Contenu |
|---|---|
| Données plateforme | Les **6 couches du défi seulement** (6 sur 177) ; aucun des 239 indicateurs officiels |
| Données externes | INSEED RGPH-5 2022 (CSV de 39 préfectures) ; OCHA HDX COD-AB v02 (ADM1 et ADM2) |
| Traitement | Pipeline en trois étapes (`refresh_data.py`) : ingestion et dédoublonnage → analyse (buffers 15 km / 25 km / 3 km, scores, dissimilarité de Duncan, recommandations) → cache JSON consommé par l'API FastAPI |
| Sorties | `analysis_cache.json`, `infrastructures.parquet` (19 881 objets), GeoJSON ; application React/Vite, Leaflet, Recharts, 9 pages en 3 groupes (Principal, Données, Pilotage), déployée sur Vercel |
| Chiffres clés | 39 préfectures ; 8 095 498 hab. ; 19 881 infrastructures ; 2,44 agents MM / 1 000 hab. ; score de priorité 50/35/15 ; 4 indices de Duncan |

**Forces** : population officielle RGPH-5 ; modèle de couverture explicite et paramétrable (rayons dans `config.py`) ; recommandations quantifiées par préfecture ; interface de type produit (carte, registre, comparateur, filtres, exports) ; séparation nette ingestion / analyse / API / interface.
**Limites** (reconnues dans son propre README) : estimation théorique, rayons non calibrés sur des mesures de terrain ; population supposée uniformément répartie dans la préfecture ; pas de fibre, de 4G/5G, de prix ni d'usage ; pas de schéma de colonnes documenté. Voir aussi les anomalies de la section 5.

### 3.3 Utilisation comparée des données de la plateforme

| Donnée | Projet A | Projet B |
|---|---|---|
| Agences Télécom / Moov / Togocom | oui | oui |
| Agences CANAL+ (vide) | oui, documentée | oui |
| Datacenters | oui | oui |
| Agents mobile money | oui | oui |
| Banques, microfinance, poste, distributeurs | oui | non |
| Marchés, écoles, enseignement supérieur | oui | non |
| Réseau routier | oui | non |
| Indicateurs officiels cantonaux (couverture 20 km, MM 1 km, Togocom 5 km…) | oui (8) | non |
| Population | WorldPop 2020 | RGPH-5 2022 |
| Limites administratives | Géoportail | OCHA COD-AB |
| Banque mondiale, Findex | oui | non |

Les deux projets s'appuient sur **le même noyau de 6 couches**, avec les mêmes effectifs (90 agences, 19 788 points MM, 3 datacenters). Ils diffèrent par la population, les limites administratives et la méthode de couverture, ce qui rend leurs taux non comparables (voir `KPI_DASHBOARDS.md` (absent du dépôt), §5.1).

---

## 4. Données de la plateforme encore inexploitées

Le catalogue contient des éléments directement utiles au défi que **ni A ni B n'exploitent**. Les définitions viennent de `open_data_config.json` ; la présence réelle de valeurs doit être testée par l'API avant de s'engager (A signale déjà que les indicateurs scolaires numériques sont peu exploitables).

| Thème | Éléments du catalogue | Intérêt pour le dashboard |
|---|---|---|
| Réseau fibre et cuivre | Longueur du réseau fibre enterré, fibre aérien, ADSL et cuivre enterré | Seule trace de l'infrastructure filaire ; complète le mobile |
| Connectivité des écoles | « Proportion d'élèves dans une école connectée à internet » ; « Proportion d'écoles disposant d'une salle informatique » | Lien direct avec l'inclusion numérique (objectif élargi 3.17) |
| Électrification | Proportion d'écoles et d'élèves en école électrifiée ; établissements à plus de 2 km du réseau BT ; habitants à moins de 50 m du réseau BT ; formations sanitaires à plus de 2 km du réseau BT | L'électricité conditionne l'installation d'antennes et de points de service |
| Services financiers | Habitants à plus de 10 km d'un établissement bancaire, de microfinance ou d'assurance ; agences d'assurance ; zones de 5 km autour des banques | Complète F18 avec une mesure de population, pas seulement de comptage |
| Réseaux de proximité | Proportion d'habitants à moins de 5 km d'une agence de la Poste, de la CEET, de la TdE | Comparaison du maillage numérique à d'autres services publics |
| Santé | Formations sanitaires, zones de 5 km autour des cases de santé et USP | Priorisation des raccordements de centres de santé (action A3 du pilier A) |

---

## 5. Points de vigilance avant la fusion

| # | Sujet | Constat | Conséquence |
|---|---|---|---|
| 1 | Bug de projection dans B | `compute_coverage` : les points sont reprojetés en mètres, les polygones de préfectures sont utilisés tels quels dans `_coverage_ratio`. La page GitHub consultée (branche principale) ne montre aucun `to_crs` sur les préfectures. À confirmer en lisant l'appelant et `config.COUNTRY_EPSG` | Couvertures à 0 % dans le cache, scores et recommandations faussés (détail dans `KPI_DASHBOARDS.md` (absent du dépôt), §5.2) |
| 2 | Double comptage des opérateurs dans B | Éclatement de la colonne `operateurs` : 31 089 occurrences pour 19 788 points | Parts de marché fausses ; A applique déjà la bonne classification |
| 3 | Deux populations | WorldPop 2020 (8 260 805) et RGPH-5 2022 (8 095 498) | Recalage de WorldPop sur le recensement |
| 4 | Deux nomenclatures | 51 préfectures (Géoportail) contre 39 (OCHA) | Table de passage à construire avant toute agrégation commune |
| 5 | Deux définitions de la couverture | Indicateur officiel 20 km et buffers rasterisés (A) ; buffers surfaciques 15 / 25 / 3 km (B) | Taux non comparables tant que rayon, unité et méthode ne sont pas alignés |
| 6 | Fraîcheur | Campagne PRISE 2021/2022 ; WorldPop 2020 ; RGPH-5 2022 ; Findex 2024 | Afficher le millésime de chaque donnée |
| 7 | Taille du livrable | Archive de A : environ 0,5 Mo ; limite du défi : 20 Mo | Marge confortable ; le raster WorldPop (4,2 Mo) et les couches brutes (140 Mo) ne doivent pas entrer dans l'archive : ne livrer que les données traitées |

---

## 6. Répartition du travail et ce que le développeur doit recevoir

| Rôle | Responsabilités |
|---|---|
| **Documentation (vous)** | Tenir le référentiel de KPI à jour ; documenter sources, colonnes, formules et limites ; préparer le rapport de restitution ; vérifier que chaque chiffre affiché correspond à une fiche KPI |
| **Développement (coéquipier)** | Pipeline unique ; correction du CRS et du double comptage ; implémentation des KPI F01–F34 ; interface ; déploiement |

**Documents à transmettre au développeur comme spécification**
1. `KPI_FUSION.md` : quels KPI garder, ce qui est écarté et pourquoi.
2. `Dictionnaire_KPI_Defi1.pdf` (à la racine du dépôt) : formule, jeux de données et colonnes de chaque KPI, plus les colonnes nouvelles à créer dans la table canton.
3. `KPI_DASHBOARDS.md` (absent du dépôt) : détail des fiches sources et des anomalies, section 5.

**Ordre de travail suggéré (issu de la section 6 de `KPI_DASHBOARDS.md` (absent du dépôt))**
1. Corriger le CRS et le double comptage dans B, et ajouter les contrôles Q1 (couverture non nulle, population couverte ≤ population).
2. Construire la table de passage 51 ↔ 39 et le recalage WorldPop / RGPH-5.
3. Produire la table canton fusionnée (colonnes de la section 1 du dictionnaire) et régénérer F13, F26, F27, F28, F30.
4. Brancher l'interface sur ce cache unique ; distinguer « mesure officielle », « estimation » et « scénario ».
5. Mettre à jour le dictionnaire avec les valeurs régénérées (les mentions « à régénérer »).

**Questions ouvertes pour l'équipe**
- Existe-t-il une nouvelle échéance ou un nouveau cadre pour la version fusionnée (les dates de `DEFI.md` sont passées) ?
- Quelle technologie pour l'interface finale : React de B, Streamlit de A ou les deux ? Le défi accepte Power BI ou Python en archive de 20 Mo maximum, ce qui n'impose pas le déploiement Vercel mais impose un livrable autonome.
- Veut-on tester les indicateurs inexploités de la section 4 (fibre, écoles connectées, électrification) avant de figer la liste des KPI ?

---

## Sources

- `DEFI.md`, `README.md`, `data/raw/geodata/open_data_config.json`, `data/processed/indicators.json` (dossier local `def1`).
- [README du dépôt B](https://github.com/thedoombee/Atlasdunumerique) et [`coverage_model.py`](https://github.com/thedoombee/Atlasdunumerique/blob/main/backend/app/analysis/coverage_model.py).
- Page du défi : [datalab.gouv.tg](https://datalab.gouv.tg/data-challenges/defis/economie-numerique-defi-1) (contenu non lisible hors navigateur).
