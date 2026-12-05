---
id: sd-2-arbres-graphes
topicId: sd
title: Arbres, arbres binaires de recherche et graphes
order: 4
validated: false
---

## Vocabulaire des arbres

Un **arbre** est formé de **nœuds** reliés par des arêtes, avec une **racine**. Chaque nœud, sauf la racine, a un unique **parent**. Un nœud sans enfant est une **feuille**.

- **Taille** : nombre de nœuds.
- **Profondeur** d'un nœud : nombre d'arêtes entre la racine et ce nœud.
- **Hauteur** d'un arbre : profondeur maximale d'une feuille.

> **Piège fréquent**
> Deux conventions existent : la hauteur d'un arbre réduit à sa racine vaut 0 (on compte les arêtes) ou 1 (on compte les nœuds). Un sujet précise toujours la sienne : **lisez-la et respectez-la**. Ici, on compte les arêtes, et l'arbre vide a pour hauteur −1.

## Arbres binaires

Un arbre binaire est soit **vide**, soit un nœud avec un sous-arbre **gauche** et un sous-arbre **droit**. Cette définition récursive donne directement des algorithmes récursifs.

```python
class Noeud:
    def __init__(self, valeur, gauche=None, droit=None):
        self.valeur = valeur
        self.gauche = gauche
        self.droit = droit

def taille(a):
    if a is None:
        return 0
    return 1 + taille(a.gauche) + taille(a.droit)

def hauteur(a):
    if a is None:
        return -1
    return 1 + max(hauteur(a.gauche), hauteur(a.droit))
```

Pour un arbre binaire de hauteur `h` (en arêtes) et de taille `n` : `h + 1 ≤ n ≤ 2^(h+1) − 1`. Donc `h ≥ log₂(n + 1) − 1` : un arbre bien **équilibré** a une hauteur logarithmique.

### Parcours

- **Profondeur** : préfixe (nœud, gauche, droit), infixe (gauche, nœud, droit), suffixe (gauche, droit, nœud).
- **Largeur** : niveau par niveau, avec une **file**.

```python
from collections import deque

def infixe(a, res):
    if a is not None:
        infixe(a.gauche, res)
        res.append(a.valeur)
        infixe(a.droit, res)
    return res

def largeur(a):
    res, file = [], deque([a] if a else [])
    while file:
        n = file.popleft()
        res.append(n.valeur)
        for e in (n.gauche, n.droit):
            if e is not None:
                file.append(e)
    return res
```

## Arbres binaires de recherche (ABR)

Pour chaque nœud de valeur `v` : toutes les valeurs du sous-arbre gauche sont **inférieures** à `v`, toutes celles du sous-arbre droit sont **supérieures**. Conséquence : le **parcours infixe donne les valeurs triées**.

```python
def rechercher(a, x):
    while a is not None:
        if x == a.valeur:
            return True
        a = a.gauche if x < a.valeur else a.droit
    return False

def inserer(a, x):
    if a is None:
        return Noeud(x)
    if x < a.valeur:
        a.gauche = inserer(a.gauche, x)
    elif x > a.valeur:
        a.droit = inserer(a.droit, x)
    return a
```

Recherche et insertion coûtent O(h). Si l'arbre est équilibré, h ≈ log₂ n. Si on insère des valeurs déjà triées, l'arbre **dégénère** en liste et h = n − 1 : on perd tout l'intérêt. Les arbres équilibrés (AVL, rouge-noir) corrigent ce défaut.

> **À retenir**
> Une propriété d'ABR se vérifie sur **tout** le sous-arbre, pas seulement sur les enfants directs. Un arbre où chaque nœud est plus grand que son enfant gauche n'est pas forcément un ABR.

## Graphes

Un **graphe** est un ensemble de **sommets** reliés par des **arêtes** (non orienté) ou des **arcs** (orienté). Il peut être **pondéré** (une distance, un coût sur chaque arête).

Vocabulaire : voisins, degré, chemin, cycle, graphe connexe (tout sommet est relié à tout autre par un chemin).

### Représentations

| Représentation | Mémoire | Tester si u et v sont voisins | Parcourir les voisins de u |
| --- | --- | --- | --- |
| Matrice d'adjacence | O(n²) | O(1) | O(n) |
| Listes d'adjacence (dictionnaire) | O(n + m) | O(degré de u) | O(degré de u) |

`n` = nombre de sommets, `m` = nombre d'arêtes. Les listes d'adjacence conviennent aux graphes peu denses (réseau routier).

```python
g = {"A": ["B", "C"], "B": ["A", "D"], "C": ["A", "D"], "D": ["B", "C"]}
```

### Parcours en largeur et en profondeur

> **En partant de zéro**
> Un graphe, c'est un plan de métro : des stations (les **sommets**) reliées par des lignes (les **arêtes**). Parcourir le graphe, c'est visiter toutes les stations atteignables, sans passer deux fois par la même. Deux stratégies : en **largeur**, on visite d'abord toutes les stations à 1 arrêt, puis à 2 arrêts… (on range les stations à visiter dans une **file**) ; en **profondeur**, on fonce le plus loin possible dans une direction avant de revenir en arrière (on utilise une **pile**). Comparez les deux animations sur le même graphe.

[[pasapas:largeur]]

[[pasapas:profondeur]]


```python
from collections import deque

def distances(g, depart):
    """Parcours en largeur : nombre minimal d'arêtes depuis depart."""
    dist = {depart: 0}
    file = deque([depart])
    while file:
        u = file.popleft()
        for v in g[u]:
            if v not in dist:
                dist[v] = dist[u] + 1
                file.append(v)
    return dist

def profondeur(g, u, vus=None):
    if vus is None:
        vus = set()
    vus.add(u)
    for v in g[u]:
        if v not in vus:
            profondeur(g, v, vus)
    return vus
```

Les deux parcours coûtent O(n + m) avec des listes d'adjacence. La largeur donne les plus courts chemins **en nombre d'arêtes** ; la profondeur sert à détecter des cycles, trouver des composantes connexes, explorer un labyrinthe.

> **Piège fréquent**
> Oublier de marquer les sommets déjà vus : dès qu'il y a un cycle, le parcours boucle sans fin.

### Plus courts chemins pondérés : Dijkstra

Avec des poids **positifs ou nuls**, Dijkstra traite les sommets par distance croissante grâce à une file à priorité.

```python
import heapq

def dijkstra(g, depart):
    """g[u] = liste de couples (voisin, poids)."""
    dist = {depart: 0}
    tas = [(0, depart)]
    while tas:
        d, u = heapq.heappop(tas)
        if d > dist[u]:
            continue
        for v, w in g[u]:
            if d + w < dist.get(v, float("inf")):
                dist[v] = d + w
                heapq.heappush(tas, (d + w, v))
    return dist
```

Complexité : O((n + m) log n) avec un tas. Avec un poids négatif, le résultat peut être faux.

### Voyageur de commerce

Trouver le plus court circuit passant par toutes les villes : on ne connaît pas d'algorithme efficace (problème **NP-difficile**). La recherche exhaustive teste (n − 1)!/2 circuits. On utilise des **heuristiques** comme « aller au plus proche voisin non visité », rapides mais pas toujours optimales.
