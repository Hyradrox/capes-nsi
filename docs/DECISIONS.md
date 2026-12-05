# Décisions techniques et écarts au cahier des charges

## 1. Pile retenue

La pile recommandée par le cahier des charges (section 8) est suivie : **Vite + TypeScript strict + React**, IndexedDB via **Dexie**, Python par **Pyodide dans un Web Worker** avec délai maximal, **CodeMirror 6**, PWA par **vite-plugin-pwa**, tests **Vitest** et **Playwright**, déploiement **GitHub Pages par GitHub Actions**.

Historique : une première version sans outil de construction (JavaScript natif) avait été écrite faute de Node.js sur la machine. Une fois Node installé (scoop, version LTS), l'application a été réécrite sur la pile recommandée ; la logique (calculs, sauvegarde, Markdown, banc de test Python) a été reprise et typée.

Versions : React 19, React Router 7, Vite 8, TypeScript 6.0 (la version 7 n'est pas encore prise en charge par typescript-eslint), Vitest 5, Playwright, ESLint 10.

## 2. Écarts assumés, avec leur raison

| Recommandation | Choix | Raison |
| --- | --- | --- |
| KaTeX pour les formules | formules en Unicode (`O(n log n)`, `2ⁿ`, `log₂`) | le programme demande peu de notation mathématique ; évite des centaines de Ko de polices |
| Chart.js | graphiques SVG maison (`src/ui/components/Charts.tsx`) | deux graphiques simples suffisent ; plus léger, accessible (tableau de données dépliable) |
| Markdown avec une bibliothèque | rendu maison `src/ui/markdown.ts` | aucun HTML du contenu n'est interprété (tout est échappé) ; encadrés « À retenir », « Ce qu'attend le jury » |
| Pyodide depuis un CDN | **Pyodide servi avec le site** (copié depuis `node_modules`) | aucune ressource externe, aucun tiers contacté, fonctionne hors ligne après le premier exercice |
| (pas prévu) | **sql.js** pour des exercices SQL exécutables | le jury 2026 signale des requêtes SQL complexes peu réussies ; SQLite tourne dans un Worker, avec délai maximal |
| Test Playwright unique | 21 scénarios × 2 formats (téléphone, ordinateur), avec audit **axe-core** | le cahier exige accessibilité et usage mobile : ils sont vérifiés automatiquement |

## 3. Extensions du modèle de données (section 6)

| Élément | Ajout | Raison |
| --- | --- | --- |
| `Topic` | `priority`, `short`, `description`, `programme` | priorités et rubriques officielles affichées |
| `Question` | `kind: 'sql'`, `title`, `starter`, `solution`, `database`, `ordered`, `validated` | exercices de code et SQL, suivi de relecture |
| `Attempt` | `kind` (`qcm`, `code`, `sql`) | temps passé par activité |
| `ErrorEntry` | `updatedAt` | fusion PC ↔ téléphone (le plus récent gagne) |
| `Exam` | `kind`, `phases`, `documents`, questions intégrées aux parties (`points`, `corrige`) | écrits à documents annexes, oraux en plusieurs phases, barème |
| `ExamSession` | `scores`, `phaseIndex`, `phaseElapsedSec`, `totalSec`, `runningSince`, `updatedAt` | auto-évaluation par question, pause, phases |
| `LessonRead` | nouvelle table | leçon « lue » et temps de lecture |

## 4. Définitions des indicateurs

- **Maîtrise d'un thème** : questions du thème (QCM et exercices) réussies à leur dernière tentative / toutes les questions du thème ; une question jamais tentée compte comme non maîtrisée ; les tentatives en examen blanc ne comptent pas.
- **Complétion d'un examen** : questions marquées « fait » ou « partiel » / nombre de questions du sujet.
- **Note estimée** : points auto-évalués (bornés au barème de chaque question), ramenés sur 20.
- **Erreurs fréquentes** : erreurs non résolues, groupées par thème puis par cause, triées par nombre.

## 5. Fonctions de la v2 déjà présentes

- **Répétition espacée (Leitner simplifiée)** : seules les questions ratées entrent (boîte 1, à revoir le jour même) ; chaque réussite fait monter d'une boîte (intervalles 1, 2, 4, 8, 16 jours) ; réussie en boîte 5, la question sort. Alimente la file « À revoir aujourd'hui » de l'accueil.
- **Mode sombre et taille du texte** (exigence d'accessibilité de la section 9).
- **Entraînement aux oraux** : un sujet d'oral 1 et une simulation d'oral 2, chronomètre par phase.

## 6. Thèmes ajustés au programme officiel 2027

Le tableau de la section 7 a été complété d'après le programme publié en juillet 2026 : thème **Mathématiques pour l'informatique**, thème **Représentation de l'information**, Java, UML, assembleur et file à priorité, thème **Oral 2 : République et métier**, leçon sur la calculabilité et les paradigmes (programme de terminale). Voir `docs/PROGRAMME_2027.md`.

## 7. Import : fusionner ou remplacer

L'import refuse le fichier entier au moindre enregistrement invalide et ne garde que les champs connus. **Fusionner** : union par identifiant, la version la plus récente gagne, réglages locaux conservés. **Remplacer** : après confirmation, en une seule transaction. Rappel d'export après 7 jours sans sauvegarde.

## 8. Pas encore fait

- Import de contenu depuis l'interface (v2, point 7), planning hebdomadaire (v2, point 4), cartes de révision (v2, point 3), synchronisation automatique (v2, point 5).
