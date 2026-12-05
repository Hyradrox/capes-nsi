# CAPES NSI · Révisions 2027

Application web gratuite pour préparer seul le CAPES externe bac+3 de NSI, session 2027 : leçons, QCM corrigés, exercices Python exécutés dans le navigateur, examens blancs chronométrés, journal des erreurs et tableau de bord. Elle fonctionne sur téléphone et sur ordinateur, s'installe comme une application et marche hors ligne. Toutes les données restent sur l'appareil.

## Ce qu'elle contient

- **11 thèmes** alignés sur le programme officiel 2027 (dont la partie « Mathématiques pour l'informatique », Java, UML et l'assembleur).
- **16 leçons**, **120 QCM** avec explications, **14 exercices de code** à tests automatiques.
- **4 examens blancs originaux** au format 2027 : écrit 1, écrit 2 avec documents annexes, oral 1 (exposé disciplinaire) et oral 2 (entretien).
- **Journal des erreurs** (ajout automatique à chaque réponse fausse, cause à préciser, tri par fréquence, bouton « Retravailler »).
- **Répétition espacée** : les questions ratées reviennent à intervalles croissants.
- **Bilan** : maîtrise par thème, courbes, temps passé, historique des examens.
- **Sauvegarde** : export et import JSON, avec fusion pour passer du PC au téléphone.

Tout le contenu a été rédigé avec une IA et porte la mention « À relire » (`validated: false`) tant que vous ne l'avez pas vérifié.

## Lancer en local

Prérequis : Python 3.10 ou plus (aucune autre installation).

```bash
python tools/serve.py
```

Puis ouvrir http://127.0.0.1:8000/. En local, le service worker est désactivé pour voir tout de suite vos modifications ; ajoutez `?sw=1` à l'adresse pour tester le mode hors ligne.

## Vérifier

```bash
python tools/prepare.py            # valide le contenu, exécute chaque correction, régénère les fichiers
python tools/run_tests.py          # tests dans un Chrome/Edge sans fenêtre
python tools/run_tests.py --python # idem, avec exécution réelle de Python (télécharge Pyodide)
```

Vous pouvez aussi ouvrir http://127.0.0.1:8000/tests/ pour voir les tests s'exécuter.

## Ajouter du contenu (sans toucher au code)

1. **Leçon** : créer `content/lessons/mon-id.md` avec un en-tête :

   ```text
   ---
   id: mon-id
   topicId: algo
   title: Titre de la leçon
   order: 20
   validated: false
   ---
   ```

   Puis le texte en Markdown, avec des titres `##` (pas de `#`).
2. **QCM** : ajouter une question dans un fichier `content/questions/*-qcm.json` (ou créer un nouveau lot `{"topicId": "...", "questions": [...]}`).
3. **Exercice** : même format avec `"kind": "code"`, `starter`, `solution` et `tests` (code Python avec `assert`).
4. Lancer `python tools/prepare.py` : il signale les erreurs et met à jour l'index et la liste hors ligne.
5. Après relecture, passer `validated` à `true`.

## Publier en ligne (gratuit)

L'application est un site statique. Deux options, à choisir (question ouverte du cahier des charges) :

- **GitHub Pages** (dépôt public obligatoire en offre gratuite) : créer un dépôt, y pousser ce dossier, puis dans *Settings › Pages*, choisir la source **GitHub Actions**. Le fichier `.github/workflows/deploy.yml` vérifie le contenu, lance les tests puis publie à chaque `push` sur `main`.
- **Cloudflare Pages** (dépôt privé possible) : commande de construction `python tools/prepare.py --dist _site --skip-exec`, dossier de sortie `_site`.

Une fois en ligne (HTTPS), le navigateur propose d'**installer** l'application sur téléphone et sur ordinateur.

## Données personnelles

Aucun compte, aucun cookie, aucune statistique envoyée. La progression est stockée dans IndexedDB, sur l'appareil. Le navigateur peut effacer ces données (nettoyage, manque d'espace) : exportez une sauvegarde chaque semaine (un rappel s'affiche). La seule ressource externe est Pyodide (cdn.jsdelivr.net), téléchargé à l'ouverture du premier exercice de code puis gardé en cache.

## Documentation

- `CAHIER_DES_CHARGES.md` : le besoin.
- `docs/PROGRAMME_2027.md` : épreuves, programme et rapport du jury 2026, avec les sources.
- `docs/DECISIONS.md` : choix techniques et écarts au cahier des charges.
- `CLAUDE.md` : consignes pour Claude Code (commandes, structure, conventions).
