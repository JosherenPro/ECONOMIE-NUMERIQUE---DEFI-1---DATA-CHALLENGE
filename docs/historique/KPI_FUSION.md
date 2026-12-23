# Référentiel KPI fusionné — Défi 1 « Économie numérique au Togo »

> **Document historique, valeurs anciennes.** Il décrit le travail d'avant la fusion. Pour les valeurs et définitions actuelles, voir [le dictionnaire des KPI](../../Dictionnaire_KPI_Defi1.pdf) et [le README](../../README.md).

> **Objectif.** Le projet final n'est ni A ni B : c'est **un seul dashboard** qui reprend, pour chaque thème, le KPI le plus fiable, le plus fin et le plus actionnable des deux projets. Ce fichier est la **liste de référence** (F01–F34) à implémenter ; le détail de chaque KPI source (A1–A67, B1–B52) et les anomalies citées (§5.2, §5.3, §6.3) sont dans `KPI_DASHBOARDS.md` (absent du dépôt).
>
> **Étiquettes d'origine** : **[A]** repris de A · **[B]** repris de B · **[A+B]** fusion des deux méthodes · **[FIX]** repris de B avec correction (§5.2–5.3) · **[NEW]** n'existe dans aucun des deux, rendu possible par la fusion.
>
> **Valeurs** : celles de A viennent de `indicators.json`. Les valeurs de B « corrigées » (56,4 % / 76,3 %) sont le recalcul de vérification du §5.2 : elles doivent être **régénérées** par le pipeline fusionné, pas copiées.

## 1. Critères de choix

Un KPI est retenu quand il gagne sur au moins trois des cinq critères ; en cas d'égalité, on garde la version la plus fine ou la plus officielle.

| # | Critère | Question posée |
|---|---|---|
| 1 | Exactitude | Le KPI est-il exempt des anomalies du §5.3 (CRS, double comptage, moyennes non pondérées) ? |
| 2 | Officialité | La source est-elle officielle (Géoportail, INSEED RGPH-5) ou reconstruite ? |
| 3 | Finesse | Quelle maille : canton (396), préfecture (39/51), région (5) ? |
| 4 | Actionnabilité | Le KPI débouche-t-il sur une décision chiffrée (cible, site, budget) ? |
| 5 | Traçabilité | Maille, unité, date et formule sont-elles explicites et comparables ? |

## 2. Socle commun : une décision par brique

| Brique | Choix retenu | Origine | Pourquoi |
|---|---|---|---|
| Population officielle | **RGPH-5 2022** : 8 095 498 hab., total de référence par préfecture | [B] | Source censitaire officielle ; WorldPop 2020 est supérieur de 2,0 % (8 260 805) |
| Ventilation fine | **WorldPop 2020** (100 m) sert de clé de répartition au canton, **recalé sur les totaux RGPH-5** préfecture par préfecture | [A+B] | Seule A descend au canton ; le recalage supprime l'écart de 2 % et la différence de millésime |
| Maille de calcul | **Canton (396)**, agrégé en préfecture puis région | [A] | Les contrastes sont cantonaux (ex. Tchamba, Kpendjal) ; B s'arrête à 39 préfectures |
| Nomenclature | Géoportail pour le calcul, **table de passage (crosswalk) vers OCHA 39 préfectures** pour le comparateur et la carte | [A+B] | Corrige l'anomalie §5.3 n°5 (51 vs 39) |
| Registre des points | Registre unique : dédoublonnage de B (`nom_norm`, lon/lat arrondies) + catégories opérateur de A (mono Togocom / mono Moov / multi / non précisé) | [A+B] | B dédoublonne mais double-compte ; A classe correctement les opérateurs |
| Couverture | **Trois niveaux** : officiel 20 km (référence), proximité population (1 km et 5 km), modèle paramétrable 15/25/3 km | [A+B] | Voir F11–F13 ; toujours afficher rayon, unité et niveau |
| Concentration | **Gini + Lorenz** (A) **et** **Duncan** (B), à la même maille | [A+B] | Métriques complémentaires, non équivalentes (§5.4) |
| Priorité | **Score pondéré à poids explicites** (B) sur couverture corrigée, contrôlé par l'**indice d'accès** (A) | [B]+[A] | Score actionnable + indice distributionnel pour vérifier |
| Recommandations | **Cibles quantifiées** (B) + **optimisation de sites** et **scénarios 2030** (A) | [A+B] | A planifie, B prescrit : les deux sont nécessaires |
| Moyennes | Toutes **pondérées par la population** ; une moyenne simple est nommée « moyenne des mailles » | [FIX] | Corrige §5.3 n°6 et n°8 |

