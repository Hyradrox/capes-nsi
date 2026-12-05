# CAPES NSI · Révisions 2027

Application web gratuite pour préparer seul le **CAPES externe bac+3 de NSI, session 2027** : leçons, QCM corrigés, exercices Python et SQL exécutés dans le navigateur, examens blancs chronométrés, journal des erreurs et tableau de bord. Elle fonctionne sur téléphone et sur ordinateur, s'installe comme une application et marche **hors ligne**.

Deux modes :

- **connecté** (recommandé) : page de connexion, données enregistrées dans **votre base PostgreSQL gratuite (Supabase)** et synchronisées entre vos appareils, y compris après une coupure réseau. Mise en place pas à pas : [`docs/HEBERGEMENT.md`](docs/HEBERGEMENT.md) ;
- **local** (sans configuration) : pas de compte, données dans le navigateur seulement.

## Contenu

- **11 thèmes** alignés sur le programme officiel 2027 (dont « Mathématiques pour l'informatique », Java, UML et l'assembleur), plus SNT et NSI du lycée.
- **20 leçons**, dont « Partir de zéro » pour reprendre l'algorithmique depuis le début, **133 QCM** avec explications, **18 exercices Python** à tests automatiques (dont 4 d'échauffement), **5 exercices SQL** sur une vraie base SQLite.
- **Animations pas à pas** dans les leçons (recherche dichotomique, tris, pile d'appels, pile et file, parcours de graphe), **bac à sable** Python et SQL, bouton « ▶ Essayer dans Python » sous chaque exemple, et une sélection de **vidéos et cours en ligne** vérifiés pour chaque thème.
- **4 examens blancs originaux** au format 2027 : écrit 1, écrit 2 avec documents annexes, oral 1 (exposé disciplinaire), oral 2 (entretien).
- **Journal des erreurs** (ajout automatique à chaque réponse fausse, cause à préciser, tri par fréquence, « Retravailler »), **répétition espacée** (questions ratées qui reviennent), **bilan** (maîtrise par thème, courbes, temps passé, historique des examens).
- **Planning** : temps à accorder par jour (en minutes ou en heures, modifiable à tout moment) pour finir avant les écrits, calculé avec ce qui reste réellement à faire, date de fin prévue et programme du jour.
- **Base en ligne** (mode connecté) : synchronisation automatique ; **sauvegarde** JSON facultative (export, import avec fusion).

Tout le contenu a été rédigé avec une IA et porte la mention « À relire » (`validated: false`) tant que vous ne l'avez pas vérifié.

## Démarrer

Prérequis : Node.js 22 ou plus (LTS conseillée).

```bash
npm install
npm run dev          # http://localhost:5173/
```

## Vérifier

| Commande | Ce qu'elle fait |
| --- | --- |
| `npm run lint` | analyse du code (ESLint, règles React) |
| `npm run typecheck` | TypeScript strict |
| `npm test` | tests unitaires (calculs, sauvegarde, Markdown, animations, synchronisation), validation de tout le contenu, exécution de chaque correction Python (Pyodide) et SQL (sql.js), schéma de la base et règles de sécurité dans un vrai PostgreSQL (PGlite) |
| `npm run build` | construit le site dans `dist/` |
| `npm run test:e2e` | construit deux versions (mode local, mode connecté avec une base simulée) puis teste dans un vrai navigateur, format téléphone et ordinateur : navigation, accessibilité (axe-core), QCM, exercices, examen, sauvegarde, hors ligne, connexion et déconnexion |
| `npm run check` | tout ce qui précède, dans l'ordre |

En local, les tests de bout en bout utilisent Microsoft Edge déjà installé. Ailleurs : `npx playwright install chromium` puis `CI=1 npm run test:e2e`.

## Ajouter du contenu (sans toucher au code)

Le contenu est dans `content/` et est regroupé automatiquement à la construction.

1. **Leçon** : `content/lessons/mon-id.md` avec un en-tête, puis du Markdown (titres `##`) :

   ```text
   ---
   id: mon-id
   topicId: algo
   title: Titre de la leçon
   order: 20
   validated: false
   ---
   ```

2. **QCM** : une entrée dans un fichier `content/questions/*.json` (`kind` : `single` ou `multiple`).
3. **Exercice Python** : `kind: "code"` avec `starter`, `solution` et `tests` (code Python avec `assert`).
4. **Exercice SQL** : `kind: "sql"` avec `database` (fichier `content/sql/<nom>.sql`), `starter`, `solution` et `ordered` si l'ordre des lignes compte.
5. `npm test` vérifie la structure et exécute chaque correction. Après relecture, passez `validated` à `true`.

## Publier gratuitement

L'application est un site statique (dossier `dist/`).

### GitHub Pages (recommandé)

1. Créez un dépôt sur GitHub (public pour GitHub Pages gratuit) et poussez ce dossier sur la branche `main`.
2. Dans *Settings › Pages*, choisissez la source **GitHub Actions**.
3. À chaque `push`, `.github/workflows/deploy.yml` vérifie tout (lint, types, tests, tests de bout en bout) puis publie. L'adresse est de la forme `https://<utilisateur>.github.io/<depot>/`.
4. Base de données et connexion : suivez [`docs/HEBERGEMENT.md`](docs/HEBERGEMENT.md) (Supabase gratuit, environ 20 minutes).

### Autres hébergeurs gratuits (dépôt privé possible)

Cloudflare Pages, Netlify ou Vercel : commande de construction `npm run build`, dossier publié `dist`. Pour le mode connecté, définissez les variables d'environnement `VITE_SUPABASE_URL` et `VITE_SUPABASE_PUBLISHABLE_KEY`.

Une fois en ligne (HTTPS), le navigateur propose d'**installer** l'application sur téléphone et ordinateur.

## Données personnelles

Aucun cookie publicitaire, aucun suivi, aucune statistique : Python (Pyodide) et SQLite (sql.js) sont servis avec le site.

- **Mode connecté** : la progression est gardée sur l'appareil (IndexedDB, pour le hors ligne) et dans **votre** projet Supabase, protégé par votre mot de passe et par des règles RLS (chaque compte ne voit que ses lignes). Seule la clé publique du projet est dans le site.
- **Mode local** : la progression reste dans IndexedDB, sur l'appareil. Le navigateur peut effacer ces données : exportez une sauvegarde chaque semaine (un rappel s'affiche).

Les liens « Pour bien comprendre » (vidéos, cours) mènent vers d'autres sites et s'ouvrent dans un nouvel onglet ; rien n'est chargé depuis ces sites sans clic.

## Documentation

- `CAHIER_DES_CHARGES.md` : le besoin.
- `docs/PROGRAMME_2027.md` : épreuves, programme et rapport du jury 2026, avec les sources.
- `docs/DECISIONS.md` : choix techniques et écarts au cahier des charges.
- `docs/HEBERGEMENT.md` : hébergement gratuit avec base de données et connexion, pas à pas.
- `supabase/schema.sql` : tables et règles de sécurité de la base en ligne.
- `CLAUDE.md` : consignes pour Claude Code.
