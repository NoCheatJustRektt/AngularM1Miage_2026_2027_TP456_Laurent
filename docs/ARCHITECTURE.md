# Architecture de StudyShare

> Ce document décrit l'architecture **cible** du projet, de la racine jusqu'aux fichiers.
> Légende de l'arborescence : ✅ existe · 🔲 prévu (créé à l'étape indiquée dans [ROADMAP.md](ROADMAP.md)).
> Les règles de nommage sont dans [CONVENTIONS.md](CONVENTIONS.md), les raisons des choix dans [DECISIONS.md](DECISIONS.md).

## 1. Vue d'ensemble

```
┌──────────────────────────┐   HTTPS (JSON + jeton JWT)   ┌──────────────────────────┐
│ Render Static Site       │ ───────────────────────────▶ │ Render Web Service       │
│ Application Angular      │            /api/*            │ API Express (Node.js)    │
│ (fichiers compilés)      │ ◀─────────────────────────── │                          │
│ jamais en veille         │                              │ peut se mettre en veille │
└────────────┬─────────────┘                              └──────┬────────────┬──────┘
             │ téléchargement (URL signée, 5 min)                │            │
             ▼                                                   ▼            ▼
┌──────────────────────────┐                     ┌──────────────────┐  ┌─────────────────────┐
│ Supabase Storage         │ ◀───── envoi ────── │ (le serveur parle│  │ MongoDB Atlas       │
│ bucket privé             │    (clé serveur)    │  seul à Supabase)│  │ données (M0 gratuit)│
└──────────────────────────┘                     └──────────────────┘  └─────────────────────┘
```

**Principes :**

- **Découpage par fonctionnalité, des deux côtés** : le dossier `sheets/` du serveur correspond au dossier `sheets/` d'Angular.
- **TypeScript partout**, avec des types communs dans `shared/`.
- **Le serveur est le seul à accéder à Supabase.** Le navigateur ne reçoit que des URLs de téléchargement signées et temporaires.
- **La règle d'accès est centralisée** dans `sheet.policy.ts`.
- **Le stockage est caché derrière une interface** (`StorageService`) : Supabase en production, mémoire dans les tests.

## 2. Arborescence complète

