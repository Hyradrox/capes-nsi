---
id: archi-1-architecture-assembleur
topicId: archi
title: Architecture des ordinateurs, logique et assembleur
order: 8
validated: false
---

## Le modèle de von Neumann

Proposé en 1945 (rapport sur l'EDVAC), il organise encore nos ordinateurs :

- une **unité centrale** (processeur) avec une **unité arithmétique et logique** (UAL) qui calcule et une **unité de contrôle** qui pilote l'exécution ;
- une **mémoire unique** qui contient **à la fois le programme et les données** ;
- des **entrées-sorties** ;
- des **bus** qui transportent adresses, données et signaux de contrôle.

Le processeur contient des **registres** : le **compteur de programme** (adresse de la prochaine instruction), le **registre d'instruction** et des registres de calcul.

Il exécute en boucle le **cycle d'instruction** :

1. **Charger** l'instruction à l'adresse du compteur de programme ;
2. **Décoder** l'instruction ;
3. **Exécuter** (calcul, accès mémoire ou saut), puis passer à l'instruction suivante.

> **À retenir**
> Programme et données partagent la même mémoire : un programme peut être chargé, copié ou produit par un autre programme (un compilateur, par exemple). L'architecture **Harvard**, elle, sépare la mémoire des instructions et celle des données (fréquent dans les microcontrôleurs).

## Hiérarchie mémoire

| Niveau | Capacité | Vitesse |
| --- | --- | --- |
| Registres | quelques octets à quelques centaines d'octets | la plus rapide |
| Caches (L1, L2, L3) | Ko à quelques dizaines de Mo | très rapide |
| Mémoire vive (RAM) | Go | rapide, volatile |
| Stockage (SSD, disque) | centaines de Go à To | lent, persistant |

Les caches exploitent la **localité** : un programme réutilise souvent les mêmes données (localité temporelle) et des données voisines (localité spatiale). Parcourir un tableau dans l'ordre est plus rapide que de sauter partout.

## Logique booléenne et circuits

Portes de base : NON, ET, OU, OU exclusif (XOR), NON-ET (NAND). La porte NAND est **universelle** : on peut construire toutes les autres avec elle seule.

| a | b | a ET b | a OU b | a XOR b | NON-ET |
| --- | --- | --- | --- | --- | --- |
| 0 | 0 | 0 | 0 | 0 | 1 |
| 0 | 1 | 0 | 1 | 1 | 1 |
| 1 | 0 | 0 | 1 | 1 | 1 |
| 1 | 1 | 1 | 1 | 0 | 0 |

Lois de **De Morgan** : `NON(a ET b) = (NON a) OU (NON b)` et `NON(a OU b) = (NON a) ET (NON b)`.

**Demi-additionneur** (ajoute deux bits) : somme `S = a XOR b`, retenue `C = a ET b`.

**Additionneur complet** (deux bits et une retenue entrante `c`) : `S = a XOR b XOR c` et retenue sortante `(a ET b) OU (c ET (a XOR b))`. En chaînant `n` additionneurs complets, on additionne deux nombres de `n` bits.

## Programmer en assembleur

L'**assembleur** est une écriture lisible des instructions machine. Chaque processeur a son propre jeu d'instructions ; il n'existe pas un assembleur unique. Les sujets fournissent toujours la liste des instructions utilisables. Les exemples ci-dessous utilisent une syntaxe pédagogique proche de celles des manuels de NSI.

| Instruction | Effet |
| --- | --- |
| `LDR Rd, adr` | charge dans le registre Rd la valeur en mémoire à l'adresse adr |
| `STR Rd, adr` | range la valeur de Rd en mémoire à l'adresse adr |
| `MOV Rd, #n` | met la constante n dans Rd |
| `ADD Rd, Rn, Rm` (ou `#n`) | Rd ← Rn + Rm (ou Rn + n) |
| `SUB Rd, Rn, Rm` (ou `#n`) | Rd ← Rn − Rm (ou Rn − n) |
| `CMP Rn, Rm` (ou `#n`) | compare et mémorise le résultat |
| `B etiq` | saut inconditionnel |
| `BEQ`, `BNE`, `BGT`, `BLT etiq` | saut si égal, différent, plus grand, plus petit (selon le dernier CMP) |
| `HALT` | arrêt |

Traduction d'une boucle Python :

```python
s = 0
i = 1
while i <= n:
    s = s + i
    i = i + 1
```

```asm
        LDR R2, n        ; R2 <- n
        MOV R0, #0       ; R0 joue le rôle de s
        MOV R1, #1       ; R1 joue le rôle de i
boucle: CMP R1, R2
        BGT fin          ; si i > n, on sort
        ADD R0, R0, R1   ; s <- s + i
        ADD R1, R1, #1   ; i <- i + 1
        B boucle
fin:    STR R0, s        ; range s en mémoire
        HALT
```

> **Méthode**
> Une boucle `while` devient : une étiquette, une comparaison, un saut conditionnel **vers la sortie** (condition inversée), le corps, puis un saut inconditionnel vers l'étiquette. Un `if … else` devient un saut conditionnel vers le bloc `else` et un saut inconditionnel par-dessus.

## Du programme au processeur

- Un **compilateur** traduit tout le programme source en code machine avant l'exécution (C).
- Un **interpréteur** lit et exécute le programme au fur et à mesure.
- Python compile d'abord en **bytecode**, exécuté par une machine virtuelle ; Java compile en bytecode exécuté par la JVM.

## Tendances

Les **systèmes sur puce** (SoC) regroupent processeur, mémoire, processeur graphique et contrôleurs sur une seule puce (téléphones). La **loi de Moore** (le nombre de transistors double environ tous les deux ans) est un constat empirique, qui ralentit aujourd'hui ; d'où les processeurs **multicœurs** et le calcul parallèle.
