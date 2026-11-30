# Feuille de route

> Découpage du travail en étapes, conformément au sujet (« divisez l'implémentation en plusieurs tâches, puis commencez par réaliser la première »).
> État : 🔲 à faire · 🔄 en cours · ✅ terminé
>
> **Chaque étape** se termine par : tests unitaires écrits et au vert, documentation à jour, résultats dans [TESTS.md](TESTS.md), section ajoutée à [REPORT.md](../REPORT.md).

## Vue d'ensemble

| # | Étape | Contenu principal | État |
|---|---|---|---|
| — | **Conception** | Sujet, fonctionnalités, architecture, choix techniques, documentation | ✅ |
| 0 | **Mise en place** | Workspaces, serveur, Angular, outillage, `/api/health` | ✅ |
| 1 | **Authentification** | Inscription, connexion, JWT, profil, guards | ✅ |
| 2 | **Fiches et fichiers** | Créer, modifier, supprimer, envoyer, télécharger, états | ✅ |
| 3 | **Découverte** | Fiches récentes, recherche, filtres, pagination, accueil | ✅ |
| 4 | **Amis** | Recherche d'utilisateurs, invitations, liste d'amis, profils | ✅ |
| 5 | **Groupes et partage** | Groupes, fenêtre de partage, arrêt du partage, « Partagées avec moi » | ✅ |
| 6 | **Fil d'activité** | Bus d'événements, activités, fil sur l'accueil | ✅ |
| 7 | **Modération** | Signalements, seuil, file de modération | ✅ |
| 8 | **Déploiement et finitions** | Render + Atlas + Supabase, bonus, rapport final | 🔄 |

---

## ✅ Conception (2026-11-04)

- [x] Choix du sujet (ADR-001)
- [x] Fonctionnalités et écrans ([FONCTIONNALITES.md](FONCTIONNALITES.md))
- [x] Architecture ([ARCHITECTURE.md](ARCHITECTURE.md)) et modèle de données ([MODELE_DONNEES.md](MODELE_DONNEES.md))
- [x] Choix d'hébergement et de stockage (ADR-005, ADR-006)
- [x] Routes de l'API prévues ([APIs.md](APIs.md))
- [x] Conventions, sécurité, stratégie de tests
- [x] `CLAUDE.md` et hook de journalisation des prompts
- [x] Workflow de branches `main` ← `develop` ← branches de travail, avec hook de garde (ADR-016)

## ✅ Étape 0 — Mise en place (2026-11-04, branche `chore/00-project-setup`)

- [x] Activer la journalisation des prompts (`.claude/hooks/prompt-log.config.json`)
- [x] Mettre Node.js à jour (26 LTS), exigé par Angular 22 (ADR-017)
- [x] `package.json` racine avec workspaces `shared`, `server`, `client` et scripts `dev`, `test`, `test:coverage`, `lint`, `format`, `build`
- [x] `tsconfig.base.json`, ESLint, Prettier, `.editorconfig`, `.gitignore`, `.gitattributes` (fins de ligne LF)
- [x] Paquet `shared` : constantes (fichiers, fiches, pagination) et types (`ApiError`, `Paginated`, santé)
- [x] Serveur : `app.ts`, `server.ts`, `config/env.ts`, `core/` (erreurs, base de données, journalisation, middlewares de validation, d'erreur et 404), `storage/` (interface + mémoire), module `health`
- [x] `server/.env.example`
- [x] Client : application Angular 22 avec Angular Material 3, proxy `/api`, environnements, shell (barre + menu replié sur téléphone), page d'accueil qui affiche l'état du serveur
- [x] Vitest configuré dans `server` et `client` ; MongoDB en mémoire pour les tests (`tests/global-setup.ts`, `tests/setup.ts`)
- [x] Tests : `GET /api/health`, application Express, middlewares d'erreur et de validation, `env.ts`, stockage en mémoire, composant racine, shell, `HealthApi`, page d'accueil
- [x] GitHub Actions : lint + tests + build à chaque push

**Résultat :** `npm run dev` affiche l'application Angular, qui appelle `/api/health` (vérifié dans le navigateur, sur ordinateur et sur téléphone) ; `npm test` (49 tests), `npm run lint` et `npm run build` passent.

## ✅ Étape 1 — Authentification (2026-11-29, branche `feature/01-authentication`)

- [x] Types et règles partagés (`user.types.ts`, `user.constants.ts`)
- [x] Modèle `User`, hash bcrypt (`bcryptjs`), mapper sans données sensibles (ADR-020)
- [x] `POST /api/auth/register`, `POST /api/auth/login`, `GET /api/auth/me`, `PATCH /api/users/me`
- [x] `requireAuth`, `requireRole`, limitation des tentatives (`express-rate-limit`)
- [x] Configuration : `JWT_SECRET`, `JWT_EXPIRES_IN`, `BCRYPT_ROUNDS` ; fabrique de données de test (`tests/factories.ts`)
- [x] Angular : `TokenStorage`, `AuthStore`, `authInterceptor`, `errorInterceptor`, `authGuard`, `guestGuard`, `NotificationService` (ADR-021)
- [x] Pages Connexion, Inscription, Mon profil ; menu du compte dans la barre du haut ; bandeau « Réveil du serveur… » ; salutation sur l'accueil
- [x] Tests : 48 nouveaux côté serveur, 81 côté client (inscription, connexion, jetons, routes protégées, rôles, profil, guards, interceptors, pages)
- [x] Vérification dans le navigateur (parcours complet, ordinateur et téléphone)

**Résultat :** un visiteur est renvoyé vers la connexion ; il peut créer un compte, se connecter, rester connecté après un rechargement, modifier son profil et se déconnecter. `npm test` (179 tests), `npm run lint` et `npm run build` passent.

**Reporté :** `role.guard.ts` côté Angular (étape 7, avec la modération).

## ✅ Étape 2 — Fiches et fichiers (2026-11-30, branche `feature/02-sheets-and-files`)

- [x] Types et règles partagés (`sheet.types.ts`, limites des mots-clés, durée des liens)
- [x] Modèle `Sheet` (avec `SheetFile`, index texte), `sheet.state.ts`, `sheet.policy.ts` (version propriétaire et public), mapper sans `storageKey`
- [x] `upload.middleware.ts` : Multer en mémoire, vérification du contenu réel (`file-type`), limites, noms nettoyés
- [x] `SupabaseStorage` et `MemoryStorage` avec liens signés servis par l'API (ADR-023) ; quota réservé de façon atomique (ADR-024)
- [x] Routes : créer, lire, modifier, supprimer, changer l'état, ajouter ou retirer un fichier, lien de téléchargement en JSON (ADR-022), `mine`, `quota`
- [x] Angular : `SheetsApi`, `SheetsStore`, pages Mes fiches, Créer/Modifier, Détail ; composants carte, pastille, visibilité, zone de dépôt avec progression, confirmation, liste vide, actions d'état ; pipes de taille et de libellés ; bouton « Nouvelle fiche » et menu « Mes fiches »
- [x] Tests : toutes les transitions (autorisées et refusées), faux PDF refusé, quota (y compris deux envois simultanés), aucun fichier orphelin, droits du propriétaire, 404 pour une fiche invisible, lien de téléchargement
- [x] Vérification dans le navigateur (création, publication, détail, téléchargement, modification, suppression, téléphone)

**Résultat :** un utilisateur connecté crée une fiche avec ses fichiers, la publie, la modifie, l'archive ou la supprime, et télécharge ses fichiers par un lien signé de 5 minutes. `npm test` (340 tests), `npm run lint` et `npm run build` passent.

**Reporté :** `buildVisibleSheetsFilter` et la recherche (étape 3) ; accès aux fiches partagées (étape 5) ; signalement (étape 7) ; vignettes des images dans le détail (étape 8, si le temps le permet). Le bundle initial (489 Ko) approche la limite d'avertissement de 500 Ko : à surveiller.

## ✅ Étape 3 — Découverte (2026-11-30, branche `feature/03-discovery`)

- [x] `buildVisibleSheetsFilter` (prêt pour les partages de l'étape 5) ; index texte en français
- [x] `GET /api/sheets/recent`, `GET /api/sheets/search` (mots-clés, matière, niveau, type de fichier, tri, pagination) (ADR-025)
- [x] Angular : page Recherche (recherche décrite par l'adresse, filtres, tri, pagination), section « Récemment ajoutées » sur l'accueil, recherche rapide dans la barre du haut, entrée « Recherche » du menu
- [x] Tests : une fiche privée, un brouillon, une fiche archivée ou signalée n'apparaissent jamais ; mots-clés ; filtres ; tri ; pagination ; adresse modifiée à la main
- [x] Vérification dans le navigateur (ordinateur et téléphone)

**Résultat :** un utilisateur connecté voit les dernières fiches publiques sur l'accueil et retrouve une fiche par mots-clés, matière, niveau ou type de fichier ; la recherche se recharge et se partage par son adresse. `npm test` (390 tests), `npm run lint` et `npm run build` passent.

**Corrigé en passant :** barre du haut trop large sur téléphone ; cache du serveur de développement qui gardait une ancienne version de `shared` (ADR-018).

**Reporté :** affichage des résultats en liste (les cartes suffisent) ; pipe « il y a 3 heures » abandonné (les dates restent au format jj/mm/aaaa).

## ✅ Étape 4 — Amis (2026-11-30, branche `feature/04-friends`)

- [x] Modèle `Friendship` (`pairKey` unique) (ADR-026)
- [x] Recherche d'utilisateurs, invitations (envoyer, accepter, refuser, annuler), liste, retrait d'un ami
- [x] Profil public d'un utilisateur, notre lien et ses fiches visibles (`GET /api/users/:userId`, `/sheets`)
- [x] Angular : page Amis (recherche + 3 onglets), profil d'un utilisateur, bouton de relation partagé, lien vers l'auteur sur les cartes et le détail d'une fiche, entrée « Amis » du menu
- [x] Tests : invitation à soi-même, doublon, acceptation automatique croisée (y compris simultanée), refus puis nouvelle invitation, droits sur les invitations, retrait, profils sans données privées
- [x] Vérification dans le navigateur (ordinateur et téléphone)

**Résultat :** un étudiant trouve d'autres étudiants par leur nom, les invite, accepte ou refuse leurs invitations, consulte leur profil et leurs fiches, et peut retirer un ami. `npm test` (456 tests), `npm run lint` et `npm run build` passent.

**Reporté :** arrêt des partages directs au retrait d'un ami (étape 5, avec les partages) ; activité « sont maintenant amis » (étape 6) ; pastille du nombre d'invitations reçues dans le menu (non prévue).

## ✅ Étape 5 — Groupes et partage (2026-11-30, branche `feature/05-groups-and-sharing`)

- [x] Modèles `Group` et `Share` ; règle d'accès complète (partages directs et par groupe) (ADR-027)
- [x] Routes des groupes et des partages ; `GET /api/sheets/shared-with-me` ; fiches d'un groupe
- [x] Effets en cascade : retrait d'un ami, départ d'un groupe (et arrêt des partages du membre), suppression d'un groupe, suppression d'une fiche
- [x] Angular : pages Groupes et Détail d'un groupe, fenêtre de partage, section « Partagées avec moi » ; entrée « Groupes » du menu
- [x] Tests : **chaque cas de la règle d'accès**, arrêt du partage effectif, partage refusé à un non-ami, cascades
- [x] Vérification dans le navigateur (ordinateur et téléphone)

**Résultat :** un étudiant crée des groupes avec ses amis, partage une fiche avec un ami ou un groupe, arrête un partage, et retrouve sur l'accueil les fiches partagées avec lui. L'accès est retiré immédiatement à l'arrêt d'un partage. `npm test` (527 tests), `npm run lint` et `npm run build` passent.

**Corrigé en passant :** l'entrée du menu restait éteinte sur les sous-pages (détail d'un groupe, d'une fiche) ; un test de recherche dépendait de la vitesse de construction de l'index texte.

**Reporté :** activités « a partagé » et « a ajouté au groupe » (étape 6) ; page complète « Partagées avec moi » (l'accueil en montre 6).

## ✅ Étape 6 — Fil d'activité (2026-11-30, branche `feature/06-activity-feed`)

- [x] Bus d'événements `core/events.ts`, modèle `Activity` (TTL 90 jours), `activity.listeners.ts` (ADR-029)
- [x] Événements émis par les fiches (publication, suppression), les amis (amitié acceptée, retirée) et les groupes (membre ajouté, groupe supprimé)
- [x] `GET /api/activity/feed`
- [x] Angular : composant `activity-feed` sur l'accueil, avec « Voir plus »
- [x] Tests : seules les activités des amis ; une fiche privée non partagée n'apparaît pas dans le fil ; partage arrêté ; groupes ; cascades
- [x] Vérification dans le navigateur (ordinateur et téléphone)

**Résultat :** l'accueil montre ce que font mes amis : fiches publiées que je peux voir, nouvelles amitiés, ajouts à mes groupes. `npm test` (552 tests), `npm run lint` et `npm run build` passent.

**Reporté :** activité « a partagé une fiche » (non prévue) ; notifications (le bus permettra de les ajouter).

## ✅ Étape 7 — Modération (2026-11-30, branche `feature/07-moderation`)

- [x] Modèle `Report`, seuil de 3 signalements ouverts, passage automatique et atomique à `reported` (ADR-030)
- [x] Routes de signalement et de modération ; script `make-moderator` ; compte modérateur de démonstration (base en mémoire)
- [x] Angular : fenêtre de signalement, page File de modération (`roleGuard`), entrée « Modération » pour les modérateurs
- [x] Tests : signalement de sa propre fiche refusé, doublon refusé, seuil, décisions, accès réservé aux modérateurs
- [x] Vérification dans le navigateur (utilisateur puis modérateur)

**Résultat :** un utilisateur signale une fiche ; au 3e signalement, elle quitte les listes et rejoint la file ; un modérateur la republie ou l'archive. `npm test` (589 tests), `npm run lint` et `npm run build` passent.

**Corrigé en passant :** chevauchement des libellés de la barre du haut entre 600 et 800 px.

## 🔄 Étape 8 — Déploiement et finitions

- [ ] Créer MongoDB Atlas, le bucket Supabase et les services Render ([DEPLOIEMENT.md](DEPLOIEMENT.md)) — par l'auteur, après la fusion dans `main`
- [x] `render.yaml` (Blueprint : API et site Angular, ADR-032), CORS, variables d'environnement ; adresse de l'API dans `environment.ts`
- [x] Appel planifié de `/api/health?deep=1` (`.github/workflows/keep-alive.yml`, lundi et jeudi)
- [ ] Bonus selon le temps : favoris, aperçu des PDF, notifications, commentaires
- [x] Revue de sécurité, `npm audit` (0 vulnérabilité)
- [ ] Vérifications après déploiement ([DEPLOIEMENT.md](DEPLOIEMENT.md), section 4)
- [ ] `REPORT.md` finalisé

## Idées pour plus tard (hors périmètre)

- Commentaires et votes sur les fiches
- Notifications en temps réel (WebSocket)
- Vérification de l'adresse e-mail, mot de passe oublié
- Envoi des fichiers en flux vers le stockage
