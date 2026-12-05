---
id: prog-2-poo-java-uml
topicId: prog
title: Programmation orientée objet en Python et en Java, UML
order: 6
validated: false
---

## Vocabulaire

- Une **classe** décrit un type d'objets : ses **attributs** (données) et ses **méthodes** (comportements).
- Un **objet** (ou **instance**) est une valeur créée à partir d'une classe.
- Le **constructeur** initialise un nouvel objet (`__init__` en Python, méthode portant le nom de la classe en Java).
- `self` (Python) ou `this` (Java) désigne l'objet courant.

## Une même classe en Python et en Java

```python
class Compte:
    def __init__(self, titulaire, solde=0):
        self.titulaire = titulaire
        self._solde = solde          # « privé » par convention

    def solde(self):
        return self._solde

    def deposer(self, montant):
        if montant <= 0:
            raise ValueError("montant positif attendu")
        self._solde += montant
```

```java
public class Compte {
    private String titulaire;
    private double solde;

    public Compte(String titulaire, double solde) {
        this.titulaire = titulaire;
        this.solde = solde;
    }

    public double getSolde() {
        return solde;
    }

    public void deposer(double montant) {
        if (montant <= 0) {
            throw new IllegalArgumentException("montant positif attendu");
        }
        solde += montant;
    }
}
```

Différences essentielles de Java :

| Python | Java |
| --- | --- |
| typage dynamique | typage **statique** : chaque variable a un type déclaré |
| interprété (bytecode interne) | compilé en bytecode (`javac`), exécuté par la machine virtuelle Java (`java`) |
| blocs par indentation | blocs entre accolades, instructions terminées par `;` |
| `_x` : privé par convention | `private`, `protected`, `public` vérifiés par le compilateur |
| `list`, `dict` | tableaux `int[]` de taille fixe, `ArrayList<T>`, `HashMap<K, V>` |
| script | point d'entrée `public static void main(String[] args)` |

```java
public class Main {
    public static void main(String[] args) {
        int[] t = {4, 8, 15};
        int somme = 0;
        for (int i = 0; i < t.length; i++) {
            somme += t[i];
        }
        System.out.println("Somme : " + somme);
    }
}
```

## Encapsulation

On cache l'état interne d'un objet et on n'y accède que par des méthodes : l'objet garantit sa propre cohérence (ici, un dépôt négatif est refusé). En Java : attributs `private` et **accesseurs** (`getSolde`) / **mutateurs** (`setX`). En Python : convention `_attribut`, ou `@property`.

## Composition, agrégation, association

- **Association** : deux classes sont liées (un `Eleve` suit un `Cours`).
- **Agrégation** : un tout contient des parties qui peuvent exister sans lui (une `Classe` regroupe des `Eleve` ; si la classe disparaît, les élèves existent toujours).
- **Composition** : les parties n'existent pas sans le tout (une `Maison` est composée de `Piece` ; détruire la maison détruit les pièces).

## Héritage, redéfinition, surcharge

Une classe **fille** hérite des attributs et méthodes de sa classe **mère**, et peut les **redéfinir** (*override*).

```python
class CompteEpargne(Compte):
    def __init__(self, titulaire, taux):
        super().__init__(titulaire)
        self.taux = taux

    def ajouter_interets(self):
        self.deposer(self._solde * self.taux)
```

- **Redéfinition** : même nom et même signature dans la classe fille, qui remplace le comportement hérité.
- **Surcharge** (*overload*) : plusieurs méthodes **de même nom** mais avec des **paramètres différents** dans la même classe. Java la permet (`deposer(double)` et `deposer(double, String)`). Python ne la permet pas : la dernière définition écrase les précédentes ; on utilise des paramètres par défaut.
- **Polymorphisme** : un même appel (`forme.aire()`) exécute le code adapté au type réel de l'objet.

> **Piège fréquent**
> Confondre surcharge et redéfinition. Redéfinir, c'est **remplacer** dans une sous-classe ; surcharger, c'est **ajouter une variante** avec d'autres paramètres.

## Interfaces

Une **interface** liste des méthodes qu'une classe s'engage à fournir, sans les coder.

```java
public interface Forme {
    double aire();
}

public class Carre implements Forme {
    private double cote;
    public Carre(double cote) { this.cote = cote; }
    public double aire() { return cote * cote; }
}
```

En Python, on s'appuie sur le « typage canard » (si l'objet a la méthode, on l'appelle) ou sur une classe abstraite du module `abc`.

## Méthodes spéciales de Python

`__init__` (construction), `__str__` (affichage avec `print`), `__repr__` (représentation pour le développeur), `__eq__` (opérateur `==`), `__lt__` (opérateur `<`, utile pour trier), `__len__` (fonction `len`).

## UML : diagramme de classes

Chaque classe est une boîte en trois parties : nom, attributs, méthodes. Visibilité : `+` public, `-` privé, `#` protégé.

```text
+-----------------------------+
|           Compte            |
+-----------------------------+
| - titulaire : String        |
| - solde : double            |
+-----------------------------+
| + getSolde() : double       |
| + deposer(montant : double) |
+-----------------------------+
              ^
              |  (héritage : flèche à pointe triangulaire vide)
+-----------------------------+
|        CompteEpargne        |
+-----------------------------+
```

Liens : héritage (triangle vide), association (trait simple), agrégation (losange vide côté tout), composition (losange plein côté tout). Les **multiplicités** (`1`, `0..1`, `*`, `1..*`) indiquent combien d'objets sont liés.

## UML : diagramme de cas d'utilisation

Il décrit **qui** (acteurs) fait **quoi** (cas d'utilisation) avec le système, sans détailler comment. Exemple pour une application de prêt de livres : l'acteur « Adhérent » peut « Rechercher un livre » et « Emprunter un livre » ; l'acteur « Bibliothécaire » peut « Enregistrer un retour ». Les relations `<<include>>` (toujours appelé) et `<<extend>>` (appel facultatif) relient des cas entre eux.

> **Ce qu'attend le jury**
> À l'écrit 2 de 2026, la mise en œuvre simple de la POO (question Q18) n'a été réussie que par environ un tiers des candidats. Sachez écrire une classe complète avec constructeur et méthodes, et lire un diagramme de classes.