## 3. Catalogue des KPI fusionnés

#### Thème 1 — Contexte et démographie

| ID | KPI fusionné | Origine | Définition / formule retenue | Sources |
|---|---|---|---|---|
| F01 | Population totale | [A+B] | `Σ pop(canton)` recalée sur RGPH-5 = **8 095 498** ; WorldPop n'est que la clé de répartition | A1, B1, B51 |
| F02 | Superficie, densité, habitants par km² | [A+B] | `densité = pop RGPH-5 / area_km²` au canton, agrégée par somme (jamais par moyenne de densités) | A24, B5 |
| F03 | Cantons les plus peuplés, quintiles de densité | [A] | Top 10 et quintiles au canton ; B n'a pas cette finesse | A26 |
| F04 | Corrélations densité–couverture (ρ ≈ 0,56) et population–points MM (ρ ≈ 0,76) | [A] | Spearman sur 396 cantons ; test de cohérence de l'offre | A25 |

#### Thème 2 — Infrastructures et opérateurs

| ID | KPI fusionné | Origine | Définition / formule retenue | Sources |
|---|---|---|---|---|
| F05 | Agences télécom (total, par opérateur, par région) | [A+B] | **90** = 62 Togocom + 28 Moov + 0 Canal+ ; vue canton de A, liste opérateur de B | A2, A9, A12, B3, B41 |
| F06 | Agents mobile money par catégorie d'opérateur | [A] **[FIX B8]** | mono Togocom **4 773** + mono Moov **1 018** + multi **12 649** + non précisé **1 348** = **19 788** ; parts calculées sur les points, jamais sur les occurrences | A3, A16 (remplace B8, B40) |
| F07 | Datacenters et concentration dans le Grand Lomé | [A+B] | **3** sites ; part Grand Lomé des points (B) ; pilier D2 (second site hors Golfe) | A4, B3, B39 |
| F08 | Habitants par agence, habitants par point MM, agents MM pour 1 000 hab. | [A+B] | Dénominateur RGPH-5 ; unité « point » ; B ajoute les 2,44 agents/1 000 hab. | A15, B2, B5 |
| F09 | Ancienneté et jours d'ouverture des agences | [A] | Années de création et jours déclarés ; seul A les exploite | A10, A11 |
| F10 | Cantons sans agence, sans point MM, mono-opérateur | [A] | **350**, **23**, mono-opérateur ; maille canton | A13, A19, A20 |

#### Thème 3 — Couverture et zones blanches

| ID | KPI fusionné | Origine | Définition / formule retenue | Sources |
|---|---|---|---|---|
| F11 | Couverture mobile officielle pondérée (20 km) | [A] | `Σ pop × couv_pct / Σ pop` = **88,5 %** ; déclinaison régionale **pondérée** ; la moyenne simple (79,6 %) n'apparaît qu'en note | A5, A7, A29 |
| F12 | Population à moins de 1 km / 5 km d'un point MM, à moins de 5 km d'une agence | [A] | Buffers rasterisés sur la population : **68,7 %**, **92,8 %**, **50,1 %** ; aucune hypothèse de répartition uniforme | A14, A17, A18 |
| F13 | Couverture combinée paramétrable (agence 15 km, datacenter 25 km, agent MM 3 km) | [A+B] **[FIX]** | Rayons et union des trois types repris de B ; **calcul sur le raster de population** (A) après reprojection en EPSG:32631 ; au niveau canton, puis agrégé | B6, B17 (modèle) + A (méthode) |
| F14 | Zones blanches à deux étages | [A+B] | **Étage 1 (A)** : couverture < 50 % **et** pop ≥ 10 000 → **34 cantons, 694 317 hab.** ; **Étage 2 (B)** : classement de ces territoires par le score F26 | A27, A28, B32–B38 |
| F15 | Plus grand canton isolé et tableau top 25 | [A] | Tchamba (41 982 hab.) en tête ; export | A30, A31 |
| F16 | Écoles et enseignement supérieur en zone blanche | [A] | Écoles en zone blanche ; 154 établissements supérieurs dont 114 en Maritime | A39, A40 |