```
AngularM1Miage_2026_2027_TP456_Laurent/        racine du dépôt (projet StudyShare)
│
├── .claude/                                    ✅ configuration de Claude Code pour ce projet
│   ├── launch.json                             ✅ aperçu de l'application dans Claude Code (http://localhost:4200)
│   ├── settings.json                           ✅ déclare les hooks (journalisation des prompts, garde git)
│   └── hooks/
│       ├── guard-git.mjs                       ✅ fait respecter le workflow de branches (voir CONVENTIONS.md)
│       ├── log-prompt.mjs                      ✅ écrit chaque prompt horodaté dans docs/RAPPORT_IA.md
│       └── prompt-log.config.json              ✅ { "enabled": false } — activé au début du développement
│
├── .github/                                    ✅
│   └── workflows/
│       ├── ci.yml                              ✅ lint + tests + build à chaque push
│       └── keep-alive.yml                      ✅ étape 8 — appel de /api/health?deep=1 le lundi et le jeudi (variable du dépôt API_URL)
│
├── docs/                                       ✅ documentation du projet
│   ├── PRESENTATION.md                         ✅ ce qu'est StudyShare
│   ├── FONCTIONNALITES.md                      ✅ fonctionnement de chaque page
│   ├── ARCHITECTURE.md                         ✅ ce document
│   ├── MODELE_DONNEES.md                       ✅ collections, cycle de vie, règle d'accès
│   ├── APIs.md                                 ✅ routes de l'API
│   ├── CONVENTIONS.md                          ✅ règles de code
│   ├── SECURITE.md                             ✅ mesures de sécurité
│   ├── DECISIONS.md                            ✅ journal des choix techniques
│   ├── TESTS.md                                ✅ stratégie et résultats des tests
│   ├── DEPLOIEMENT.md                          ✅ guide de déploiement
│   ├── ROADMAP.md                              ✅ étapes et avancement
│   └── RAPPORT_IA.md                           ✅ journal des prompts
│
├── shared/                                     ✅ types et constantes communs (paquet @studyshare/shared)
│   ├── package.json                            ✅ paquet ESM ; « main » pointe vers dist/ (compilé avant le serveur et le client)
│   ├── tsconfig.json                           ✅
│   ├── dist/                                   (généré par npm run build:shared, ignoré par git)
│   └── src/
│       ├── index.ts                            ✅ réexporte tout le paquet
│       ├── constants/
│       │   ├── files.constants.ts              ✅ types MIME acceptés, tailles maximales, nombre de fichiers, quota
│       │   ├── sheet.constants.ts              ✅ SHEET_STATUSES, SUBJECTS, LEVELS, limites (titre, mots-clés), REPORT_THRESHOLD, DOWNLOAD_LINK_TTL_SECONDS, SHEET_SORTS, FILE_TYPE_FILTERS, SEARCH_QUERY_MAX_LENGTH, RECENT_SHEETS_DEFAULT_LIMIT
│       │   ├── user.constants.ts               ✅ USER_ROLES, règles du nom d'utilisateur et du mot de passe, longueurs du profil
│       │   ├── friendship.constants.ts         ✅ FRIENDSHIP_STATUSES, actions et sens des invitations, USER_RELATIONS, limites de la recherche d'utilisateurs
│       │   ├── group.constants.ts              ✅ longueurs du nom et de la description, GROUP_MAX_MEMBERS (50), SHARE_TARGET_TYPES
│       │   └── pagination.constants.ts         ✅ DEFAULT_PAGE_SIZE, MAX_PAGE_SIZE
│       └── types/
│           ├── api.types.ts                    ✅ ApiError, ApiErrorDetail, Paginated<T>
│           ├── health.types.ts                 ✅ HealthResponse, DeepHealthResponse
│           ├── user.types.ts                   ✅ User, PublicUser, AuthResponse, RegisterRequest, LoginRequest, UpdateProfileRequest
│           ├── sheet.types.ts                  ✅ Sheet, SheetFile, SheetSummary, SheetMetadata, MySheetsResponse, QuotaResponse, DownloadLinkResponse, SheetSearchQuery
│           ├── friendship.types.ts             ✅ UserSearchResult, UserProfile, FriendRequest, FriendRequestResponse, corps des requêtes
│           ├── group.types.ts                  ✅ Group, GroupRef, Share, SharedSheet, corps des requêtes (groupes et partages)
│           ├── report.types.ts                 ✅ CreateReportRequest/Response, SheetReport, ModerationSheet, ModerationDecisionRequest (motifs, états et décisions dans constants/report.constants.ts)
│           └── activity.types.ts               ✅ Activity (avec ACTIVITY_TYPES et ACTIVITY_RETENTION_DAYS dans constants/activity.constants.ts)
│
├── server/                                     ✅ API Express (paquet @studyshare/server)
│   ├── package.json                            ✅ scripts dev (tsx watch), build (tsc), start, test, test:coverage, make-moderator
│   ├── tsconfig.json                           ✅ hérite de tsconfig.base.json (ESM, NodeNext)
│   ├── tsconfig.build.json                     ✅ compilation de production, sans les tests
│   ├── vitest.config.ts                        ✅ variables de test, base en mémoire, couverture
│   ├── .env.example                            ✅ modèle des variables d'environnement (sans secret)
│   └── src/
│       ├── app.ts                              ✅ crée l'application Express (helmet, CORS, JSON, routes) sans la démarrer
│       ├── app.spec.ts                         ✅
│       ├── server.ts                           ✅ connexion MongoDB (en mémoire si MONGODB_URI absente en dev, avec le compte de démonstration) puis démarrage
│       ├── scripts/
│       │   └── make-moderator.ts               ✅ donne le rôle modérateur à un compte (vraie base : MONGODB_URI) ; compilé, donc utilisable sur Render
│       ├── dev/                                ✅ outils de développement, jamais utilisés avec une vraie base
│       │   ├── demo-account.ts                 ✅ comptes de démonstration, étudiant et modérateur (créés seulement avec la base en mémoire)
│       │   └── demo-account.spec.ts            ✅
│       ├── config/
│       │   ├── env.ts                          ✅ charge server/.env, valide avec Zod ; seul fichier qui lit process.env
│       │   └── env.spec.ts                     ✅
│       ├── core/
│       │   ├── db.ts                           ✅ connexion, déconnexion, test de santé Mongoose ; sanitizeFilter activé
│       │   ├── errors.ts                       ✅ classe AppError(status, code, message, details), isDuplicateKeyError()
│       │   ├── events.ts                       ✅ bus d'événements interne typé : on(), emit() (écouteurs attendus, échecs journalisés) (+ spec)
│       │   ├── logger.ts                       ✅ journalisation (muette pendant les tests, sans données sensibles)
│       │   └── middlewares/
│       │       ├── auth.middleware.ts          ✅ requireAuth (jeton + utilisateur relu en base), requireRole(), getAuthenticatedUser()
│       │       ├── auth.middleware.spec.ts     ✅
│       │       ├── validate.middleware.ts      ✅ validate({ params, query, body }) avec Zod (messages en français) ; validated()
│       │       ├── validate.middleware.spec.ts ✅
│       │       ├── upload.middleware.ts        ✅ uploadFiles() : Multer en mémoire, limites, contenu réel (file-type), noms nettoyés ; getUploadedFiles()
│       │       ├── upload.middleware.spec.ts   ✅
│       │       ├── rate-limit.middleware.ts    ✅ createRateLimit() : nombre de requêtes par IP, 429 au-delà
│       │       ├── not-found.middleware.ts     ✅ 404 ROUTE_NOT_FOUND
│       │       ├── error-handler.middleware.ts ✅ transforme toute erreur en JSON { error: { code, message, details } }
│       │       └── error-handler.middleware.spec.ts ✅ (couvre aussi not-found)
│       ├── storage/
│       │   ├── storage.ts                      ✅ interface StorageService (upload, getDownloadUrl, delete, isHealthy)
│       │   ├── supabase.storage.ts             ✅ implémentation Supabase (@supabase/supabase-js) : bucket privé, liens signés
│       │   ├── supabase.storage.spec.ts        ✅ (client Supabase simulé)
│       │   ├── memory.storage.ts               ✅ implémentation en mémoire (tests, développement), liens signés HMAC
│       │   ├── memory.storage.spec.ts          ✅
│       │   ├── memory-download.routes.ts       ✅ GET /api/storage/memory/:key : sert les liens signés (monté seulement en mémoire)
│       │   └── index.ts                        ✅ getStorage() : choisit l'implémentation selon STORAGE_DRIVER
│       ├── modules/
│       │   ├── health/                         ✅ étape 0
│       │   │   ├── health.routes.ts
│       │   │   ├── health.controller.ts
│       │   │   ├── health.service.ts           état simple et vérification de MongoDB et du stockage
│       │   │   ├── health.schemas.ts           paramètre deep
│       │   │   └── health.routes.spec.ts
│       │   ├── auth/                           ✅ étape 1
│       │   │   ├── auth.routes.ts              createAuthRouter() : un compteur de tentatives par application
│       │   │   ├── auth.controller.ts
│       │   │   ├── auth.service.ts             inscription, connexion (bcrypt), création et vérification du JWT
│       │   │   ├── auth.schemas.ts             registerSchema, loginSchema
│       │   │   ├── auth.service.spec.ts
│       │   │   └── auth.routes.spec.ts
│       │   ├── users/                          ✅ étape 1 (profil), étape 2 (quota), étape 4 (recherche, profils)
│       │   │   ├── user.model.ts               schéma, index uniques, passwordHash masqué par défaut
│       │   │   ├── user.routes.ts
│       │   │   ├── user.controller.ts
│       │   │   ├── user.service.ts             findUserById, findUsersByIds, updateProfile, quota (utilisé par les autres modules)
│       │   │   ├── user-directory.service.ts   ✅ searchUsers, getUserProfile (dépend des amis et des fiches : fichier séparé pour éviter un import circulaire)
│       │   │   ├── user.schemas.ts             updateProfileSchema (strict), recherche, paramètres, fiches d'un utilisateur
│       │   │   ├── user.mapper.ts              document Mongoose → User / PublicUser (sans passwordHash)
│       │   │   ├── user.mapper.spec.ts
│       │   │   └── user.routes.spec.ts         ✅ profil, quota, recherche d'utilisateurs, profil et fiches d'un autre
│       │   ├── sheets/                         ✅ étapes 2 et 3
│       │   │   ├── sheet.model.ts              ✅ schéma, sous-document SheetFile, index (dont recherche plein texte)
│       │   │   ├── sheet.routes.ts             ✅ requireAuth pour tout le routeur, chemins fixes (/mine, /recent, /search) avant /:sheetId
│       │   │   ├── sheet.controller.ts         ✅
│       │   │   ├── sheet.service.ts            ✅ création (quota, stockage, nettoyage), « mes fiches », modification, état, fichiers, suppression, lien de téléchargement
│       │   │   ├── sheet-search.service.ts     ✅ fiches récentes, recherche plein texte, fiches d'un utilisateur, « partagées avec moi », fiches d'un groupe
│       │   │   ├── sheet.policy.ts             ✅ canViewSheet, canEditSheet, isSheetOwner, isSheetLocked, buildVisibleSheetsFilter
│       │   │   ├── sheet.state.ts              ✅ table des transitions, canTransition, assertTransition
│       │   │   ├── sheet.schemas.ts            ✅ création (multipart), modification, état, « mes fiches », fiches récentes, recherche, paramètres
│       │   │   ├── sheet.mapper.ts             ✅ toSheet, toSheetSummary, toSheetFile (sans storageKey)
│       │   │   ├── sheet.policy.spec.ts        ✅
│       │   │   ├── sheet.state.spec.ts         ✅
│       │   │   ├── sheet.service.spec.ts       ✅ aucun fichier orphelin
│       │   │   ├── sheet-search.service.spec.ts ✅ règle d'accès des listes, mots-clés, filtres, tri, pagination
│       │   │   └── sheet.routes.spec.ts        ✅
│       │   ├── friends/                        ✅ étape 4
│       │   │   ├── friendship.model.ts         ✅ schéma, pairKey unique, toPairKey()
│       │   │   ├── friend.routes.ts            ✅ requireAuth ; /requests avant /:userId
│       │   │   ├── friend.controller.ts        ✅
│       │   │   ├── friend.service.ts           ✅ invitations (acceptation croisée), réponses, annulation, liste, retrait, getRelations
│       │   │   ├── friend.schemas.ts           ✅
│       │   │   ├── friend.service.spec.ts      ✅ pairKey, invitations simultanées, liens
│       │   │   └── friend.routes.spec.ts       ✅
│       │   ├── groups/                         ✅ étape 5
│       │   │   ├── group.model.ts              ✅ nom, description, créateur, membres (index members)
│       │   │   ├── group.routes.ts             ✅ requireAuth
│       │   │   ├── group.controller.ts         ✅
│       │   │   ├── group.service.ts            ✅ mes groupes, CRUD (créateur), membres (amis, 50 au plus), départ, fiches du groupe
│       │   │   ├── group.schemas.ts            ✅
│       │   │   └── group.routes.spec.ts        ✅
│       │   ├── shares/                         ✅ étape 5
│       │   │   ├── share.model.ts              ✅ index unique partiel (un seul partage actif identique), index d'accès
│       │   │   ├── share-access.ts             ✅ hasActiveShare, findSharedSheetIds, listSharedSheetRefs (agrégation), cascades ; n'importe aucun service
│       │   │   ├── share.routes.ts             ✅ routes imbriquées /api/sheets/:sheetId/shares (mergeParams)
│       │   │   ├── share.controller.ts         ✅
│       │   │   ├── share.service.ts            ✅ lister, partager (ami ou groupe dont je suis membre), arrêter un partage (propriétaire)
│       │   │   ├── share.schemas.ts            ✅
│       │   │   └── share.routes.spec.ts        ✅ règle d'accès avec partages, arrêt effectif, cascades
│       │   ├── activity/                       ✅ étape 6
│       │   │   ├── activity.model.ts           ✅ index TTL (90 jours), index { actor, createdAt }
│       │   │   ├── activity.listeners.ts       ✅ écoute le bus (abonné par createApp) : enregistre et retire les activités
│       │   │   ├── activity.routes.ts          ✅ GET /api/activity/feed
│       │   │   ├── activity.controller.ts      ✅
│       │   │   ├── activity.service.ts         ✅ fil : activités de mes amis, filtrées par la règle d'accès
│       │   │   └── activity.routes.spec.ts     ✅ événements émis par les vraies routes, règles du fil
│       │   └── moderation/                     ✅ étape 7
│       │       ├── report.model.ts             ✅ un signalement par personne et par fiche (index unique)
│       │       ├── moderation.routes.ts        ✅ /api/moderation/* (requireRole('moderator')) et routes imbriquées /api/sheets/:sheetId/reports
│       │       ├── moderation.controller.ts    ✅
│       │       ├── moderation.service.ts       ✅ signaler, seuil (3 signalements ouverts), file, décisions
│       │       ├── moderation.listeners.ts     ✅ supprime les signalements d'une fiche supprimée
│       │       ├── moderation.schemas.ts       ✅
│       │       └── moderation.routes.spec.ts   ✅
│       └── tests/
│           ├── global-setup.ts                 ✅ démarre une seule base MongoDB en mémoire pour toute la suite
│           ├── setup.ts                        ✅ une base par fichier de test, vidée entre deux tests
│           ├── factories.ts                    ✅ createUser() (utilisateur + mot de passe + jeton), authHeader(), createSheet() (état, visibilité, type de fichier, date, téléchargements…) ; amitiés… aux étapes suivantes
│           └── fixtures.ts                     ✅ petits fichiers de test construits en mémoire (PDF, PNG, JPG, faux PDF)
│
├── client/                                     ✅ application Angular 22 (paquet @studyshare/client)
│   ├── package.json                            ✅ scripts start, build, test, test:coverage
│   ├── angular.json                            ✅ proxy en dev, `@studyshare/shared` exclu du pré-assemblage (ADR-018), remplacement d'environnement, schémas OnPush
│   ├── tsconfig.json                           ✅ configuration TypeScript générée par Angular (stricte)
│   ├── tsconfig.app.json                       ✅
│   ├── tsconfig.spec.json                      ✅
│   ├── proxy.conf.json                         ✅ en développement : /api → http://localhost:3000
│   ├── public/
│   │   └── favicon.ico                         ✅
│   └── src/
│       ├── index.html                          ✅ langue fr, polices Inter, Outfit et Material Icons
│       ├── main.ts                             ✅
│       ├── styles.scss                         ✅ thème Material 3 aux couleurs de l'université (ADR-031), variables --uca-* et --app-*, styles globaux
│       ├── theme/
│       │   └── _theme-colors.scss              ✅ palettes Material générées (bleu #004864, orangé #F9B054)
│       ├── environments/
│       │   ├── environment.ts                  ✅ production : apiUrl = adresse de l'API sur Render (à confirmer étape 8)
│       │   └── environment.development.ts      ✅ développement : apiUrl = /api (proxy)
│       ├── testing/
│       │   └── fixtures.ts                     ✅ données communes aux tests (utilisateur, jeton, fiches, faux fichiers)
│       └── app/
│           ├── app.component.ts                ✅ composant racine : bandeau de réveil + <router-outlet>
│           ├── app.component.spec.ts           ✅
│           ├── app.config.ts                   ✅ providers : routeur (liaison des entrées, transitions de page), HttpClient avec authInterceptor et errorInterceptor
│           ├── app.routes.ts                   ✅ /login et /register hors structure ; le reste dans le shell, protégé par authGuard
│           ├── app.routes.spec.ts              ✅ redirections d'un visiteur (dont /search avec ses paramètres)
│           ├── core/                           services uniques pour toute l'application
│           │   ├── health/                     ✅
│           │   │   ├── health.api.ts           appel GET /api/health
│           │   │   └── health.api.spec.ts
│           │   ├── auth/                       ✅ étape 1
│           │   │   ├── auth.api.ts             appels /api/auth/*
│           │   │   ├── auth.store.ts           utilisateur connecté (signals), connexion, inscription, restauration de session
│           │   │   ├── auth.interceptor.ts     ajoute « Authorization: Bearer » aux requêtes vers l'API uniquement
│           │   │   ├── auth.guard.ts           attend la restauration de session ; sinon /login?returnUrl=…
│           │   │   ├── guest.guard.ts          redirige vers / si déjà connecté (pages login, register)
│           │   │   ├── role.guard.ts           ✅ roleGuard('moderator') : les autres repartent vers l'accueil
│           │   │   ├── token.storage.ts        lecture et écriture du jeton dans localStorage (sans planter)
│           │   │   └── *.spec.ts               un test par fichier ci-dessus
│           │   ├── http/                       ✅ étape 1
│           │   │   ├── error.interceptor.ts    serveur injoignable, erreur 5xx, session expirée (401 → déconnexion)
│           │   │   └── error.interceptor.spec.ts
│           │   ├── notifications/              ✅ étape 1
│           │   │   ├── notification.service.ts messages temporaires (MatSnackBar)
│           │   │   └── notification.service.spec.ts
│           │   └── layout/
│           │       ├── shell/                  ✅ barre du haut (recherche rapide, nouvelle fiche, menu du compte) + menu latéral en sections (replié sur téléphone, entrée active sur ses sous-pages) + <router-outlet>
│           │       │   ├── shell.component.ts | .html | .scss | .spec.ts
│           │       ├── account-card/           ✅ carte du compte en bas du menu latéral (initiale, nom, formation ou rôle, lien vers le profil)
│           │       │   ├── account-card.component.ts | .html | .scss | .spec.ts
│           │       └── server-wakeup/          ✅ étape 1 — bandeau « Réveil du serveur… » si l'API met plus de 2 s à répondre
│           │           ├── server-wakeup.component.ts | .html | .scss | .spec.ts
│           ├── shared/                         réutilisable, sans logique métier
│           │   ├── ui/                         ✅ étape 2
│           │   │   ├── sheet-card/             ✅ carte d'une fiche (actions projetées dans la carte)
│           │   │   ├── status-badge/           ✅ pastille d'état
│           │   │   ├── visibility-icon/        ✅ cadenas / globe
│           │   │   ├── file-dropzone/          ✅ glisser-déposer, vérification type/taille/nombre, progression
│           │   │   ├── relation-button/        ✅ Inviter / Accepter l'invitation / Invitation envoyée / Ami
│           │   │   ├── confirm-dialog/         ✅ fenêtre de confirmation + openConfirmDialog()
│           │   │   └── empty-state/            ✅ message quand une liste est vide
│           │   │       (chaque dossier : <nom>.component.ts (+ .html | .scss) | .spec.ts)
│           │   ├── pipes/                      ✅ étape 2
│           │   │   ├── file-size.pipe.ts       ✅ 1572864 → « 1,5 Mo »
│           │   │   ├── label.pipes.ts          ✅ subjectLabel, levelLabel, statusLabel
│           │   │   └── *.spec.ts
│           │   └── utils/                      ✅ étapes 1 et 2
│           │       ├── form-errors.ts          messages d'erreur des formulaires en français, validateurs communs
│           │       ├── api-errors.ts           lecture de { error: { code, message } } renvoyé par l'API
│           │       ├── labels.ts               libellés français (niveaux, matières, états, visibilité, tris, types de fichier) ; describeStudies() → « MIAGE · Master 1 »
│           │       ├── download.ts             triggerDownload(url) : ouvre un lien signé de téléchargement
│           │       └── *.spec.ts
│           └── features/                       une fonctionnalité = un dossier, chargé à la demande
│               ├── auth/                       ✅ étape 1
│               │   ├── auth.routes.ts          /login et /register (guestGuard), intégrées à app.routes.ts
│               │   └── pages/
│               │       ├── auth-page.scss      mise en page commune (carte centrée)
│               │       ├── login/              login.page.ts | .html | .spec.ts
│               │       └── register/           register.page.ts | .html | .spec.ts
│               ├── home/                       ✅ salutation, « Récemment ajoutées », « Partagées avec moi », « Activité de mes amis », état du serveur
│               │   ├── home.routes.ts
│               │   ├── data/home.api.ts        ✅ GET /api/sheets/recent, GET /api/sheets/shared-with-me (+ spec)
│               │   └── pages/home/             home.page.ts | .html | .scss | .spec.ts
│               ├── sheets/                     ✅ étapes 2 et 5
│               │   ├── sheets.routes.ts        ✅ MY_SHEETS_ROUTES (/my-sheets), SHEETS_ROUTES (/sheets/new, /sheets/:id, /sheets/:id/edit)
│               │   ├── data/
│               │   │   ├── sheets.api.ts       ✅ appels HTTP /api/sheets/* et /api/users/me/quota (envoi avec progression)
│               │   │   ├── sheets.store.ts     ✅ « mes fiches », quota, fiche ouverte (signals)
│               │   │   ├── shares.api.ts       ✅ /api/sheets/:id/shares, mes amis et mes groupes (destinataires)
│               │   │   ├── shares.store.ts     ✅ partages de la fiche et destinataires possibles (fourni par la fenêtre)
│               │   │   └── *.spec.ts
│               │   ├── pages/
│               │   │   ├── my-sheets/          ✅ my-sheets.page.* (onglets par état, quota, pagination)
│               │   │   ├── sheet-detail/       ✅ sheet-detail.page.* (fichiers, téléchargement, actions du propriétaire dont « Partager »)
│               │   │   └── sheet-form/         ✅ sheet-form.page.* (création et modification)
│               │   └── components/
│               │       ├── status-actions/     ✅ boutons publier / archiver / restaurer / supprimer selon l'état
│               │       ├── share-dialog/       ✅ fenêtre de partage : qui a accès (✕ pour arrêter), ajout d'un ami ou d'un groupe
│               │       └── report-dialog/      ✅ fenêtre de signalement (motif, commentaire)
│               ├── search/                     ✅ étape 3
│               │   ├── search.routes.ts        /search
│               │   ├── data/
│               │   │   ├── search-params.ts    lecture et écriture de la recherche dans l'adresse (?q=…&subject=…&page=…)
│               │   │   ├── search.api.ts       GET /api/sheets/search
│               │   │   ├── search.store.ts     résultats (signals) ; fourni par la page ; une recherche annule la précédente
│               │   │   └── *.spec.ts
│               │   ├── pages/search/           search.page.* (l'adresse est la seule source de la recherche)
│               │   └── components/search-filters/ matière, niveau, type de fichier, tri
│               ├── friends/                    ✅ étape 4
│               │   ├── friends.routes.ts       /friends
│               │   ├── data/                   friends.api.ts (amis + recherche d'utilisateurs), friends.store.ts (fourni par la page) (+ specs)
│               │   ├── pages/friends/          friends.page.* (recherche, onglets Mes amis / reçues / envoyées)
│               │   └── components/
│               │       └── user-search/        champ avec attente de 300 ms, résultats et bouton d'invitation
│               ├── groups/                     ✅ étape 5
│               │   ├── groups.routes.ts        /groups, /groups/:groupId
│               │   ├── data/                   groups.api.ts, groups.store.ts (fourni par la page) (+ specs)
│               │   ├── pages/
│               │   │   ├── groups-list/        ✅ groups-list.page.* (mes groupes, création)
│               │   │   └── group-detail/       ✅ group-detail.page.* (membres, fiches partagées, actions du créateur, départ)
│               │   └── components/
│               │       ├── group-form-dialog/  ✅ création et modification (nom, description)
│               │       └── member-picker/      ✅ ajout d'un ami qui n'est pas encore membre
│               ├── activity/                   ✅ étape 6
│               │   ├── data/                   activity.api.ts, activity.store.ts (pages mises bout à bout ; fourni par le composant) (+ spec)
│               │   └── components/activity-feed/   ✅ fil sur la page d'accueil, « Voir plus »
│               ├── moderation/                 ✅ étape 7
│               │   ├── moderation.routes.ts    /moderation (roleGuard('moderator'))
│               │   ├── data/                   moderation.api.ts, moderation.store.ts (fourni par la page) (+ spec)
│               │   └── pages/moderation-queue/ ✅ moderation-queue.page.* (fiches signalées, motifs, Republier / Archiver)
│               └── profile/                    ✅ étape 1 (mon profil) ; étape 4 (profil des autres)
│                   ├── profile.routes.ts       PROFILE_ROUTES (/profile), USER_ROUTES (/users/:userId)
│                   ├── data/users.api.ts       ✅ PATCH /users/me, profil et fiches d'un utilisateur, invitation depuis un profil (+ spec)
│                   └── pages/
│                       ├── my-profile/         ✅ my-profile.page.*
│                       └── user-profile/       ✅ user-profile.page.* (informations, lien, fiches paginées)
│
├── .editorconfig                               ✅ indentation, fins de ligne
├── .gitattributes                              ✅ fins de ligne LF dans le dépôt, quel que soit le système
├── .gitignore                                  ✅ node_modules, dist, .angular, coverage, .env
├── .prettierrc                                 ✅ règles de mise en forme
├── .prettierignore                             ✅ fichiers non formatés (dont la documentation Markdown)
├── eslint.config.mjs                           ✅ ESLint commun : TypeScript, Angular, ordre des imports, Prettier
├── tsconfig.base.json                          ✅ options TypeScript communes à shared et server (strict, NodeNext)
├── package.json                                ✅ workspaces shared, server, client ; scripts globaux
├── package-lock.json                           ✅ versions exactes des dépendances
├── render.yaml                                 ✅ étape 8 — Blueprint Render : API (Web Service) et site Angular (Static Site)
├── CLAUDE.md                                   ✅ règles de l'assistant IA
├── README.md                                   ✅ présentation et installation
└── REPORT.md                                   ✅ rapport du projet (exigé par le sujet)
```

