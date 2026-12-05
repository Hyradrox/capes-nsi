---
id: archi-2-systemes-reseaux
topicId: archi
title: Systèmes d'exploitation, shell et réseaux
order: 9
validated: false
---

## Rôle du système d'exploitation

Le système d'exploitation (Linux, Windows, macOS, Android…) :

- **cache le matériel** derrière des abstractions (fichiers, processus, sockets) ;
- **partage les ressources** entre programmes : processeur, mémoire, périphériques ;
- **protège** : un programme ne peut pas lire la mémoire d'un autre, un utilisateur n'accède qu'à ce qui lui est permis.

Le **noyau** s'exécute en mode privilégié. Les programmes ordinaires lui demandent des services par des **appels système** (ouvrir un fichier, créer un processus).

## Processus et ordonnancement

Un **programme** est un fichier inerte ; un **processus** est un programme **en cours d'exécution**, avec sa mémoire, ses registres et un identifiant (PID).

États d'un processus : **prêt** (attend le processeur), **élu** (s'exécute), **bloqué** (attend une entrée-sortie ou une ressource).

L'**ordonnanceur** choisit quel processus prêt s'exécute :

- **premier arrivé, premier servi** : simple, mais un long processus bloque les autres ;
- **tourniquet** (*round robin*) : chacun reçoit un **quantum** de temps à tour de rôle ;
- **priorités** : les processus urgents passent devant (risque de **famine** pour les autres).

### Interblocage

Deux processus s'attendent mutuellement : P1 détient la ressource A et attend B, P2 détient B et attend A. Quatre conditions sont nécessaires (Coffman) : exclusion mutuelle, détention et attente, pas de réquisition (on ne peut pas reprendre une ressource), attente circulaire. Casser l'une d'elles évite l'interblocage, par exemple en demandant toujours les ressources **dans le même ordre**.

## Fichiers, utilisateurs et droits

Les fichiers forment une **arborescence** à partir de la racine `/`. Un chemin est **absolu** (`/home/eleve/tp/main.py`) ou **relatif** au répertoire courant (`tp/main.py`, `../notes.txt`).

Chaque fichier a un **propriétaire**, un **groupe** et des droits pour trois catégories : propriétaire (u), groupe (g), autres (o). Droits : lecture `r` (4), écriture `w` (2), exécution `x` (1).

```text
-rwxr-xr-- 1 alice profs 2048 sept. 12 10:03 script.sh
```

Ici : Alice peut tout faire (7 = 4 + 2 + 1), le groupe `profs` peut lire et exécuter (5), les autres peuvent seulement lire (4). Soit `chmod 754 script.sh`. Pour un **répertoire**, `x` permet d'y entrer, `r` d'en lister le contenu.

L'utilisateur **root** a tous les droits ; `sudo` exécute une commande avec ses privilèges. Bonne pratique : donner à chaque utilisateur le **moins de droits possible**.

## Commandes de base du shell

| Commande | Rôle |
| --- | --- |
| `pwd`, `ls -l`, `cd rep` | où suis-je, lister (détails), changer de répertoire |
| `mkdir`, `rmdir`, `touch` | créer un répertoire, supprimer un répertoire vide, créer un fichier vide |
| `cp src dst`, `mv src dst`, `rm fic` | copier, déplacer ou renommer, supprimer |
| `cat`, `less`, `head`, `tail` | afficher un fichier |
| `grep motif fic` | chercher les lignes contenant un motif |
| `find . -name "*.py"` | chercher des fichiers |
| `chmod`, `chown` | changer droits, propriétaire |
| `ps`, `top`, `kill PID` | lister et arrêter des processus |
| `man commande` | documentation |

Redirections et tubes : `>` écrit la sortie dans un fichier (en l'écrasant), `>>` ajoute à la fin, `|` envoie la sortie d'une commande vers l'entrée de la suivante.

```bash
grep "ERREUR" serveur.log | wc -l      # nombre de lignes contenant ERREUR
ls -l /var/log > liste.txt
```

## Réseaux : le modèle en couches

Chaque couche rend un service à la couche du dessus. À l'émission, chaque couche **encapsule** les données en ajoutant son en-tête.

| Modèle OSI | Modèle TCP/IP | Exemples | Unité |
| --- | --- | --- | --- |
| 7 Application, 6 Présentation, 5 Session | Application | HTTP, DNS, SMTP, SSH | message |
| 4 Transport | Transport | TCP, UDP | segment |
| 3 Réseau | Internet | IP, ICMP | paquet |
| 2 Liaison | Accès réseau | Ethernet, Wi-Fi | trame |
| 1 Physique | Accès réseau | câble, ondes, fibre | bits |

### Couches physique et liaison

Sur un réseau local, les machines sont identifiées par une **adresse MAC** (48 bits, notée `3c:52:82:1a:9f:04`). Un **commutateur** (*switch*) transmet chaque trame uniquement vers le port de la machine destinataire. La couche liaison détecte les erreurs de transmission (code de contrôle en fin de trame).

### Interconnexion et routage (couche réseau)

Une **adresse IPv4** fait 32 bits (`192.168.10.37`). Le **masque** (ou la notation CIDR `/26`) indique combien de bits identifient le réseau.

Exemple : `192.168.10.37/26`.

- Masque : 26 bits à 1, soit `255.255.255.192`.
- Adresse du réseau (adresse ET masque) : `192.168.10.0`.
- Adresse de diffusion (bits machine à 1) : `192.168.10.63`.
- Machines possibles : `2⁶ − 2 = 62`, de `.1` à `.62`.

Un **routeur** relie des réseaux et choisit, grâce à sa **table de routage**, vers quel routeur voisin envoyer chaque paquet.

- **RIP** : protocole à vecteur de distances ; la métrique est le **nombre de sauts** (au plus 15) ; les routeurs échangent périodiquement leurs tables avec leurs voisins.
- **OSPF** : protocole à état de liens ; chaque routeur connaît la carte du réseau et calcule les plus courts chemins avec **Dijkstra** ; le coût d'un lien dépend de son **débit** (souvent coût = débit de référence / débit du lien, avec une référence de 100 Mbit/s).

### Couche transport

| TCP | UDP |
| --- | --- |
| avec connexion (poignée de main SYN, SYN-ACK, ACK) | sans connexion |
| fiable : accusés de réception, retransmission, remise dans l'ordre | pas de garantie |
| plus lent | plus rapide, plus léger |
| Web, courriel, transfert de fichiers | DNS, visioconférence, jeux en ligne |

Les **ports** identifient l'application : 80 (HTTP), 443 (HTTPS), 53 (DNS), 22 (SSH). Le **protocole du bit alterné** (programme de première) illustre la fiabilisation : chaque message porte un bit 0 ou 1 et l'émetteur renvoie le message tant qu'il ne reçoit pas l'accusé portant le bon bit.

## Sécuriser les communications

- **Chiffrement symétrique** (AES) : la même clé chiffre et déchiffre. Rapide, mais il faut partager la clé de façon sûre.
- **Chiffrement asymétrique** (RSA) : une **clé publique** pour chiffrer, une **clé privée** pour déchiffrer. Résout l'échange de clé, mais plus lent.
- **HTTPS (TLS)** combine les deux : l'asymétrique sert à établir une **clé de session**, puis l'échange se fait en symétrique. Un **certificat**, signé par une autorité de certification, lie une clé publique à un nom de domaine.
