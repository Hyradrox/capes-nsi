---
id: societe-1-histoire-ia
topicId: societe
title: Histoire de l'informatique, IA et numérique responsable
order: 14
validated: false
---

## Repères historiques

| Date | Événement |
| --- | --- |
| 1801 | Métier à tisser de Jacquard, commandé par des cartes perforées |
| années 1830-1840 | Machine analytique de Charles Babbage (jamais achevée) ; Ada Lovelace publie en 1843 des notes contenant un algorithme pour cette machine |
| 1854 | George Boole formalise la logique (algèbre de Boole) |
| 1890 | Machine à cartes perforées d'Herman Hollerith pour le recensement américain |
| 1936 | Alan Turing définit la machine de Turing et la notion de calculabilité |
| 1937-1938 | Claude Shannon relie l'algèbre de Boole aux circuits électriques |
| 1945 | Rapport de von Neumann sur l'EDVAC (programme enregistré en mémoire) ; l'ENIAC est opérationnel fin 1945 |
| 1947 | Invention du transistor aux laboratoires Bell |
| 1950 | Article de Turing sur l'intelligence des machines (« jeu de l'imitation ») |
| 1957 | FORTRAN, l'un des premiers langages de haut niveau (équipe de John Backus) |
| 1958-1959 | Premiers circuits intégrés (Jack Kilby, Robert Noyce) |
| 1959 | COBOL, inspiré des travaux de Grace Hopper |
| 1969 | ARPANET relie ses premiers nœuds ; début d'UNIX |
| 1971 | Premier microprocesseur commercial (Intel 4004) |
| 1973 | Micral N, micro-ordinateur français |
| 1974 | Vinton Cerf et Robert Kahn publient les principes de TCP/IP |
| 1983 | ARPANET adopte TCP/IP |
| 1989-1991 | Tim Berners-Lee invente le Web au CERN |
| 1991 | Première version de Python (Guido van Rossum) et du noyau Linux (Linus Torvalds) |
| 1997 | Deep Blue bat le champion d'échecs Garry Kasparov |
| 2007 | Lancement de l'iPhone : essor des téléphones intelligents |
| 2016 | AlphaGo bat Lee Sedol au jeu de go |

Des femmes ont marqué l'histoire de la discipline : Ada Lovelace, Grace Hopper (compilateurs, COBOL), Margaret Hamilton (logiciel embarqué des missions Apollo), Frances Allen (optimisation des compilateurs, prix Turing 2006), Barbara Liskov (abstraction des données, prix Turing 2008).

> **Ce qu'attend le jury**
> À l'oral 2 de 2026, les candidats « peinent à identifier » les partenaires et dispositifs pour la place des filles en informatique. Exemples à connaître et à vérifier avant l'oral : concours Castor informatique et Algoréa, concours Alkindi (cryptographie), Trophées NSI, stages « Girls Can Code! » de l'association Prologin, associations comme Elles bougent.

## Intelligence artificielle : les k plus proches voisins

L'algorithme des **k plus proches voisins** (k-NN) est un algorithme d'**apprentissage supervisé** : on dispose d'exemples déjà **étiquetés** (par exemple des fleurs avec leurs mesures et leur espèce) et on veut prédire l'étiquette d'une nouvelle donnée.

1. Calculer la **distance** entre la nouvelle donnée et chaque exemple.
2. Garder les **k** exemples les plus proches.
3. Prédire l'étiquette **majoritaire** parmi ces k voisins.

```python
from math import dist          # distance euclidienne
from collections import Counter

def knn(exemples, point, k):
    """exemples : liste de couples (coordonnées, étiquette)."""
    voisins = sorted(exemples, key=lambda e: dist(e[0], point))[:k]
    return Counter(etiquette for _, etiquette in voisins).most_common(1)[0][0]
```

Points d'attention :

- le choix de **k** (k impair pour éviter les égalités entre deux classes ; trop petit, la prédiction est sensible au bruit ; trop grand, on lisse trop) ;
- la **distance** (euclidienne, de Manhattan) et la **normalisation** des attributs (sinon un attribut en milliers écrase un attribut en unités) ;
- le coût : chaque prédiction parcourt tous les exemples (O(n), plus le tri) ;
- la qualité des **données** : des données d'entraînement biaisées donnent des prédictions biaisées. On évalue sur des données de **test** distinctes.

## Données personnelles et RGPD

Le **règlement général sur la protection des données** (RGPD), règlement européen de 2016 applicable depuis le 25 mai 2018, encadre le traitement des données personnelles. En France, la **CNIL** veille à son application. Principes : finalité déterminée, minimisation des données, durée de conservation limitée, sécurité. Droits des personnes : accès, rectification, effacement, opposition, portabilité.

Pour un professeur : utiliser les outils fournis par l'institution (ENT), ne pas collecter de données d'élèves sur des services non autorisés, sensibiliser aux **traces numériques** et aux réglages de confidentialité des réseaux sociaux.

## Numérique responsable

- **Impact environnemental** : une grande part de l'empreinte du numérique vient de la **fabrication** des terminaux (métaux, énergie). Allonger leur durée de vie est le levier le plus efficace. Les centres de données et les réseaux consomment aussi de l'électricité.
- **Sobriété** : limiter les vidéos en haute définition inutiles, les pièces jointes lourdes, le stockage superflu.
- **Société** : modèle économique des réseaux sociaux (attention, publicité ciblée), bulles de filtres, désinformation, cyberharcèlement, fracture numérique.
- **IA et éthique** : biais des données, explicabilité des décisions, propriété intellectuelle, et cadre juridique européen sur l'IA (règlement européen adopté en 2024).

> **Méthode**
> À l'oral, reliez ces thèmes aux programmes : SNT aborde les réseaux sociaux, les données et la photographie numérique ; NSI demande d'évoquer l'histoire et les enjeux de chaque partie du programme.
