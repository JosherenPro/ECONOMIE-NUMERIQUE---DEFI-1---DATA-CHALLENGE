# Jugement et plan de correction : Atlas du numérique (Défi 1)

> Note : ce document décrit l'état du projet au 23 décembre 2026, avant corrections. Ses chiffres ne sont plus à jour.

Établi le 23 décembre 2026 sur la version de travail locale (modifications non commitées comprises). La version en ligne n'a pas été contrôlée.

## 1. Note estimée selon la grille du défi

| Critère | Note | Pourquoi |
|---|---|---|
| Analyses | 5 / 8 | Indicateurs riches et bien définis, mais la priorité ignore le réseau mobile et un pourcentage dépasse 100 % |
| Ergonomie | 3 / 4 | Lisible, sobre, utilisable sur mobile ; 11 pages, et le chiffre principal n'est pas le bon |
| Interactions | 3 / 4 | Filtres, cartes, tableaux, exports ; pas de comparaison de deux territoires, page Préfectures insensible au filtre préfecture |
| Rapport | 0 / 4 | Aucun rapport `.pptx` dans le dépôt ; l'ancien contredit le site |
| **Total** | **11 / 20** | Le rapport et la priorité sont les deux plus gros gains |

C'est mon estimation, pas une note officielle.

**À garder :** définitions regroupées dans un seul lexique, statut « mesuré / estimé » par indicateur, page Méthodologie franche sur les limites, exports CSV, modes clair et sombre, aucun débordement horizontal à 375 px sur les 11 pages, aucune erreur dans la console pendant l'essai.

## 2. Défauts, du plus grave au moins grave

### Calculs et analyses

1. **Le score de priorité ignore la couverture mobile.** Sur 38 zones blanches, 5 ne sont pas en priorité « Haute ». Le canton de Sotouboua (31 189 hab., 12,3 % de couverture) a un score de 0,1 et une priorité « Faible ». Tchamba, la plus grande zone blanche (40 510 hab., 0 %), n'obtient que 16,5.
2. **Aucune des 68 actions ne propose de couvrir les zones blanches**, alors que c'est le sujet du défi. Le PDF le recommande, pas le site.
3. **Part d'habitants à plus de 10 km d'un service financier supérieure à 100 % dans 49 cantons** (Dikpéléou : 274,9 %). Le numérateur officiel n'est pas recalé sur le recensement, le dénominateur l'est. Le chiffre national (18,3 %) change peu.
4. **Le chiffre principal rassure à tort.** La préfecture de Sotouboua affiche 79,1 % « près d'un service », mais 25,4 % de couverture mobile.
5. **Les poids 50/35/15 ne décrivent pas l'effet réel.** Le terme mobile money, annoncé à 15 %, fournit 54,6 % du score moyen. Le classement résiste toutefois aux quatre jeux de poids essayés (corrélation de rang de 0,95 à 1,00).
6. **43 cantons à 0 % de couverture (528 583 hab.)**, dont 35 ont pourtant des points mobile money. Ce sont de vrais zéros dans le fichier officiel, pas une erreur du code. 19 des 38 zones blanches en dépendent, et le chiffre principal ne le dit pas.
7. **Seuil de 10 000 habitants :** 39 cantons couverts à moins de 50 % (199 471 hab.) restent hors du décompte.
8. **Contrôles qualité Q2, Q3 et Q4 toujours « OK »**, car écrits en dur. Les facteurs de recalage vont pourtant de 0,61 (Blitta) à 3,98 (Mô).
9. **Niveaux de priorité des régions inutiles :** les cinq sont « Moyenne ».

### Recommandations

10. Le deuxième datacenter est annoncé « hors Grand Lomé », mais son territoire est « Grand Lomé ». Il y a en outre déjà 3 datacenters.
11. 11 des 25 sites proposés sont en Maritime, la région la mieux équipée.
12. L'écart entre femmes et hommes est montré, sans action correspondante.
13. Les scénarios 2030 reposent sur des hypothèses sans source. Le site le dit, `NOTE_RAPPORT.md` prétend qu'ils permettent d'arbitrer.

### Livraison

14. **Rapport `.pptx` absent.** L'ancien (hors dépôt) annonce 34 zones blanches et 88,5 % ; le site, 38 et 87,1 %.
15. **Un clone neuf ne peut pas relancer le calcul :** `download_data.py` ne récupère pas `cantons_projetA.geojson` ni `indicators_projetA.json`, et copie d'autres fichiers depuis un dossier ignoré par git.
16. `build/site` est périmé, le travail n'est pas commité, et je n'ai trouvé aucun test.

### Documents

