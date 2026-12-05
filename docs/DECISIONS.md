# Décisions techniques et écarts au cahier des charges

Chaque décision indique ce qui a été choisi, pourquoi, et comment revenir en arrière si besoin.

## 1. Pas d'outil de construction (au lieu de Vite + TypeScript + React)

**Choix** : HTML, CSS et modules JavaScript natifs, sans dépendance npm. Les types sont décrits en JSDoc avec `// @ts-check` (`jsconfig.json`, mode strict).

**Pourquoi** : Node.js n'était pas installé sur la machine et son installation n'a pas pu être faite pendant la session de développement. Plutôt que livrer un projet impossible à lancer et à tester, l'application a été écrite pour fonctionner sans construction. Avantages : aucune dépendance à mettre à jour, publication directe du dossier, démarrage instantané, code lisible tel quel. Le cahier des charges autorise une autre solution si elle est expliquée (section 8).

**Ce qu'on perd** : la vérification de types en ligne de commande (`tsc`) et l'écosystème React. VS Code vérifie les types JSDoc des fichiers ouverts grâce à `jsconfig.json`.

**Retour possible** : la logique (`src/stats`, `src/db`, `src/content.js`, `src/python`) ne dépend d'aucun cadre d'interface ; seule la couche `src/ui/screens` serait à réécrire en composants React. Avec Node installé : `npx tsc -p jsconfig.json` vérifie déjà les types.

## 2. IndexedDB sans Dexie

Un petit module (`src/db/db.js`) suffit : six tables, lectures complètes et écritures transactionnelles. L'import remplace toutes les tables en **une seule transaction** (tout ou rien).

## 3. Éditeur de code : zone de texte améliorée (au lieu de CodeMirror 6)

CodeMirror 6 est distribué en nombreux paquets npm et suppose un outil de construction. L'éditeur maison (`src/ui/editor.js`) offre : police fixe, numéros de ligne, indentation automatique après `:`, Tab et Maj+Tab, annulation conservée, et sortie au clavier par Échap puis Tab (accessibilité). Il fonctionne avec le clavier virtuel des téléphones. Pas de coloration dans l'éditeur (elle existe dans les énoncés et les leçons).

## 4. Markdown et coloration syntaxique maison, sans KaTeX

`src/ui/markdown.js` échappe tout le texte avant de le transformer : aucun HTML du contenu n'est interprété, les liens `javascript:` sont neutralisés. Les formules sont écrites en Unicode (`O(n log n)`, `2ⁿ`, `log₂`), ce qui suffit au programme et évite 300 Ko de polices KaTeX.

## 5. Graphiques SVG maison (au lieu de Chart.js)

Deux graphiques simples (courbe, histogramme) en SVG, accompagnés d'un tableau de données dépliable pour les lecteurs d'écran.

## 6. PWA et Pyodide

- Manifeste et service worker écrits à la main. La liste des fichiers mis en cache (`sw-manifest.js`) et sa version (empreinte du contenu) sont générées par `tools/prepare.py` : à chaque modification, les appareils reçoivent la mise à jour et un bandeau propose de recharger (jamais de rechargement forcé pendant un examen).
- Pyodide 0.28.3 vient de `cdn.jsdelivr.net` (version figée), téléchargé **seulement** à l'ouverture du premier exercice, puis servi par le cache hors ligne. C'est la seule ressource externe ; aucune donnée personnelle n'y est envoyée.
- Le code s'exécute dans un Web Worker isolé ; au-delà de 8 secondes, le Worker est arrêté (boucle infinie) puis recréé.
- Le banc de test Python (`src/python/harness.py`) est **le même** dans le navigateur et dans `tools/prepare.py`, qui vérifie chaque correction avant publication.

## 7. Tests sans Vitest ni Playwright

