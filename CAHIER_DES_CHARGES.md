# Cahier des charges – App de préparation CAPES NSI

> Copie du cahier des charges fourni par l'utilisateur (section 11 : « à déposer tel quel dans le dépôt »). Les compléments liés au programme officiel 2027 sont dans `docs/PROGRAMME_2027.md`, les écarts techniques dans `docs/DECISIONS.md`.

## 1. Contexte et objectifs

Une application web gratuite, utilisable sur PC et sur téléphone, pour préparer seul le CAPES externe bac+3 section Numérique et sciences informatiques (NSI), session 2027. Elle réunit leçons, exercices, QCM et examens blancs, et met en avant les erreurs qui reviennent.

- **Échéance** : écrits en mars 2027 (date NSI à confirmer sur Cyclades), oraux en juin. Il reste une quinzaine de semaines, donc une première version utilisable (leçons, QCM, journal d'erreurs) sous deux semaines et le MVP complet début janvier.
- **Objectif 1** : travailler chaque notion du programme avec une leçon, des exercices et un QCM.
- **Objectif 2** : mesurer la progression, avec un pourcentage de maîtrise par thème et un pourcentage de complétion pour chaque examen blanc.
- **Objectif 3** : repérer les erreurs fréquentes et les faire ressortir automatiquement pour les retravailler.
- **Objectif 4** : s'entraîner en conditions réelles (écrit de 4 h, préparation d'oral de 2 h 30) avec chronomètre.
- **Hors périmètre** : pas de comptes multi-utilisateurs, pas de paiement, pas de serveur payant. L'app sert à un seul utilisateur.

## 2. Utilisateur et contraintes

Un seul utilisateur : un étudiant en licence pro (web et mobile) qui prépare le CAPES NSI et connaît bien le développement web, moins l'algorithmique théorique ni les systèmes et réseaux.

- **Appareils** : navigateur de bureau et téléphone, avec un affichage adapté à chaque écran.
- **Hors ligne** : l'app doit fonctionner sans connexion une fois chargée (révisions dans les transports).
- **Coût** : zéro euro. Hébergement gratuit (GitHub Pages ou équivalent), aucune base de données payante.
- **Données personnelles** : toutes les données de progression restent sur l'appareil de l'utilisateur, avec export et import pour passer du PC au téléphone.
- **Langue** : interface et contenus en français.
- **Temps de développement** : réalisé par Claude Code ; chaque étape doit être testable seule et déployable.

## 3. Fonctionnalités du MVP

Le MVP tient en six fonctions, utilisables de bout en bout avant d'ajouter quoi que ce soit d'autre.

| Fonction | Ce que fait l'app | Critère d'acceptation |
| --- | --- | --- |
| Leçons | Affiche des leçons en Markdown classées par thème du programme, avec code Python coloré | Une leçon s'ouvre hors ligne et peut être marquée « lue » |
| QCM | Pose des questions à choix unique ou multiple avec correction et explication | Chaque réponse fausse est enregistrée avec la notion et le type d'erreur |
| Exercices de code | Éditeur Python dans le navigateur, exécution de tests automatiques, énoncé et correction | Un exercice donne un verdict réussi ou échoué sans serveur |
| Examens blancs | Chronomètre, liste de questions par sujet, case « traité » et auto-évaluation par question | Le % de complétion et la note estimée s'affichent à la fin |
| Journal des erreurs | Chaque erreur est étiquetée (notion, cause) et peut être ajoutée à la main | La liste est filtrable et triée par fréquence |
| Tableau de bord | Montre la maîtrise par thème, les erreurs fréquentes, les examens blancs et le temps passé | Les chiffres se mettent à jour dès qu'une activité est terminée |

Deux fonctions transversales font aussi partie du MVP :

- **Sauvegarde** : toutes les données sont stockées dans le navigateur, avec un bouton d'export et d'import en fichier JSON.
- **Installation** : l'app est installable comme application (PWA) sur téléphone et sur PC.

## 4. Fonctionnalités v2

La v2 ajoute ce qui rend les révisions plus efficaces, une fois le MVP en usage réel. Ordre de priorité décroissant :

