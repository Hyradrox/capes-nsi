# CAPES NSI · Révisions 2027 : consignes pour Claude Code

Ce dépôt est **indépendant** de tout autre projet. Le fichier `CLAUDE.md` placé plus haut dans `Downloads/` concerne le site Emess (Symfony) : ses règles de pile ne s'appliquent pas ici.

Référence fonctionnelle : `CAHIER_DES_CHARGES.md`. Écarts et choix techniques : `docs/DECISIONS.md`. Faits officiels sur la session 2027 : `docs/PROGRAMME_2027.md`.

## Pile (ne pas en changer sans demander)

- Site statique **sans étape de construction** : HTML, CSS, modules JavaScript natifs (ES2022), aucune dépendance npm.
- Types vérifiés par JSDoc + `// @ts-check` (configuration `jsconfig.json`, lue par VS Code).
- Stockage : IndexedDB (`src/db/db.js`). Hors ligne : service worker écrit à la main (`sw.js`) + `sw-manifest.js` généré.
- Python des exercices : Pyodide 0.28.3 (cdn.jsdelivr.net) dans un Web Worker, chargé seulement à l'ouverture d'un exercice.
- Outils : Python 3.12 (scripts de `tools/`), un navigateur Chrome, Chromium ou Edge pour les tests.

## Commandes

| Besoin | Commande |
| --- | --- |
| Lancer en local | `python tools/serve.py` puis http://127.0.0.1:8000/ (service worker désactivé en local, sauf `?sw=1`) |
| Vérifier le contenu, exécuter les corrections, régénérer `content/index.json` et `sw-manifest.js` | `python tools/prepare.py` |
| Vérifier que les fichiers générés sont à jour (CI) | `python tools/prepare.py --check` |
| Tests automatiques (navigateur sans fenêtre) | `python tools/run_tests.py` |
| Tests + exécution réelle de Python (télécharge Pyodide) | `python tools/run_tests.py --python` |
| Préparer le dossier publié | `python tools/prepare.py --dist _site` |
| Régénérer les icônes | `python tools/make_icons.py` |

Avant de déclarer une étape terminée : `python tools/prepare.py` puis `python tools/run_tests.py --python` doivent passer.

## Structure

```text
index.html, manifest.webmanifest, sw.js, sw-manifest.js (généré)
content/            contenu pédagogique (lecture seule pour l'app)
  topics.json       thèmes, priorités, rubriques du programme 2027
  lessons/*.md      une leçon par fichier, en-tête YAML (id, topicId, title, order, validated)
  questions/*.json  lots de QCM (*-qcm.json) et d'exercices de code (*-exercices.json)
  exams/*.json      examens blancs (écrits et oraux)
  index.json        généré par tools/prepare.py
src/
  app.js, router.js, config.js, content.js, types.js (typedefs)
  db/               IndexedDB (db.js), opérations métier (repo.js), export/import (backup.js)
  stats/stats.js    maîtrise, complétion, erreurs fréquentes, temps, Leitner (fonctions pures)
  python/           harness.py (banc de test commun), worker.js, runner.js
  ui/               dom.js, markdown.js, highlight.js, editor.js, charts.js, screens/*.js
  styles/app.css
tests/              tests exécutés dans le navigateur (index.html, *.test.js)
tools/              prepare.py, serve.py, run_tests.py, make_icons.py
docs/               DECISIONS.md, PROGRAMME_2027.md
```

## Conventions

- Textes de l'interface et du contenu en français, phrases courtes.
- Toute insertion de texte dans la page passe par `h()` (texte) ; `innerHTML` n'est utilisé que pour le Markdown rendu par `src/ui/markdown.js`, qui échappe tout.
- Les fonctions de calcul restent pures dans `src/stats/` et `src/db/backup.js`, testées avant d'être branchées à l'interface.
- Une seule balise `h1` par écran (`pageHeader`). Le juste et le faux sont toujours signalés par une icône **et** un texte.
- Ne jamais passer `null` à `Element.append` (il afficherait « null ») : utiliser `h()` ou `appendChildren()`.

## Contenu

- Ne jamais inventer le périmètre : il suit `content/topics.json`, tiré du programme officiel 2027.
- Textes originaux uniquement : pas de copie de manuels, de sujets officiels ni de rapports de jury (des liens vers les sources officielles suffisent).
- Tout contenu généré porte `validated: false` jusqu'à relecture par l'utilisateur.
- Un exercice de code a toujours `starter`, `solution` et `tests` ; `prepare.py` vérifie que la solution passe et que le code de départ échoue.
- Ajouter une leçon ou un QCM ne demande aucun changement de code : créer le fichier, puis `python tools/prepare.py`.

## Méthode

Travailler phase par phase (section 10 du cahier des charges), petits commits en français à l'impératif, un par fonctionnalité. Aucun secret dans le dépôt. Pas de publication (création de dépôt distant, push) sans accord explicite de l'utilisateur.
