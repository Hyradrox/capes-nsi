---
id: algo-1-complexite-preuves
topicId: algo
title: Complexité, correction et terminaison
order: 1
validated: false
---

> **En partant de zéro**
> Si « complexité », « invariant » ou « variant » ne vous disent rien, lisez d'abord la leçon [Partir de zéro](#/lecon/algo-0-partir-de-zero) (20 min) : elle explique avec des images ce que l'on compte et pourquoi. Ici, trois idées seulement : la **complexité** compte les tours de boucle ; un **invariant** est une phrase vraie à chaque tour (comme « `s` contient la somme des cases déjà vues ») ; un **variant** est un nombre entier qui diminue à chaque tour, ce qui prouve que la boucle s'arrête.

## Pourquoi analyser un algorithme

Un algorithme correct mais trop lent est inutilisable. Au concours, on vous demande presque toujours de **justifier** : pourquoi l'algorithme s'arrête, pourquoi il donne le bon résultat, combien d'opérations il effectue.

> **Ce qu'attend le jury**
> Le rapport 2026 indique que 43 % des candidats n'ont pas traité la question de complexité de l'écrit 1. C'est une question « rentable » : une justification courte et claire rapporte des points.

## Mesurer le coût

On compte les **opérations élémentaires** (comparaison, affectation, opération arithmétique, accès à une case de tableau) en fonction de la **taille de l'entrée** `n`.

- **Pire cas** : le nombre maximal d'opérations pour une entrée de taille `n`.
- **Meilleur cas** : le nombre minimal.
- On donne un **ordre de grandeur** : on garde le terme dominant et on oublie les constantes.

Notation : `f(n) = O(g(n))` signifie que `f` est **au plus** de l'ordre de `g` pour `n` grand. `Θ(g(n))` signifie « exactement de l'ordre de ». En NSI, on dit souvent « complexité linéaire », « quadratique », etc.

