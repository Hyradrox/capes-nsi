---
id: didactique-1-enseigner-oral1
topicId: didactique
title: Enseigner l'informatique au lycée et réussir l'oral 1
order: 15
validated: false
---

## Les enseignements d'informatique au lycée

| Enseignement | Niveau | Horaire hebdomadaire | Contenu |
| --- | --- | --- | --- |
| SNT (sciences numériques et technologie) | seconde, tous les élèves | 1 h 30 | 7 thèmes : Internet, le Web, les réseaux sociaux, les données structurées et leur traitement, localisation, cartographie et mobilité, informatique embarquée et objets connectés, la photographie numérique |
| NSI (spécialité) | première | 4 h | histoire, représentation des données, traitement de données en tables, interactions homme-machine sur le Web, architectures et systèmes d'exploitation, langages et programmation, algorithmique |
| NSI (spécialité) | terminale | 6 h | histoire, structures de données, bases de données, architectures, systèmes et réseaux, langages et programmation, algorithmique |

En NSI, au moins un quart de l'horaire est réservé aux **projets**. L'épreuve terminale de spécialité comporte une **partie écrite** (3 h 30) et une **partie pratique** sur machine (environ 1 h). Depuis la session 2026, la partie écrite compte pour 0,75 de la note et la partie pratique pour 0,25, et la partie pratique comporte des moments d'échange avec l'examinateur (auparavant : 12 et 8 points). Vérifiez chaque année les modalités et les sujets sur Eduscol.

> **Ce qu'attend le jury**
> Le rapport 2026 rappelle qu'il faut connaître « a minima SNT en seconde et NSI en première et terminale ». Lisez les programmes officiels (Bulletin officiel, Eduscol) : à l'oral, citer précisément une capacité attendue fait la différence.

## Construire une séance

1. **Objectif** : une capacité du programme, formulée avec un verbe d'action (« écrire une fonction récursive qui… »).
2. **Prérequis** et **diagnostic** rapide (une question de début de séance).
3. **Situation de départ** : un problème concret qui donne du sens (trier des copies, trouver un chemin, compresser une image).
4. **Activité** des élèves : débranchée (cartes, ficelles, jeux de rôle) ou sur machine, en binôme, avec des **étapes** progressives.
5. **Mise en commun** et **trace écrite** (institutionnalisation) : ce qu'il faut retenir, formulé avec les élèves.
6. **Exercices** d'entraînement différenciés (aides, prolongements pour les plus rapides).
7. **Évaluation** : vérifier que l'objectif est atteint.

Les activités **débranchées** (sans ordinateur) aident à comprendre un concept avant de le programmer : tri d'élèves par taille, simulation d'un réseau avec des messages papier, parcours de graphe sur une carte.

## Évaluer

- **Diagnostique** : avant l'apprentissage, pour repérer les acquis.
- **Formative** : pendant, pour aider (QCM rapides, retours sur le code, auto-évaluation).
- **Sommative** : à la fin, pour faire un bilan (devoir, projet).

Une évaluation de qualité annonce ses **critères** à l'avance : code qui fonctionne, lisibilité, tests, justification de la complexité, présentation orale du projet.

## Analyser les erreurs d'élèves

L'erreur est un **indice** sur la façon dont l'élève raisonne, pas une faute à sanctionner. Elle oriente la remédiation.

| Erreur fréquente | Origine probable | Remédiation |
| --- | --- | --- |
| `if x = 3:` | confusion affectation / comparaison | lire `=` « reçoit », `==` « est égal à » |
| `range(1, n)` au lieu de `range(n)` | décalage d'indices (« off by one ») | tester les bornes sur un petit exemple |
| `print` au lieu de `return` | confusion afficher / renvoyer | utiliser le résultat dans une autre fonction ou un `assert` |
| `IndexError` dans une boucle | `t[i + 1]` jusqu'au dernier indice | tableau de suivi des variables |
| récursion infinie | cas de base absent ou jamais atteint | dessiner l'arbre des appels |
| liste modifiée « toute seule » | alias de liste | schéma des références (Python Tutor) |
| `"3" + 4` | type de `input()` | afficher `type(x)`, convertir avec `int()` |
| `not a and b` mal compris | priorité des opérateurs, De Morgan | table de vérité |
| confusion clé / valeur d'un dictionnaire | représentation floue de la structure | dessiner le dictionnaire comme un tableau à deux colonnes |

## L'oral 1 : exposé disciplinaire

**Format (session 2027)** : préparation de **2 h 30** sur un **corpus de documents** autour d'un thème, avec un ordinateur. Le corpus présente une problématique et la description d'une **réalisation informatique**. Puis **1 h** devant le jury : **30 min d'exposé**, **30 min d'échanges**. Coefficient **5** (le plus fort du concours). La note 0 est éliminatoire.

Pendant l'exposé, vous présentez la réalisation **créée pendant la préparation**, et une présentation organisée des documents et de leurs liens avec cette réalisation.

> **Ce qu'attend le jury**
> D'après le rapport 2026 : tenir les **30 minutes** (beaucoup de candidats s'arrêtent avant 10 minutes) ; s'appuyer sur un **diaporama** ; associer des **tests unitaires** à chaque fonction et les montrer en direct ; préférer un code incomplet mais compris à un code recopié et inexpliqué ; proposer des **pistes d'approfondissement** ; faire face au jury ; justifier ses affirmations. Points faibles relevés : arbres, graphes, complexité, programmation dynamique.

### Gérer les 2 h 30 de préparation

| Temps | Tâche |
| --- | --- |
| 0:00 – 0:20 | Lire tout le corpus, formuler la problématique en une phrase, repérer ce qui est demandé |
| 0:20 – 1:30 | Programmer la réalisation par petites étapes **testées** (une fonction, ses tests, puis la suivante) |
| 1:30 – 2:10 | Construire le diaporama (8 à 12 diapositives) |
| 2:10 – 2:30 | Répéter à voix basse, vérifier la démonstration, préparer les questions probables |

### Plan type d'un exposé de 30 minutes

1. **Contexte et problématique** (3 min).
2. **Présentation organisée des documents** et de leurs liens (5 min).
3. **Modélisation** : structures de données, choix d'algorithme, justification (5 min).
4. **Réalisation** : démonstration et **tests** en direct (10 min).
5. **Analyse** : complexité, limites, comparaison de méthodes (4 min).
6. **Prolongements** : améliorations, lien avec le programme du lycée, exploitation en classe (3 min).

> **Méthode**
> Pendant les échanges, il est permis de ne pas savoir : réfléchissez à voix haute, proposez une piste, acceptez la correction. Le jury apprécie « l'échange constructif ».
