# Dictionnaire des KPI du dashboard fusionné — Défi 1 « Économie numérique au Togo »

> **Objet.** Présenter **chaque KPI du dashboard fusionné** (projets A et B réunis) avec : sa **définition**, sa **formule**, les **jeux de données et colonnes** utilisés pour le calculer, sa **valeur de référence** et son **explication**.
>
> **Lecture des fiches**
> - **Origine** : **[A]** repris de A (dashboard Streamlit, maille canton) · **[B]** repris de B (AtlasduNumerique, maille préfecture) · **[A+B]** fusion · **[FIX]** repris de B avec correction · **[NEW]** créé par la fusion.
> - **Valeur** : valeur du dernier pipeline du projet d'origine. Les valeurs marquées *« à régénérer »* dépendent de la correction du CRS de B (EPSG:32631) et du recalage RGPH-5 : elles doivent être recalculées par le pipeline fusionné.
> - **Colonnes** : noms exacts des colonnes de `indicators.json` (A) et de `analysis_cache.json` / `infrastructures.parquet` (B) ; les colonnes **nouvelles** du pipeline fusionné sont marquées *(nouvelle)*.
>
> **Documents liés** : `KPI_FUSION.md` (choix et traçabilité A/B) · `../KPI_DASHBOARDS.md` (fiches détaillées des 67 KPI de A et des 52 KPI de B, anomalies §5.2 et §5.3).
>
> **Noms affichés à l'écran** : le dashboard emploie des noms plus courants que ce dictionnaire, définis dans sa page **Lexique**. Par exemple, « couverture combinée » (`couverture_combinee_pct`) s'affiche **« Près d'un service numérique »**, « déficit d'agents » **« Points à ajouter »** et « indice de proximité » **« Indice des services publics »**.

---

## Sommaire

