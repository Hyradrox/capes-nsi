---
id: prog-3-calculabilite-paradigmes
topicId: prog
title: Calculabilité, paradigmes de programmation et mise au point
order: 7
validated: false
---

## Un programme est une donnée

Un programme est un texte, donc une donnée comme une autre : on peut le stocker, le transmettre, le passer en entrée à un autre programme. C'est ce que font tous les jours :

- un **interpréteur** (Python lit votre programme et l'exécute) ;
- un **compilateur** (il lit un programme et produit un autre programme, en code machine) ;
- le **système d'exploitation**, qui charge un programme en mémoire avant de l'exécuter ;
- un banc de tests, un analyseur de code, un antivirus.

```python
code = "print(2 ** 10)"
exec(code)          # le texte est exécuté : affiche 1024
```

> **À retenir**
> Le programme de terminale demande de comprendre qu'un programme peut prendre un autre programme en paramètre. C'est la clé de la démonstration de l'indécidabilité du problème de l'arrêt.

## Calculabilité

Une fonction est **calculable** s'il existe un algorithme qui, pour toute entrée, s'arrête et donne le résultat. Alan Turing a proposé en 1936 un modèle abstrait de machine (la **machine de Turing**). Tous les modèles raisonnables de calcul proposés depuis (lambda-calcul, langages de programmation usuels) calculent exactement les mêmes fonctions : c'est la **thèse de Church-Turing**. Python, Java ou une machine de Turing ont donc la même puissance de calcul ; ils diffèrent par leur confort et leur efficacité.

## Décidabilité : le problème de l'arrêt

Un **problème de décision** attend une réponse oui ou non. Il est **décidable** s'il existe un algorithme qui répond correctement pour toute entrée, en un temps fini.

**Problème de l'arrêt** : étant donnés un programme `p` et une donnée `d`, l'exécution de `p` sur `d` s'arrête-t-elle ?

Ce problème est **indécidable**. Démonstration par l'absurde, sans formalisme :

```python
def arret(p, d):
    """Supposée exister : renvoie True si p(d) s'arrête, False sinon."""
    ...

def paradoxe(p):
    if arret(p, p):      # si p(p) s'arrête...
        while True:      # ... alors on boucle pour toujours
            pass
    else:
        return           # sinon, on s'arrête
```

Que fait `paradoxe(paradoxe)` ?

- S'il s'arrête, c'est que `arret(paradoxe, paradoxe)` a renvoyé `False`… c'est-à-dire que `paradoxe(paradoxe)` ne s'arrête pas. Contradiction.
- S'il ne s'arrête pas, c'est que `arret` a renvoyé `True`… c'est-à-dire qu'il s'arrête. Contradiction.

La fonction `arret` ne peut donc pas exister.

> **Exemple**
> Conséquence concrète : aucun outil ne peut détecter à coup sûr toutes les boucles infinies d'un programme quelconque. Cette application, comme les plateformes d'exercices, se contente d'arrêter le code au bout de quelques secondes.

## Problèmes faciles et difficiles (intuition)

Certains problèmes décidables restent **pratiquement** impossibles à résoudre pour de grandes entrées. Pour le voyageur de commerce ou le sac à dos, **vérifier** une solution proposée est rapide, mais on ne connaît pas d'algorithme efficace pour **trouver** la meilleure dans tous les cas. On utilise alors des heuristiques (algorithmes gloutons) qui donnent vite une bonne solution, sans garantie d'optimalité.

## Paradigmes de programmation

Un **paradigme** est une façon de penser et d'organiser un programme.

| Paradigme | Idée | Exemples |
| --- | --- | --- |
| Impératif | une suite d'instructions qui modifient l'état (variables, mémoire) | Python, C, assembleur |
| Objet | des objets qui regroupent données et comportements, et communiquent | Java, Python |
| Fonctionnel | des fonctions sans effet de bord, que l'on compose ; pas de modification d'état | OCaml, Haskell, une partie de Python |
| Déclaratif ou logique | on décrit **ce que** l'on veut, pas **comment** l'obtenir | SQL, Prolog, HTML |

Le même calcul, la somme des carrés des nombres pairs d'une liste, dans trois styles :

```python
# Impératif : un état (s) modifié pas à pas
s = 0
for x in t:
    if x % 2 == 0:
        s += x * x

# Fonctionnel : composition de fonctions, aucune variable modifiée
from functools import reduce
s = reduce(lambda acc, x: acc + x, map(lambda x: x * x, filter(lambda x: x % 2 == 0, t)), 0)

# Déclaratif (compréhension) : on décrit l'ensemble voulu
s = sum(x * x for x in t if x % 2 == 0)
```

Une **fonction pure** renvoie toujours le même résultat pour les mêmes arguments et ne modifie rien d'autre : elle est facile à tester et à raisonner. Python est **multi-paradigme** : on choisit le style le plus clair pour chaque problème.

## Mise au point et gestion des bugs

Trois grandes familles d'erreurs :

1. **Erreurs de syntaxe** : le programme ne peut pas être lu (`SyntaxError`, `IndentationError`).
2. **Erreurs à l'exécution** : une exception arrête le programme (`IndexError`, `KeyError`, `ZeroDivisionError`, `TypeError`).
3. **Erreurs de logique** : le programme s'exécute mais donne un mauvais résultat. Ce sont les plus difficiles à trouver.

Méthode de mise au point :

1. **Reproduire** le bug avec un exemple le plus petit possible.
2. **Lire le message d'erreur** : la dernière ligne donne le type d'exception, les lignes au-dessus la pile d'appels.
3. **Observer** : affichages temporaires, débogueur pas à pas avec points d'arrêt, assertions sur les invariants.
4. **Corriger**, puis ajouter un **test** qui aurait détecté le bug (test de non-régression).

> **Exemple**
> Quelques bugs célèbres à citer en classe : le vol 501 d'Ariane 5 (1996), détruit après la conversion d'un flottant 64 bits en entier 16 bits signé qui a débordé ; la sonde Mars Climate Orbiter (1999), perdue à cause d'une confusion entre unités anglo-saxonnes et métriques ; l'appareil de radiothérapie Therac-25 (années 1980), dont des erreurs de programmation ont provoqué des surdosages.

> **Ce qu'attend le jury**
> À l'oral 1, le jury apprécie qu'on montre **comment on teste** son programme. Savoir expliquer une démarche de mise au point est aussi une compétence d'enseignant : vos élèves passeront beaucoup de temps à déboguer.