- `tests/*.test.js` : tests exécutés dans le navigateur (calculs, export/import, Markdown, navigation, IndexedDB, contenu, rendu de chaque écran, parcours QCM, parcours examen).
- `tools/run_tests.py` : lance un Chrome/Edge sans fenêtre et récupère le rapport ; `--python` ajoute l'exécution réelle des corrections dans Pyodide. Il joue le rôle du test de bout en bout demandé.
- `tools/prepare.py` : validation du contenu et exécution des corrections en Python.

## 8. Navigation par fragment (`#/…`)

Fonctionne sur GitHub Pages et Cloudflare Pages sans règle de réécriture côté serveur.

## 9. Extensions du modèle de données (section 6)

| Élément | Ajout | Raison |
| --- | --- | --- |
| `Topic` | `priority`, `short`, `description`, `programme` | priorités et rubriques officielles affichées |
| `Question` | `title`, `starter`, `solution`, `validated` | exercices de code et suivi de relecture |
| `Attempt` | `kind` (`qcm` ou `code`) | temps passé par activité |
| `ErrorEntry` | `updatedAt` | fusion PC ↔ téléphone (le plus récent gagne) |
| `Exam` | `kind`, `phases`, `documents`, questions intégrées aux parties (`points`, `corrige`) | écrits à documents annexes, oraux en plusieurs phases, barème |
| `ExamSession` | `scores`, `phaseIndex`, `phaseElapsedSec`, `totalSec`, `runningSince`, `updatedAt` | auto-évaluation par question, pause, phases |
| `LessonRead` | nouvelle table | leçon « lue » et temps de lecture |

## 10. Définitions des indicateurs

- **Maîtrise d'un thème** : questions du thème (QCM **et** exercices) réussies à leur dernière tentative, divisées par toutes les questions du thème ; une question jamais tentée compte comme non maîtrisée. Les tentatives faites en examen blanc ne comptent pas.
- **Complétion d'un examen** : questions marquées « fait » ou « partiel » / nombre de questions du sujet.
- **Note estimée** : somme des points auto-évalués (bornés au barème de chaque question), ramenée sur 20.
- **Erreurs fréquentes** : erreurs non résolues, groupées par thème puis par cause, triées par nombre.

## 11. Fonctions de la v2 déjà présentes

- **Répétition espacée (Leitner simplifiée)** : seules les questions ratées entrent dans le système (boîte 1, à revoir le jour même) ; chaque réussite fait monter d'une boîte, avec des intervalles de 1, 2, 4, 8 et 16 jours ; réussie en boîte 5, la question sort. Nécessaire pour la « file des questions à revoir » de l'écran d'accueil.
- **Mode sombre et taille du texte** : la taille réglable est une exigence d'accessibilité de la section 9.
- **Entraînement aux oraux** : un sujet d'oral 1 et une simulation d'oral 2 dans les examens blancs, avec chronomètre par phase.

## 12. Thèmes ajustés au programme officiel 2027

Le tableau de la section 7 du cahier des charges a été complété d'après le programme publié en juillet 2026 : ajout de **Mathématiques pour l'informatique** (logique, preuves, dénombrement, probabilités, automates, expressions rationnelles), séparation de **Représentation de l'information**, ajout de Java, UML, assembleur et file à priorité dans les thèmes existants, et thème **Oral 2 : République et métier**. Voir `docs/PROGRAMME_2027.md`.

## 13. Import : fusionner ou remplacer

L'import refuse le fichier entier au moindre enregistrement invalide (type, identifiant en double, cause inconnue, etc.) et ne garde que les champs connus. L'utilisateur choisit ensuite **fusionner** (utile entre PC et téléphone : union par identifiant, la version modifiée le plus récemment gagne, réglages locaux conservés) ou **remplacer** (avec confirmation). Un rappel d'export s'affiche sur l'accueil après 7 jours sans sauvegarde.

## 14. Pas encore fait

- Exercices SQL exécutables : `sqlite3` est un paquet séparé dans Pyodide (`loadPackage`), à ajouter dans une prochaine étape.
- Import de contenu depuis l'interface (v2, point 7), planning hebdomadaire (v2, point 4), cartes de révision (v2, point 3).