| Document | Verdict | Action |
|---|---|---|
| `Dictionnaire_KPI_Defi1.pdf` | Le meilleur | Garder comme référence, corriger F07 et F12, régénérer |
| `README.md` | Correct mais inexact | Corriger : données brutes absentes, 77 colonnes, 11 pages, commandes Linux |
| `docs/NOTE_RAPPORT.md` | Bonne base | Ne plus appeler les 90 % « couverture géographique », retirer « réseau filaire dense » (126 cantons sur 396 ont la fibre), nuancer les scénarios |
| `KPI_DICTIONARY.md` | Périmé et trompeur | Supprimer : le PDF le remplace |
| `KPI_FUSION.md` | Historique | Archiver, avec une mention « valeurs anciennes » |
| `ANALYSE_DONNEES.md` | Historique | Archiver, même mention, réparer les liens morts |

### Écran

17. Le graphique opérateurs par région figure sur deux pages (Régions et Opérateurs).
18. Des lignes relient des régions et des préfectures, comme si elles se suivaient.
19. Sur la vue d'ensemble, les onglets de la petite carte sont coupés et demandent un défilement.
20. Les en-têtes triables ne sont pas accessibles au clavier ; les filtres ne sont pas gardés dans l'adresse.

## 3. Plan de correction

### Étape 1 : calculs (bloque tout le reste)

| # | Correction | Fichiers | Terminé quand |
|---|---|---|---|
| 1.1 | Récupérer dans le dépôt, ou télécharger, tous les fichiers d'entrée | `backend/scripts/download_data.py` | Un clone neuf relance le calcul |
| 1.2 | Diviser la distance au service financier par la population WorldPop, plafonner à 100 % et signaler les cantons plafonnés | `backend/app/pipeline.py`, `agg.js`, `OverviewCharts.jsx` | Aucun canton au-dessus de 100 % |
| 1.3 | Ajouter au score les habitants non couverts par le réseau mobile ; afficher les poids réels et le test de sensibilité | `pipeline.py`, `lexique.js` | Aucune zone blanche en priorité « Faible » |
| 1.4 | Séparer les zones blanches « à 0 %, à vérifier » des autres, et afficher à part les cantons sous 10 000 hab. | `pipeline.py`, Vue d'ensemble, Cantons | 38 = 19 à vérifier + 19 autres, visible à l'écran |
| 1.5 | Calculer vraiment Q2, Q3 et Q4 ; retirer le niveau de priorité des régions | `pipeline.py` | Mô ressort en alerte |
| 1.6 | Un seul fichier de test : parts entre 0 et 100 %, totaux, zones blanches jamais « Faible » | `backend/test_pipeline.py` | Le test passe |

### Étape 2 : recommandations

| # | Correction | Terminé quand |
|---|---|---|
| 2.1 | Mettre en priorité n° 1 : vérifier sur le terrain, puis couvrir les zones blanches, avec la liste des 38 cantons | L'action est en tête de page |
| 2.2 | Corriger le territoire et le texte du datacenter, et le texte de F28 | Texte et territoire concordent |
| 2.3 | Ajouter une action pour l'écart femmes-hommes et un suivi annuel | Chaque action a un indicateur de suivi |

### Étape 3 : écran

| # | Correction | Terminé quand |
|---|---|---|
| 3.1 | Donner la première place à la couverture mobile et aux zones blanches ; « près d'un service » passe en second | Le premier chiffre répond à la question du défi |
| 3.2 | Supprimer le graphique en double, remplacer les lignes entre territoires par des barres | Plus de doublon |
| 3.3 | Appliquer le filtre préfecture à la page Préfectures, garder les filtres dans l'adresse, rendre le tri accessible au clavier | Un lien partagé rouvre la même vue |
| 3.4 | Optionnel : comparer deux territoires | Deux préfectures côte à côte |

### Étape 4 : documents et livraison (après les chiffres définitifs)

1. Régénérer le PDF, puis corriger le README et `NOTE_RAPPORT.md`.
2. Supprimer `KPI_DICTIONARY.md`, archiver les deux documents historiques.
3. Créer le rapport `.pptx` de 10 diapositives au plus, avec les chiffres du site.
4. Reconstruire le site statique, vérifier que le `.zip` fait moins de 20 Mo, commiter.

**Contrôle final :** les mêmes chiffres (zones blanches, couverture, population, actions) dans le site, le PDF, la note, le README et le rapport.

## 4. À décider

- **Date limite :** l'énoncé indique une clôture le 14 septembre 2026. S'il n'y a pas de nouvelle échéance, l'étape 4.3 perd de son urgence.
- **Score :** changer sa formule modifiera les classements déjà montrés.
