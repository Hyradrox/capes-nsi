---
id: maths-1-logique-denombrement
topicId: maths
title: Logique, preuves, ensembles, dénombrement et probabilités
order: 10
validated: false
---

## Logique des propositions

Une **proposition** est un énoncé vrai ou faux. On la combine avec des **connecteurs** :

| Connecteur | Notation | Vrai quand… |
| --- | --- | --- |
| négation | ¬p | p est faux |
| conjonction | p ∧ q | p et q sont vrais |
| disjonction | p ∨ q | au moins l'un est vrai |
| implication | p → q | p est faux, ou q est vrai |
| équivalence | p ↔ q | p et q ont la même valeur |

> **Piège fréquent**
> L'implication `p → q` est **vraie quand p est faux**, quelle que soit la valeur de q. « S'il pleut, je prends mon parapluie » n'est pas contredit un jour sans pluie.

Une formule est une **tautologie** si elle est vraie pour toutes les valeurs de ses variables, **satisfiable** si elle est vraie pour au moins une, une **contradiction** si elle n'est jamais vraie. Avec `n` variables, une table de vérité a `2ⁿ` lignes.

Équivalences à connaître :

- `p → q ≡ ¬p ∨ q`
- contraposée : `p → q ≡ ¬q → ¬p`
- De Morgan : `¬(p ∧ q) ≡ ¬p ∨ ¬q` et `¬(p ∨ q) ≡ ¬p ∧ ¬q`
- distributivité : `p ∧ (q ∨ r) ≡ (p ∧ q) ∨ (p ∧ r)`

### Modéliser un problème

Exemple : un système d'arrosage. Variables : `s` (sol sec), `p` (pluie prévue), `a` (arrosage déclenché). Règles : « on arrose si le sol est sec et qu'aucune pluie n'est prévue » donne `(s ∧ ¬p) → a` ; « on n'arrose jamais s'il pleut » donne `p → ¬a`.

```python
from itertools import product

for s, p, a in product([False, True], repeat=3):
    r1 = (not (s and not p)) or a      # (s ∧ ¬p) → a
    r2 = (not p) or (not a)            # p → ¬a
    if r1 and r2:
        print(s, p, a)                 # situations compatibles avec les règles
```

> **Ce qu'attend le jury**
> L'écrit 2 de 2026 comportait un exercice de modélisation en logique propositionnelle, avec une table de vérité à compléter et des règles incompatibles à repérer. Le jury note des lacunes sur « la formalisation d'un problème en logique propositionnelle et la construction d'une table de vérité ».

Deux règles sont **incompatibles** si leur conjonction n'est vraie pour **aucune** valuation (la conjonction est une contradiction).

## Raisonnements et preuves

- **Direct** : on part des hypothèses et on enchaîne les déductions.
- **Par contraposée** : pour montrer `p → q`, on montre `¬q → ¬p`.
- **Par l'absurde** : on suppose le contraire de ce qu'on veut montrer et on aboutit à une contradiction. Exemple classique : il existe une infinité de nombres premiers (sinon, le produit de tous plus 1 n'aurait aucun diviseur premier de la liste).
- **Par récurrence** : on montre `P(0)`, puis `P(n) → P(n + 1)`. C'est la même idée que la preuve d'un **invariant de boucle** ou d'une **fonction récursive**.

## Ensembles et relations

Opérations : union `A ∪ B`, intersection `A ∩ B`, différence `A \ B`, produit cartésien `A × B` (couples). En Python : `a | b`, `a & b`, `a - b`.

Une **relation binaire** R sur E peut être :

- **réflexive** (x R x pour tout x), **symétrique** (x R y ⇒ y R x), **antisymétrique** (x R y et y R x ⇒ x = y), **transitive** (x R y et y R z ⇒ x R z).
- Relation **d'équivalence** : réflexive, symétrique, transitive (« avoir le même reste modulo 3 »). Elle découpe E en **classes**.
- Relation **d'ordre** : réflexive, antisymétrique, transitive (≤ sur les entiers, inclusion des ensembles).

Une fonction est **injective** (deux éléments distincts ont des images distinctes), **surjective** (tout élément d'arrivée est atteint), **bijective** (les deux).

## Dénombrement

| Situation | Nombre |
| --- | --- |
| choix successifs indépendants (principe multiplicatif) | produit des nombres de choix |
| mots de longueur k sur un alphabet de n symboles | nᵏ |
| ordres possibles de n éléments (permutations) | n! |
| k éléments ordonnés distincts parmi n | n! / (n − k)! |
| sous-ensembles de k éléments parmi n | C(n, k) = n! / (k! (n − k)!) |
| sous-ensembles d'un ensemble à n éléments | 2ⁿ |

Exemples : un code à 4 chiffres admet 10⁴ = 10 000 possibilités ; une recherche exhaustive sur tous les sous-ensembles de 30 objets en teste 2³⁰ ≈ un milliard. C'est ce qui rend les algorithmes **exponentiels** impraticables.

## Probabilités discrètes

- Sur un univers fini **équiprobable** : `P(A) = card(A) / card(Ω)`.
- `P(A ∪ B) = P(A) + P(B) − P(A ∩ B)` ; `P(non A) = 1 − P(A)`.
- Probabilité **conditionnelle** : `P(A | B) = P(A ∩ B) / P(B)`. A et B sont **indépendants** si `P(A ∩ B) = P(A) × P(B)`.
- **Espérance** d'une variable X : `E(X) = Σ x × P(X = x)`.

Applications en informatique : nombre moyen de comparaisons d'une recherche séquentielle quand l'élément est présent à une position uniforme : `(n + 1) / 2`. Collisions de hachage (« paradoxe des anniversaires ») : avec 23 personnes, la probabilité que deux aient la même date d'anniversaire dépasse 1/2.

## Graphes : propriétés élémentaires

- Dans un graphe non orienté à `m` arêtes, la **somme des degrés** vaut `2m` (chaque arête compte pour ses deux extrémités). Conséquence : le nombre de sommets de degré impair est pair.
- Un graphe **complet** à `n` sommets a `n(n − 1)/2` arêtes.
- Un **arbre** (graphe connexe sans cycle) à `n` sommets a exactement `n − 1` arêtes.
- Un graphe connexe admet un chemin passant **une fois par chaque arête** (chemin eulérien) si et seulement s'il a 0 ou 2 sommets de degré impair (théorème d'Euler).
