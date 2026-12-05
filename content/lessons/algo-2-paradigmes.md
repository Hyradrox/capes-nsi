---
id: algo-2-paradigmes
topicId: algo
title: Tris, diviser pour régner, glouton, programmation dynamique
order: 2
validated: false
---

## Les tris à connaître

| Tri | Pire cas | Meilleur cas | En place | Stable |
| --- | --- | --- | --- | --- |
| Sélection | O(n²) | O(n²) | oui | non |
| Insertion | O(n²) | O(n) | oui | oui |
| Fusion | O(n log n) | O(n log n) | non (mémoire O(n)) | oui |
| Rapide | O(n²) | O(n log n) | oui (version classique) | non |
| `sorted` / `list.sort` de Python | O(n log n) | O(n) | `sort` : oui | oui |

Un tri est **stable** s'il conserve l'ordre relatif des éléments égaux (utile pour trier selon plusieurs critères successifs).

> **À retenir**
> Un tri qui ne fait que **comparer** des éléments a besoin d'au moins de l'ordre de `n log n` comparaisons dans le pire cas. Le tri fusion est donc optimal parmi ces tris.

> **En partant de zéro**
> Trier, c'est ranger. Deux images à garder en tête : le **tri par insertion**, c'est ranger les cartes de sa main une par une ; le **tri par sélection**, c'est chercher le plus petit, le mettre devant, puis recommencer avec le reste. Faites défiler les deux animations : comptez les comparaisons sur une liste à l'envers (pire cas) puis sur une liste déjà triée.

[[pasapas:insertion]]

[[pasapas:selection]]

> **Pour bien comprendre**
> [VisuAlgo](https://visualgo.net/en/sorting) anime tous les tris de cette leçon (sélection, insertion, fusion, rapide) sur vos propres valeurs. Pour la programmation dynamique, faites d'abord tourner `fib` naïf avec `n = 30` dans le bac à sable, puis la version mémoïsée : la différence de temps parle d'elle-même.

## Diviser pour régner

Trois étapes :

1. **Diviser** le problème en sous-problèmes plus petits, de même nature.
2. **Régner** : résoudre les sous-problèmes, souvent récursivement.
3. **Combiner** les solutions.

### Tri fusion

```python
def fusion(a, b):
    """Fusionne deux listes triées en une liste triée."""
    res, i, j = [], 0, 0
    while i < len(a) and j < len(b):
        if a[i] <= b[j]:
            res.append(a[i])
            i += 1
        else:
            res.append(b[j])
            j += 1
    return res + a[i:] + b[j:]

def tri_fusion(t):
    if len(t) <= 1:
        return t
    m = len(t) // 2
    return fusion(tri_fusion(t[:m]), tri_fusion(t[m:]))
```

Il y a `log₂ n` niveaux de découpage, et chaque niveau fusionne `n` éléments au total : **O(n log n)**.

### Exponentiation rapide

```python
def puissance(x, n):
    if n == 0:
        return 1
    p = puissance(x, n // 2)
    return p * p if n % 2 == 0 else p * p * x
```

On calcule `xⁿ` avec environ `log₂ n` multiplications au lieu de `n`.

### Tri rapide (quicksort)

On choisit un **pivot**, on partitionne en « plus petits » et « plus grands », puis on trie récursivement les deux parties. En moyenne O(n log n) ; dans le pire cas O(n²), par exemple avec le premier élément comme pivot sur un tableau déjà trié.

## Algorithmes gloutons

Un algorithme **glouton** construit une solution pas à pas en faisant à chaque étape le choix qui semble le meilleur **sur le moment**, sans revenir en arrière. C'est simple et rapide, mais **pas toujours optimal**.

**Rendu de monnaie** : rendre une somme avec le moins de pièces possible, en prenant toujours la plus grande pièce possible.

- Avec le système européen (1, 2, 5, 10, 20, 50…), le glouton est optimal.
- Avec les pièces {1, 3, 4} et la somme 6 : le glouton donne 4 + 1 + 1 (3 pièces), alors que 3 + 3 (2 pièces) est optimal.

**Choix d'activités** (salles, créneaux) : pour planifier le plus d'activités compatibles, on trie par **heure de fin** croissante et on prend chaque activité compatible avec la précédente. Ce glouton-là est optimal.

**Sac à dos** : le glouton « meilleur rapport valeur/poids » est optimal si on peut fractionner les objets, mais pas pour le sac à dos 0/1 (objets entiers).

> **Ce qu'attend le jury**
> Savoir donner un **contre-exemple** qui montre qu'un glouton n'est pas optimal, et expliquer le compromis : rapidité du glouton contre optimalité d'une recherche exhaustive (c'était le cœur d'un sujet d'oral 1 en 2026).

