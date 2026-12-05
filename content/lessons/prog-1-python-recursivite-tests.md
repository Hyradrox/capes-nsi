---
id: prog-1-python-recursivite-tests
topicId: prog
title: Python avancé, récursivité et tests
order: 5
validated: false
---

## Valeurs, références et mutabilité

En Python, une variable est un **nom** qui désigne un objet. Certains objets sont **immuables** (on ne peut pas les modifier) : `int`, `float`, `bool`, `str`, `tuple`, `frozenset`. D'autres sont **mutables** : `list`, `dict`, `set`, objets de vos classes.

```python
a = [1, 2, 3]
b = a          # b désigne la MÊME liste (alias)
b.append(4)
print(a)       # [1, 2, 3, 4]
c = a[:]       # copie superficielle : nouvelle liste
```

> **Piège fréquent**
> `grille = [[0] * 3] * 3` crée **trois références vers la même ligne** : modifier `grille[0][0]` modifie les trois lignes. Écrivez `grille = [[0] * 3 for _ in range(3)]`.

Autre piège : une valeur par défaut mutable est créée **une seule fois**, à la définition de la fonction.

```python
def ajoute(x, l=[]):     # à éviter
    l.append(x)
    return l

def ajoute(x, l=None):   # correct
    if l is None:
        l = []
    l.append(x)
    return l
```

Une fonction qui reçoit une liste peut la **modifier en place** : c'est un **effet de bord**. Documentez-le, ou travaillez sur une copie.

## Portée des variables

Une variable affectée dans une fonction est **locale**. Pour modifier une variable globale, il faut `global` (à éviter) ; pour une variable d'une fonction englobante, `nonlocal`. Préférez passer des paramètres et renvoyer des résultats.

## Outils idiomatiques

```python
carres = [x * x for x in range(10) if x % 2 == 0]   # compréhension
ages = {nom: a for nom, a in zip(noms, valeurs)}       # dictionnaire en compréhension
for i, v in enumerate(t):                             # indice et valeur
    ...
t_trie = sorted(eleves, key=lambda e: (e["classe"], e["nom"]))
premier, *reste = [1, 2, 3]                           # déballage
```

Les tranches : `t[a:b]` (de `a` inclus à `b` exclu), `t[::-1]` (inverse), `t[-1]` (dernier élément).

## Exceptions et assertions

```python
def moyenne(notes):
    if not notes:
        raise ValueError("liste vide")
    return sum(notes) / len(notes)

try:
    m = moyenne([])
except ValueError as e:
    print("Erreur :", e)
```

`assert condition, "message"` vérifie une propriété pendant la mise au point. Une assertion n'est **pas** une gestion d'erreur pour l'utilisateur : elle peut être désactivée (option `-O`).

## Récursivité

Une fonction **récursive** s'appelle elle-même. Il faut :

1. un ou plusieurs **cas de base**, traités sans appel récursif ;
2. des appels récursifs sur des données **plus petites**, qui se rapprochent du cas de base.

```python
def somme(t, i=0):
    """Somme des éléments de t à partir de l'indice i."""
    if i == len(t):
        return 0
    return t[i] + somme(t, i + 1)
```

> **En partant de zéro**
> Imaginez des poupées russes : pour ouvrir la grande, il faut ouvrir la moyenne, puis la petite… jusqu'à la plus petite, qui ne s'ouvre pas (le **cas de base**). Ensuite on referme dans l'ordre inverse. Python fait pareil : chaque appel attend le résultat de l'appel suivant, puis s'en sert pour finir son propre calcul.

[[pasapas:recursivite]]

Chaque appel ajoute un cadre sur la **pile d'appels**. Python limite la profondeur à environ 1000 appels (`RecursionError` au-delà) et n'optimise pas la récursivité terminale.

> **Ce qu'attend le jury**
> Le rapport 2026 indique que « la notion de récursivité pose encore beaucoup de difficulté ». Entraînez-vous à : écrire le cas de base d'abord, dérouler l'exécution sur un petit exemple (arbre des appels), et justifier la terminaison (un paramètre entier décroît strictement).

> **À faire avec Python**
> Copiez `somme` dans le bac à sable et ajoutez `print("  " * i + "somme(t,", i, ")")` en première ligne de la fonction : l'indentation dessine la profondeur des appels. Collez ensuite le code dans [Python Tutor](https://pythontutor.com/python-compiler.html) pour voir les cadres s'empiler puis se dépiler.

### Récursivité multiple et mémoïsation

`fibo(n) = fibo(n − 1) + fibo(n − 2)` recalcule de nombreuses fois les mêmes valeurs : coût exponentiel. Avec un cache, chaque valeur n'est calculée qu'une fois.

```python
from functools import lru_cache

@lru_cache(maxsize=None)
def fibo(n):
    return n if n <= 1 else fibo(n - 1) + fibo(n - 2)
```

## Spécifier et tester

Une **spécification** décrit ce que fait une fonction : préconditions (ce qu'on suppose sur les entrées), postconditions (ce qu'on garantit sur le résultat). On l'écrit dans la docstring.

Un **jeu de tests** doit couvrir :

- les cas **nominaux** (cas typiques) ;
- les cas **limites** (liste vide, un seul élément, valeurs égales, bornes) ;
- les cas **d'erreur** (entrée invalide qui doit lever une exception).

```python
def est_trie(t):
    """Renvoie True si la liste t est triée par ordre croissant."""
    return all(t[i] <= t[i + 1] for i in range(len(t) - 1))

def test_est_trie():
    assert est_trie([])                 # limite : vide
    assert est_trie([5])                # limite : un élément
    assert est_trie([1, 2, 2, 7])       # nominal, avec égalités
    assert not est_trie([3, 1])         # nominal négatif

test_est_trie()
```

On peut aussi utiliser `doctest` (exemples dans la docstring) ou `pytest`.

> **Ce qu'attend le jury**
> À l'oral 1, le jury conseille « d'associer un jeu de tests unitaires à chaque fonction, permettant de montrer en direct pendant la présentation si les codes sont réussis ou non ». Et la notion de jeu de tests est jugée « pas suffisamment assimilée ».

## Modularité

Découpez un programme en **fonctions courtes** qui font une seule chose, puis en **modules** (fichiers) que l'on importe. Le bloc suivant ne s'exécute que si le fichier est lancé directement, pas quand il est importé :

```python
if __name__ == "__main__":
    test_est_trie()
```

Une **API** (interface de programmation) est l'ensemble des fonctions offertes par un module, avec leur documentation : c'est l'interface, au sens du type abstrait.
