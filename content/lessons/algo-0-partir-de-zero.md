---
id: algo-0-partir-de-zero
topicId: algo
title: Partir de zéro : lire, suivre et écrire un algorithme
order: 0
validated: false
---

> **En partant de zéro**
> Cette leçon est faite pour vous si vous savez développer (web, mobile) mais que l'algorithmique « théorique » vous paraît abstraite. Pas de formule ici : des images, des animations à faire défiler, et des exemples à exécuter. Mode d'emploi : lisez une partie, faites défiler l'animation avec « Suivant », puis cliquez sur **▶ Essayer dans Python** sous les exemples pour les modifier vous-même.

## 1. Un algorithme, c'est quoi ?

Un **algorithme** est une suite d'instructions précises qui transforme des **entrées** en une **sortie**, en un nombre fini d'étapes. C'est une recette, mais pour un exécutant qui ne devine rien : chaque étape doit être sans ambiguïté.

Exemple : « trouver le plus grand nombre d'une liste ».

- **Entrée** : une liste de nombres, par exemple `[4, 9, 2, 7]`.
- **Sortie** : le plus grand, ici `9`.
- **Instructions** : retenir le premier nombre ; regarder les suivants un par un ; si l'un est plus grand que celui retenu, le retenir à sa place ; à la fin, donner celui qu'on retient.

Ce sont exactement les étapes que vous feriez à la main. Programmer, c'est écrire ces étapes dans un langage que la machine comprend.

## 2. Les briques de base

Tous les algorithmes du concours se construisent avec cinq briques.

| Brique | En Python | Idée |
| --- | --- | --- |
| Variable et affectation | `x = 3`, puis `x = x + 1` | une étiquette sur une valeur ; `=` veut dire « reçoit » |
| Condition | `if ... elif ... else` | faire une chose ou une autre selon un test |
| Boucle `for` | `for i in range(5):` | répéter un nombre de fois connu à l'avance |
| Boucle `while` | `while x > 0:` | répéter tant qu'une condition est vraie |
| Liste (tableau) | `t = [4, 9, 2]`, `t[0]`, `len(t)` | des cases numérotées **à partir de 0** |
| Fonction | `def f(x): ... return ...` | des entrées (paramètres) et une sortie (`return`) |

```python
def plus_grand(t):
    meilleur = t[0]              # on retient le premier
    for x in t:                  # on regarde chaque nombre
        if x > meilleur:         # plus grand que celui retenu ?
            meilleur = x         # alors on le retient
    return meilleur

print(plus_grand([4, 9, 2, 7]))  # affiche 9
```

> **À faire avec Python**
> Cliquez sur « ▶ Essayer dans Python » sous l'exemple. Changez la liste, ajoutez un nombre négatif, mettez le plus grand en dernière position : le résultat est-il toujours juste ?

## 3. Le tableau de suivi : l'outil numéro 1

Pour comprendre (ou vérifier) un algorithme, on le **simule à la main** dans un tableau : une ligne par tour de boucle, une colonne par variable. C'est ce qu'on attend de vous au concours quand on demande « que renvoie cette fonction ? ».

```python
def somme(t):
    s = 0
    for i in range(len(t)):
        s = s + t[i]
    return s

print(somme([4, 7, 2]))
```

| Tour | i | t[i] | s après le tour |
| --- | --- | --- | --- |
| avant la boucle | — | — | 0 |
| 1 | 0 | 4 | 4 |
| 2 | 1 | 7 | 11 |
| 3 | 2 | 2 | 13 |

La fonction renvoie 13. La boucle a fait **autant de tours que de cases** : 3 ici, `n` pour une liste de `n` éléments.

> **À faire avec Python**
> Dans le bac à sable, ajoutez `print(i, t[i], s)` à l'intérieur de la boucle (après la ligne `s = s + t[i]`) : Python affiche lui-même votre tableau de suivi. C'est la meilleure façon de déboguer. Pour aller plus loin, collez le code dans Python Tutor (lien en bas de page) : il montre chaque variable évoluer ligne par ligne.

## 4. Chercher dans une liste : bête ou malin

**Méthode simple** : regarder les cases une par une jusqu'à trouver. Dans le pire cas (élément absent), on regarde toutes les cases.

**Méthode maline**, si la liste est **triée** : c'est le jeu « devine le nombre entre 1 et 100 ». On propose le milieu ; la réponse « plus grand » ou « plus petit » élimine la moitié des possibilités d'un coup. En 7 questions au plus, on trouve. C'est la **recherche dichotomique**. Faites défiler l'animation :

