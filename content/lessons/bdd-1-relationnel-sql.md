---
id: bdd-1-relationnel-sql
topicId: bdd
title: Modèle relationnel, SQL et algèbre relationnelle
order: 12
validated: false
---

## Pourquoi une base de données

Un fichier CSV suffit pour un petit tableau. Un **système de gestion de bases de données** (SGBD) apporte en plus : la **cohérence** (contraintes vérifiées), l'accès **concurrent** de plusieurs utilisateurs, la **persistance** et la reprise après panne, la **sécurité** (droits d'accès), et des requêtes efficaces.

## Le modèle relationnel

- Une **relation** (table) a un **schéma** : un nom et des **attributs** typés (domaines).
- Chaque ligne est un **n-uplet** (enregistrement).
- Une **clé primaire** identifie chaque ligne de manière unique.
- Une **clé étrangère** fait référence à la clé primaire d'une autre table.

Schéma d'exemple (médiathèque) — clé primaire soulignée par `#`, clé étrangère notée `→` :

```text
Auteur(#id_auteur, nom, prenom, naissance)
Livre(#isbn, titre, annee, id_auteur → Auteur)
Adherent(#id_adh, nom, ville)
Emprunt(#id_emprunt, isbn → Livre, id_adh → Adherent, date_emprunt, date_retour)
```

Contraintes d'intégrité :

- **de domaine** : une valeur respecte son type (une année est un entier) ;
- **d'entité** : la clé primaire est unique et non vide ;
- **référentielle** : une clé étrangère désigne une ligne qui existe (on ne peut pas emprunter un livre inexistant, ni supprimer un adhérent qui a des emprunts, sauf règle contraire).

## Modéliser

Le modèle **entité-association** décrit les entités (Livre, Adhérent) et leurs associations (emprunter) avec des **cardinalités**. Passage au relationnel :

- association **1-n** (un auteur écrit plusieurs livres) : clé étrangère du côté « plusieurs » (`id_auteur` dans `Livre`) ;
- association **n-n** (un adhérent emprunte plusieurs livres, un livre est emprunté par plusieurs adhérents) : une **table d'association** (`Emprunt`) avec deux clés étrangères.

Le diagramme de classes UML est accepté comme formalisme équivalent.

## Algèbre relationnelle

| Opération | Notation | Effet | SQL |
| --- | --- | --- | --- |
| sélection | σ_condition(R) | garde les lignes qui vérifient la condition | `WHERE` |
| projection | π_attributs(R) | garde certaines colonnes (sans doublon) | `SELECT DISTINCT` |
| jointure | R ⋈_condition S | associe les lignes qui se correspondent | `JOIN … ON` |
| renommage | ρ | renomme une relation ou un attribut | `AS` |
| union, différence | R ∪ S, R − S | sur des relations de même schéma | `UNION`, `EXCEPT` |
| produit cartésien | R × S | toutes les paires de lignes | `FROM R, S` |

Exemple : « titres des livres empruntés par des adhérents de Limoges » :
`π_titre(σ_ville='Limoges'(Adherent) ⋈ Emprunt ⋈ Livre)`.

> **Ce qu'attend le jury**
> En 2026, « la formalisation d'une relation au moyen d'opérateurs de l'algèbre relationnelle a été peu réussie, et la syntaxe de SQL semble parfois approximative ». Seuls 16 % des candidats ont réussi la requête complexe de l'écrit 2.

## SQL

### Définir les tables

```sql
CREATE TABLE Livre (
    isbn TEXT PRIMARY KEY,
    titre TEXT NOT NULL,
    annee INTEGER CHECK (annee > 0),
    id_auteur INTEGER REFERENCES Auteur(id_auteur)
);
```

### Modifier les données

```sql
INSERT INTO Adherent (id_adh, nom, ville) VALUES (12, 'Martin', 'Limoges');
UPDATE Emprunt SET date_retour = '2027-01-15' WHERE id_emprunt = 301;
DELETE FROM Emprunt WHERE date_retour < '2020-01-01';
```

### Interroger

```sql
-- Livres parus après 2000, du plus récent au plus ancien
SELECT titre, annee FROM Livre WHERE annee > 2000 ORDER BY annee DESC;

-- Jointure : titre et nom de l'auteur
SELECT L.titre, A.nom
FROM Livre AS L
JOIN Auteur AS A ON L.id_auteur = A.id_auteur;

-- Agrégat et regroupement : nombre d'emprunts par adhérent, au moins 3
SELECT H.nom, COUNT(*) AS nb
FROM Emprunt AS E
JOIN Adherent AS H ON E.id_adh = H.id_adh
GROUP BY H.id_adh, H.nom
HAVING COUNT(*) >= 3
ORDER BY nb DESC;

-- Sous-requête : livres jamais empruntés
SELECT titre FROM Livre
WHERE isbn NOT IN (SELECT isbn FROM Emprunt);

-- Emprunts en cours (pas encore rendus)
SELECT * FROM Emprunt WHERE date_retour IS NULL;
```

Ordre logique d'évaluation : `FROM` / `JOIN` → `WHERE` → `GROUP BY` → `HAVING` → `SELECT` → `ORDER BY`. C'est pourquoi on filtre les **lignes** avec `WHERE` et les **groupes** avec `HAVING`.

> **Piège fréquent**
> On teste l'absence de valeur avec `IS NULL`, jamais `= NULL`. `COUNT(*)` compte les lignes, `COUNT(colonne)` ignore les valeurs `NULL`. Dans une requête avec `GROUP BY`, chaque colonne du `SELECT` doit être regroupée ou agrégée. Et si la sous-requête d'un `NOT IN` renvoie un `NULL`, le résultat est vide : préférez `NOT EXISTS`.

`LEFT JOIN` garde toutes les lignes de la table de gauche, même sans correspondance (avec des `NULL` à droite). C'est une autre façon de trouver les livres jamais empruntés : `LEFT JOIN Emprunt … WHERE Emprunt.isbn IS NULL`.

## Normalisation

Une **dépendance fonctionnelle** `X → Y` signifie : deux lignes qui ont la même valeur de X ont la même valeur de Y. Une table mal conçue répète des informations et provoque des **anomalies** (modifier la ville d'un adhérent à un seul endroit sur trois).

- **1NF** : valeurs atomiques (pas de liste dans une case).
- **2NF** : 1NF et aucun attribut non clé ne dépend d'une **partie** seulement d'une clé composée.
- **3NF** : 2NF et aucun attribut non clé ne dépend d'un autre attribut non clé.

## SQL depuis Python, sans injection

```python
import sqlite3

con = sqlite3.connect("mediatheque.db")
ville = "Limoges"   # valeur venant d'un formulaire
lignes = con.execute("SELECT nom FROM Adherent WHERE ville = ?", (ville,)).fetchall()
```

Ne construisez jamais une requête en collant une chaîne saisie par l'utilisateur : c'est la porte ouverte à l'**injection SQL**. Les **requêtes paramétrées** (`?`) séparent le code SQL des données.