1. **Répétition espacée** : les questions et exercices ratés reviennent à intervalles croissants (méthode de Leitner simplifiée), avec une file « à revoir aujourd'hui ».
2. **Entraînement aux oraux** : fiche oral 1 (sujet, minuteur de 2 h 30 puis de 30 min de présentation) et banque de questions pour l'oral 2 (valeurs de la République, laïcité, transition écologique, projection dans le métier), avec auto-évaluation.
3. **Cartes de révision** (flashcards) pour les définitions, les invariants et les complexités.
4. **Planning** : décompte jusqu'aux écrits et objectifs hebdomadaires issus de la feuille de route.
5. **Synchronisation facultative** entre PC et téléphone via un service gratuit (Supabase ou Gist GitHub), si l'export manuel gêne.
6. **Mode sombre** et réglage de la taille du texte.
7. **Import de contenus** : coller un sujet ou un QCM au format Markdown ou JSON pour l'ajouter sans toucher au code.

## 5. Écrans et ergonomie

L'app est organisée autour de cinq entrées de navigation, accessibles en une barre en bas sur téléphone et en une barre latérale sur PC.

| Écran | Contenu principal | Point d'attention |
| --- | --- | --- |
| Accueil | Décompte jusqu'aux écrits, bouton « Continuer », file des questions à revoir | Tout doit tenir sans défiler sur téléphone |
| Apprendre | Thèmes du programme, puis leçons, exercices et QCM de chaque thème | Chaque thème affiche son % de maîtrise |
| Examens blancs | Liste des sujets, lancement avec chrono, présentation d'un sujet par question avec statut | Barre de progression du % de complétion visible pendant l'examen |
| Erreurs | Erreurs classées par notion et par cause, tri par fréquence, bouton « retravailler » | C'est l'écran le plus important pour l'utilisateur |
| Bilan | Courbes de progression, maîtrise par thème, temps passé, historique des examens | Graphiques lisibles sur petit écran |

Règles d'ergonomie communes :

- Une action principale par écran, avec un bouton « Suivant » toujours au même endroit.
- L'éditeur de code doit rester utilisable au clavier sur téléphone, et les exercices longs se font de préférence sur PC.
- Après chaque réponse, on voit tout de suite si c'est juste, l'explication, et un bouton pour ajouter la notion au journal des erreurs.
- Couleurs : la couleur n'est jamais le seul moyen de distinguer juste et faux (icône et texte aussi).

## 6. Modèle de données

Le contenu (leçons, questions, sujets) est en fichiers dans le dépôt ; la progression est stockée dans le navigateur (IndexedDB). Une notion (`topicId`) relie tout : leçon, question, erreur et statistique.

```typescript
// Contenu (fichiers Markdown/JSON dans le dépôt, en lecture seule)
interface Topic    { id: string; title: string; parentId?: string; order: number }
interface Lesson   { id: string; topicId: string; title: string; bodyMd: string }
interface Question { id: string; topicId: string; kind: 'single'|'multiple'|'code'
                     prompt: string; choices?: Choice[]; tests?: CodeTest[]
                     explanation: string; tags: string[]; difficulty: 1|2|3 }
interface Exam     { id: string; title: string; durationMin: number
                     parts: { id: string; title: string; questionIds: string[] }[] }

// Progression (IndexedDB, écrite par l'utilisateur)
interface Attempt  { id: string; questionId: string; at: string; correct: boolean
                     answer: unknown; timeSec: number; examSessionId?: string }
interface ErrorEntry { id: string; questionId?: string; topicId: string; at: string
                       cause: 'concept'|'syntaxe'|'complexité'|'preuve'|'inattention'|'temps'
                       note?: string; resolved: boolean }
interface ExamSession { id: string; examId: string; startedAt: string; endedAt?: string
                        answered: Record<string, 'fait'|'partiel'|'non-fait'>
                        selfScore?: number }
interface Review  { questionId: string; box: 1|2|3|4|5; dueAt: string }  // répétition espacée (v2)
```

Indicateurs calculés à partir de ces tables, jamais stockés :

- **Maîtrise d'un thème** = part des questions du thème réussies lors de leur dernière tentative.
- **Complétion d'un examen blanc** = parties marquées « fait » ou « partiel » divisées par le nombre total de questions de la session.
- **Erreurs fréquentes** = nombre d'`ErrorEntry` non résolues, groupées par notion puis par cause.

## 7. Contenu pédagogique

Le contenu suit le programme d'informatique du lycée général et technologique (NSI) plus le programme spécifique de la session 2027, publié sur devenirenseignant.gouv.fr. **Ce programme spécifique doit être lu et recopié dans le dépôt par l'utilisateur avant la génération du contenu** : l'application ne doit pas inventer le périmètre.

