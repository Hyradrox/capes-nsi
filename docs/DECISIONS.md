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

## 8. Base de données en ligne et connexion (décembre 2026)

Demande : une vraie base de données, une page de connexion qui protège les données, sans avoir à exporter de sauvegarde, avec un hébergement gratuit.

| Question | Choix | Raison |
| --- | --- | --- |
| Hébergement de la base | **Supabase**, offre Free (PostgreSQL + authentification) | gratuit sans carte bancaire, région Paris possible, fonctionne avec un site statique : GitHub Pages reste l'hébergeur du site |
| Protection des données | **RLS** sur chaque table (`user_id = auth.uid()`), aucun droit pour `anon`, inscriptions fermées | la clé publique est visible dans le site : c'est la base elle-même qui filtre chaque requête |
| Copie locale | **conservée** (Dexie) : l'application reste hors ligne | les écrans lisent toujours IndexedDB ; la base en ligne est la référence partagée |
| Synchronisation | boîte d'envoi (`outbox`) écrite dans la même transaction que la donnée ; envoi par `upsert` ; réception par curseur (horodatage serveur, clé) avec 2 minutes de recouvrement ; suppression = ligne marquée `deleted` | aucune perte hors ligne, rien de sauté même si plusieurs lignes ont le même horodatage ; une modification locale en attente n'est jamais écrasée |
| Conflits | la modification locale en attente gagne ; sinon la dernière version reçue | usage par une seule personne sur quelques appareils : simple et prévisible |
| Première connexion | les données déjà présentes sur l'appareil sont envoyées | passage du mode local au mode connecté sans perte |
| Déconnexion | envoi de ce qui reste, puis effacement de la copie locale | appareil partagé ; demande de confirmation si des changements n'ont pas pu partir |
| Mot de passe oublié | flux PKCE de Supabase (`?code=` dans l'adresse) | compatible avec le routage par fragment `#/…` de GitHub Pages |
| Tables | une table typée par donnée (`attempts`, `errors`, `exam_sessions`, `lesson_reads`, `reviews`, `settings`), contraintes de domaine | lisible dans le Table Editor ; correspondance unique dans `src/cloud/mapping.ts` |
| Mode local | conservé quand les variables ne sont pas définies | le site fonctionne avant la configuration de Supabase, et les tests de bout en bout en mode local restent valables |
| Tests | schéma et RLS exécutés dans **PGlite** (PostgreSQL en WebAssembly) ; moteur testé avec une base simulée ; parcours de connexion testé dans le navigateur avec une fausse API | vérifier la sécurité réellement, sans serveur ni compte de test |

Réglages synchronisés : seulement la date des écrits. La dernière page ouverte et la date du dernier export restent propres à chaque appareil.

## 9. Aide à la compréhension (décembre 2026)

- Leçon « Partir de zéro » pour un profil développeur sans bagage algorithmique, encadrés « En partant de zéro » et « À faire avec Python » dans les leçons d'algorithmique et de structures de données.
- **Animations pas à pas** écrites dans l'application (`src/viz/steps.ts`, fonctions pures testées) plutôt qu'intégrées depuis un site tiers : fonctionnent hors ligne, sans pistage, synchronisées avec le code Python affiché.
- **Bac à sable** Python et SQL, bouton « ▶ Essayer dans Python » sous chaque exemple de leçon.
- Ressources externes (`content/resources.json`) : liens vérifiés (vidéos YouTube par oEmbed, autres pages par requête HTTP), ouverts dans un nouvel onglet ; aucune vidéo intégrée, pour ne rien charger depuis un tiers sans action de l'utilisateur.

## 10. Planning (décembre 2026)

Demande : savoir si tout tient en 100 jours et choisir, à tout moment, un temps par jour (minutes ou heures) selon ce qui reste.

- Charge estimée par élément, affichée à l'utilisateur (« Comment c'est calculé ») : leçon = 4 × temps de lecture ; QCM = 3 min par question pas encore réussie ; exercice = 15, 30 ou 45 min selon la difficulté ; examen blanc = durée + 50 % de correction ; + 20 % de révisions espacées. Au total, environ 48 h pour tout le programme de l'application.
- Minimum par jour = reste ÷ jours de révision jusqu'à l'objectif (écrits moins une marge, 7 jours par défaut), selon le nombre de jours de révision par semaine (6 par défaut).
- Réglages (`dailyMinutes`, `daysPerWeek`, `bufferDays`) dans la table `meta`, synchronisés entre appareils.
- Programme du jour : questions à revoir d'abord, puis l'ordre conseillé (thèmes « très haute » d'abord, examens blancs à la fin), moins le temps déjà mesuré aujourd'hui.
- Limite assumée : le temps compté est celui que l'application mesure ; le travail sur papier ou dans les manuels n'y figure pas.

## 11. Pas encore fait

- Import de contenu depuis l'interface (v2, point 7), planning hebdomadaire (v2, point 4), cartes de révision (v2, point 3).
- Double authentification (TOTP, possible avec Supabase) : non activée pour garder la connexion simple.