## 3. Back-end : organisation d'un module

Chaque module de `server/src/modules/` suit le même découpage :

| Fichier | Rôle | A le droit de… | N'a pas le droit de… |
|---|---|---|---|
| `*.routes.ts` | Déclare les routes et leurs middlewares | Enchaîner `requireAuth`, `validate`, `upload`, le controller | Contenir de la logique |
| `*.controller.ts` | Lit la requête, appelle le service, envoie la réponse | Utiliser `req` et `res` | Accéder à la base, contenir des règles métier |
| `*.service.ts` | Logique métier | Utiliser les modèles, `policy`, `state`, `storage`, `events` ; lever des `AppError` | Utiliser `req` ou `res` |
| `*.policy.ts` | Règles d'accès (fonctions pures) | — | Faire des appels à la base (les données lui sont fournies) |
| `*.state.ts` | Transitions d'état (fonctions pures) | — | Faire des appels à la base |
| `*.schemas.ts` | Validation des entrées (Zod) | — | — |
| `*.model.ts` | Schéma Mongoose et index | — | Contenir des règles métier |
| `*.mapper.ts` | Transforme un document en objet renvoyé par l'API | — | Renvoyer un champ sensible |

### Parcours d'une requête

```
Requête HTTP
  → app.ts : helmet, cors, express.json
  → *.routes.ts : [rate-limit] → requireAuth → validate(schema) → [upload]
  → *.controller.ts
  → *.service.ts ──→ *.policy.ts / *.state.ts (règles)
                 ──→ *.model.ts (MongoDB)
                 ──→ storage (Supabase)
                 ──→ events.emit('sheet.published', …) ──→ activity.listeners.ts (attendus avant la réponse)
  ← réponse JSON (via *.mapper.ts)

Toute erreur levée ──→ error-handler.middleware.ts ──→ { "error": { "code", "message" } }
```