[[pasapas:dichotomie]]

Changez d'exemple avec la liste déroulante : observez qu'un élément **absent** demande lui aussi très peu de tours.

## 5. Compter le travail, sans formule

La **complexité** répond à la question : « si les données deviennent 2 fois plus grosses, combien de temps de plus ? ». On compte les tours de boucle.

| Algorithme | Nombre de tours pour n éléments | Si n double… |
| --- | --- | --- |
| Somme, recherche simple, maximum | environ n | le temps double |
| Recherche dichotomique | environ log₂(n) : 10 pour 1 000, 20 pour 1 000 000 | un seul tour de plus |
| Deux boucles imbriquées (comparer toutes les paires) | environ n² | le temps est multiplié par 4 |

> **Méthode**
> Devant une fonction : repérez les boucles. Une boucle sur la liste : « linéaire ». Une boucle dans une boucle : « quadratique ». Une zone de recherche coupée en deux à chaque tour : « logarithmique ». Puis dites **dans quel cas** c'est le pire (élément absent, liste à l'envers…).

## 6. Trier : comme des cartes à jouer

Quand vous rangez des cartes dans votre main, vous prenez la carte suivante et vous la glissez à sa place parmi celles déjà rangées. C'est le **tri par insertion** :

[[pasapas:insertion]]

Autre idée : chercher le plus petit, le mettre en premier, puis recommencer avec le reste. C'est le **tri par sélection** :

[[pasapas:selection]]

## 7. Une fonction qui s'appelle elle-même

Une fonction **récursive** s'appelle elle-même sur un problème plus petit, comme des poupées russes : on ouvre une poupée, il y en a une plus petite dedans, jusqu'à la plus petite qui ne s'ouvre pas (le **cas de base**).

```python
def fact(n):
    if n == 0:          # cas de base : la plus petite poupée
        return 1
    return n * fact(n - 1)

print(fact(4))          # 4 × 3 × 2 × 1 = 24
```

Python garde chaque appel en attente sur une **pile d'appels** :

[[pasapas:recursivite]]

> **Piège fréquent**
> Oublier le cas de base : les appels ne s'arrêtent jamais et Python lève `RecursionError` au bout d'environ 1000 appels. Essayez-le dans le bac à sable en supprimant les deux lignes du cas de base.

## 8. Pile et file en une image

Une **pile**, c'est une pile d'assiettes : on pose et on reprend **en haut** (le dernier arrivé sort le premier). Une **file**, c'est la file d'attente à la boulangerie : on arrive **à la fin**, on sert **le premier** arrivé.

[[pasapas:pilefile]]

## 9. Méthode pour écrire un algorithme le jour du concours

1. **Comprendre** : faire l'exemple de l'énoncé à la main, avec un tableau de suivi.
2. **Décrire en français** les étapes, en trois ou quatre lignes.
3. **Traduire en Python**, une étape après l'autre.
4. **Tester** : l'exemple de l'énoncé, puis les cas limites (liste vide, un seul élément, valeurs égales).
5. **Justifier** : pourquoi ça s'arrête (la boucle a un nombre fini de tours, ou une quantité diminue à chaque tour) et combien ça coûte (section 5).

## 10. Pour continuer

- Faites les **exercices d'échauffement** du thème Algorithmique (somme, maximum, occurrences, inversion) : ils s'exécutent dans le navigateur, avec des tests qui vous disent ce qui ne va pas.
- Puis lisez les leçons « Complexité, correction et terminaison » et « Tris, diviser pour régner, glouton, programmation dynamique ».

> **Pour bien comprendre**
> Vidéos et outils conseillés (ils s'ouvrent dans un nouvel onglet) :
> - [MOOC « NSI : les fondamentaux » (FUN), cours en vidéo, en français](https://www.fun-mooc.fr/fr/cours/numerique-et-sciences-informatiques-les-fondamentaux/)
> - [Algorithmes de tri, vidéo d'Infotéo (français)](https://www.youtube.com/watch?v=ra79TDfotno)
> - [CS50 de Harvard, cours 3 : recherche, tris, récursivité (anglais, sous-titres)](https://www.youtube.com/watch?v=jZzyERW7h1A)
> - [Python Tutor : voir son code s'exécuter pas à pas](https://pythontutor.com/python-compiler.html)
> - [VisuAlgo : animations des tris](https://visualgo.net/en/sorting)
> - [France-IOI : cours et exercices progressifs en Python](https://www.france-ioi.org/)
