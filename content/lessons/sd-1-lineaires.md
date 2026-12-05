---
id: sd-1-lineaires
topicId: sd
title: Types abstraits et structures linéaires
order: 3
validated: false
---

## Interface et implémentation

Un **type abstrait de données** (TAD) décrit **ce qu'on peut faire** avec une donnée (son interface : opérations et propriétés), sans dire **comment** c'est codé. Une **implémentation** est une façon concrète de le programmer.

Exemple : le TAD **Pile** se décrit par ses opérations.

| Opération | Rôle |
| --- | --- |
| `creer_pile()` | renvoie une pile vide |
| `est_vide(p)` | indique si la pile est vide |
| `empiler(p, x)` | ajoute `x` au sommet |
| `depiler(p)` | retire et renvoie le sommet (erreur si vide) |
| `sommet(p)` | renvoie le sommet sans le retirer |

On peut l'implémenter avec une liste Python, une liste chaînée ou un tableau de taille fixe : le code qui **utilise** la pile ne change pas.

> **Ce qu'attend le jury**
> Le programme 2027 cite explicitement la « différence entre type de données abstrait et implémentation ». Sachez dire qu'un même TAD admet plusieurs implémentations, avec des complexités différentes.

## Tableaux et listes Python

Une `list` Python est un **tableau dynamique** : les éléments sont rangés à des adresses consécutives, ce qui permet l'accès `t[i]` en temps constant. Ajouter à la fin (`append`) est en temps constant **amorti** : de temps en temps, le tableau est recopié dans un espace plus grand.

## Listes chaînées

Chaque **cellule** contient une valeur et une référence vers la cellule suivante.

```python
class Cellule:
    def __init__(self, valeur, suivante=None):
        self.valeur = valeur
        self.suivante = suivante

def longueur(cel):
    n = 0
    while cel is not None:
        n += 1
        cel = cel.suivante
    return n

liste = Cellule(3, Cellule(1, Cellule(4)))   # 3 -> 1 -> 4
```

| Opération | Tableau dynamique | Liste chaînée |
| --- | --- | --- |
| Accès au i-ème | O(1) | O(i) |
| Ajout en tête | O(n) | O(1) |
| Ajout en fin | O(1) amorti | O(n), ou O(1) si on garde la queue |
| Insertion après une cellule connue | O(n) | O(1) |

> **En partant de zéro**
> Une **pile**, c'est une pile d'assiettes : on pose et on reprend toujours **en haut**. Une **file**, c'est la file d'attente à la boulangerie : on entre **à la fin**, on sert **le premier** arrivé. Les deux structures ont les mêmes opérations (ajouter, retirer, tester si c'est vide) ; seule change la règle de sortie. Faites défiler l'animation : les mêmes ajouts donnent des sorties dans un ordre différent.

[[pasapas:pilefile]]

## Piles (LIFO : dernier entré, premier sorti)

```python
class Pile:
    def __init__(self):
        self._contenu = []
    def est_vide(self):
        return len(self._contenu) == 0
    def empiler(self, x):
        self._contenu.append(x)
    def depiler(self):
        if self.est_vide():
            raise IndexError("pile vide")
        return self._contenu.pop()
```

Usages : pile d'appels des fonctions, annulation (Ctrl+Z), vérification des parenthèses, évaluation d'une expression postfixée (`3 4 + 2 *` vaut 14), parcours en profondeur.

## Files (FIFO : premier entré, premier sorti)

Avec une liste Python, `pop(0)` coûte O(n). Deux solutions efficaces :

- `collections.deque` : `append` et `popleft` en O(1) ;
- **deux piles** : on empile dans `entree` ; pour défiler, si `sortie` est vide on y transvase toute `entree`, puis on dépile `sortie`. Chaque élément est déplacé au plus une fois : O(1) amorti.

Usages : file d'impression, ordonnancement des processus, parcours en largeur.

## File à priorité

On retire toujours l'élément de **plus haute priorité** (par exemple la plus petite clé). Implémentations :

| Implémentation | Insérer | Retirer le minimum |
| --- | --- | --- |
| Liste non triée | O(1) | O(n) |
| Liste triée | O(n) | O(1) |
| **Tas binaire** | O(log n) | O(log n) |

Un **tas min** est un arbre binaire presque complet où chaque nœud est inférieur ou égal à ses enfants. On le range dans un tableau : les enfants de la case `i` sont aux cases `2i + 1` et `2i + 2`, son parent à la case `(i − 1) // 2`.

```python
def inserer(tas, x):
    tas.append(x)
    i = len(tas) - 1
    while i > 0 and tas[(i - 1) // 2] > tas[i]:
        p = (i - 1) // 2
        tas[i], tas[p] = tas[p], tas[i]
        i = p
```

En Python, le module `heapq` fournit `heappush` et `heappop`. Usages : algorithme de Dijkstra, ordonnancement par priorité, fusion de flux triés.

## Dictionnaires

Un **dictionnaire** associe des **clés** à des **valeurs**. En Python, il est implémenté par une **table de hachage** : la clé est transformée en un indice grâce à une fonction de hachage. Recherche, ajout et suppression sont en O(1) **en moyenne** (O(n) dans le pire cas, avec beaucoup de collisions).

Les clés doivent être **hachables** (immuables) : `int`, `str`, `tuple` de valeurs immuables. Une `list` ne peut pas être une clé.

```python
def occurrences(mots):
    compte = {}
    for m in mots:
        compte[m] = compte.get(m, 0) + 1
    return compte

d = occurrences(["a", "b", "a"])   # {'a': 2, 'b': 1}
for cle, valeur in d.items():
    print(cle, valeur)
```

> **Piège fréquent**
> Le jury 2026 a relevé des confusions entre **clés** et **valeurs**. `for x in d` parcourt les **clés**. `x in d` teste si `x` est une **clé** (O(1)), alors que `x in d.values()` parcourt les valeurs (O(n)).

## Choisir sa structure

| Besoin | Structure |
| --- | --- |
| Accès par indice, parcours | tableau (`list`) |
| Dernier arrivé, premier traité | pile |
| Premier arrivé, premier traité | file (`deque`) |
| Le plus prioritaire d'abord | tas (`heapq`) |
| Accès par clé, comptage | dictionnaire |
| Appartenance rapide, sans doublon | ensemble (`set`) |