## Programmation dynamique

On l'utilise quand un problème se découpe en sous-problèmes **qui se recoupent** (les mêmes sous-problèmes reviennent souvent) et que la solution optimale se construit à partir des solutions optimales des sous-problèmes.

Deux façons de faire :

- **Mémoïsation** (de haut en bas) : la version récursive, plus un dictionnaire des résultats déjà calculés.
- **Tabulation** (de bas en haut) : on remplit un tableau des plus petits sous-problèmes vers les plus grands.

### Fibonacci

```python
def fibo_memo(n, memo=None):
    if memo is None:
        memo = {}
    if n <= 1:
        return n
    if n not in memo:
        memo[n] = fibo_memo(n - 1, memo) + fibo_memo(n - 2, memo)
    return memo[n]
```

On passe d'une complexité exponentielle à une complexité linéaire.

### Rendu de monnaie optimal

`nb[s]` = nombre minimal de pièces pour rendre `s`. Relation : `nb[0] = 0` et `nb[s] = 1 + min(nb[s − p])` pour chaque pièce `p ≤ s`.

```python
def rendu_optimal(pieces, somme):
    INF = float("inf")
    nb = [0] + [INF] * somme
    for s in range(1, somme + 1):
        for p in pieces:
            if p <= s and nb[s - p] + 1 < nb[s]:
                nb[s] = nb[s - p] + 1
    return nb[somme]
```

Complexité : O(somme × nombre de pièces).

### Sac à dos 0/1

`V[i][c]` = meilleure valeur avec les `i` premiers objets et une capacité `c`. Soit on ne prend pas l'objet `i`, soit on le prend (s'il rentre) :
`V[i][c] = max(V[i−1][c], V[i−1][c − poids_i] + valeur_i)`.

> **Méthode**
> Pour un exercice de programmation dynamique, écrivez d'abord en français : (1) ce que représente une case du tableau, (2) les cas de base, (3) la relation de récurrence, (4) l'ordre de remplissage, (5) où se lit le résultat.

## Retour sur trace (backtracking)

Pour explorer toutes les solutions (placer `n` reines sans qu'elles se menacent, résoudre un sudoku), on construit la solution case par case et on **revient en arrière** dès qu'un choix mène à une impasse. L'ensemble des choix forme un **arbre de décision** ; élaguer tôt les branches impossibles évite d'explorer tout l'arbre.

## Recherche textuelle (Boyer-Moore, version simplifiée)

On cherche un motif de longueur `m` dans un texte de longueur `n`. La recherche naïve compare le motif à chaque position : O(n × m) au pire. L'idée de Boyer-Moore : comparer le motif **de droite à gauche** et, en cas d'échec, **sauter** plusieurs positions grâce à une table pré-calculée (dernière position de chaque caractère dans le motif). En pratique, on lit souvent moins de `n` caractères.

```python
def table_sauts(motif):
    m = len(motif)
    return {motif[i]: m - 1 - i for i in range(m - 1)}

def recherche_horspool(texte, motif):
    n, m = len(texte), len(motif)
    sauts = table_sauts(motif)
    pos = []
    i = 0
    while i <= n - m:
        j = m - 1
        while j >= 0 and texte[i + j] == motif[j]:
            j -= 1
        if j < 0:
            pos.append(i)
        i += sauts.get(texte[i + m - 1], m)
    return pos
```

Cette variante (dite de Horspool) n'utilise que la règle du « mauvais caractère », appliquée au dernier caractère de la fenêtre.