#### Thème 4 — Mobile money et inclusion financière

| ID | KPI fusionné | Origine | Définition / formule retenue | Sources |
|---|---|---|---|---|
| F17 | Habitants par point MM, cantons sans point MM, parts de marché MM | [A] | Au canton ; parts par catégorie de F06 | A15, A16, A19 |
| F18 | Services financiers : banques, microfinance, poste, GAB ; ratio MM / (banques + microfinance) ; cantons où le MM est seul | [A] | B n'a aucun service d'appui | A33–A37, A41, A42 |
| F19 | Marchés sans point MM à moins de 1 km | [A] | 286 marchés sur 1 078 | A38 |
| F20 | Inclusion Findex : compte, compte MM, écart de genre, « agents trop loin », paiement numérique, épargne, trajectoire 2011–2024 | [A] | Togo 57,43 % compte total, 47,99 % compte MM, 26,3 pts d'écart de genre | A49–A55 |
| F21 | Distance au réseau routier (enclavement) | [A] | `sjoin_nearest` en UTM 31N ; entre dans l'indice F25 | A43 |

#### Thème 5 — Concentration et inégalités

| ID | KPI fusionné | Origine | Définition / formule retenue | Sources |
|---|---|---|---|---|
| F22 | Gini des points MM, courbe de Lorenz, part du top 10 % des cantons | [A] | Gini 0,767 ; top 10 % = 69,6 % | A21–A23 |
| F23 | Indices de dissimilarité de Duncan et parts Grand Lomé / top 3 | [B] **[NEW]** | `0,5 × Σ |part_pop − part_valeur|` ; **recalculé au canton**, en plus de la région et de la préfecture ; Grand Lomé : 32,94 % des agents pour 27,03 % de la population | B4, B9 |

#### Thème 6 — Priorisation

| ID | KPI fusionné | Origine | Définition / formule retenue | Sources |
|---|---|---|---|---|
| F24 | Écart de service mobile money | [B] | `max(0, agents_par_1000_national − agents_par_1000(territoire))` ; composante « service » du score | B18 |
| F25 | Indice d'accès composite | [A] | Moyenne de rangs percentiles par canton, ∈ [0, 100] ; sert de **contre-vérification** de F26 (corrélation de rang à publier) | A6 |
| F26 | Score de priorité unifié | [B] **[FIX]** | `100 × (0,50 × pop_non_couverte + 0,35 × densité_non_couverte + 0,15 × écart_service)`, chaque terme normalisé ; **calculé au canton avec F13 corrigé**, agrégé par préfecture ; analyse de sensibilité des poids | B19, B15, B16 |
| F27 | Niveau de priorité (Haute / Moyenne / Faible) | [B] **[FIX]** | Seuils **recalibrés** sur la distribution corrigée (les seuils 60/30 donnaient 2 / 0 / 37) | B14, B20 |

#### Thème 7 — Recommandations et prospective

