---
id: maths-2-automates
topicId: maths
title: Automates et expressions rationnelles
order: 11
validated: false
---

## Mots et langages

- Un **alphabet** Σ est un ensemble fini de symboles (par exemple `{a, b}` ou `{0, 1}`).
- Un **mot** est une suite finie de symboles. Le **mot vide** se note ε.
- Un **langage** est un ensemble de mots (fini ou infini).
- Opérations : **union**, **concaténation** (`L1 · L2` = mots formés d'un mot de L1 suivi d'un mot de L2), **étoile de Kleene** (`L*` = concaténations d'un nombre quelconque, éventuellement nul, de mots de L).

## Automates finis déterministes

Un **automate fini déterministe** (AFD) est donné par :

- un ensemble fini d'**états** Q ;
- un **état initial** q₀ ;
- un ensemble d'**états acceptants** (ou finaux) F ;
- une **fonction de transition** δ : depuis un état, en lisant un symbole, on va dans **un seul** état.

Un mot est **reconnu** si, en partant de q₀ et en lisant tous ses symboles, on termine dans un état acceptant.

**Exemple 1** : mots binaires contenant un nombre **pair** de 1. Deux états : `P` (pair, initial et acceptant) et `I` (impair). Lire `1` fait changer d'état, lire `0` ne change rien.

| État | lu 0 | lu 1 |
| --- | --- | --- |
| → P (acceptant) | P | I |
| I | I | P |

**Exemple 2** : écritures binaires des **multiples de 3**. L'état est le reste modulo 3 du nombre lu jusqu'ici. Lire un bit `b` transforme le nombre `x` en `2x + b`, donc le reste `r` devient `(2r + b) mod 3`. L'état 0 est initial et acceptant.

```python
def reconnait(delta, initial, acceptants, mot):
    etat = initial
    for symbole in mot:
        if (etat, symbole) not in delta:
            return False          # transition absente : mot rejeté
        etat = delta[(etat, symbole)]
    return etat in acceptants

delta = {(r, b): (2 * r + int(b)) % 3 for r in range(3) for b in "01"}
reconnait(delta, 0, {0}, "110")   # True : 6 est multiple de 3
reconnait(delta, 0, {0}, "111")   # False : 7 ne l'est pas
```

> **Méthode**
> Pour concevoir un automate, demandez-vous : « que faut-il **retenir** du début du mot pour décider de la suite ? ». Chaque information possible devient un état. Un automate n'a qu'une **mémoire finie**.

## Automates non déterministes

Dans un automate **non déterministe**, un état peut avoir plusieurs transitions pour le même symbole (ou des transitions sur ε). Un mot est reconnu s'il existe **au moins un** chemin qui mène à un état acceptant. Tout automate non déterministe peut être transformé en automate déterministe équivalent (**construction des sous-ensembles**), au prix d'un nombre d'états qui peut croître exponentiellement.

## Expressions rationnelles

Une **expression rationnelle** (ou régulière) décrit un langage à partir de :

- `∅`, `ε` et chaque symbole `a` ;
- l'union `e | f`, la concaténation `ef`, l'étoile `e*`.

Exemples sur `{a, b}` :

| Expression | Langage |
| --- | --- |
| `(a\|b)*` | tous les mots |
| `a*b` | des a (éventuellement aucun) puis un seul b |
| `(a\|b)*abb` | mots qui se terminent par abb |
| `b*(ab*ab*)*` | mots avec un nombre pair de a |

**Théorème de Kleene** : les langages décrits par une expression rationnelle sont **exactement** ceux reconnus par un automate fini.

> **À retenir**
> Certains langages ne sont **pas** rationnels. Exemple : `{aⁿbⁿ | n ≥ 0}` (autant de a que de b, a avant b). Intuition : il faudrait compter un nombre de a non borné, ce qu'une mémoire finie ne peut pas faire. Les parenthèses bien équilibrées ne sont pas non plus un langage rationnel : on les reconnaît avec une **pile**.

## Les « regex » en pratique

Les langages de programmation offrent des expressions régulières enrichies (module `re` en Python) :

| Motif | Sens |
| --- | --- |
| `.` | n'importe quel caractère |
| `*`, `+`, `?` | 0 ou plus, 1 ou plus, 0 ou 1 répétition |
| `{m,n}` | entre m et n répétitions |
| `[a-z]`, `[^0-9]` | classe de caractères, complément |
| `\d`, `\w`, `\s` | chiffre, caractère de mot, espace |
| `^`, `$` | début, fin de chaîne |

```python
import re

re.fullmatch(r"\d{5}", "87000") is not None        # code postal : True
re.findall(r"[A-Z][a-z]+", "Ada et Grace codent")  # ['Ada', 'Grace']
```

Attention : certaines extensions (références arrière comme `(a+)\1`) dépassent la théorie et décrivent des langages non rationnels.
