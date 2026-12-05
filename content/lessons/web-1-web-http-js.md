---
id: web-1-web-http-js
topicId: web
title: Le Web : HTTP, client-serveur, HTML, CSS, XML, JavaScript
order: 13
validated: false
---

## Internet et le Web

**Internet** est le réseau mondial d'ordinateurs (protocoles TCP/IP). Le **Web** est un service qui fonctionne **sur** Internet : des pages reliées par des liens hypertextes, consultées avec un navigateur grâce au protocole **HTTP**. Le courriel, la visioconférence ou le transfert de fichiers sont d'autres services d'Internet.

Une **URL** se décompose : `https://www.exemple.fr:443/cours/page.html?niveau=1#partie2` → protocole, nom de domaine, port, chemin, paramètres, ancre. Le **DNS** traduit le nom de domaine en adresse IP.

## Le protocole HTTP

Le client envoie une **requête**, le serveur renvoie une **réponse**.

```text
GET /cours/page.html HTTP/1.1
Host: www.exemple.fr
Accept: text/html
```

```text
HTTP/1.1 200 OK
Content-Type: text/html; charset=utf-8
Content-Length: 1534

<!doctype html>…
```

| Code | Sens |
| --- | --- |
| 200 | OK |
| 301 / 302 | redirection |
| 403 | accès interdit |
| 404 | ressource introuvable |
| 500 | erreur du serveur |

HTTP est **sans état** : chaque requête est indépendante. Pour « se souvenir » d'un utilisateur, le serveur envoie un **cookie** que le navigateur renvoie ensuite (session). **HTTPS** = HTTP dans un canal chiffré par TLS.

## Formulaires : GET ou POST

- **GET** : les paramètres sont dans l'URL (`?q=python`). Visible, gardé dans l'historique, limité en taille. Pour lire ou chercher.
- **POST** : les paramètres sont dans le **corps** de la requête. Pour envoyer ou modifier des données. Attention : POST n'est **pas chiffré** pour autant ; seul HTTPS protège le contenu.

> **À retenir**
> Ne faites jamais confiance aux données envoyées par le client : tout se vérifie **côté serveur** (type, longueur, format), même si une vérification existe déjà en JavaScript.

## Client et serveur

- Code **côté serveur** (PHP, Python, Java…) : il produit la page, accède à la base de données, s'exécute sur le serveur. Le visiteur ne voit pas ce code.
- Code **côté client** (JavaScript) : il s'exécute dans le navigateur, réagit aux actions de l'utilisateur, peut modifier la page sans la recharger.

## HTML, CSS, XML

**HTML** décrit la **structure** et le **sens** du contenu ; **CSS** décrit la **présentation**.

```html
<!doctype html>
<html lang="fr">
<head>
  <meta charset="utf-8">
  <title>Ma page</title>
  <link rel="stylesheet" href="style.css">
</head>
<body>
  <h1>Titre unique de la page</h1>
  <p>Un paragraphe avec un <a href="autre.html">lien</a>.</p>
  <img src="graphe.png" alt="Graphe à cinq sommets">
  <form action="/recherche" method="get">
    <label for="q">Recherche</label>
    <input id="q" name="q">
    <button>Chercher</button>
  </form>
</body>
</html>
```

Bonnes pratiques à transmettre aux élèves : balises sémantiques (`header`, `nav`, `main`, `article`), un seul `h1`, texte alternatif `alt` pour les images, `label` lié à chaque champ (accessibilité).

CSS : sélecteurs (`p`, `.classe`, `#id`), **cascade** et **spécificité** (une règle plus spécifique l'emporte), modèle de boîte (contenu, `padding`, `border`, `margin`), mise en page `flex` et `grid`, **media queries** pour l'adaptation au téléphone.

**XML** est un format de données à balises **choisies par l'auteur**. Un document est **bien formé** s'il respecte la syntaxe (une seule racine, balises bien fermées et imbriquées) ; **valide** s'il respecte en plus un schéma (DTD, XSD). JSON est aujourd'hui plus courant pour échanger des données avec JavaScript.

## JavaScript dans le navigateur

Le navigateur représente la page par un arbre d'objets : le **DOM**. JavaScript peut le lire et le modifier, et réagir aux **événements**.

```javascript
const bouton = document.querySelector("#valider");
const zone = document.querySelector("#resultat");

bouton.addEventListener("click", async () => {
  const reponse = await fetch("/api/score?eleve=12");
  if (!reponse.ok) {
    zone.textContent = "Erreur " + reponse.status;
    return;
  }
  const donnees = await reponse.json();
  zone.textContent = `Score : ${donnees.score}`;
});
```

`fetch` est **asynchrone** : la page reste utilisable pendant que la requête est en cours. `textContent` insère du texte (pas du HTML), ce qui évite d'injecter du code malveillant.

> **Ce qu'attend le jury**
> C'est un point fort pour un étudiant en développement web : soignez le **vocabulaire exact** (requête, réponse, en-tête, code de statut, DOM, événement) et sachez expliquer simplement, comme à des élèves de seconde (thème « Le Web » de SNT).