| ID | KPI fusionné | Origine | Définition / formule retenue | Sources |
|---|---|---|---|---|
| F28 | Cibles d'agents MM et d'agences par territoire | [B] | `cible = ceil(pop / ratio_national)` ; `manquant = max(0, cible − existant)` ; plancher d'une agence par préfecture | B43, B44 |
| F29 | Sites MM optimisés et courbe de rendement décroissant | [A] | Glouton, rayon 1 km, k ∈ {25, 50, 100, 200, 300} : **300 sites, +214 319 hab., 68,6 % → 71,2 %** | A56–A60 |
| F30 | Impact estimé **incrémental** | [A+B] **[FIX B45]** | Population nouvellement couverte par action (méthode A58), sans compter deux fois la même personne ; remplace `impact = population_non_couverte` | A58, B45 |
| F31 | Scénarios 2030 et besoins d'investissement | [A] | Tendanciel 455 541 hab. en zone blanche, Accéléré 208 202, Ambitieux 50 766 ; 60 / 220 / 480 M$ | A61–A67 |
| F32 | Alertes de parité entre opérateurs | [B] | Activées une fois F26 recalculé (0 alerte aujourd'hui, faute de score fiable) | B47 |
| F33 | Table unique de recommandations | [A+B] | Colonnes : pilier (A), territoire, quantité (F28), impact incrémental (F30), priorité (F27), filtres, tri et export CSV (B48) | A60, 5 piliers, B42, B48 |

#### Thème 8 — Benchmark régional

| ID | KPI fusionné | Origine | Définition / formule retenue | Sources |
|---|---|---|---|---|
| F34 | Utilisateurs d'Internet, abonnements mobiles, haut débit fixe, PIB par habitant, trajectoire 2000–2024 | [A] | Togo 39,48 % d'internautes, 80,8 abonnements/100 hab., 1,42 haut débit fixe/100 hab. ; 6 pays CEDEAO | A44–A48 |

#### Thème 9 — Qualité et transparence (nouveau)

| ID | KPI de contrôle | Origine | Règle |
|---|---|---|---|
| Q1 | Contrôles de cohérence | [NEW] | Σ cantons = Σ préfectures = total ; couverture ∈ [0, 100] et > 0 ; population couverte ≤ population totale ; Σ catégories opérateur = nombre de points |
| Q2 | Écart WorldPop / RGPH-5 par préfecture | [NEW] | `pop_WorldPop / pop_RGPH-5 − 1` avant recalage ; alerte au-delà d'un seuil fixé |
| Q3 | Complétude du crosswalk 51 ↔ 39 | [NEW] | 100 % des cantons rattachés à une préfecture OCHA |
| Q4 | Fraîcheur des données | [NEW] | `generated_at` du cache, millésime de chaque couche (PRISE 2021/2022, WorldPop 2020, RGPH-5 2022, Findex 2024) |

## 4. KPI écartés ou reformulés

| KPI source | Décision | Raison | Remplacé par |
|---|---|---|---|
| B8, B40 — agents par opérateur (17 422 + 13 667 = 31 089) | **Écarté** | Double comptage des 12 649 points multi-opérateurs | F06 |
| B6, B17 — couverture 0 % du cache livré | **Écarté tel quel** | Mismatch de CRS (§5.2) ; le modèle est conservé, la valeur est régénérée | F13 |
| B45 — impact = population non couverte | **Reformulé** | Non incrémental ; compte plusieurs fois les mêmes habitants | F30 |
| B46 — priorité des datacenters (`100 − 3 × index`) et Canal+ (55) | **Écarté** | Valeurs fixées par construction, sans mesure sous-jacente | Recommandation qualitative D2 dans F33 |
| B13 — `ratio_adequation_agents` | **Écarté** | Mélange hab./agent et agents/1 000 hab. | F08 (deux ratios séparés et nommés) |
| B7 — « desservie / à renforcer » par rapport à la médiane des 5 régions | **Reformulé** | Par construction, une partie des régions est toujours « à renforcer » | Comparaison à la moyenne nationale pondérée (2,44) |
| Page Régions de B — moyenne simple des 5 régions (population moyenne 1 619 100) | **Écarté** | Sous-estime le national (8 095 498) | Moyenne pondérée ou libellé « moyenne des régions » |
| A7, A29 — moyennes régionales non pondérées (Centrale 41,8 %, Maritime 94,5 %) | **Reformulé** | Les petits cantons pèsent trop ; 9 points d'écart avec le national pondéré | F11 pondéré |
| A1, A24 — population WorldPop 2020 | **Reformulé** | Millésime différent et +2,0 % par rapport au census | F01 recalée RGPH-5 |

## 5. Ce que le dashboard fusionné apporte en plus

- **Couverture réelle au canton** (F13) : le modèle paramétrable de B, appliqué à la population raster de A, supprime l'hypothèse de répartition uniforme et l'écart entre surface et population.
- **Concentration à trois échelles** (F23) : Duncan calculé du canton à la région, à rapprocher du Gini de F22.
- **Priorité unifiée** (F26 + F25) : un score actionnable, vérifié par un indice de rangs indépendant ; si les deux classements divergent fortement, c'est un signal de qualité.
- **Recommandations chiffrées et non redondantes** (F28 + F29 + F30) : cibles par territoire, sites précis et impact incrémental dans la même table.
- **Trois statuts de valeur** dans l'interface, comme proposé au §6.3 : **mesure officielle** (F11, F20, F34), **estimation** (F12, F13, F26, F28, F29) et **scénario** (F31).

## 6. Pages cibles du dashboard fusionné

| Page | KPI | Vient de |
|---|---|---|
| Vue d'ensemble | F01, F02, F05–F08, F11, F13 (jauge), F23 (résumé) | B (cartes, jauge) + A (valeurs nationales) |
| Territoires (région, préfecture, canton) | F03, F08, F13, F26, comparateur de 2 territoires | B (comparateur, 6 métriques commutables) + A (cantons) |
| Carte | Couches F05–F07, F13, F14, F25, F26 | B (fiches détail) + A (cartes cantonales) |
| Infrastructures et opérateurs | F05–F10, registre filtrable | B (registre, pagination) + A (opérateurs corrects) |
| Mobile money et inclusion | F17–F22 | A |
| Couverture et zones blanches | F11–F16, F27 | A + B (radar, filtres de niveau et seuil) |
| Priorisation et recommandations | F24–F33, exports | B (filtres, export CSV) + A (optimisation, scénarios) |
| Benchmark | F20, F34 | A |
| Méthodologie et qualité | Q1–Q4, limites (PRISE 2021/2022, Canal+ vide, 20 km surestimé) | A + B |

## 7. Traçabilité : où va chaque KPI source

| KPI source | Devient | | KPI source | Devient |
|---|---|---|---|---|
| A1 | F01 | | B1 | F01 |
| A2, A9, A12 | F05 | | B2 | F08 |
| A3, A16 | F06 | | B3, B39 | F05, F07 |
| A4 | F07 | | B4, B9 | F23 |
| A5 | F11 | | B5 | F02, F08 |
| A6 | F25 | | B6, B17 | F13 |
| A7, A29 | F11 (pondéré) | | B7 | Reformulé (§4) |
| A8 | Contexte (396 cantons) | | B8, B40 | Écarté → F06 |
| A10, A11 | F09 | | B10–B12 | Page Territoires |
| A13, A19, A20 | F10 | | B13 | Écarté → F08 |
| A14, A17, A18 | F12 | | B14, B20 | F27 |
| A15 | F08, F17 | | B15, B16 | F26 (après correction) |
| A21–A23 | F22 | | B18 | F24 |
| A24–A26 | F02–F04 | | B19 | F26 |
| A27, A28 | F14 | | B21 | Comparateur (page Territoires) |
| A30, A31, A32 | F15, F14 | | B22, B38 | Filtres et export |
| A33–A37, A41, A42 | F18 | | B23–B28, B31 | Page Carte |
| A38 | F19 | | B29, B30, B41 | Page Infrastructures |
| A39, A40 | F16 | | B32–B37 | F14 (étage 2) |
| A43 | F21 | | B42 | F33 |
| A44–A48 | F34 | | B43, B44 | F28 |
| A49–A55 | F20 | | B45 | Reformulé → F30 |
| A56–A60 | F29 | | B46 | Écarté (datacenters, Canal+) |
| A61–A67 | F31 | | B47 | F32 |
| 5 piliers, 14 actions | F33 | | B48 | Export F33 |
| | | | B49–B52 | Page Méthodologie |
