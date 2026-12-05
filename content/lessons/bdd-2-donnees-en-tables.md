---
id: bdd-2-donnees-en-tables
topicId: bdd
title: Données en tables : CSV, recherche, tri et fusion
order: 13
validated: false
---

## Le format CSV

Une **table** de données est une liste d'enregistrements ayant tous les mêmes **descripteurs** (colonnes). Le format **CSV** (valeurs séparées par des virgules) la stocke en texte : une première ligne d'en-têtes, puis une ligne par enregistrement.

```text
nom;classe;note
Alice;1G2;15
Bilal;1G1;12
Chloé;1G2;17
```

Points d'attention :

- le **séparateur** : virgule en anglais, souvent point-virgule en France (la virgule sert de séparateur décimal) ;
- l'**encodage** : UTF-8 de préférence, sinon les accents s'affichent mal ;
- toutes les valeurs lues sont des **chaînes** : il faut convertir les nombres.

## Lire une table en Python

```python
import csv

with open("eleves.csv", encoding="utf-8", newline="") as f:
    table = list(csv.DictReader(f, delimiter=";"))

# table = [{'nom': 'Alice', 'classe': '1G2', 'note': '15'}, ...]
for ligne in table:
    ligne["note"] = int(ligne["note"])
```

Chaque enregistrement devient un **dictionnaire** dont les clés sont les descripteurs.

## Rechercher et sélectionner

```python
premiere_g2 = [l for l in table if l["classe"] == "1G2"]          # sélection de lignes
noms = [l["nom"] for l in table]                                  # projection sur une colonne
existe = any(l["note"] == 20 for l in table)                      # test d'existence
moyenne = sum(l["note"] for l in table) / len(table)              # agrégat
```

Ces opérations parcourent toute la table : coût linéaire.

## Trier

```python
par_note = sorted(table, key=lambda l: l["note"], reverse=True)
par_classe_puis_note = sorted(table, key=lambda l: (l["classe"], -l["note"]))
```

Le tri de Python est **stable** : deux enregistrements égaux pour la clé gardent leur ordre. On peut donc trier d'abord selon le critère secondaire, puis selon le critère principal.

## Fusionner deux tables

On a une table des élèves et une table des classes (`classe;professeur_principal`). Pour ajouter à chaque élève son professeur principal :

```python
index = {c["classe"]: c["professeur_principal"] for c in classes}   # une seule fois : O(m)
for l in table:                                                      # puis O(n)
    l["pp"] = index.get(l["classe"], "inconnu")
```

Construire d'abord un dictionnaire indexé par la clé de fusion donne un coût en O(n + m), au lieu de O(n × m) avec deux boucles imbriquées. C'est l'idée d'une **jointure** en base de données.

> **Piège fréquent**
> Les données réelles sont « sales » : doublons, valeurs manquantes, fautes de frappe dans la clé de fusion (« 1G2 » et « 1 G2 »), formats de date différents. Une étape de **nettoyage** précède toujours l'analyse.

## Des tables aux bases de données

Le CSV ne garantit rien : pas de type, pas de clé unique, pas de lien vérifié entre tables, pas d'accès simultané sûr. Dès que les données grandissent ou sont partagées, on passe à un **SGBD** relationnel et à SQL (voir la leçon sur le modèle relationnel).

> **Méthode**
> En classe (NSI première, « Traitement de données en tables »), partez d'un jeu de **données ouvertes** réel (data.gouv.fr par exemple) : les élèves voient l'intérêt du tri, de la sélection et de la fusion sur une vraie question.
