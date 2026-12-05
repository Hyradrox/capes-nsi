# CAPES NSI · Révisions 2027 : consignes pour Claude Code

Référence fonctionnelle : `CAHIER_DES_CHARGES.md`. Choix techniques et écarts : `docs/DECISIONS.md`. Faits officiels sur la session 2027 : `docs/PROGRAMME_2027.md`.

## Pile (ne pas en changer sans demander)

- Vite 8, React 19, TypeScript 6 strict, React Router 7 (routage par fragment `#/…`, compatible GitHub Pages).
- Dexie 4 (IndexedDB) + `useLiveQuery` : les écrans se mettent à jour dès qu'une donnée change.
- Supabase (`@supabase/supabase-js`, PostgreSQL + authentification) en mode connecté, chargé à la demande ; synchronisation maison (`src/cloud/sync.ts`). Sans les variables `VITE_SUPABASE_URL` et `VITE_SUPABASE_PUBLISHABLE_KEY` : mode local.
- CodeMirror 6 (éditeur), Pyodide 0.29 (Python, servi avec le site via `vite-plugin-static-copy`, exécuté dans `public/pyodide-worker.js`), sql.js (SQLite, dans `src/sql/sql.worker.ts`).
- vite-plugin-pwa (Workbox) : application installable, hors ligne ; Pyodide mis en cache au premier usage.
- Tests : Vitest (`tests/`), Playwright + axe-core (`e2e/`). ESLint 10 avec les règles React (React Compiler).
- Node.js installé avec scoop (`scoop install nodejs-lts`) sur la machine de développement.

## Commandes

| Besoin | Commande |
| --- | --- |
| Développement | `npm run dev` |
| Lint, types, tests unitaires | `npm run lint`, `npm run typecheck`, `npm test` |
| Construction | `npm run build` (sortie `dist/`) |
| Tests de bout en bout | `npm run test:e2e` (construit `dist-e2e` et `dist-e2e-auth`, puis Edge en local, Chromium en CI) |
| Tout vérifier | `npm run check` |

Avant de déclarer une étape terminée : `npm run check` doit passer.

## Structure

```text
content/            contenu pédagogique (topics.json, resources.json, lessons/*.md, questions/*.json, exams/*.json, sql/*.sql)
supabase/schema.sql tables, contraintes et règles RLS de la base en ligne (à exécuter dans Supabase)
public/             icônes, pyodide-worker.js, theme-init.js
src/
  main.tsx, App.tsx (routes), config.ts, types.ts, hooks.ts
  content/          data.ts (regroupement du contenu par import.meta.glob), content.ts (contexte React)
  db/               db.ts (Dexie), write.ts (SEULE couche d'écriture, boîte d'envoi), repo.ts (opérations), backup.ts
  cloud/            client.ts (Supabase), mapping.ts (tables SQL), sync.ts (moteur), remote.ts, controller.ts, AuthGate.tsx
  viz/steps.ts      animations pas à pas (fonctions pures)
  stats/stats.ts    maîtrise, complétion, erreurs fréquentes, temps, Leitner (fonctions pures)
  python/           harness.py (banc de test commun navigateur/tests), runner.ts
  sql/              engine.ts (exécution, comparaison), sql.worker.ts, runner.ts
  ui/               markdown.ts, highlight.ts, format.ts, preferences.ts, components/*.tsx
  screens/          un fichier par écran
  styles/app.css
tests/              Vitest : calculs, sauvegarde, Markdown, contenu, exercices (Pyodide et sql.js), Dexie, animations,
                    synchronisation, schéma SQL et RLS (PGlite), architecture
e2e/                Playwright : navigation, accessibilité, parcours, hors ligne, connexion (fausse API Supabase)
```

## Conventions

- Textes de l'interface et du contenu en français, phrases courtes.
- `dangerouslySetInnerHTML` uniquement pour le Markdown rendu par `src/ui/markdown.ts`, qui échappe tout.
- Toute écriture de données passe par `src/db/write.ts` (ou `repo.ts`) : jamais `db.<table>.put/delete` dans un écran (test d'architecture). Une nouvelle donnée synchronisée = un champ dans `src/cloud/mapping.ts` + une colonne dans `supabase/schema.sql` (le test PGlite vérifie la correspondance).
- Jamais de clé secrète Supabase dans le dépôt ; seule la clé publique (publishable) est fournie au site.
- Fonctions de calcul pures dans `src/stats/`, `src/db/backup.ts`, `src/sql/engine.ts`, testées avant d'être branchées.
- Pas d'appel à `Date.now()` pendant le rendu : utiliser `useNow()` ou `secondsSince()` (`src/hooks.ts`).
- Un seul `h1` par écran (`PageHeader`). Juste et faux toujours signalés par une icône **et** un texte.

## Contenu

- Ne jamais inventer le périmètre : il suit `content/topics.json`, tiré du programme officiel 2027.
- Textes originaux uniquement : pas de copie de manuels, de sujets officiels ni de rapports de jury.
- Tout contenu généré porte `validated: false` jusqu'à relecture par l'utilisateur.
- Un exercice Python a `starter`, `solution`, `tests` ; un exercice SQL a `database`, `starter`, `solution`. `npm test` vérifie que la correction réussit et que le code de départ échoue.

## Méthode

Petits commits en français à l'impératif. Aucun secret dans le dépôt. Pas de publication (création de dépôt distant, push) sans accord explicite de l'utilisateur.