1. [Jeux de données du dashboard fusionné](#1-jeux-de-données-du-dashboard-fusionné)
2. [Contexte et démographie (F01–F04)](#2-contexte-et-démographie-f01f04)
3. [Infrastructures et opérateurs (F05–F10)](#3-infrastructures-et-opérateurs-f05f10)
4. [Couverture et zones blanches (F11–F16)](#4-couverture-et-zones-blanches-f11f16)
5. [Mobile money et inclusion financière (F17–F21)](#5-mobile-money-et-inclusion-financière-f17f21)
6. [Concentration et inégalités (F22–F23)](#6-concentration-et-inégalités-f22f23)
7. [Priorisation (F24–F27)](#7-priorisation-f24f27)
8. [Recommandations et prospective (F28–F33)](#8-recommandations-et-prospective-f28f33)
9. [Benchmark régional (F34)](#9-benchmark-régional-f34)
10. [Contrôles qualité (Q1–Q4)](#10-contrôles-qualité-q1q4)

---

## 1. Jeux de données du dashboard fusionné

| ID | Jeu de données | Source / fichier | Format | Volume | Colonnes clés | Rôle |
|---|---|---|---|---|---|---|
| D1 | Population censitaire RGPH-5 2022 | INSEED, `prefectures_population_rgph5_2022.csv` | CSV | 39 lignes, 8 095 498 hab. | `prefecture`, `population_total`, `population_male`, `population_female` | Total de référence par préfecture |
| D2 | Population raster WorldPop 2020 | `tgo_ppp_2020_UNadj_constrained.tif` | GeoTIFF 100 m | Togo | valeur de cellule = habitants | Clé de ventilation au canton ; calcul des buffers de population |
| D3 | Subdivisions administratives Géoportail | `api.geodata.gouv.tg` | GeoJSON polygones | 396 cantons / 51 préfectures / 5 régions | `canton_id`, noms, codes région / préfecture / commune | Maille de calcul |
| D4 | Limites OCHA COD-AB v02 | HDX | GeoJSON polygones | 40 ADM2 → 39 préfectures ; 5 régions | `adm1_name`, `adm2_name`, `adm1_pcode`, `adm2_pcode`, `area_sqkm` | Nomenclature de sortie, comparateur et carte, via le crosswalk |
| D5 | Registre des points numériques | Géoportail, campagne PRISE 2021/2022 | GeoJSON points | 90 agences (62 Togocom, 28 Moov, 0 Canal+) ; 3 datacenters ; 19 788 agents MM | `region_nom_bdd`, `prefecture_nom_bdd`, `canton_nom_bdd`, `etab_nom`, `etab_jour`, `etab_creation_date`, `activite_categorie`, `operateur` ; `terrain` (datacenters) | Comptages, opérateurs, buffers |
| D6 | Indicateurs cantonaux officiels | `indicateurs_cantonaux.geojson` | GeoJSON | 396 cantons, 8 indicateurs | `couverture_mobile_pct`, `mm_1km_pct`, `togocom_5km_pct`, `habitants_par_mm`, `postes_indic`, `n_marches_indic`, `habitants_pres_marche`, `habitants_pres_ecole` | Valeurs officielles de référence |
| D7 | Couches d'appui | Géoportail | GeoJSON | `banques` 247 · `microfinance` 412 · `postes` 95 · `distributeurs` 184 · `marches` 1 078 · `ecoles` 8 165 · `superieur` 154 · `routes` (lignes) | noms, localisation, géométrie | Services d'appui, enclavement |
| D8 | Banque mondiale WDI et Findex 2024 | API Banque mondiale | JSON | 17 codes WDI, 11 indicateurs Findex, 6 pays CEDEAO, 2000–2024 | `internet_users_pct`, `mobile_subs_p100`, `broadband_p100`, `gdp_pc`, `compte_total`, `compte_mobile`, `agents_trop_loin`, `paiement_numerique`, … | Benchmark et inclusion |
| D9 | Crosswalk administratif *(nouveau)* | à construire | CSV | 396 lignes | `canton_id`, `prefecture_geoportail`, `prefecture_ocha`, `region` | Passage entre les 51 préfectures du Géoportail et les 39 d'OCHA |
| D10 | Table canton calculée *(pipeline fusionné)* | issue de `src/analyze.py` étendu | JSON / Parquet | 396 lignes | voir ci-dessous | Table centrale de tous les KPI |

**Colonnes de la table canton (D10).** Reprises de A : `canton_id`, `region`, `prefecture`, `commune`, `canton`, `area_km2`, `n_agences`, `n_mobile_money`, `n_mm_togocom`, `n_mm_moov`, `n_mm_multi`, `n_banques`, `n_microfinance`, `n_postes`, `n_distributeurs`, `n_marches`, `n_ecoles`, `n_superieur`, `mm_pour_10k`, `agences_pour_100k`, `habitants_par_mm`, `habitants_par_agence`, `couverture_mobile_pct`, `mm_1km_pct`, `togocom_5km_pct`, `distance_route_km`, `densite_hab_km2`, `indice_acces`.
Nouvelles : `population_worldpop` (somme du raster), `facteur_calage` (`pop_RGPH5(préfecture) / Σ population_worldpop(préfecture)`), `population` (`population_worldpop × facteur_calage`), `n_mm_nsp`, `couverture_combinee_pct`, `population_non_couverte`, `densite_non_couverte`, `ecart_service_mobile`, `score_priorite`, `niveau_priorite`.

---

## 2. Contexte et démographie (F01–F04)

### F01 — Population totale **[A+B]**
- **Définition** : population du Togo, au total officiel RGPH-5, ventilée au canton.
- **Formule** : `population(canton) = population_worldpop(canton) × facteur_calage(préfecture)` ; `pop_total = Σ population(canton) = Σ population_total(préfecture)`.
- **Données & colonnes** : D1 `population_total` ; D2 (`zonal_stats` par canton) ; D3 ; D9 pour rattacher chaque canton à sa préfecture.
- **Valeur** : **8 095 498** (RGPH-5). Pour mémoire, WorldPop brut : 8 260 805, soit +2,0 %.
- **Explication** : WorldPop ne sert plus que de clé de répartition à l'intérieur d'une préfecture. Les totaux préfectoraux sont ceux du recensement.
- **Pourquoi** : tous les ratios (habitants par point, taux de couverture) partagent ainsi la même population officielle et le même millésime.

### F02 — Superficie, densité et habitants par km² **[A+B]**
- **Définition** : superficie, densité de population et nombre d'habitants par km² d'un territoire.
- **Formule** : `densite_hab_km2 = population / area_km2` au canton ; pour un agrégat : `Σ population / Σ area_km2` (jamais une moyenne de densités).
- **Données & colonnes** : D10 `population`, `area_km2`, `densite_hab_km2` ; D4 `area_sqkm` pour la sortie préfecture OCHA.
- **Valeur** : B : superficie 57 268,8 km², densité 141,4 hab/km² ; A : Σ cantons ≈ 56 600 km². *À régénérer* avec la population recalée.
- **Explication** : la densité d'un agrégat se calcule par rapport au total, sinon les petits cantons pèsent autant que les grands.
- **Pourquoi** : la densité sépare les zones blanches denses (à fort enjeu) des zones blanches vides ; elle entre dans le score F26.

### F03 — Cantons les plus peuplés et quintiles de densité **[A]**
- **Définition** : classement des cantons par population et répartition de la densité en quantiles.
- **Formule** : tri décroissant de `population` ; discrétisation de `densite_hab_km2` aux seuils 20 / 40 / 60 / 80 / 95 %.
- **Données & colonnes** : D10 `canton`, `population`, `densite_hab_km2`.
- **Valeur** : top 10 des cantons les plus peuplés et carte en quintiles (valeurs à régénérer après recalage).
- **Explication** : lecture du poids démographique à la maille la plus fine.
- **Pourquoi** : repère où se concentre la demande potentielle et où une couverture faible touche le plus de monde.

### F04 — Corrélations densité–couverture et population–points MM **[A]**
- **Définition** : liens statistiques entre densité de population, couverture mobile et nombre de points mobile money.
- **Formule** : `ρ = 1 − 6 Σ d_i² / (n (n² − 1))` (Spearman) entre `densite_hab_km2` et `couverture_mobile_pct`, puis entre `population` et `n_mobile_money`, sur 396 cantons.
- **Données & colonnes** : D10 `densite_hab_km2`, `couverture_mobile_pct`, `population`, `n_mobile_money`.
- **Valeur** : **ρ ≈ 0,56** (densité–couverture) ; **ρ ≈ 0,76** (population–points MM).
- **Explication** : plus un canton est dense, mieux il est couvert et mieux il est doté en points MM, mais la relation n'est pas parfaite : les écarts à la tendance désignent les cantons sous-équipés.
- **Pourquoi** : vérifie si l'offre suit la demande et fournit un test de cohérence du score F26.

---

## 3. Infrastructures et opérateurs (F05–F10)

### F05 — Agences télécom **[A+B]**
- **Définition** : nombre d'agences d'opérateurs, par opérateur, région et canton.
- **Formule** : `n_agences = count(points agences)` après dédoublonnage (clé `nom_norm`, lon et lat arrondies à 4 décimales) ; `n_agences_op = count(agences où operateur = op)` ; part = `n_agences_op / n_agences × 100`.
- **Données & colonnes** : D5 `etab_nom`, `activite_categorie` (opérateur), `canton_nom_bdd`, `prefecture_nom_bdd`, `region_nom_bdd` ; D10 `n_agences`.
- **Valeur** : **90** agences = **62** Togocom + **28** Moov + **0** Canal+ ; Maritime très majoritaire.
- **Explication** : les deux projets donnent le même total ; A fournit le détail canton, B la liste par opérateur.
- **Pourquoi** : mesure la présence physique des opérateurs, point de contact pour les services non dématérialisés.

### F06 — Agents mobile money par catégorie d'opérateur **[A] [FIX de B8]**
- **Définition** : répartition des points mobile money entre quatre catégories exclusives.
- **Formule** : `n_mm_togocom + n_mm_moov + n_mm_multi + n_mm_nsp = n_mobile_money` ; part = `catégorie / n_mobile_money × 100`. Les parts sont toujours calculées sur les **points**, pas sur les occurrences d'opérateur.
- **Données & colonnes** : D5 `operateur` ∈ {`Togocom`, `Moov`, `Moov, Togocom`, `Nsp`} ; D10 `n_mm_togocom`, `n_mm_moov`, `n_mm_multi`, `n_mm_nsp`.
- **Valeur** : mono Togocom **4 773** · mono Moov **1 018** · multi-opérateurs **12 649** · non précisé **1 348** · total **19 788**.
- **Explication** : B éclatait la colonne `operateurs` et comptait deux fois les 12 649 points multi (Togocom 17 422 + Moov 13 667 = 31 089 > 19 788). La classification de A évite ce double comptage.
- **Pourquoi** : une part de marché n'a de sens que sur des points distincts ; le poids des points multi-opérateurs (64 % du total) est lui-même une information.

### F07 — Datacenters et concentration dans le Grand Lomé **[A+B]**
- **Définition** : nombre de centres de données et part concentrée dans l'agglomération de Lomé.
- **Formule** : `n_datacenters = count(points datacenters)` ; `part_grand_lome = Σ points (Golfe + Agoè-Nyivé) / total × 100`.
- **Données & colonnes** : D5 couche datacenters (`etab_nom`, `terrain`, `prefecture_nom_bdd`) ; D9 pour rattacher les points aux préfectures.
- **Valeur** : **3** datacenters, tous dans le Grand Lomé.
- **Explication** : tous les sites sont dans la même agglomération.
- **Pourquoi** : documente le risque de dépendance à un site unique et justifie la recommandation d'un second site hors du Golfe (pilier D2).

### F08 — Habitants par agence, habitants par point MM, agents MM pour 1 000 habitants **[A+B]**
- **Définition** : trois ratios de dotation en services.
- **Formule** : `habitants_par_agence = pop / n_agences` ; `habitants_par_mm = pop / n_mobile_money` ; `agents_par_1000 = n_mobile_money × 1000 / pop`. Valeur vide si le dénominateur vaut 0.
- **Données & colonnes** : D10 `population`, `n_agences`, `n_mobile_money`, `habitants_par_agence`, `habitants_par_mm`, `mm_pour_10k`, `agences_pour_100k`.
- **Valeur** : B (RGPH-5) : **89 950** hab./agence, **409,1** hab./point MM, **2,44** agents/1 000 hab. A (WorldPop) : 91 787 et 417.
- **Explication** : les trois ratios décrivent la même dotation sous trois angles ; le champ `ratio_adequation_agents` de B, qui divisait des habitants par agent par des agents pour 1 000 habitants, est supprimé.
- **Pourquoi** : mesure comparable entre territoires, à partir de laquelle se calculent les cibles F28.

### F09 — Ancienneté et jours d'ouverture des agences **[A]**
- **Définition** : distribution des agences par année de création et par jours d'ouverture déclarés.
- **Formule** : `count(agences par YEAR(etab_creation_date))` ; `count(agences par etab_jour)`.
- **Données & colonnes** : D5 `etab_creation_date`, `etab_jour`, `etab_nom`, `activite_categorie`.
- **Valeur** : histogrammes ; voir A10 et A11 dans `../KPI_DASHBOARDS.md`.
- **Explication** : montre la dynamique d'ouverture du réseau et les agences à jours d'ouverture réduits.
- **Pourquoi** : renseigne la continuité de service et l'ancienneté du réseau, sans effet sur la couverture mais utile pour juger la qualité d'accès.

### F10 — Cantons sans agence, sans point MM, mono-opérateur **[A]**
- **Définition** : trois comptages de cantons en déficit d'offre.
- **Formule** : `count(n_agences = 0)` ; `count(n_mobile_money = 0)` ; `count(cantons où un seul opérateur est présent)`, soit `n_mm_togocom > 0, n_mm_moov = 0, n_mm_multi = 0` ou l'inverse.
- **Données & colonnes** : D10 `n_agences`, `n_mobile_money`, `n_mm_togocom`, `n_mm_moov`, `n_mm_multi`.
- **Valeur** : **350** cantons sans agence (88,4 % de 396) ; **23** sans point MM ; **11** cantons mono-opérateur (monopole local).
- **Explication** : le chiffre de 350 est à lire avec la fraîcheur de la couche (2021/2022) et les points situés hors polygones (§5.3 n°11).
- **Pourquoi** : désigne les territoires totalement exclus d'un service, cibles des actions de densification.

---

## 4. Couverture et zones blanches (F11–F16)

### F11 — Couverture mobile officielle pondérée (20 km) **[A]**
- **Définition** : part de la population vivant dans un canton couvert par le réseau mobile selon l'indicateur officiel à 20 km.
- **Formule** : `couverture_mobile_ponderee_pct = Σ_i [population(i) × couverture_mobile_pct(i) / 100] / Σ_i population(i) × 100`. Pour une région : même formule sur ses cantons.
- **Données & colonnes** : D6 `couverture_mobile_pct` (« Proportion d'habitants couverts par le réseau mobile cellulaire (20 km) ») ; D10 `population`, `region`.
- **Valeur** : **88,5 %** pondéré. La moyenne simple des cantons (79,6 %) n'est donnée qu'en note.
- **Explication** : la moyenne simple donne trop de poids aux petits cantons ruraux (écart de ~9 points). Les moyennes régionales de A (Centrale 41,8 %, Maritime 94,5 %) sont donc recalculées en pondérant par la population.
- **Pourquoi** : c'est la mesure officielle de référence (ODD 9.c) et la base du calcul des zones blanches.

### F12 — Population à proximité d'un point MM ou d'une agence **[A]**
- **Définition** : part de la population située dans un rayon donné d'un point de service.
- **Formule** : `P_r = Σ cellules WorldPop dans ∪ buffers(points, r)` ; `part = P_r / pop_total × 100` ; (points MM, 1 km), (points MM, 5 km), (agences, 5 km).
- **Données & colonnes** : D2 (raster, recalé RGPH-5) ; D5 points `agents_mobile_money` et agences ; D6 `mm_1km_pct`, `togocom_5km_pct` pour la comparaison avec les valeurs officielles.
- **Valeur** : **68,7 %** à moins de 1 km d'un point MM ; **92,8 %** à moins de 5 km ; **50,1 %** à moins de 5 km d'une agence.
- **Explication** : les buffers sont appliqués directement aux cellules de population, sans supposer une répartition uniforme dans le territoire.
- **Pourquoi** : mesure le « dernier kilomètre » réel de l'accès aux services.

### F13 — Couverture combinée paramétrable **[A+B] [FIX]**
- **Définition** : part de la population couverte par l'union des zones d'influence des agences, des datacenters et des agents MM.
- **Formule** : `U = ∪ buffers(agences, 15 km) ∪ buffers(datacenters, 25 km) ∪ buffers(agents MM, 3 km)` en EPSG:32631 ; `couverture_combinee_pct(i) = Σ cellules WorldPop(i) ∩ U / Σ cellules WorldPop(i) × 100` ; agrégée par somme des populations. Les rayons sont des paramètres.
- **Données & colonnes** : D5 points ; D2 raster ; D3 polygones, **reprojetés en EPSG:32631 avant tout calcul** ; D10 `couverture_combinee_pct`, `population_non_couverte`.
- **Valeur** : *à régénérer*. Pour mémoire, B après correction du CRS, sur population préfectorale uniforme : **56,4 %** (agences) et **76,3 %** (combinée), contre **0 %** dans le cache livré.
- **Explication** : le modèle de B (rayons paramétrables, union par type) est conservé. Il est appliqué à la population raster plutôt qu'à la surface de la préfecture, ce qui supprime l'hypothèse de population uniforme. La couverture est calculée au canton.
- **Pourquoi** : fournit un indicateur simulable (changer un rayon pour tester une politique) et alimente la population non couverte du score F26.

### F14 — Zones blanches à deux étages **[A+B]**
- **Définition** : territoires peuplés où la couverture mobile est insuffisante, puis classés par priorité.
- **Formule** : étage 1 : `zone_blanche = couverture_mobile_pct < 50 ET population ≥ 10 000` ; `zones_blanches_n = count` ; `zones_blanches_pop = Σ population`. Étage 2 : tri des zones blanches par `score_priorite` (F26).
- **Données & colonnes** : D6 `couverture_mobile_pct` ; D10 `population`, `score_priorite`, `niveau_priorite`.
- **Valeur** : **34** cantons, **694 317** habitants sous 50 % de couverture (A) ; classement par score *à régénérer*.
- **Explication** : le filtre binaire de A désigne les territoires, le score continu de B les ordonne. Seuils (50 % et 10 000 hab.) modifiables.
- **Pourquoi** : sépare le diagnostic (qui est exclu) de la décision (par où commencer).

### F15 — Plus grand canton isolé et tableau de priorisation **[A]**
- **Définition** : canton en zone blanche le plus peuplé ; tableau des 25 premiers.
- **Formule** : `argmax(population)` sur `zones_blanches` ; tri décroissant de `population`.
- **Données & colonnes** : D10 `canton`, `prefecture`, `region`, `population`, `couverture_mobile_pct`, `n_mobile_money`, `n_agences`, `n_ecoles`, `n_postes`, `n_distributeurs`, `distance_route_km`, `densite_hab_km2`.
- **Valeur** : **Tchamba** (41 982 hab.), puis Asrama (37 456) et Kaboli (36 865).
- **Explication** : le tableau fiche, pour chaque canton blanc, ses équipements et son enclavement.
- **Pourquoi** : liste exportable, point d'entrée opérationnel pour une équipe terrain.

### F16 — Écoles et enseignement supérieur en zone blanche **[A]**
- **Définition** : établissements d'enseignement situés dans des cantons en zone blanche ; effectifs du supérieur par région.
- **Formule** : `ecoles_zone_blanche = count(écoles dans cantons zone blanche)` ; `part = ecoles_zone_blanche / n_ecoles × 100` ; `n_superieur = Σ cantons[].n_superieur`.
- **Données & colonnes** : D7 `ecoles` (8 165 points), `superieur` (154 points) ; D10 `n_ecoles`, `n_superieur`.
- **Valeur** : **154** établissements supérieurs, dont **114** en Maritime ; **1 180** écoles sur 8 165 (≈ 14,5 %) en zone blanche. La somme des cantons est de 8 139 écoles sur 8 165 (points hors polygones).
- **Explication** : croise la couverture mobile avec la localisation de l'éducation.
- **Pourquoi** : priorise les raccordements d'établissements scolaires et soutient les campus délocalisés.

---

## 5. Mobile money et inclusion financière (F17–F21)

### F17 — Habitants par point MM, cantons sans point MM, parts de marché **[A]**
- **Définition** : densité de l'offre mobile money par canton et parts par catégorie d'opérateur.
- **Formule** : `habitants_par_mm = population / n_mobile_money` ; `cantons_sans_mm = count(n_mobile_money = 0)` ; parts de F06.
- **Données & colonnes** : D10 `population`, `n_mobile_money`, `n_mm_*` ; D6 `habitants_par_mm` (indicateur officiel).
- **Valeur** : **417** hab./point au niveau national chez A, **409,1** sur RGPH-5 (F08) ; **23** cantons sans point.
- **Explication** : le ratio officiel du Géoportail sert de contrôle du calcul propre.
- **Pourquoi** : le mobile money est le premier point de contact numérique des ménages ; son maillage conditionne l'inclusion.

### F18 — Services financiers d'appui **[A]**
- **Définition** : nombre de banques, microfinances, bureaux de poste et GAB, et liens avec le mobile money.
- **Formule** : `ratio = Σ n_mobile_money / (Σ n_banques + Σ n_microfinance)` ; `habitants_par_GAB = pop_total / n_distributeurs` ; `cantons_mm_seul = count(n_mobile_money > 0 ET n_banques + n_microfinance + n_postes = 0)`.
- **Données & colonnes** : D7 `banques` (247), `microfinance` (412), `postes` (95), `distributeurs` (184) ; D10 `n_banques`, `n_microfinance`, `n_postes`, `n_distributeurs`.
- **Valeur** : 247 banques, 412 microfinances, 95 postes, 184 GAB, pour 19 788 points MM ; **359** cantons sans GAB, soit 1 GAB pour 44 896 habitants ; liste des cantons où le MM est seul : voir A41.
- **Explication** : le mobile money se substitue aux services bancaires dans de nombreux cantons.
- **Pourquoi** : mesure la dépendance au MM et oriente les services complémentaires (épargne, crédit, paiement).

### F19 — Marchés sans point mobile money **[A]**
- **Définition** : marchés sans point MM à moins de 1 km.
- **Formule** : `marches_sans_mm = count(marchés sans point MM à ≤ 1 km)` ; `part_couverts = (1 − marches_sans_mm / n_marches) × 100`.
- **Données & colonnes** : D7 `marches` (1 078) ; D5 points MM ; D6 `n_marches_indic`, `habitants_pres_marche`.
- **Valeur** : **286** marchés sans point sur 1 078.
- **Explication** : un marché est un lieu naturel d'usage du MM.
- **Pourquoi** : fournit les candidats de l'optimisation F29, qui implante les nouveaux points dans les marchés.

### F20 — Inclusion financière Findex **[A]**
- **Définition** : indicateurs d'inclusion de la population adulte, comparés à la région.
- **Formule** : valeurs Findex (% d'adultes) ; `ecart_genre = compte_mobile_hommes − compte_mobile_femmes` ; séries 2011, 2014, 2017, 2021, 2024.
- **Données & colonnes** : D8 `compte_total`, `compte_mobile`, `agents_trop_loin`, `paiement_numerique`, `epargne_mobile`, `compte_mobile_jeunes`, `compte_mobile_rural`, `compte_mobile_hommes`, `compte_mobile_femmes`, `compte_hommes`, `compte_femmes`.
- **Valeur** : compte total **57,43 %** ; compte MM **47,99 %** ; écart de genre **26,3 pts** (61,4 % vs 35,1 %) ; « agents trop loin » **15,09 %**, le plus élevé de la sous-région ; paiement numérique **53,10 %** ; épargne mobile 21,16 %.
- **Explication** : ces données d'enquête n'ont pas de maille territoriale ; elles décrivent les usages, là où les KPI cantonaux décrivent l'offre.
- **Pourquoi** : relie l'accès physique (distance aux agents) aux freins de demande (genre, jeunes, rural).

### F21 — Distance au réseau routier (enclavement) **[A]**
- **Définition** : distance entre le centre du canton et la route la plus proche.
- **Formule** : `distance_route_km = distance euclidienne (point représentatif du canton ↔ route la plus proche)` en EPSG:32631 (`sjoin_nearest`).
- **Données & colonnes** : D7 `routes` ; D3 géométrie du canton ; D10 `distance_route_km`.
- **Valeur** : distribution par canton ; composante de l'indice F25.
- **Explication** : mesure à vol d'oiseau, sans tenir compte de l'état des routes.
- **Pourquoi** : le coût et le délai d'extension d'un réseau augmentent avec l'enclavement.

---

## 6. Concentration et inégalités (F22–F23)

### F22 — Gini, courbe de Lorenz et part du top 10 % **[A]**
- **Définition** : inégalité de répartition des points mobile money entre cantons.
- **Formule** : `Gini = 1 − Σ_k (X_k − X_{k−1})(Y_k + Y_{k−1})` sur la courbe de Lorenz des cantons triés par `n_mobile_money` croissant ; `top10_part_pct = Σ n_mobile_money (10 % de cantons les plus dotés) / n_mobile_money × 100`.
- **Données & colonnes** : D10 `n_mobile_money`.
- **Valeur** : Gini **0,767** ; top 10 % des cantons = **69,6 %** des points.
- **Explication** : un Gini proche de 1 signifie que quelques cantons concentrent presque tous les points. Le Gini est calculé sur les points, sans pondérer par la population.
- **Pourquoi** : résume l'inégalité en un chiffre comparable dans le temps, avec la courbe de Lorenz comme support visuel.

### F23 — Indices de Duncan et parts du Grand Lomé **[B] [NEW à l'échelle canton]**
- **Définition** : écart entre la répartition de la population et celle des équipements, à plusieurs échelles.
- **Formule** : `dissimilarite = 0,5 × Σ |part_pop(i) − part_valeur(i)|`, pour agents et agences, à l'échelle région, préfecture **et canton** ; parts Grand Lomé et top 3 : `Σ maille / total national × 100`.
- **Données & colonnes** : D10 `population`, `n_agences`, `n_mobile_money` ; D9 pour les agrégats préfecture.
- **Valeur** : (B) agents/régions 0,052 ; agences/régions 0,154 ; agents/préfectures 0,243 ; agences/préfectures 0,285 ; Grand Lomé **32,94 %** des agents pour **27,03 %** de la population ; top 3 préfectures **40,9 %** des agents pour **22,6 %** de la population. Valeur canton : à calculer.
- **Explication** : l'indice donne la part des équipements qu'il faudrait déplacer pour qu'ils suivent la population. Il est complémentaire du Gini, qui ignore la population.
- **Pourquoi** : objective la concentration urbaine et littorale et fournit un argument de rééquilibrage territorial. L'indice affiché porte toujours l'objet (agents/agences) et la maille.

---

## 7. Priorisation (F24–F27)

### F24 — Écart de service mobile money **[B]**
- **Définition** : déficit de dotation en agents MM d'un territoire par rapport à la moyenne nationale.
- **Formule** : `ecart_service_mobile = max(0, agents_par_1000_national − agents_par_1000(territoire))`, avec `agents_par_1000_national = 2,44`.
- **Données & colonnes** : D10 `n_mobile_money`, `population`, `ecart_service_mobile`.
- **Valeur** : maximum 2,44 (territoire sans agent) ; exemples B : Blitta 1,89, Mô 1,83, Sotouboua 0.
- **Explication** : 0 = au moins aussi bien doté que la moyenne nationale.
- **Pourquoi** : ajoute au score une dimension de **service**, au-delà de la seule couverture géographique.

### F25 — Indice d'accès composite **[A]**
- **Définition** : score d'accessibilité numérique de 0 à 100 par canton.
- **Formule** : `indice_acces(i) = moyenne des rangs percentiles des composantes` (couverture mobile, densité de points MM, agences, distance à la route, selon `build_canton_table`).
- **Données & colonnes** : D10 `couverture_mobile_pct`, `n_mobile_money`, `n_agences`, `mm_pour_10k`, `agences_pour_100k`, `distance_route_km`, `indice_acces`.
- **Valeur** : moyenne ≈ **50,1** (médiane 50,6) ; max **88,9** ; min **17,6** (Tintchro).
- **Explication** : les rangs percentiles rendent comparables des unités différentes et ne dépendent pas de pondérations choisies.
- **Pourquoi** : sert de **contre-vérification indépendante** du score F26 : la corrélation de rang entre les deux est publiée.

### F26 — Score de priorité unifié **[B] [FIX]**
- **Définition** : score de 0 à 100 hiérarchisant l'urgence d'intervention d'un territoire.
- **Formule** : `score = 100 × (0,50 × pop_non_couverte / max + 0,35 × densite_non_couverte / max + 0,15 × ecart_service_mobile / max)`, chaque terme divisé par son maximum national ; `densite_non_couverte = population_non_couverte / area_km2` ; calculé au canton, puis agrégé par préfecture.
- **Données & colonnes** : D10 `population_non_couverte` (issu de F13), `densite_non_couverte`, `ecart_service_mobile` (F24), `area_km2`, `score_priorite`.
- **Valeur** : *à régénérer*. Cache de B (biaisé) : Golfe 85,0 ; Agoè-Nyivé 74,4 ; Zio 27,3.
- **Explication** : la pondération favorise la population non couverte (50 %), puis sa densité (35 %), puis le déficit de service (15 %). Dans le cache de B, la couverture valait 0 % partout : le score classait de fait les préfectures par population et densité. Une analyse de sensibilité des poids est jointe.
- **Pourquoi** : outil d'arbitrage objectivé pour allouer les budgets là où le nombre de personnes concernées est le plus élevé.

### F27 — Niveau de priorité **[B] [FIX]**
- **Définition** : catégorie Haute / Moyenne / Faible dérivée du score F26.
- **Formule** : `Haute si score ≥ s_haut ; Moyenne si s_moyen ≤ score < s_haut ; Faible sinon`, les seuils étant **recalibrés** sur la distribution du score corrigé.
- **Données & colonnes** : D10 `score_priorite`, `niveau_priorite`.
- **Valeur** : B avec seuils 60 / 30 : 2 Haute, 0 Moyenne, 37 Faible (à ne pas conserver).
- **Explication** : les seuils fixes de B ne produisaient aucune priorité moyenne ; ils sont à recalculer après correction (par exemple en terciles).
- **Pourquoi** : classes lisibles pour les décideurs, avec un seuil d'action explicite.

---

## 8. Recommandations et prospective (F28–F33)

### F28 — Cibles d'agents MM et d'agences par territoire **[B]**
- **Définition** : nombre de points à ajouter pour atteindre la dotation nationale.
- **Formule** : `target_agents = ceil(population / habitants_par_point_national)` ; `missing_agents = max(0, target_agents − n_mobile_money)` ; `target_agences = max(1, ceil(population / habitants_par_agence_national))` ; `missing_agences = max(0, target_agences − n_agences)`.
- **Données & colonnes** : D10 `population`, `n_mobile_money`, `n_agences` ; ratios nationaux de F08 (409,11 hab./point ; 89 949,98 hab./agence chez B).
- **Valeur** : exemples B : Agoè-Nyivé **760** agents manquants (cible 2 158, existant 1 398), Zio 444, Blitta 310 ; 24 préfectures avec au moins une agence manquante. *À régénérer sur RGPH-5.*
- **Explication** : la cible est uniforme, sans ajustement de la demande locale ; elle sert de plancher, à confronter aux sites optimisés F29.
- **Pourquoi** : chiffre l'effort de densification, base du plaidoyer et des budgets.

### F29 — Sites MM optimisés et rendement décroissant **[A]**
- **Définition** : emplacements recommandés pour de nouveaux points MM et gain de couverture à 1 km.
- **Formule** : sélection gloutonne de `k` marchés maximisant la population non encore couverte dans un rayon de 1 km, sur une grille de ~400 m ; `couverture_pct = (1 − Σ population non couverte / Σ population) × 100` ; exécution pour k ∈ {25, 50, 100, 200, 300}.
- **Données & colonnes** : D2 (grille ~400 m), D5 points MM, D7 `marches` ; sortie `optimisation.sites[]` (`rang`, `localite`, `canton`, `prefecture`, `region`, `gain_hab`) et `optimisation.curve[]`.
- **Valeur** : **300 sites**, **+214 319** habitants couverts, couverture à 1 km de **68,6 %** à **71,2 %** ; 25 sites donnent déjà +95 401 hab.
- **Explication** : le rendement décroît vite : les 25 premiers sites apportent environ 45 % du gain total.
- **Pourquoi** : donne une liste de lieux précis (Sanguera, Keoroma, Djikame, Blitta Gare…) et aide à choisir le nombre de sites rentable.

### F30 — Impact estimé incrémental **[A+B] [FIX de B45]**
- **Définition** : population réellement gagnée par une action, sans double compte.
- **Formule** : `impact(action) = population nouvellement couverte par l'action sachant les actions précédentes` (méthode de A58) ; la somme des impacts ne dépasse jamais la population non couverte.
- **Données & colonnes** : D10 `population_non_couverte` ; `optimisation.sites[].gain_hab` ; table des recommandations F33 (`impact_incremental` *(nouvelle)*).
- **Valeur** : sites A : **214 319** hab. ; impacts B (ex. Canal Plus 8 095 498, Agoè-Nyivé 882 695) *à ne pas reprendre*.
- **Explication** : B affectait à chaque action la population totale non couverte de la préfecture (ou de la région), si bien que les mêmes habitants apparaissaient dans plusieurs actions.
- **Pourquoi** : permet de trier les actions par bénéfice réel et de les additionner.

### F31 — Scénarios 2030 et besoins d'investissement **[A]**
- **Définition** : trajectoires de la population en zone blanche jusqu'en 2030 selon trois niveaux d'effort.
- **Formule** : `population_zb(t) = base_zb × facteur^(t − 2026)`, `t = 2026…2030`, facteur **0,90** (Tendanciel), **0,74** (Accéléré), **0,52** (Ambitieux) ; `base_zb = zones_blanches_pop`.
- **Données & colonnes** : `kpis.zones_blanches_pop` (F14) ; paramètres d'hypothèses du tableau d'investissement (`dashboard/app.py`).
- **Valeur** : base **694 317** ; 2030 : Tendanciel **455 541**, Accéléré **208 202**, Ambitieux **50 766** (écart ×9). Investissements : 60 M$ / 220 M$ / 480 M$ ; nouveaux sites 150 / 450 / 900 ; couverture visée 91 % / 95 % / 99 %.
- **Explication** : les facteurs annuels sont des hypothèses de politique, non des prévisions estimées statistiquement.
- **Pourquoi** : relie un budget à un résultat et sert à négocier un financement.

### F32 — Alertes de parité entre opérateurs **[B]**
- **Définition** : recommandations d'équilibrer l'offre d'agences là où un seul opérateur est présent.
- **Formule** : générée si `score ≥ 25`, `population_non_couverte > 0` et un seul des deux opérateurs présents dans le territoire.
- **Données & colonnes** : D5 agences par opérateur ; D10 `score_priorite`, `population_non_couverte`.
- **Valeur** : **0** alerte dans le cache de B (score non fiable) ; à régénérer.
- **Explication** : la règle existe mais ne se déclenche qu'avec un score calculé sur une couverture non nulle.
- **Pourquoi** : la concurrence entre opérateurs améliore qualité et prix.

### F33 — Table unique de recommandations **[A+B]**
- **Définition** : liste des actions à mener, quantifiées, priorisées et filtrables.
- **Formule** : une ligne par action : `pilier` (A : A, B, C, D, E), `territoire`, `quantite` (F28), `impact_incremental` (F30), `priorite` (F27), `type` (densification, extension, datacenter, parité).
- **Données & colonnes** : F26–F30 ; liste des 14 actions de A (5 piliers) ; recommandations quantifiées de B (`recommandations[]`).
- **Valeur** : 14 actions de A + 53 recommandations de B (à régénérer) ; export CSV.
- **Explication** : les piliers de A donnent la stratégie, les lignes de B la déclinaison territoriale ; les actions structurantes (second datacenter, publication de la couche Canal+) restent qualitatives, sans score artificiel.
- **Pourquoi** : un seul tableau de bord décisionnel, du diagnostic à l'action.

---

## 9. Benchmark régional (F34)

### F34 — Indicateurs numériques et macro, Togo et CEDEAO **[A]**
- **Définition** : position du Togo par rapport à cinq pays de la sous-région, et trajectoire 2000–2024.
- **Formule** : dernière valeur WDI disponible par pays ; séries annuelles pour la trajectoire.
- **Données & colonnes** : D8 `IT.NET.USER.ZS` (`internet_users_pct`), `IT.CEL.SETS.P2` (`mobile_subs_p100`), `IT.NET.BBND.P2` (`broadband_p100`), `NY.GDP.PCAP.CD` (`gdp_pc`), `SP.POP.TOTL` (`population`) ; séries `series_internet['TGO']`, `series_mobile['TGO']`.
- **Valeur** : Togo : **39,48 %** d'internautes ; **80,8** abonnements mobiles/100 hab. ; **1,42** haut débit fixe/100 hab. ; PIB par habitant **1 266,09 USD**. Internet : 0,8 % (2000) → 39,48 % (2024). Pays : Bénin, Burkina Faso, Côte d'Ivoire, Ghana, Sénégal.
- **Explication** : le Togo est en retard sur les abonnements mobiles et sur le haut débit fixe par rapport à la Côte d'Ivoire (183,88 abonnements/100 hab.) et au Sénégal (4,04 haut débit fixe/100 hab.).
- **Pourquoi** : fixe des cibles réalistes par comparaison régionale et soutient le suivi des ODD.

---

## 10. Contrôles qualité (Q1–Q4)

| ID | Contrôle | Règle | Colonnes |
|---|---|---|---|
| Q1 | Cohérence des totaux | Σ cantons = Σ préfectures = total national ; `couverture ∈ [0, 100]` et strictement positive quelque part ; `population_couverte ≤ population` ; Σ catégories d'opérateurs = nombre de points. Un échec bloque la publication du cache | D10 `population`, `couverture_combinee_pct`, `n_mm_*`, `n_mobile_money` |
| Q2 | Écart WorldPop / RGPH-5 par préfecture | `population_worldpop(préfecture) / population_total(préfecture) − 1` avant recalage ; alerte au-delà d'un seuil fixé | D10 `population_worldpop`, `facteur_calage`, D1 `population_total` |
| Q3 | Complétude du crosswalk | 100 % des cantons rattachés à une préfecture OCHA ; aucune jointure vide (cas `Lome Commune` / `Golfe`) | D9 |
| Q4 | Fraîcheur des données | `generated_at` du cache et millésime affiché de chaque couche : PRISE 2021/2022, WorldPop 2020, RGPH-5 2022, Findex 2024 | métadonnées du cache |

**Limites à afficher dans le dashboard** : campagne PRISE 2021/2022 ; couche Canal+ vide ; écart de millésime WorldPop 2020 / RGPH-5 2022 ; indicateur de couverture à 20 km probablement surestimé par rapport à l'usage réel ; points hors polygones non comptés dans les sommes cantonales.

---

*Dictionnaire établi à partir de `../KPI_DASHBOARDS.md` (fiches A1–A67 et B1–B52) et de `KPI_FUSION.md` (référentiel F01–F34). Les formules et colonnes des KPI repris de A et B sont celles des projets sources ; les colonnes marquées « nouvelle » et les valeurs « à régénérer » décrivent le pipeline fusionné, pas encore implémenté.*