### Authentification d'une requête

1. Le client envoie `Authorization: Bearer <jeton>`.
2. `requireAuth` vérifie la signature et l'expiration du jeton (`auth.service.ts`, `verifyToken`), puis **relit l'utilisateur en base** : un compte supprimé perd l'accès immédiatement.
3. L'utilisateur est placé dans `req.user` ; le controller le lit avec `getAuthenticatedUser(req)`.
4. `requireRole('moderator')` se place après `requireAuth` (routes `/api/moderation/*`).

Le bus d'événements est **synchrone du point de vue de la requête** : les écouteurs sont attendus (`await`) avant d'envoyer la réponse, pour que l'activité soit enregistrée même si le serveur se met en veille juste après.

### Envoi d'un fichier

1. `upload.middleware.ts` reçoit le formulaire multipart et garde les fichiers **en mémoire** (20 Mo maximum chacun, 5 au plus). Il nettoie leur nom d'origine.
2. Il vérifie le **contenu réel** de chaque fichier (bibliothèque `file-type`) et refuse tout ce qui n'est pas PDF, PNG ou JPG (415).
3. `sheet.service.ts` **réserve le quota** de façon atomique (`reserveStorage` : la mise à jour ne passe que si `storageUsed + taille ≤ storageQuota`, sinon 403 `QUOTA_EXCEEDED`).
4. Il génère un chemin `users/{userId}/{uuid}.{ext}` et envoie chaque fichier à `storage.upload`.
5. Il enregistre la fiche dans MongoDB.
6. **Si l'envoi ou l'enregistrement échoue**, il supprime du stockage les fichiers déjà envoyés et libère le quota réservé : aucun fichier orphelin.