| Ordre | Nom | Exemple | n = 10⁶ (ordre d'idée) |
| --- | --- | --- | --- |
| O(1) | constant | accès `t[i]`, `x in dico` (en moyenne) | instantané |
| O(log n) | logarithmique | recherche dichotomique | ≈ 20 étapes |
| O(n) | linéaire | maximum d'un tableau | 10⁶ |
| O(n log n) | quasi linéaire | tri fusion | ≈ 2·10⁷ |
| O(n²) | quadratique | tri par insertion (pire cas) | 10¹² : trop lent |
| O(2ⁿ) | exponentiel | tester tous les sous-ensembles | impossible |

## Exemples à savoir refaire

### Recherche séquentielle

```python
def recherche(t, x):
    for i in range(len(t)):
        if t[i] == x:
            return i
    return -1
```

Meilleur cas : `x` est en première position, 1 comparaison. Pire cas : `x` est absent, `n` comparaisons. Complexité **linéaire** au pire.

### Recherche dichotomique (tableau trié)

```python
def dichotomie(t, x):
    g, d = 0, len(t) - 1
    while g <= d:
        m = (g + d) // 2
        if t[m] == x:
            return m
        elif t[m] < x:
            g = m + 1
        else:
            d = m - 1
    return -1
```

À chaque tour, la zone de recherche `[g, d]` est au moins divisée par deux. Après `k` tours, il reste au plus `n / 2ᵏ` éléments. La boucle fait donc au plus environ `log₂(n) + 1` tours : complexité **logarithmique**.

Regardez la zone `[g, d]` rétrécir, tour après tour :

[[pasapas:dichotomie]]

### Tri par insertion

```python
def tri_insertion(t):
    for i in range(1, len(t)):
        cle = t[i]
        j = i - 1
        while j >= 0 and t[j] > cle:
            t[j + 1] = t[j]
            j -= 1
        t[j + 1] = cle
```

Pire cas (tableau trié à l'envers) : `1 + 2 + … + (n−1) = n(n−1)/2` décalages, donc **quadratique**. Meilleur cas (déjà trié) : `n − 1` comparaisons, donc **linéaire**.

### Fonctions récursives : poser l'équation

| Équation de coût | Exemple | Complexité |
| --- | --- | --- |
| T(n) = T(n−1) + c | factorielle, somme récursive | O(n) |
| T(n) = T(n/2) + c | dichotomie récursive | O(log n) |
| T(n) = 2T(n/2) + cn | tri fusion | O(n log n) |
| T(n) = T(n−1) + T(n−2) + c | Fibonacci naïf | exponentielle (≈ 1,618ⁿ) |

> **Piège fréquent**
> Les opérations Python ne sont pas toutes en temps constant : `x in liste` parcourt la liste (linéaire), `liste.insert(0, x)` et `liste.pop(0)` décalent tout (linéaire), une tranche `t[a:b]` copie `b − a` éléments. En revanche `x in ensemble` et `x in dico` sont en temps constant **en moyenne**.

> **À faire avec Python**
> Ajoutez `print(g, m, d)` au début de la boucle `while` de `dichotomie`, puis cliquez sur « ▶ Essayer dans Python » et appelez `dichotomie([2, 5, 8, 12, 16, 23, 38, 56, 72, 91], 23)` : vous voyez chaque tour, comme dans l'animation.

## Prouver la correction : l'invariant de boucle

Un **invariant** est une propriété vraie avant la boucle et conservée par chaque tour. On le prouve en trois temps :

1. **Initialisation** : la propriété est vraie avant le premier tour.
2. **Conservation** : si elle est vraie au début d'un tour, elle l'est à la fin.
3. **Conclusion** : à la sortie de la boucle, l'invariant et la condition d'arrêt donnent le résultat voulu.

Exemple, le maximum d'un tableau non vide :

```python
def maximum(t):
    m = t[0]
    for i in range(1, len(t)):
        # invariant : m est le maximum de t[0..i-1]
        if t[i] > m:
            m = t[i]
    return m
```

À la sortie, `i` a parcouru tout le tableau : `m` est le maximum de `t[0..n−1]`.

Pour la dichotomie, l'invariant est : « si `x` est dans `t`, alors son indice est dans `[g, d]` ». Il est vrai au départ (`g = 0`, `d = n − 1`) et chaque mise à jour n'écarte que des cases qui ne peuvent pas contenir `x`, car le tableau est trié.

> **Méthode**
> Pour trouver un invariant, demandez-vous : « que sait-on déjà sur la partie déjà traitée ? » (tri par sélection : `t[0..i−1]` est trié et contient les plus petits éléments ; tri par insertion : `t[0..i−1]` est trié).

## Prouver la terminaison : le variant

Un **variant** est une quantité **entière, positive ou nulle**, qui **diminue strictement** à chaque tour. Elle ne peut pas diminuer indéfiniment : la boucle s'arrête.

- Boucle `for` sur un `range` : termine toujours (nombre de tours fixé).
- Dichotomie : le variant est `d − g + 1`, la taille de la zone ; elle diminue d'au moins 1 à chaque tour.
- Fonction récursive : on montre qu'un paramètre entier diminue strictement à chaque appel et qu'un **cas de base** l'arrête.

> **À retenir**
> Correction partielle (invariant) + terminaison (variant) = correction totale. Une boucle `while` sans variant évident doit vous alerter : c'est souvent là que se cache une boucle infinie.

## Complexité en mémoire

On mesure aussi la mémoire utilisée en plus de l'entrée. Le tri par insertion est **en place** (mémoire constante). Le tri fusion classique utilise une mémoire linéaire. Une fonction récursive utilise la **pile d'appels** : une profondeur de récursion `n` coûte une mémoire proportionnelle à `n` (et Python limite la profondeur à environ 1000 par défaut).

## À vous de jouer

- Faites le QCM du thème, puis les exercices de code.
- Entraînez-vous à rédiger en deux phrases : « La boucle fait au plus … tours, chaque tour coûte un temps constant, donc la complexité est … dans le pire cas, atteint quand … ».
