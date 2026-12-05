---
id: repr-1-representation
topicId: repr
title: Représentation de l'information en machine
order: 7
validated: false
---

## Bases de numération

Un nombre s'écrit en base `b` avec des chiffres de 0 à `b − 1`. En binaire (base 2), `1011` vaut `1×8 + 0×4 + 1×2 + 1×1 = 11`. En hexadécimal (base 16), on utilise 0 à 9 puis A à F : un chiffre hexadécimal correspond à **4 bits**, donc `0xB7 = 1011 0111`.

Conversion d'un entier en binaire : divisions successives par 2, puis lecture des restes du dernier au premier.

```python
bin(45)          # '0b101101'
hex(255)         # '0xff'
int("101101", 2) # 45
int("ff", 16)    # 255
```

Sur `n` bits, on code les entiers naturels de `0` à `2ⁿ − 1` (de 0 à 255 sur un octet).

## Entiers relatifs : le complément à deux

Sur `n` bits, on code les entiers de `−2ⁿ⁻¹` à `2ⁿ⁻¹ − 1` (de −128 à 127 sur 8 bits). Le bit de poids fort vaut 1 pour les négatifs.

Pour coder `−x` : écrire `x` en binaire sur `n` bits, **inverser tous les bits**, puis **ajouter 1**.

| Étape | −5 sur 8 bits |
| --- | --- |
| 5 en binaire | 0000 0101 |
| inversion | 1111 1010 |
| + 1 | 1111 1011 |

Autre lecture : le motif binaire `b` d'un négatif vaut `b − 2ⁿ` (ici `251 − 256 = −5`). Intérêt : l'addition binaire ordinaire fonctionne pour les positifs comme pour les négatifs. Un **dépassement** se produit quand le résultat sort de la plage (127 + 1 donne −128 sur 8 bits).

## Opérations bit à bit

| Opérateur | Sens | Exemple (sur 4 bits) |
| --- | --- | --- |
| `a & b` | ET bit à bit | `1100 & 1010 = 1000` |
| `a \| b` | OU bit à bit | `1100 \| 1010 = 1110` |
| `a ^ b` | OU exclusif | `1100 ^ 1010 = 0110` |
| `~a` | NON (en Python : `−a − 1`) | `~12 = −13` |
| `a << k` | décalage à gauche : × 2ᵏ | `3 << 2 = 12` |
| `a >> k` | décalage à droite : division entière par 2ᵏ | `13 >> 2 = 3` |

Les **masques** permettent de lire ou modifier un bit précis :

```python
def bit(x, k):            # valeur du bit de rang k
    return (x >> k) & 1

def mettre_a_un(x, k):
    return x | (1 << k)

def mettre_a_zero(x, k):
    return x & ~(1 << k)

def inverser(x, k):
    return x ^ (1 << k)
```

Exemple d'image : une couleur sur 24 bits `0xRRGGBB` se décompose en `r = (c >> 16) & 0xFF`, `g = (c >> 8) & 0xFF`, `b = c & 0xFF`.

> **Ce qu'attend le jury**
> À l'écrit 2 de 2026, un exercice entier portait sur la représentation binaire et les opérations bit à bit appliquées aux images. Le jury note des « lacunes […] sur la manipulation des opérateurs bit-à-bit ».

## Nombres flottants (norme IEEE 754)

Un flottant s'écrit `(−1)^s × 1,m × 2^(e − biais)` :

| Format | Signe | Exposant | Mantisse | Biais |
| --- | --- | --- | --- | --- |
| simple précision (32 bits) | 1 bit | 8 bits | 23 bits | 127 |
| double précision (64 bits, `float` de Python) | 1 bit | 11 bits | 52 bits | 1023 |

Exemple : coder −6,25 en simple précision.

1. 6,25 = 110,01 en binaire = 1,1001 × 2².
2. Signe : 1. Exposant stocké : 2 + 127 = 129 = 1000 0001.
3. Mantisse (sans le 1 de tête) : 1001 suivi de 19 zéros.
4. Résultat : `1 10000001 10010000000000000000000`, soit `0xC0C80000`.

Beaucoup de décimaux n'ont **pas** d'écriture binaire finie : 0,1 s'écrit 0,000110011001100… On stocke donc une valeur approchée.

```python
0.1 + 0.2 == 0.3          # False
abs((0.1 + 0.2) - 0.3) < 1e-9   # True : comparer avec une tolérance
```

> **Piège fréquent**
> Ne testez jamais l'égalité de deux flottants calculés. Et n'utilisez pas de flottants pour des montants d'argent : travaillez en centimes entiers.

## Texte

- **ASCII** : 128 caractères codés sur 7 bits (`'A'` = 65).
- **ISO 8859-1 (Latin-1)** : 256 caractères sur 8 bits, avec des lettres accentuées d'Europe de l'Ouest.
- **Unicode** : un **point de code** pour chaque caractère de toutes les écritures (`é` = U+00E9, `€` = U+20AC).
- **UTF-8** : encodage d'Unicode sur 1 à 4 octets, compatible avec l'ASCII. `é` → `C3 A9`, `€` → `E2 82 AC`.

```python
ord("é")              # 233
chr(65)               # 'A'
"é".encode("utf-8")   # b'\xc3\xa9'
```

Un texte UTF-8 lu comme du Latin-1 affiche « Ã© » à la place de « é » : c'est un problème d'**encodage**, pas de police.

## Booléens, tableaux, images

- Un booléen tient sur 1 bit en théorie, mais occupe souvent un octet ou plus en mémoire.
- Un tableau range ses éléments à des **adresses consécutives** : l'adresse de `t[i]` vaut `adresse(t[0]) + i × taille d'un élément`, d'où l'accès en temps constant.
- Une image matricielle est un tableau de pixels. En niveaux de gris, 1 octet par pixel ; en couleur RVB, 3 octets. Une image 1920 × 1080 en RVB non compressée occupe 1920 × 1080 × 3 ≈ 6,2 Mo.
