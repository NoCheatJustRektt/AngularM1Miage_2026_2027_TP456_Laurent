# Journal des décisions techniques

> Chaque choix important est noté sous forme d'**ADR** (*Architecture Decision Record*) : le contexte, les options étudiées, la décision et ses conséquences.
> Une décision n'est jamais effacée : si elle change, une nouvelle ADR la **remplace** et l'ancienne passe à l'état « Remplacée ».

## Sommaire

| N° | Décision | Date | État |
|---|---|---|---|
| [001](#adr-001--sujet--studyshare) | Sujet : StudyShare | 2026-11-04 | Acceptée |
| [002](#adr-002--typescript-partout-workspaces-npm-et-types-partagés) | TypeScript partout, workspaces npm et types partagés | 2026-11-04 | Acceptée |
| [003](#adr-003--découpage-par-fonctionnalité-front-et-back) | Découpage par fonctionnalité, front et back | 2026-11-04 | Acceptée |
| [004](#adr-004--mongodb-atlas-et-mongoose) | MongoDB Atlas et Mongoose | 2026-11-04 | Acceptée |
| [005](#adr-005--hébergement-sur-render) | Hébergement sur Render | 2026-11-04 | Acceptée |
| [006](#adr-006--stockage-des-fichiers-sur-supabase-storage) | Stockage des fichiers sur Supabase Storage | 2026-11-04 | Acceptée |
| [007](#adr-007--envoi-via-express-téléchargement-par-url-signée) | Envoi via Express, téléchargement par URL signée | 2026-11-04 | Acceptée |
| [008](#adr-008--authentification-par-jwt-en-en-tête-bearer) | Authentification par JWT en en-tête Bearer | 2026-11-04 | Acceptée |
| [009](#adr-009--état-du-front-avec-des-stores-à-base-de-signals) | État du front avec des stores à base de signals | 2026-11-04 | Acceptée |
| [010](#adr-010--tests-avec-vitest-supertest-et-mongodb-en-mémoire) | Tests avec Vitest, Supertest et MongoDB en mémoire | 2026-11-04 | Acceptée |
| [011](#adr-011--bus-dévénements-interne-pour-le-fil-dactivité) | Bus d'événements interne pour le fil d'activité | 2026-11-04 | Acceptée |
| [012](#adr-012--règle-daccès-centralisée-et-404-pour-les-fiches-invisibles) | Règle d'accès centralisée et 404 pour les fiches invisibles | 2026-11-04 | Acceptée |
| [013](#adr-013--connexion-obligatoire-pour-tout-le-contenu) | Connexion obligatoire pour tout le contenu | 2026-11-04 | Acceptée |
| [014](#adr-014--code-en-anglais-documentation-et-interface-en-français) | Code en anglais, documentation et interface en français | 2026-11-04 | Acceptée |
| [015](#adr-015--journalisation-des-prompts-par-un-hook-claude-code) | Journalisation des prompts par un hook Claude Code | 2026-11-04 | Acceptée |
| [016](#adr-016--workflow-de-branches-main--develop--branches-de-travail) | Workflow de branches main ← develop ← branches de travail | 2026-11-04 | Acceptée |
| [017](#adr-017--versions-de-référence--node-26-angular-22-typescript-60) | Versions de référence : Node 26, Angular 22, TypeScript 6.0 | 2026-11-04 | Acceptée |
| [018](#adr-018--modules-es-et-paquet-partagé-compilé) | Modules ES et paquet partagé compilé | 2026-11-04 | Acceptée |
| [019](#adr-019--mongodb-en-mémoire-pour-les-tests-et-le-développement) | MongoDB en mémoire pour les tests et le développement | 2026-11-04 | Acceptée |
| [020](#adr-020--bibliothèques-dauthentification--bcryptjs-jsonwebtoken-express-rate-limit) | Bibliothèques d'authentification : bcryptjs, jsonwebtoken, express-rate-limit | 2026-11-29 | Acceptée |
| [021](#adr-021--session-côté-angular--restauration-non-bloquante-et-pages-dauthentification-hors-structure) | Session côté Angular : restauration non bloquante, pages d'authentification hors structure | 2026-11-29 | Acceptée |

---

## ADR-001 — Sujet : StudyShare

- **Contexte :** le sujet du TP4 laisse le thème libre, à condition de gérer des utilisateurs, des envois de fichiers, des états, des fichiers publics et privés, le partage entre amis (avec arrêt du partage), une recherche et les fichiers récemment ajoutés.
- **Options étudiées :** réseau social musical avec lecteur WebAudio ; galerie photo partagée ; mini-cloud personnel ; suivi de candidatures de stage ; coffre-fort de documents administratifs ; carnet de voyage collaboratif ; revue de maquettes ; **partage de fiches de révision**.
- **Décision :** **StudyShare**, plateforme de partage de fiches de révision entre étudiants.
- **Conséquences :** le besoin est compris de tous et couvre naturellement chaque critère du sujet. Les états d'une fiche (brouillon, publiée, signalée, archivée) et la modération ajoutent une vraie logique métier.

## ADR-002 — TypeScript partout, workspaces npm et types partagés

- **Contexte :** le front et le back échangent les mêmes objets (fiches, utilisateurs, partages).
- **Options :** JavaScript côté serveur ; TypeScript côté serveur avec des types dupliqués ; TypeScript avec un paquet de types partagé.
- **Décision :** TypeScript partout, organisé en **workspaces npm** (`shared`, `server`, `client`), avec le paquet `@studyshare/shared` pour les types et les constantes.
- **Conséquences :** un changement de format côté serveur provoque une erreur de compilation côté Angular. Une seule commande `npm install` et des scripts communs. Configuration un peu plus longue au départ.

## ADR-003 — Découpage par fonctionnalité, front et back

- **Contexte :** le projet grossit par étapes (fiches, amis, groupes, partage…).
- **Options :** découpage par couche technique (`controllers/`, `services/`, `models/`) ; **découpage par fonctionnalité** (`modules/sheets/`, `features/sheets/`).
- **Décision :** découpage par fonctionnalité des deux côtés, avec des noms qui se correspondent. Dans chaque module serveur : routes → controller → service, plus `policy` et `state` pour les règles.
- **Conséquences :** tout ce qui concerne une fonctionnalité est au même endroit ; une étape = un nouveau dossier. Les règles d'accès et de cycle de vie sont des fonctions pures, faciles à tester.

## ADR-004 — MongoDB Atlas et Mongoose

- **Contexte :** le sujet impose une base de données ; le projet doit être déployé gratuitement.
- **Options :** MongoDB ; PostgreSQL (Supabase, Neon).
- **Décision :** **MongoDB Atlas** (offre gratuite M0, environ 512 Mo) avec **Mongoose**.
- **Conséquences :** les fiches avec tags et sous-documents de fichiers se modélisent simplement ; recherche plein texte intégrée. Les relations (amis, partages) se font par références et demandent plusieurs requêtes ou des agrégations. Les données (sans les fichiers) restent largement sous la limite gratuite.

## ADR-005 — Hébergement sur Render

- **Contexte :** déployer gratuitement le front Angular et l'API Express.
- **Options étudiées :**
  - **Vercel / Netlify** : serverless ; limite d'environ 4,5 Mo par requête (fichiers impossibles via Express), pas de tâche après la réponse.
  - **Render** : serveur Express classique ; mise en veille après environ 15 minutes d'inactivité sur l'offre gratuite.
  - **Koyeb** : proche de Render, moins connu. **Railway** : plus d'offre gratuite durable. **Fly.io** : plus d'offre gratuite. **Google Cloud Run** : carte bancaire obligatoire, Docker. **Cloudflare Workers** : Express et Mongoose mal supportés.
- **Décision :** **Render**, avec Angular en *Static Site* (jamais en veille) et l'API en *Web Service*.
- **Conséquences :** Express fonctionne comme en local. Le premier appel après une période d'inactivité prend 30 à 60 secondes : le front affiche « Réveil du serveur… », et il faut ouvrir le site avant une démo. Front et API sur deux adresses : CORS à configurer. Le disque est effacé à chaque redémarrage : stockage des fichiers dans le cloud obligatoire (ADR-006).

## ADR-006 — Stockage des fichiers sur Supabase Storage

- **Contexte :** Render n'a pas de disque permanent gratuit ; les fichiers privés doivent rester inaccessibles sans autorisation.
- **Options étudiées :**
  - **Cloudflare R2** : ~10 Go gratuits, compatible S3, URLs signées, ne se met pas en pause ; carte bancaire demandée.
  - **Supabase Storage** : ~1 Go, ~50 Mo par fichier, bucket privé et URLs signées, sans carte ; projet mis en pause après environ une semaine d'inactivité.
  - **Vercel Blob** : quotas faibles, accès privé moins clair. **Cloudinary** : orienté images. **GridFS (MongoDB)** : consomme les 512 Mo de la base. **Firebase Storage** : facturation exigée.
- **Décision :** **Supabase Storage**, bucket privé, utilisé uniquement par le serveur via `@supabase/supabase-js` et la clé `service_role`.
- **Conséquences :** quotas fixés à 20 Mo par fichier et 50 Mo par utilisateur pour rester sous 1 Go. Penser à relancer le projet Supabase avant une démo (ou appel planifié de `/api/health?deep=1`). L'interface `StorageService` permet de passer à R2 en changeant un seul fichier.

## ADR-007 — Envoi via Express, téléchargement par URL signée

- **Contexte :** comment faire transiter les fichiers entre le navigateur et Supabase.
- **Options :** envoi direct du navigateur vers le stockage par URL signée (3 étapes) ; **envoi via Express** (une requête multipart).
- **Décision :** **envoi via Express** avec Multer en mémoire, vérification du contenu réel, puis transfert vers Supabase. **Téléchargement par redirection** vers une URL signée valable 5 minutes.
- **Conséquences :** une seule requête crée la fiche et ses fichiers ; aucun fichier orphelin (suppression si l'enregistrement échoue) ; validation fiable du type. Les fichiers passent par la mémoire de Render (512 Mo), acceptable avec 20 Mo par fichier et peu d'utilisateurs simultanés. Les téléchargements ne passent pas par Render. Amélioration possible : envoi en flux.

## ADR-008 — Authentification par JWT en en-tête Bearer

- **Contexte :** le front et l'API sont sur deux domaines différents.
- **Options :** **jeton JWT en en-tête `Authorization: Bearer`**, stocké dans `localStorage` ; cookie `httpOnly` (plus sûr contre le XSS, mais cookies inter-domaines, `SameSite=None` et protection CSRF à gérer) ; sessions côté serveur.
- **Décision :** **JWT Bearer**, valable 7 jours.
- **Conséquences :** simple, sans état côté serveur, sans souci de CORS pour les cookies. Le jeton est lisible par du JavaScript : la protection contre le XSS est essentielle (voir [SECURITE.md](SECURITE.md)). Pas de révocation avant expiration.

## ADR-009 — État du front avec des stores à base de signals

- **Contexte :** partager l'état entre les pages (utilisateur connecté, listes de fiches, filtres).
- **Options :** NgRx ; NgRx Signal Store ; **services avec signals faits maison**.
- **Décision :** un `*.store.ts` par fonctionnalité, à base de `signal` et `computed`, et un `*.api.ts` séparé pour les appels HTTP.
- **Conséquences :** peu de code, style recommandé par Angular aujourd'hui, facile à tester. Moins structuré que NgRx pour une très grosse application, ce qui n'est pas le cas ici.

## ADR-010 — Tests avec Vitest, Supertest et MongoDB en mémoire

- **Contexte :** le sujet exige des tests unitaires pour chaque nouvelle fonctionnalité.
- **Options :** Jest ; Jasmine/Karma ; **Vitest**.
- **Décision :** **Vitest** partout (outil de test par défaut des versions récentes d'Angular), **Supertest** pour les routes Express, **mongodb-memory-server** pour une vraie base en mémoire, et `MemoryStorage` à la place de Supabase.
- **Conséquences :** une seule syntaxe et une seule commande `npm test` ; les tests tournent sans internet ni compte cloud, y compris dans GitHub Actions.

## ADR-011 — Bus d'événements interne pour le fil d'activité

- **Contexte :** plusieurs modules produisent des activités (fiches publiées, amis, groupes).
- **Options :** appels directs à `activityService` depuis chaque module ; **bus d'événements interne**.
- **Décision :** un bus typé (`core/events.ts`) ; les modules émettent (`sheet.published`) et `activity.listeners.ts` enregistre. Les écouteurs sont **attendus avant la réponse**.
- **Conséquences :** les modules ne dépendent pas du module d'activité ; des notifications pourront s'ajouter sans toucher au code des fiches. Attendre les écouteurs garantit que rien n'est perdu si le serveur se met en veille.

## ADR-012 — Règle d'accès centralisée et 404 pour les fiches invisibles

- **Contexte :** la visibilité d'une fiche dépend de son état, de sa visibilité, des partages et des groupes. Une erreur ferait fuiter une fiche privée.
- **Décision :** la règle est codée **une seule fois** dans `sheet.policy.ts` : `canViewSheet` pour une fiche, `buildVisibleSheetsFilter` pour toutes les listes. Une fiche invisible renvoie **404** et non 403.
- **Conséquences :** impossible d'oublier un cas dans une nouvelle route de liste ; tests concentrés sur un fichier ; on ne révèle pas l'existence d'une fiche privée.

## ADR-013 — Connexion obligatoire pour tout le contenu

- **Contexte :** « un fichier public peut être trouvé par tout le monde » : faut-il l'ouvrir aux visiteurs non inscrits ?
- **Décision :** « tout le monde » = **tous les utilisateurs inscrits**. Seules l'inscription, la connexion et `/api/health` sont publiques.
- **Conséquences :** une seule logique d'accès, pas de page publique à protéger contre l'aspiration de contenu. Un accès visiteur pourra être ajouté plus tard sans changer le modèle.

## ADR-014 — Code en anglais, documentation et interface en français

- **Décision :** noms dans le code, routes, champs JSON et commits en anglais ; commentaires, documentation, noms des tests et textes de l'interface en français.
- **Conséquences :** le code suit les usages professionnels ; le rendu et l'application restent en français pour l'évaluation et les utilisateurs.

## ADR-015 — Journalisation des prompts par un hook Claude Code

- **Contexte :** chaque prompt envoyé à l'IA pendant le développement doit être tracé, avec son horodatage, dans `docs/RAPPORT_IA.md`.
- **Options :** consigne seule dans `CLAUDE.md` (dépend de l'IA, heure parfois inconnue) ; **hook `UserPromptSubmit`**.
- **Décision :** un hook Node.js (`.claude/hooks/log-prompt.mjs`) enregistre automatiquement chaque prompt avec la date et l'heure de la machine. L'IA complète ensuite le compte rendu de la réponse. Activé par `.claude/hooks/prompt-log.config.json`, **à partir du début du développement**.
- **Conséquences :** journal fiable et exhaustif. Les prompts de la phase de conception ne sont pas journalisés (choix de l'auteur).

## ADR-016 — Workflow de branches main ← develop ← branches de travail

- **Contexte :** le dépôt n'avait que `main`. L'auteur veut que tout le travail se fasse sur des branches séparées, valider lui-même chaque fusion dans `develop`, et être le seul à fusionner dans `main`.
- **Options :** consigne seule dans `CLAUDE.md` ; consigne + règles de permission Claude Code (correspondance par préfixe, fragile) ; **consigne + hook `PreToolUse`** qui analyse les commandes ; protection de branches sur GitHub (complément côté serveur).
- **Décision :** branches `main` ← `develop` ← `<type>/<description>` (types `feature`, `fix`, `enhancement`, `docs`, `chore`, `refactor`, `test`). Le hook `.claude/hooks/guard-git.mjs` refuse toute modification de fichier, tout commit et toute réécriture sur `main` et `develop`, refuse tout push et toute fusion vers `main`, demande la validation de l'utilisateur pour toute fusion ou tout push vers `develop`, et vérifie le nom des nouvelles branches. Fusions avec `--no-ff`.
- **Conséquences :** impossible pour l'IA de travailler par erreur sur une branche protégée ; chaque fusion dans `develop` passe par une confirmation explicite. Le hook ne s'applique qu'à Claude Code. Pour protéger aussi le dépôt GitHub, il est conseillé d'activer la protection de branche sur `main` et `develop` (fusion par pull request uniquement).

## ADR-017 — Versions de référence : Node 26, Angular 22, TypeScript 6.0

- **Contexte :** au démarrage de l'étape 0, la dernière version d'Angular (22.2) exige Node.js 22.22.3, 24.15 ou 26 ; la machine de développement avait Node 22.19. Angular 22 et `typescript-eslint` acceptent TypeScript 6.0, pas encore TypeScript 7.
- **Options :** rester sur Angular 21 (compatible avec Node 22.19) ; **mettre Node à jour et utiliser Angular 22**.
- **Décision :** **Node.js 26 LTS** (installé avec winget), **Angular 22.2**, Angular Material 22, **TypeScript 6.0**, Express 5, Mongoose 9, Zod 4, Vitest 5, ESLint 10. Le champ `engines` du `package.json` racine impose `^22.22.3 || ^24.15.0 || >=26.0.0`.
- **Conséquences :** dernières versions, pas de migration à prévoir pendant le projet. La CI et Render doivent utiliser Node 26 (à fixer à l'étape 8).

## ADR-018 — Modules ES et paquet partagé compilé

- **Contexte :** `shared` doit être utilisable par le serveur (Node.js) et par Angular.
- **Options :** importer directement les sources TypeScript de `shared` (alias de chemins, fragile à l'exécution) ; **compiler `shared` en JavaScript ES dans `shared/dist`**.
- **Décision :** `shared` et `server` sont des paquets **ESM** (`"type": "module"`, `module: NodeNext`) ; `shared` est compilé par `npm run build:shared`, lancé automatiquement par `dev`, `test` et `build`.
- **Conséquences :** le même code tourne en développement (`tsx`), en test (Vitest) et en production (`node dist/server.js`). Les imports relatifs du serveur portent l'extension `.js` (voir [CONVENTIONS.md](CONVENTIONS.md)). Après une modification de `shared` pendant `npm run dev`, relancer `npm run build:shared`. Le serveur de développement d'Angular **ne pré-assemble pas** `@studyshare/shared` (`prebundle.exclude` dans `angular.json`, ajouté à l'étape 3) : sinon Vite garde en cache une ancienne version du paquet, même après un redémarrage, et la page reste blanche (« does not provide an export named … »).

## ADR-019 — MongoDB en mémoire pour les tests et le développement

- **Contexte :** les tests ne doivent dépendre d'aucun service externe, et le projet doit pouvoir démarrer sans compte MongoDB Atlas.
- **Décision :** **`mongodb-memory-server`**. Pour les tests : une seule instance pour toute la suite (`tests/global-setup.ts`), une base distincte par fichier, vidée entre deux tests (`tests/setup.ts`). En développement : si `MONGODB_URI` est absente, `server.ts` démarre une base en mémoire. En production, `MONGODB_URI` est obligatoire (vérifié par `config/env.ts`).
- **Conséquences :** `npm install` puis `npm run dev` suffisent pour lancer le projet. Le premier lancement télécharge le binaire MongoDB (environ 100 Mo, mis en cache). En développement, les données sont perdues à chaque arrêt du serveur : utiliser une vraie base pour garder des données.

## ADR-020 — Bibliothèques d'authentification : bcryptjs, jsonwebtoken, express-rate-limit

- **Contexte :** l'étape 1 met en œuvre ADR-008 (JWT Bearer) et le hachage bcrypt prévu dans [SECURITE.md](SECURITE.md). npm 11 ne lance plus les scripts d'installation des dépendances : une bibliothèque qui doit compiler du code natif (`bcrypt`, `argon2`) n'est pas installable sans réglage supplémentaire, ni sur le poste ni sur Render.
- **Options :** `bcrypt` (natif) ; **`bcryptjs`** (même algorithme, en JavaScript) ; `scrypt` de Node.js (sans dépendance, mais autre algorithme que prévu). Pour les jetons : **`jsonwebtoken`** ou `jose`. Pour la limitation : **`express-rate-limit`**.
- **Décision :** **`bcryptjs`** (coût configurable par `BCRYPT_ROUNDS`, 12 par défaut, 4 dans les tests), **`jsonwebtoken`** (HS256 seul accepté), **`express-rate-limit`**. Sans `JWT_SECRET` hors production, un secret aléatoire est généré au démarrage.
- **Conséquences :** aucune compilation native ; hachage un peu plus lent que la version native, sans importance à cette échelle. Les tests restent rapides grâce au coût réduit. Le routeur d'authentification est créé par une fonction (`createAuthRouter()`) pour que chaque application de test ait ses propres compteurs de tentatives.

## ADR-021 — Session côté Angular : restauration non bloquante et pages d'authentification hors structure

- **Contexte :** au rechargement de la page, Angular doit retrouver l'utilisateur à partir du jeton enregistré (`GET /api/auth/me`). Sur l'offre gratuite de Render, l'API peut mettre une minute à se réveiller.
- **Options :** bloquer le démarrage de l'application jusqu'à la réponse (`provideAppInitializer`) ; **laisser l'application s'afficher et faire attendre les guards**.
- **Décision :** `AuthStore.restoreSession()` n'est appelée qu'une fois, par les guards (`authGuard`, `guestGuard`), qui l'attendent avant de décider. Pendant ce temps, le bandeau « Réveil du serveur… » est visible. Un jeton refusé (401) est oublié ; une autre erreur (serveur injoignable) le conserve. Les pages `/login` et `/register` s'affichent en plein écran, hors de la structure (barre + menu), elle-même chargée à la demande.
- **Conséquences :** pas d'écran blanc pendant le réveil du serveur ; la page de connexion reste légère (bundle initial sous la limite de 500 Ko). Les chemins `/login` et `/register` sont déclarés directement dans `app.routes.ts` (voir [ARCHITECTURE.md](ARCHITECTURE.md#4-front-end--organisation)).

## ADR-022 — Lien de téléchargement renvoyé en JSON plutôt qu'une redirection 302

- **Contexte :** l'API est protégée par un jeton envoyé dans l'en-tête `Authorization` (ADR-008). Un lien `<a href>` ou `window.location` ne transmet pas cet en-tête : une route qui répond `302` vers l'URL signée serait refusée (401) si on l'ouvrait directement.
- **Options :** redirection `302` avec le jeton dans l'adresse (fuite dans l'historique et les journaux) ; télécharger le fichier par `HttpClient` puis créer un `Blob` (le fichier passe par Render et par la mémoire du navigateur) ; **renvoyer l'URL signée en JSON**.
- **Décision :** `GET /api/sheets/:sheetId/files/:fileId/download` vérifie l'accès, compte le téléchargement (sauf pour le propriétaire) et répond `200 { url, expiresAt }`. Le client ouvre cette URL avec `triggerDownload`, qui crée un lien caché.
- **Conséquences :** le jeton ne quitte jamais l'en-tête ; le fichier va directement de Supabase au navigateur. L'URL n'est valable que 5 minutes (`DOWNLOAD_LINK_TTL_SECONDS`).

## ADR-023 — Stockage en mémoire avec liens signés servis par l'API

- **Contexte :** les tests et le développement ne doivent pas dépendre de Supabase (comme MongoDB, ADR-019), mais le parcours de téléchargement doit rester le même qu'en production.
- **Décision :** `STORAGE_DRIVER=memory|supabase` choisit l'implémentation de `StorageService` dans `storage/index.ts` ; `supabase` est **obligatoire en production** (vérifié par `config/env.ts`). `MemoryStorage` génère des liens `/api/storage/memory/:key?download=…&expires=…&signature=…`, signés par HMAC avec une clé aléatoire tirée au démarrage ; la route qui les sert n'est montée que si le stockage en mémoire est actif. `SupabaseStorage` est testé avec un faux client.
- **Conséquences :** le client ne voit aucune différence entre les deux stockages. Les fichiers du stockage en mémoire sont perdus à l'arrêt du serveur ; les tests le vident après chaque test.

## ADR-024 — Opérateurs MongoDB marqués `trusted` et réservation atomique du quota

- **Contexte :** l'option `sanitizeFilter` de Mongoose (voir [SECURITE.md](SECURITE.md#6-protection-de-lapplication-web)) neutralise tout opérateur `$` dans un filtre, y compris ceux écrits par le code. Le quota doit rester juste même si deux envois arrivent en même temps.
- **Décision :** un opérateur voulu par le code est enveloppé dans `mongoose.trusted({...})`, avec un commentaire. Le quota est réservé **avant** l'envoi par un `findOneAndUpdate` conditionnel (`storageUsed ≤ quota − taille`, puis `$inc`), et libéré par une mise à jour en pipeline (`$max: [0, …]`, option `updatePipeline: true`, exigée par Mongoose 9).
- **Conséquences :** pas de dépassement du quota en cas de concurrence (testé avec deux envois simultanés) ; en cas d'échec, l'espace réservé est rendu.

## ADR-025 — Recherche plein texte MongoDB (`$text`) et recherche décrite par l'adresse

- **Contexte :** le sujet demande une recherche de fichiers. Les fiches ont un titre, des mots-clés et une description en français. Le projet tourne sur l'offre gratuite d'Atlas et doit se tester sans connexion.
- **Options :** expressions régulières (`$regex`, trouvent les débuts de mots mais ignorent les variantes et parcourent toute la collection) ; **index texte MongoDB (`$text`)** ; Atlas Search (plus riche, mais indisponible dans `mongodb-memory-server` et à configurer à part).
- **Décision :** `$text` sur l'index texte déjà prévu (titre 10, mots-clés 5, description 1, langue française), tri par score pour « Pertinence ». La règle d'accès est appliquée dans la même requête (`buildVisibleSheetsFilter`). Côté Angular, l'**adresse de la page** (`/search?q=…&subject=…&page=…`) est la seule source de la recherche : chaque action modifie l'adresse, qui relance la recherche. Le store de la recherche est fourni par la page, et une nouvelle recherche annule la précédente (`switchMap`).
- **Conséquences :** « jointure » trouve « jointures », mais un début de mot (« join ») ne trouve rien. La recherche se recharge, se partage et suit les boutons Précédent et Suivant du navigateur. Les tests de recherche tournent sur la base en mémoire (`SheetModel.init()` attend la construction de l'index).

## ADR-026 — Amitiés : un lien par paire, invitation croisée acceptée, lien calculé

- **Contexte :** le sujet demande le partage entre amis. Il faut des invitations (envoyer, accepter, refuser, annuler), éviter les doublons même si deux personnes s'invitent en même temps, et afficher partout (recherche, profil) où en est la relation.
- **Options :** deux documents par amitié (un par sens) ; **un seul document par paire**, identifié par `pairKey` (les deux identifiants triés) ; stocker la relation sur chaque utilisateur.
- **Décision :** un document `friendships` par paire, avec un index unique sur `pairKey`. Une invitation vers quelqu'un qui m'a déjà invité **accepte** l'amitié ; si deux créations se croisent, l'index refuse la seconde, qui est rejouée et devient une acceptation. Un refus garde le document (`declined`) pour permettre une nouvelle invitation. La relation (`self`, `none`, `friend`, `request_sent`, `request_received`) est **calculée** à la demande en une requête (`getRelations`). La recherche d'utilisateurs cherche les noms qui contiennent le texte (expression régulière échappée), 20 résultats au maximum. La recherche et les profils sont dans `user-directory.service.ts`, séparé de `user.service.ts`, pour éviter un import circulaire entre utilisateurs, amis et fiches.
- **Conséquences :** pas de doublon possible, même en cas de concurrence (testé). Un seul bouton « Inviter / Accepter l'invitation » suffit côté Angular (`RelationButtonComponent`), sur la page Amis comme sur un profil. La recherche par expression régulière parcourt la collection des utilisateurs : suffisant à l'échelle du projet.

## ADR-027 — Partages : accès recalculé à chaque requête, historique gardé, cascades centralisées

- **Contexte :** le sujet exige le partage entre amis **et l'arrêt du partage**. Un partage peut viser un ami ou un groupe ; retirer un ami, quitter ou supprimer un groupe doit retirer l'accès. Les fiches, les amis et les groupes ont tous besoin des partages, et les partages ont besoin des fiches (vérifier le propriétaire) : risque d'imports circulaires.
- **Options :** copier les droits d'accès sur la fiche (liste de lecteurs à tenir à jour) ; **recalculer l'accès à partir des partages actifs** à chaque requête.
- **Décision :** l'accès est recalculé à chaque requête : `canViewSheet` reçoit `hasActiveShare`, que le service ne cherche que si la réponse en dépend (fiche publiée et privée d'un autre) ; les listes utilisent `buildVisibleSheetsFilter` avec les fiches partagées. Arrêter un partage renseigne `revokedAt` (historique gardé) ; un index unique **partiel** empêche deux partages actifs identiques. Les requêtes d'accès et les cascades (retrait d'un ami, départ d'un membre — ses partages vers le groupe sont arrêtés —, suppression d'un groupe ou d'une fiche) sont dans `shares/share-access.ts`, qui n'importe aucun service ; les opérations du propriétaire sont dans `share.service.ts`. « Partagées avec moi » et les fiches d'un groupe sont calculées par une agrégation MongoDB (une fiche n'apparaît qu'une fois, avec son partage le plus récent ; pagination exacte).
- **Conséquences :** l'arrêt d'un partage est effectif à la requête suivante, téléchargement compris (les liens déjà délivrés expirent en 5 minutes). Pas d'import circulaire. Chaque lecture d'une fiche privée d'un autre coûte deux petites requêtes (groupes, puis partage), sans importance à cette échelle.

## ADR-028 — Compte de démonstration avec la base en mémoire

- **Contexte :** tant que MongoDB Atlas n'est pas branché, l'API utilise une base en mémoire (ADR-019), vidée à chaque redémarrage : il fallait recréer un compte à chaque lancement pour essayer l'application.
- **Options :** un script `npm run seed` à lancer à la main (inutile : la base en mémoire disparaît avec le processus qui l'a créée) ; **créer le compte au démarrage de l'API** quand elle utilise la base en mémoire ; un compte codé en dur dans l'authentification (refusé : contournerait les règles).
- **Décision :** `server.ts` appelle `ensureDemoAccount()` (`src/dev/demo-account.ts`) seulement si `MONGODB_URI` est absente. Le compte passe par le service d'inscription (mot de passe haché, règles habituelles) et reçoit un profil. Ses identifiants sont publics, dans `README.md` ; les journaux n'affichent que l'e-mail.
- **Conséquences :** on se connecte dès le lancement de `npm run dev`. Le compte n'existe jamais avec une vraie base ni en production (où `MONGODB_URI` est obligatoire). Il ne crée ni amis ni fiches : les autres données restent à créer à la main, et sont perdues au redémarrage.

## ADR-029 — Fil d'activité : écouteurs du bus, règle d'accès appliquée à la lecture

- **Contexte :** ADR-011 prévoit un bus d'événements et un fil d'activité des amis. Il reste à décider ce que le fil montre et comment il reste juste quand les fiches, les amitiés et les groupes changent.
- **Décision :**
  - `core/events.ts` : bus typé (`AppEvents`), écouteurs **attendus** dans l'ordre ; l'erreur d'un écouteur est journalisée et ne fait jamais échouer l'action. Les écouteurs du fil sont abonnés une seule fois par `createApp()`.
  - **Visibilité calculée à la lecture** : le fil ne garde que les activités de mes amis, et une fiche publiée seulement si je peux la voir aujourd'hui (`buildVisibleSheetsFilter`, partages compris) ; une fiche dépubliée, archivée ou dont le partage est arrêté disparaît donc du fil sans rien modifier. Un ajout à un groupe n'est visible que par les membres du groupe, pour ne pas dévoiler la composition des autres groupes.
  - **Tenue à jour à l'écriture** : une seule activité par fiche publiée (une republication remplace la précédente) ; les activités qui deviennent fausses sont supprimées (fiche supprimée, amitié rompue, groupe supprimé). L'index TTL efface le reste après 90 jours.
- **Conséquences :** le fil respecte la règle d'accès sans la dupliquer. Les modules n'importent pas le module d'activité. Le calcul du fil demande quelques requêtes (amis, groupes, fiches visibles) avant la requête paginée, suffisant à l'échelle du projet.

## ADR-030 — Modération : seuil sur les signalements ouverts, rôle donné hors de l'API

- **Contexte :** le sujet impose des états de fiche ; l'état « signalée » doit protéger la plateforme sans qu'un seul utilisateur puisse retirer une fiche, et le rôle de modérateur ne doit jamais pouvoir s'obtenir par l'API.
- **Décision :**
  - Un signalement exige que la fiche soit **visible** et pas à soi ; un seul par personne et par fiche (index unique). Au **3e signalement ouvert**, une fiche publiée passe à « signalée » par une mise à jour atomique (`{ _id, status: 'published' }`), transition « système » de `sheet.state.ts`.
  - Une décision ferme tous les signalements ouverts : republier les rejette (il en faudra 3 nouveaux), archiver les accepte et pose `archivedByModerator` (le propriétaire ne peut plus republier).
  - Le rôle est donné par `npm run make-moderator -- <email>` (`src/scripts/make-moderator.ts`, compilé, donc utilisable aussi sur Render). Avec la base en mémoire, que le script ne peut pas joindre, un **compte modérateur de démonstration** est créé au démarrage, comme le compte étudiant (ADR-028).
  - Côté Angular, `roleGuard('moderator')` protège `/moderation` et l'entrée du menu n'apparaît que pour les modérateurs ; l'API vérifie le rôle de toute façon.
- **Conséquences :** pas de retrait abusif par une seule personne ; la file ne contient que des fiches réellement signalées. Une personne qui a signalé une fiche republiée ne peut pas la signaler une deuxième fois.

## ADR-031 — Identité visuelle aux couleurs de l'Université Côte d'Azur

- **Contexte :** le thème Material par défaut (palette azur, police Roboto) donnait une interface générique. L'utilisateur a demandé une interface propre et fluide, inspirée des couleurs de la MIAGE de l'Université Côte d'Azur. Aucune charte graphique n'est publiée en ligne.
- **Options :** recopier des couleurs à la main dans chaque composant ; un thème Material entièrement fait main ; **des palettes Material 3 générées à partir des couleurs de l'université**, complétées par quelques variables CSS de marque.
- **Décision :**
  - Couleurs relevées sur univ-cotedazur.fr (variables CSS du site) : bleu `#004864` (primaire), orangé `#F9B054` (tertiaire, accents), framboise `#C10045` (réservée), gris chaud `#F1F0EF` (fond).
  - Palettes générées par `ng generate @angular/material:theme-color` dans `client/src/theme/_theme-colors.scss`, utilisées par `mat.theme` dans `styles.scss` ; en clair, le primaire est forcé au bleu exact de l'université (`mat.theme-overrides`).
  - Variables globales `--uca-*` (couleurs de marque) et `--app-*` (fond, rayon, ombres, durée des transitions), utilisées par les composants au lieu de couleurs codées en dur.
  - Polices **Outfit** (titres) et **Inter** (texte), chargées depuis Google Fonts : la police de l'université (« Brother 1816 ») est commerciale.
  - **Mode sombre automatique** (`color-scheme: light dark`, `light-dark()`) : le site suit le réglage du système.
  - Fluidité : transitions de page du navigateur (`withViewTransitions()`), animations courtes (180 ms) et désactivées si le système demande de réduire les animations.
- **Conséquences :** l'identité tient dans deux fichiers (`theme/_theme-colors.scss`, `styles.scss`) ; changer une couleur ne demande pas de toucher aux composants. La barre du haut et les bandeaux (accueil, connexion) gardent le bleu de l'université en mode sombre. Les navigateurs sans View Transitions changent de page sans fondu.

## ADR-032 — Déploiement par Blueprint Render, sur `main`, après l'intégration continue

- **Contexte :** l'étape 8 met en ligne l'API et le site Angular sur Render (ADR-004), avec MongoDB Atlas et Supabase. Il faut des réglages reproductibles, aucun secret dans Git, et éviter de déployer une version qui ne passe pas les tests. Supabase met en pause un projet gratuit après une semaine sans activité.
- **Options :** créer les deux services à la main dans le tableau de bord ; **un Blueprint `render.yaml`** versionné avec le code ; un appel de l'API à travers une réécriture du site statique (même origine, sans CORS), écarté car le réveil de l'API (30 à 60 s) dépasse le délai d'un proxy.
- **Décision :**
  - `render.yaml` décrit l'API (Web Service gratuit, Francfort, près d'Atlas et de Supabase en Europe) et le site (Static Site). Les deux suivent `main` et ne se redéploient que si l'intégration continue a réussi (`autoDeployTrigger: checksPass`).
  - Build de l'API avec `npm ci --include=dev` : `NODE_ENV=production` exclurait TypeScript, nécessaire à la compilation.
  - Secrets : `JWT_SECRET` généré par Render (`generateValue`) ; `MONGODB_URI`, `SUPABASE_URL` et `SUPABASE_SERVICE_ROLE_KEY` en `sync: false`, saisies dans Render.
  - Le site appelle l'API directement (`apiUrl` dans `environment.ts`), autorisée par `CORS_ORIGIN` ; en-têtes de sécurité ajoutés sur le site statique.
  - `keep-alive.yml` appelle `/api/health?deep=1` deux fois par semaine (variable du dépôt `API_URL`), pour que Supabase et Atlas voient une activité.
  - Le Shell de Render n'existe pas avec l'offre gratuite : le rôle de modérateur se donne en lançant `make-moderator` en local avec l'URI de production (ADR-030 le prévoyait aussi sur Render).
- **Conséquences :** recréer l'environnement se fait en un clic, et une version qui échoue aux tests n'est jamais déployée. Les noms `*.onrender.com` étant uniques, un nom déjà pris oblige à corriger `apiUrl` et `CORS_ORIGIN` (procédure dans DEPLOIEMENT.md). Pas encore de `Content-Security-Policy` sur le site.
