# Héberger gratuitement, avec base de données et connexion

Ce guide met en ligne l'application **avec votre propre base de données** et une **page de connexion**.
Vos révisions sont alors enregistrées en ligne et synchronisées entre le téléphone et l'ordinateur : plus besoin d'exporter des sauvegardes.

Coût : **0 €**, sans carte bancaire. Durée : environ 20 minutes, une seule fois.

| Rôle | Service gratuit | Ce qu'il fait |
| --- | --- | --- |
| Site web | **GitHub Pages** (déjà en place : <https://hyradrox.github.io/capes-nsi/>) | sert les pages, les leçons, Python et SQLite |
| Base de données et connexion | **Supabase** (offre Free) | PostgreSQL pour vos données, comptes et mots de passe, e-mails de réinitialisation |

> **Sans les étapes ci-dessous**, le site fonctionne en **mode local** : pas de connexion, données dans le navigateur seulement (comme avant).

Les libellés de l'interface Supabase peuvent changer légèrement : cherchez le mot le plus proche.

---

## Étape 1 : créer le compte et le projet Supabase

1. Allez sur <https://supabase.com> puis **Start your project**. Le plus simple : **Continue with GitHub** (votre compte `Hyradrox`).
2. **New project** :
   - *Name* : `capes-nsi`
   - *Database Password* : cliquez sur **Generate a password** et gardez-le dans un gestionnaire de mots de passe. L'application n'en a pas besoin, mais il sert pour administrer la base.
   - *Region* : une région en Europe, de préférence **Paris** (« West EU (Paris) »). Vos données restent dans l'Union européenne et le site répond plus vite.
   - *Plan* : **Free**.
3. **Create new project**, puis patientez 1 à 2 minutes pendant la création.

## Étape 2 : créer les tables (copier-coller un script)

1. Dans le menu de gauche : **SQL Editor** › **New query**.
2. Ouvrez le fichier [`supabase/schema.sql`](../supabase/schema.sql) du dépôt, copiez **tout** son contenu et collez-le dans l'éditeur.
3. Cliquez sur **Run**. Résultat attendu : *Success. No rows returned*.
4. Vérification : **Table Editor** affiche 6 tables (`attempts`, `errors`, `exam_sessions`, `lesson_reads`, `reviews`, `settings`), chacune marquée **RLS enabled**.

Ce script crée une table par type de donnée et active la **sécurité au niveau des lignes** (RLS) : un utilisateur connecté ne peut lire et modifier **que ses propres lignes**, et un visiteur non connecté n'a accès à rien. Il peut être relancé sans risque.

## Étape 3 : fermer les inscriptions

Personne d'autre que vous ne doit pouvoir créer un compte.

1. **Authentication** › **Sign In / Providers** (selon la version : *Providers* › *Email*).
2. Désactivez **Allow new users to sign up**, puis **Save**.
3. Laissez le fournisseur **Email** activé (c'est lui qui gère e-mail + mot de passe).
4. Si l'option existe (*Minimum password length*), mettez **10**.

## Étape 4 : créer votre compte

1. **Authentication** › **Users** › **Add user** › **Create new user**.
2. *Email* : **la même adresse que votre compte Supabase** (voir l'encadré ci-dessous).
3. *Password* : au moins 10 caractères. Une phrase de plusieurs mots est facile à retenir et difficile à deviner.
4. Cochez **Auto Confirm User**, puis **Create user**.

> **Pourquoi la même adresse ?** Sans configuration d'e-mail personnalisée, Supabase n'envoie les e-mails (lien « mot de passe oublié ») **qu'aux membres de l'équipe du projet**, et seulement **2 par heure**. Avec l'adresse de votre compte Supabase, la réinitialisation du mot de passe fonctionne sans rien configurer.

## Étape 5 : indiquer l'adresse du site

1. **Authentication** › **URL Configuration**.
2. *Site URL* : `https://hyradrox.github.io/capes-nsi/`
3. *Redirect URLs* › **Add URL** : `https://hyradrox.github.io/capes-nsi/**`
   (et, si vous développez sur votre PC : `http://localhost:5173/**`).
4. **Save**.

Sans cette étape, le lien « mot de passe oublié » renverrait vers une mauvaise adresse.

## Étape 6 : récupérer l'adresse et la clé publique

1. **Project Settings** (roue dentée) › **API Keys** (ou le bouton **Connect** en haut de la page du projet).
2. Notez :
   - **Project URL** : de la forme `https://abcdefghijklm.supabase.co` ;
   - la clé **publishable** : commence par `sb_publishable_…` (à défaut, l'ancienne clé **anon**, qui commence par `eyJ…`).

> **Attention : ne copiez jamais la clé secrète** (`sb_secret_…` ou `service_role`). Elle donne tous les droits sur la base et ne doit apparaître ni dans le site, ni dans GitHub.
> La clé *publishable*, elle, est faite pour être visible dans le navigateur : ce sont les règles RLS de l'étape 2 et votre mot de passe qui protègent les données.

## Étape 7 : donner ces deux valeurs à GitHub

Le site est construit par GitHub Actions ; il lit l'adresse et la clé dans deux **variables** du dépôt.

**Avec le navigateur**

1. <https://github.com/Hyradrox/capes-nsi> › **Settings** › **Secrets and variables** › **Actions** › onglet **Variables**.
2. **New repository variable** :
   - *Name* `SUPABASE_URL`, *Value* : la Project URL ;
   - *Name* `SUPABASE_PUBLISHABLE_KEY`, *Value* : la clé publishable.

**Ou avec le terminal** (GitHub CLI déjà connecté)

```bash
gh variable set SUPABASE_URL --body "https://abcdefghijklm.supabase.co" -R Hyradrox/capes-nsi
gh variable set SUPABASE_PUBLISHABLE_KEY --body "sb_publishable_xxxxxxxx" -R Hyradrox/capes-nsi
```

## Étape 8 : republier le site

1. <https://github.com/Hyradrox/capes-nsi/actions> › **Vérifier et déployer sur GitHub Pages** › **Run workflow** › **Run workflow**.
   (En terminal : `gh workflow run deploy.yml -R Hyradrox/capes-nsi`.)
2. Attendez la coche verte (environ 6 minutes : tous les tests sont relancés avant la publication).

## Étape 9 : se connecter

1. Ouvrez <https://hyradrox.github.io/capes-nsi/>. Si l'ancienne version s'affiche, rechargez la page ou cliquez sur **Mettre à jour** dans le bandeau.
2. La page **Connexion** apparaît : entrez l'adresse et le mot de passe de l'étape 4.
3. Les révisions déjà faites sur cet appareil sont **envoyées automatiquement** à la base lors de cette première connexion : rien n'est perdu.
4. Sur le téléphone : même adresse, même compte. Tout s'y retrouve en quelques secondes.

Le petit indicateur en haut (« Synchronisé », « Hors ligne · 3 en attente »…) montre l'état. Le détail est dans **Réglages** › **Compte et base en ligne**.

---

## Au quotidien

- **Hors ligne** : l'application continue de fonctionner. Les changements sont gardés sur l'appareil et partent au retour du réseau.
- **Ordinateur partagé** : **Réglages › Se déconnecter**. La déconnexion efface les données de cet appareil ; elles restent en ligne.
- **Mot de passe oublié** : lien sur la page de connexion. Ouvrez l'e-mail **sur le même appareil et dans le même navigateur** que la demande.
- **Changer de mot de passe** : Réglages › Compte et base en ligne › Changer de mot de passe.
- **Voir ses données** : Supabase › Table Editor (une ligne par réponse, erreur, leçon lue…).

## Limites de l'offre gratuite de Supabase

| Limite | Ce que cela signifie ici |
| --- | --- |
| 500 Mo de base de données | des années de révision tiennent dans quelques Mo |
| **Mise en pause après 7 jours sans activité** | si vous n'utilisez pas le site pendant une semaine, le projet s'endort. Sur supabase.com, ouvrez le projet et cliquez sur **Restore project** : les données sont conservées. Ne laissez pas un projet en pause pendant des mois : au-delà d'un certain délai, il ne peut plus être restauré depuis le tableau de bord. Pendant la pause, l'application marche sur la copie locale et se resynchronise après. |
| Pas de sauvegarde automatique de la base | gardez de temps en temps une copie : Réglages › Exporter mes données (JSON) |
| 2 e-mails d'authentification par heure, réservés aux membres de l'équipe | suffisant pour un usage personnel ; sinon configurez un service d'envoi (SMTP) dans Authentication › Emails |

Ces chiffres viennent de la page de tarifs et de la documentation de Supabase (décembre 2026) : vérifiez-les sur <https://supabase.com/pricing> s'ils ont pu changer.

## En cas de problème

| Symptôme | Cause probable | Solution |
| --- | --- | --- |
| Pas de page de connexion après le déploiement | variables absentes ou mal nommées | vérifier `SUPABASE_URL` et `SUPABASE_PUBLISHABLE_KEY` (étape 7), puis relancer le déploiement (étape 8) |
| « Adresse e-mail ou mot de passe incorrect » | compte absent ou non confirmé | Authentication › Users : le compte existe-t-il, est-il confirmé ? Sinon, le recréer avec *Auto Confirm User* |
| « Connexion impossible… » | pas d'Internet, ou projet en pause | vérifier le réseau ; sur supabase.com, **Restore project** |
| « Synchronisation en échec » | projet en pause, tables absentes | Restore project ; relancer `supabase/schema.sql` (étape 2) |
| E-mail de réinitialisation jamais reçu | adresse hors équipe, ou limite de 2 e-mails par heure | utiliser l'adresse du compte Supabase ; attendre une heure ; regarder les indésirables |
| Le lien de réinitialisation ouvre la page de connexion | lien ouvert dans un autre navigateur, ou *Redirect URLs* incomplètes | refaire la demande et ouvrir le lien au même endroit ; vérifier l'étape 5 |

## Développer sur son PC avec la base

1. Copiez `.env.example` en `.env.local` (ce fichier n'est jamais envoyé sur GitHub) et remplissez les deux valeurs.
2. Ajoutez `http://localhost:5173/**` aux *Redirect URLs* (étape 5).
3. `npm run dev`, puis <http://localhost:5173/>.

Sans `.env.local`, `npm run dev` lance le mode local.

## Ce qui protège vos données

- **Mot de passe** : géré par Supabase (stocké haché, jamais par l'application) ; inscriptions fermées (étape 3).
- **RLS** : chaque requête est filtrée par la base elle-même sur l'identifiant de l'utilisateur connecté ; les tests (`tests/cloud.test.ts`) vérifient dans un vrai PostgreSQL qu'un autre compte ne voit et ne modifie rien, et qu'un visiteur non connecté n'a accès à rien.
- **Clés** : seule la clé publique est dans le site ; aucune clé secrète dans le dépôt (vérifié par un test).
- **Connexion chiffrée** : HTTPS de bout en bout (GitHub Pages et Supabase).
- **Limite** : la copie locale reste lisible par quelqu'un qui a accès à votre appareil déverrouillé ; déconnectez-vous sur un appareil partagé.