| Thème | Notions principales | Priorité pour l'utilisateur |
| --- | --- | --- |
| Algorithmique | Complexité, tris, recherche dichotomique, diviser pour régner, programmation dynamique, algorithmes gloutons, invariants et terminaison | Très haute |
| Structures de données | Listes, piles, files, dictionnaires, arbres et arbres binaires de recherche, graphes et parcours | Très haute |
| Langages et programmation | Python avancé, récursivité, programmation objet, modularité, tests | Haute |
| Architectures, systèmes, réseaux | Binaire, logique, processeur, processus, shell Linux, TCP/IP, routage, chiffrement | Haute |
| Bases de données | Modèle relationnel, clés, SQL avancé, normalisation | Moyenne (point fort) |
| Web et IHM | HTTP, client-serveur, JavaScript, interfaces | Basse (point fort) |
| Histoire, société, IA | Histoire de l'informatique, k plus proches voisins, numérique responsable, éthique | Moyenne |
| Didactique | Programmes du lycée, construire une séance, évaluer, gérer des erreurs d'élèves | Haute (oral 1 et oral 2) |

Règles sur le contenu :

- **Textes originaux** : leçons et questions sont rédigées pour l'app. On ne recopie ni manuels, ni sujets officiels, ni rapports de jury ; on met un lien vers les sources officielles et l'utilisateur ajoute lui-même ses sujets.
- **Exactitude** : chaque question de QCM a une réponse justifiée, chaque exercice de code a des tests automatiques. Les contenus générés par IA doivent être relus par l'utilisateur avant d'être marqués « validés » dans le fichier.
- **Volume du MVP** : au moins une leçon et 10 QCM par thème prioritaire, 3 exercices de code par thème prioritaire, 2 examens blancs (un écrit 1 et un écrit 2) créés à partir des sujets zéro que l'utilisateur fournit.
- **Format** : un fichier Markdown par leçon, un fichier JSON par lot de questions, avec un champ `validated` pour suivre la relecture.

## 8. Choix techniques et hébergement

L'app est un site statique sans serveur : tout le code et le contenu sont dans le dépôt GitHub, le navigateur exécute tout, et la progression reste dans l'appareil. Ce sont des recommandations ; Claude Code peut proposer mieux s'il l'explique.

| Besoin | Choix recommandé | Raison |
| --- | --- | --- |
| Interface | Vite + TypeScript + React | Rapide à construire, bien connu de Claude Code, build statique simple |
| Stockage local | IndexedDB via Dexie | Grande capacité, fonctionne hors ligne, requêtable pour les statistiques |
| Exécution du Python | Pyodide dans un Web Worker, avec délai maximal par exécution | Aucun serveur, et une boucle infinie ne fige pas l'interface |
| Éditeur de code | CodeMirror 6 | Léger et utilisable au tactile, contrairement à Monaco |
| Leçons | Markdown avec coloration du code et formules KaTeX | Contenu éditable sans toucher au code |
| Graphiques | Chart.js (ou équivalent léger) | Courbes et barres suffisent |
| Hors ligne et installation | `vite-plugin-pwa` (service worker et manifeste) | Installable sur PC et téléphone, cache du contenu et de Pyodide |
| Tests | Vitest pour la logique, un test Playwright de bout en bout | Protège les calculs de statistiques et le parcours principal |
| Hébergement | GitHub Pages déployé par GitHub Actions | Gratuit, déploiement à chaque push sur la branche principale |

Points de vigilance :

- **Dépôt public** : GitHub Pages gratuit exige un dépôt public, donc le contenu des leçons sera visible par tous. La progression, elle, reste dans le navigateur. Cloudflare Pages peut héberger un dépôt privé gratuitement (à vérifier au moment du choix) si ce point compte.
- **Poids de Pyodide** : environ une dizaine de Mo au premier chargement. Il doit être mis en cache pour l'usage hors ligne et chargé seulement quand on ouvre un exercice de code.
- **Données du navigateur** : IndexedDB peut être vidée si l'utilisateur nettoie son navigateur. L'app propose donc un rappel d'export toutes les semaines.
- **Pas de secret** : aucune clé d'API ni de compte dans le dépôt.

## 9. Exigences non fonctionnelles

L'app doit être rapide, fiable pour les données et agréable à utiliser tous les jours ; les seuils ci-dessous servent de critères de recette.