### Téléchargement d'un fichier

1. `GET /api/sheets/:sheetId/files/:fileId/download` → `sheet.service.ts` vérifie `canViewSheet` (404 sinon).
2. Si l'utilisateur n'est pas le propriétaire, il incrémente `downloadsCount`.
3. Il demande à `storage.getDownloadUrl` une URL signée valable **5 minutes**, qui porte le nom d'origine.
4. L'API répond **`200 { url, expiresAt }`** et le client ouvre l'URL (`triggerDownload`). Une redirection `302` est écartée : le navigateur n'enverrait pas le jeton en suivant un simple lien (ADR-022). Le fichier ne transite pas par Render.
5. En développement et en test (`STORAGE_DRIVER=memory`), l'URL signée pointe vers `/api/storage/memory/:key`, une route qui vérifie la signature HMAC et l'expiration (ADR-023).

## 4. Front-end : organisation

| Dossier | Contenu | Règle |
|---|---|---|
| `core/` | Services uniques : authentification, gestion des erreurs, structure de page | Importé une seule fois, par `app.config.ts` et `app.component.ts` |
| `shared/` | Composants, pipes et utilitaires réutilisables | Aucun appel HTTP, aucune logique métier |
| `features/<nom>/` | Une fonctionnalité complète, chargée à la demande | Ne dépend pas d'une autre fonctionnalité (sauf `activity` utilisé par `home`) |
| `features/<nom>/data/` | `*.api.ts` (appels HTTP) et `*.store.ts` (état avec signals) | Les pages passent par le store, pas directement par l'API |
| `features/<nom>/pages/` | Composants associés à une route | Récupèrent les données et réagissent aux actions |
| `features/<nom>/components/` | Composants propres à la fonctionnalité | Reçoivent des données (`input()`) et émettent des événements (`output()`) |

