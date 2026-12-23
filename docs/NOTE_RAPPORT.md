# Note de synthèse pour le rapport

Le rapport est `docs/rapport/Rapport_Defi1.pptx` (10 diapositives au plus). Tous les chiffres viennent de
`backend/data/processed/cache.json`. Les définitions sont dans `Dictionnaire_KPI_Defi1.pdf`.

## Messages à retenir

1. **38 cantons sont en zone blanche : 788 216 habitants.** Une zone blanche a une couverture
   mobile sous 50 % et au moins 10 000 habitants. 12 sont dans la région Centrale, 8 dans chacune
   des régions Savanes, Plateaux et Kara, 2 en Maritime.
2. **La moitié est à vérifier avant d'investir.** 19 de ces cantons (416 090 habitants) affichent
   0 % de couverture alors qu'ils ont tous des points mobile money. Ce zéro peut être réel ou être
   une donnée non renseignée. Les 19 autres (372 126 habitants) sont couverts en partie.
3. **87,1 % des habitants ont un réseau mobile, 1 041 974 n'en ont pas.** Ce second chiffre est une
   estimation : la couverture du canton appliquée à sa population.
4. **90,1 % des habitants sont près d'un service numérique.** C'est une proximité estimée (agence à
   15 km, datacenter à 25 km ou point mobile money à 3 km). Ce n'est ni une couverture du
   territoire, ni la couverture du réseau.
5. **Les points mobile money sont concentrés.** 10 % des cantons ont 69,9 % des 19 788 points.
   352 cantons n'ont aucune agence télécom.
6. **Environ 1,45 million d'habitants (18,0 %) sont à plus de 10 km d'un service financier.** C'est
   une estimation, plafonnée à 100 % dans 44 cantons. 270 cantons n'ont aucune microfinance.
7. **La fibre suit surtout le sud.** 126 cantons sur 396 en ont, et 3 015 des 5 233 km sont en
   Maritime. La connexion des écoles et l'équipement des centres de santé ne sont pas publiés.

## Chiffres clés

| Indicateur | Valeur | Statut |
|---|---|---|
| Zones blanches | 38 cantons, 788 216 hab. | Estimation |
| dont à 0 %, à vérifier | 19 cantons, 416 090 hab. | Estimation |
| Petits cantons peu couverts (sous 50 %, moins de 10 000 hab.) | 39 cantons, 199 471 hab. | Estimation |
| Couverture du réseau mobile, pondérée par la population | 87,13 % | Mesure officielle |
| Habitants sans réseau mobile | 1 041 974 | Estimation |
| Habitants près d'un service numérique | 90,06 % (804 411 hab. en sont loin) | Estimation |
| Population (recensement 2022) | 8 095 498 hab. | Mesure |
| Cantons / préfectures / régions | 396 / 39 / 5 | Mesure |
| Points mobile money | 19 788, soit un pour 409 hab. | Mesure officielle |
| Habitants à moins de 1 km d'un point | 67,5 % | Estimation |
| Agences télécom | 90 ; 352 cantons sans agence | Mesure officielle |
| Indice de Gini des points mobile money | 0,766 | Mesure |
| Cantons à un seul opérateur | 12, dont 1 en alerte (Nali, Oti-Sud) | Mesure / Estimation |
| Habitants à plus de 10 km d'un service financier | 1 454 854 (18,0 %) | Estimation |
| Fibre enterrée / aérienne / cuivre | 2 162,3 / 3 071,1 / 432,7 km | Mesure officielle |
| Écoles primaires | 8 165, dont 857 en zone blanche | Mesure officielle |
| Établissements de santé | 2 271 | Mesure officielle |
| Indice des services publics | 18,6 / 100 ; 288 cantons sous 50 % partout | Estimation |
| 300 nouveaux points sur des marchés | +222 021 hab. à moins de 1 km (67,5 % à 70,3 %) | Estimation |
| Compte financier, femmes / hommes (2024) | 45,4 % / 70,0 %, soit 24,6 points d'écart | Mesure officielle |
| Compte mobile money, femmes / hommes (2024) | 35,1 % / 61,4 %, soit 26,3 points d'écart | Mesure officielle |
| Abonnements mobiles pour 100 hab. (2024) | 92,5 | Mesure officielle |

## Par région

| Région | Population | Zones blanches | Hab. en zone blanche | Réseau mobile | Sans réseau | Près d'un service | Points mobile money | Agences |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| Centrale | 795 529 | 12 | 285 697 | 50,3 % | 395 746 | 79,7 % | 2 092 | 11 |
| Savanes | 1 143 520 | 8 | 186 513 | 81,2 % | 214 986 | 86,1 % | 2 679 | 6 |
| Plateaux | 1 635 946 | 8 | 151 406 | 88,0 % | 195 763 | 81,2 % | 3 080 | 12 |
| Kara | 985 512 | 8 | 138 407 | 80,7 % | 190 539 | 86,2 % | 2 951 | 10 |
| Maritime | 3 534 991 | 2 | 26 193 | 98,7 % | 44 940 | 98,8 % | 8 986 | 51 |

En Centrale, 11 des 12 zones blanches sont à vérifier. Le retard de cette région dépend donc
beaucoup de la qualité de la donnée.

## Score de priorité : comment en parler

| Critère | Poids choisi | Part réelle dans le score moyen |
|---|---:|---:|
| Habitants sans réseau mobile | 40 % | 21,9 % |
| Habitants loin d'un service | 30 % | 13,0 % |
| Densité d'habitants loin d'un service | 15 % | 10,3 % |
| Retard en points mobile money | 15 % | 54,8 % |

- Les poids sont choisis par l'équipe. Le retard en points mobile money fait à lui seul plus de la
  moitié du score moyen, malgré un poids de 15 %.
- La tête du classement est assez stable : 16 à 19 des 20 premiers cantons restent les mêmes dans
  quatre essais avec d'autres poids, 13 avec l'ancienne formule sans le réseau mobile.
- L'ordre complet l'est moins : sans le critère mobile money, la corrélation de rang tombe à 0,78.
- Ne pas écrire que le classement est « robuste » sans ces nuances.

## Scénarios 2030

| Scénario | Habitants en zone blanche en 2030 | Budget supposé | Nouveaux sites | Couverture visée |
|---|---:|---:|---:|---:|
| Tendanciel | 517 149 | 60 M USD | 150 | 91 % |
| Accéléré | 236 359 | 220 M USD | 450 | 95 % |
| Ambitieux | 57 631 | 480 M USD | 900 | 99 % |

Ces scénarios sont des hypothèses de l'équipe, sans source. Aucun calcul ne relie les budgets à la
baisse. Ils illustrent des rythmes possibles et ne permettent pas de choisir un investissement.

## Limites à dire

- La population par canton est estimée avec WorldPop puis recalée sur le recensement. Avant
  recalage, l'écart dépasse 25 % dans 7 préfectures (Mô, Blitta, Zio, Sotouboua, Kpendjal,
  Cinkassé, Assoli). Sans recalage, on compterait 34 zones blanches au lieu de 38.
- Les données du Géoportail datent de 2021/2022.
- Une couche (CANAL+) et 9 indicateurs par canton n'ont aucune valeur.
