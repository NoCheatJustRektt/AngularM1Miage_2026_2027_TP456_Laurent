# Déploiement

> Guide pas à pas pour mettre StudyShare en ligne gratuitement : **Render** (front + API), **MongoDB Atlas** (données), **Supabase Storage** (fichiers).
> Ordre : 1. MongoDB Atlas → 2. Supabase → 3. fusion dans `main` → 4. Blueprint Render → 5. vérifications. Les offres gratuites évoluent : vérifier les limites sur le site de chaque service.

## Vue d'ensemble

| Service | Rôle | Offre | Point d'attention |
|---|---|---|---|
| Render — Static Site | Application Angular | Gratuite | — |
| Render — Web Service | API Express | Gratuite | Veille après environ 15 min sans requête, puis 30 à 60 s au réveil |
| MongoDB Atlas | Base de données | M0 (~512 Mo) | Accès réseau ouvert (`0.0.0.0/0`) car Render n'a pas d'IP fixe |
| Supabase | Stockage des fichiers | Gratuite (~1 Go) | Projet mis en pause après environ une semaine d'inactivité |

## Variables d'environnement de l'API

| Variable | Exemple | Description |
|---|---|---|
| `NODE_VERSION` | `26` | Version de Node.js utilisée par Render (Angular 22 exige au moins 22.22.3) |
| `NODE_ENV` | `production` | |
| `PORT` | `3000` | Fourni par Render |
| `MONGODB_URI` | `mongodb+srv://…/studyshare` | Chaîne de connexion Atlas, saisie à la création du Blueprint |
| `JWT_SECRET` | 64 caractères aléatoires | **Secret.** Obligatoire en production, 32 caractères minimum, différent du développement. **Généré par Render** (`generateValue` dans `render.yaml`) : rien à saisir |
| `JWT_EXPIRES_IN` | `7d` | Durée d'une session |
| `BCRYPT_ROUNDS` | `12` | Coût du hachage des mots de passe (4 à 15) |
| `CORS_ORIGIN` | `https://studyshare-veld.onrender.com` | Adresse exacte du site Angular |
| `STORAGE_DRIVER` | `supabase` | **`supabase` obligatoire en production** (l'API refuse de démarrer sinon). `memory` en développement ou en test (défaut) |
| `SUPABASE_URL` | `https://xxxx.supabase.co` | Obligatoire si `STORAGE_DRIVER=supabase` |
| `SUPABASE_SERVICE_ROLE_KEY` | `…` | **Secret.** Obligatoire si `STORAGE_DRIVER=supabase`. Uniquement dans Render |
| `SUPABASE_BUCKET` | `studyshare-files` | Facultatif, `studyshare-files` par défaut |

Les limites des fichiers ne sont **pas** des variables d'environnement : elles sont partagées avec Angular et définies une seule fois dans `shared/src/constants` (20 Mo par fichier, 5 fichiers par fiche, quota de 50 Mo, liens de téléchargement valables 300 secondes).

Le modèle sans valeurs secrètes est `server/.env.example`.

## 1. MongoDB Atlas

1. Créer un compte sur MongoDB Atlas, puis un **cluster M0** (gratuit), région Europe.
2. **Database Access** : créer un utilisateur dédié (par exemple `studyshare-app`) avec un mot de passe long généré, et le rôle *readWrite* sur la base `studyshare`.
3. **Network Access** : ajouter `0.0.0.0/0` (nécessaire pour Render).
4. **Connect → Drivers** : copier la chaîne `mongodb+srv://…`, y mettre le mot de passe et le nom de base `studyshare`. C'est `MONGODB_URI`.
5. Pour le développement, utiliser une autre base dans le même cluster : `studyshare-dev`.

## 2. Supabase Storage

1. Créer un compte et un projet Supabase (région Europe).
2. **Storage → New bucket** : nom `studyshare-files`, **Public : désactivé**.
3. Dans les réglages du bucket : taille maximale de fichier 20 Mo ; types autorisés `application/pdf`, `image/png`, `image/jpeg`.
4. **Project Settings → API** : copier l'**URL du projet** (`SUPABASE_URL`) et la clé **`service_role`** (`SUPABASE_SERVICE_ROLE_KEY`).
5. Ne jamais mettre cette clé dans le code, dans Angular ou dans Git.

## 3. Render (Blueprint `render.yaml`)

Les deux services sont décrits dans [`render.yaml`](../render.yaml) (ADR-032) et suivent la branche **`main`** : fusionner `develop` dans `main` et pousser **avant** de créer le Blueprint.

| | API (`studyshare-api`) | Site Angular (`studyshare`) |
|---|---|---|
| Type | Web Service Node, offre gratuite, région Francfort | Static Site |
| Build | `npm ci --include=dev && npm run build -w shared && npm run build -w server` | `npm ci && npm run build -w shared && npm run build -w client` |
| Démarrage / publication | `npm run start -w server` | dossier `client/dist/client/browser` |
| Vérification de santé | `/api/health` | — |
| Particularités | `--include=dev` : avec `NODE_ENV=production`, npm n'installerait pas TypeScript, nécessaire à la compilation | Réécriture `/*` → `/index.html` (rechargement de `/sheets/123`) ; en-têtes `nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy` |
| Redéploiement | À chaque push sur `main`, **seulement si l'intégration continue a réussi** (`autoDeployTrigger: checksPass`) | Idem |

### Création

1. Créer un compte Render (connexion avec GitHub) et autoriser l'accès au dépôt.
2. **New → Blueprint**, choisir le dépôt et la branche `main`. Render lit `render.yaml` et affiche les deux services.
3. Saisir les trois valeurs demandées (`sync: false`) : `MONGODB_URI`, `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`. `JWT_SECRET` est généré par Render ; les autres variables sont déjà dans le fichier.
4. **Apply** : Render compile et démarre les deux services (plusieurs minutes la première fois).

### Si Render donne un autre nom aux services

Les adresses `*.onrender.com` sont uniques sur tout Render. Si `studyshare` ou `studyshare-api` est déjà pris, Render ajoute un suffixe (par exemple `studyshare-api-x1y2.onrender.com`). Il faut alors aligner, sur une branche de correction :

- `client/src/environments/environment.ts` → `apiUrl` = adresse réelle de l'API, suivie de `/api` ;
- `render.yaml` → `CORS_ORIGIN` = adresse réelle du site (sans `/` final), et la même valeur dans **Environment** du service API.

Sans cela, le site appelle une mauvaise adresse, ou l'API refuse ses requêtes (erreur CORS dans la console).

**C'est le cas de ce déploiement (2026-11-30) :** les deux noms étaient pris. Adresses réelles, reportées dans le code :

| Service | Adresse |
|---|---|
| Site Angular | https://studyshare-veld.onrender.com |
| API | https://studyshare-api-6vw7.onrender.com/api |

### Si un service a été créé à la main

Un service créé par **New → Web Service** (et non par le Blueprint) n'a que les variables saisies à la main. Sans `NODE_ENV` ni `MONGODB_URI`, l'API essaie une base sur `localhost`, abandonne au bout de 10 secondes et s'arrête avant d'ouvrir son port : Render affiche « Exited with status 1 » puis « No open ports detected ». Saisir alors toutes les variables du tableau ci-dessus dans **Environment**, et vérifier les commandes de build et de démarrage dans **Settings**.

## 4. Vérifications après déploiement

- [ ] `GET https://<api>/api/health` répond `{ "status": "ok" }`
- [ ] Donner le rôle modérateur à un compte. Le **Shell** de Render n'existe pas avec l'offre gratuite : lancer le script en local avec la base de production, sans l'écrire dans `server/.env` (PowerShell : `$env:MONGODB_URI = "<uri-de-production>"; npm run make-moderator -- <email>`, puis fermer le terminal)
- [ ] `GET https://<api>/api/health?deep=1` répond `database: ok` et `storage: ok`
- [ ] Le site s'affiche, l'inscription et la connexion fonctionnent
- [ ] Un fichier envoyé apparaît dans le bucket Supabase, sous `users/<id>/`
- [ ] Le téléchargement fonctionne ; le lien ne marche plus après 5 minutes
- [ ] Une fiche privée n'est pas visible depuis un autre compte
- [ ] Recharger une page interne (`/my-sheets`) ne donne pas d'erreur 404
- [ ] Aucune erreur CORS dans la console du navigateur

## 5. Avant une démo

1. Ouvrir le site **une ou deux minutes avant** : la première requête réveille l'API.
2. Vérifier que le projet Supabase n'est pas en pause (tableau de bord Supabase), ou lancer `/api/health?deep=1`.
3. Préparer deux ou trois comptes de démonstration (dont un modérateur) avec des fiches, des amis et un groupe.

## 6. Appel de santé planifié (Supabase)

Supabase met en pause un projet gratuit après environ une semaine sans activité. La tâche [`.github/workflows/keep-alive.yml`](../.github/workflows/keep-alive.yml) appelle `GET /api/health?deep=1` **le lundi et le jeudi à 6 h (UTC)** : l'appel sollicite MongoDB et Supabase. Ce n'est pas un maintien en éveil de l'API (elle se rendort après 15 minutes), seulement une activité minimale pour que les projets gratuits ne soient pas suspendus.

Mise en route, après le déploiement :

1. GitHub → dépôt → **Settings → Secrets and variables → Actions → Variables** → **New repository variable** : nom `API_URL`, valeur `https://studyshare-api-6vw7.onrender.com/api`.
2. **Actions → Appel de santé planifié → Run workflow** pour un premier essai : la tâche doit réussir (l'API peut mettre jusqu'à une minute à se réveiller ; jusqu'à 5 essais).

Sans la variable `API_URL`, la tâche ne fait rien. GitHub ne lance les tâches planifiées que depuis la branche par défaut (`main`), et les suspend après 60 jours sans activité sur le dépôt.