**Choix Angular :** composants *standalone*, *signals*, `inject()`, contrôle de flux `@if` / `@for`, détection de changement `OnPush`, formulaires réactifs typés, Angular Material.

**Routes et session :**

```
/login, /register        → pages plein écran (guestGuard : un utilisateur connecté repart vers /)
/  (ShellComponent)      → authGuard → barre du haut + menu + page demandée
   ├── ''                → accueil
   ├── search            → recherche
   ├── my-sheets         → mes fiches
   ├── sheets/…          → créer, voir, modifier une fiche
   ├── friends           → amis
   ├── groups, groups/:groupId → groupes
   ├── users/:userId     → profil d'un autre utilisateur
   ├── moderation        → file de modération (roleGuard : modérateurs)
   └── profile           → mon profil
**                       → /
```

- Au chargement, rien ne bloque l'affichage : `authGuard` et `guestGuard` attendent `AuthStore.restoreSession()`, qui relit l'utilisateur avec `GET /api/auth/me` si un jeton est enregistré. Pendant ce temps, le bandeau « Réveil du serveur… » peut s'afficher.
- La structure (`ShellComponent`) et chaque page sont chargées à la demande : la page de connexion reste légère.
- Les chemins `/login` et `/register` sont déclarés directement dans `app.routes.ts` : une route vide (`path: ''`) chargée à la demande à côté d'une autre route vide capturerait l'adresse `/` sans rien afficher.