| Exigence | Seuil ou règle |
| --- | --- |
| Performance | Premier affichage en moins de 3 s sur téléphone en 4G ; navigation entre écrans instantanée |
| Hors ligne | Leçons, QCM et examens blancs fonctionnent sans réseau après la première visite |
| Fiabilité des données | Chaque réponse est enregistrée dès qu'elle est validée ; export et import testent la cohérence et refusent un fichier invalide |
| Compatibilité | Dernières versions de Chrome, Firefox, Safari (iOS) et Edge |
| Accessibilité | Navigation au clavier, contrastes suffisants, taille de texte réglable |
| Sécurité | Le code des exercices s'exécute uniquement dans le navigateur, dans un Worker isolé, sans accès à des données personnelles |
| Maintenabilité | TypeScript strict, ajout d'une leçon ou d'un QCM sans modifier le code, README expliquant comment lancer et déployer |
| Confidentialité | Aucun suivi, aucune statistique envoyée, aucun cookie tiers |

## 10. Plan de développement

[contenu intégré : plan de développement · 5 phases, 5 critères de passage]

Chaque phase se termine par un critère vérifiable : Claude Code ne passe à la suivante qu'une fois le critère validé par l'utilisateur. Les trois premières phases forment le MVP complet ; les dates sont indicatives et se recalent sur la date exacte des écrits NSI.

## 11. Consignes pour Claude Code

Cette section est à déposer telle quelle dans le dépôt, en plus du cahier des charges (export Markdown de ce document, enregistré sous `CAHIER_DES_CHARGES.md`).

- **Lire avant de coder** : lire le cahier des charges en entier, puis travailler phase par phase. Ne pas passer à la phase suivante sans que le critère de passage soit validé par l'utilisateur.
- **Créer `CLAUDE.md`** à la racine dès la phase 1 : stack, commandes (lancer, tester, construire), structure des dossiers et conventions. Le tenir à jour.
- **Rester simple** : pas de dépendance qui n'est pas dans la liste des choix techniques sans en expliquer la raison. Quand deux options se valent, prendre la plus simple et la noter dans `docs/DECISIONS.md`.
- **Tests** : la logique de calcul (maîtrise, complétion, erreurs fréquentes, import et export) est testée avec Vitest avant d'être branchée à l'interface.
- **Commits** : petits, un par fonctionnalité, avec un message clair. Aucun secret ni jeton dans le dépôt.
- **Contenu** : ne jamais inventer le périmètre du programme. Tout contenu généré est marqué `validated: false` jusqu'à relecture par l'utilisateur.
- **Fin de phase** : donner le lien du site déployé, la liste de ce qui a été testé et ce qui reste ouvert.

Structure de dépôt proposée :

```text
.
├── CLAUDE.md
├── CAHIER_DES_CHARGES.md
├── docs/DECISIONS.md
├── content/
│   ├── topics.json
│   ├── lessons/        # un .md par leçon
│   ├── questions/      # un .json par lot de questions
│   └── exams/          # un .json par examen blanc
├── src/
│   ├── db/             # Dexie, schéma, export et import
│   ├── stats/          # calculs de maîtrise, complétion, erreurs (testés)
│   ├── python/         # Worker Pyodide et exécution des tests
│   └── ui/             # écrans et composants
└── .github/workflows/deploy.yml
```

Premier message à envoyer à Claude Code :

```text
Lis CAHIER_DES_CHARGES.md en entier. Commence par la phase 1 (Socle) :
crée le projet Vite + TypeScript + React, la navigation à 5 entrées,
le stockage IndexedDB avec export et import JSON, la PWA et le
déploiement GitHub Pages. Crée CLAUDE.md. Arrête-toi quand le site est en ligne
et installable, et donne-moi le lien.
```

## 12. Questions ouvertes

Ces points dépendent de toi et doivent être tranchés avant ou pendant la phase 1.

- [ ] **Brouillon existant** : fusionner ici ce que tu as déjà écrit (fonctions, écrans, contraintes qui manquent).
- [ ] **Date des écrits NSI** : la lire sur Cyclades dès qu'elle est publiée et recaler la frise.
- [ ] **Programme spécifique 2027 NSI** : le télécharger sur devenirenseignant.gouv.fr et le déposer dans `content/`.
- [ ] **Sujets zéro et rapports de jury** : les ajouter toi-même comme examens blancs (liens ou saisie), sans les recopier dans un dépôt public.
- [ ] **Dépôt public ou privé** : GitHub Pages (public) ou Cloudflare Pages (privé possible) ?
- [ ] **Framework** : React convient-il, ou préfères-tu un autre outil que tu maîtrises mieux (Svelte, Vue) pour modifier l'app toi-même ?
- [ ] **PC et téléphone** : l'export et l'import manuels suffisent-ils, ou veux-tu la synchronisation automatique dès la v2 ?
- [ ] **Correction des écrits** : auto-évaluation par grille de critères (proposée ici) ou autre méthode ?