**Communication avec l'API :**
- en développement, `proxy.conf.json` redirige `/api` vers `localhost:3000` ;
- en production, `environment.apiUrl` pointe vers l'API Render (CORS autorisé seulement pour l'adresse du front) ;
- `auth.interceptor.ts` ajoute le jeton **seulement** aux requêtes vers `apiUrl` ;
- `error.interceptor.ts` gère les erreurs communes (serveur injoignable, 5xx, session expirée) ; les erreurs métier sont affichées par les pages ;
- un envoi de fichier utilise `reportProgress` pour afficher la barre de progression.

## 5. Environnements

| | Tests | Développement | Production |
|---|---|---|---|
| Base de données | MongoDB en mémoire (`mongodb-memory-server`), une base par fichier de test | MongoDB Atlas (base `studyshare-dev`), MongoDB local, ou **en mémoire si `MONGODB_URI` est absente** (données perdues à l'arrêt) | MongoDB Atlas (base `studyshare`) |
| Stockage | `memory` | `memory` ou bucket Supabase de développement | Bucket Supabase privé `studyshare-files` |
| Front → API | — | Proxy `/api` → `localhost:3000` | Adresse Render + CORS |
| Variables | Fixées par `tests/setup.ts` | `server/.env` | Tableau de bord Render |

## 6. Déploiement

| Élément | Service Render | Détail |
|---|---|---|
| Angular (`studyshare`) | **Static Site** | Commande : `npm ci && npm run build -w shared && npm run build -w client` ; dossier publié : `client/dist/client/browser` ; réécriture `/*` → `/index.html` ; en-têtes de sécurité |
| Express (`studyshare-api`) | **Web Service** (offre gratuite, Francfort) | Commande : `npm ci --include=dev && npm run build -w shared && npm run build -w server` ; démarrage : `npm run start -w server` ; vérification de santé : `/api/health` |

Les deux services suivent la branche `main` et ne se redéploient que si l'intégration continue a réussi (`autoDeployTrigger: checksPass`). Ils sont décrits dans `render.yaml` (ADR-032). Guide complet : [DEPLOIEMENT.md](DEPLOIEMENT.md).
