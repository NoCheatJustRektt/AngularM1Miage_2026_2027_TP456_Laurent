# Rapport du projet StudyShare

> Rapport exigé par le sujet du TP4 : travail effectué, choix techniques, fonctionnalités implémentées et résultats des tests.
> Ce document est complété à la fin de chaque étape. Il résume les documents de `docs/` et renvoie vers eux pour le détail.

**Dernière mise à jour :** 2026-11-29 — fin de l'étape 1 (authentification).

## 1. Présentation

StudyShare est une plateforme web de partage de fiches de révision entre étudiants : dépôt de fichiers, visibilité publique ou privée, amis, groupes de révision, partage révocable, recherche et fil d'activité. Détail : [docs/PRESENTATION.md](docs/PRESENTATION.md).

## 2. Démarche

Conformément au sujet, le projet a d'abord été discuté avec l'assistant IA (Claude Code) avant toute implémentation :

1. **Fonctionnalités souhaitées** → [docs/FONCTIONNALITES.md](docs/FONCTIONNALITES.md)
2. **Interfaces utilisateur** → écrans et choix d'interface dans [docs/FONCTIONNALITES.md](docs/FONCTIONNALITES.md)
3. **Implémentation et choix techniques** → [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md), [docs/DECISIONS.md](docs/DECISIONS.md)
4. **Découpage du travail** → [docs/ROADMAP.md](docs/ROADMAP.md)

Les prompts envoyés à l'IA pendant le développement sont tracés dans [docs/RAPPORT_IA.md](docs/RAPPORT_IA.md).

## 3. Travail effectué

| Étape | Contenu | État |
|---|---|---|
| Conception | Sujet, fonctionnalités, architecture, choix d'hébergement et de stockage, documentation | ✅ Terminée |
| 0. Mise en place | Structure du projet, outillage, API minimale, application Angular, premiers tests | ✅ Terminée |
| 1. Authentification | Comptes, connexion, sessions JWT, profil, pages Angular protégées | ✅ Terminée |
| 2. Fiches et fichiers | Fiches, envoi et téléchargement de fichiers, états, quota, pages Angular | ✅ Terminée |
| 3. Découverte | Fiches récemment ajoutées, recherche plein texte, filtres, tri, pagination | ✅ Terminée |
| 4. Amis | Recherche d'utilisateurs, invitations, liste d'amis, profils | ✅ Terminée |
| 5. Groupes et partage | Groupes, partage avec un ami ou un groupe, arrêt du partage, « Partagées avec moi » | ✅ Terminée |
| 6. Fil d'activité | Bus d'événements, activités des amis sur l'accueil | ✅ Terminée |
| 7. Modération | Signalements, seuil, file de modération, décisions | ✅ Terminée |
| 8 | Voir [docs/ROADMAP.md](docs/ROADMAP.md) | 🔲 À faire |

### Organisation du travail

Le dépôt suit le schéma `main` ← `develop` ← branches de travail (`feature/…`, `fix/…`, `chore/…`…). Chaque branche est fusionnée dans `develop` après validation de l'auteur ; seul l'auteur fusionne dans `main`. Un hook Claude Code empêche l'assistant IA de travailler directement sur `main` ou `develop` (ADR-016).

Tant que la base MongoDB Atlas n'est pas branchée, l'API tourne avec une base en mémoire et crée au démarrage des **comptes de démonstration**, étudiant et modérateur (identifiants dans `README.md`), pour essayer l'application sans s'inscrire (ADR-028, ADR-030).

### Étape 0 — Mise en place

**Objectif :** un projet qui démarre, se teste et se vérifie automatiquement, avant toute fonctionnalité.

**Réalisé :**
- **Monorepo npm** (workspaces) : `shared` (types et constantes communs), `server` (API Express), `client` (Angular).
- **Outillage commun** : TypeScript strict, ESLint (TypeScript, Angular, ordre des imports), Prettier, `.editorconfig`, fins de ligne LF imposées par `.gitattributes`.
- **API Express** : configuration validée au démarrage (Zod), gestion centralisée des erreurs au format `{ error: { code, message, details } }`, middleware de validation (messages en français), en-têtes de sécurité (helmet), CORS limité au front, interface de stockage avec une implémentation en mémoire, route `GET /api/health` (avec vérification de MongoDB et du stockage via `deep=1`).
- **Application Angular 22** : thème Material 3 (aux couleurs de l'Université Côte d'Azur depuis ADR-031), structure de page (barre du haut, menu latéral replié sur téléphone), page d'accueil qui affiche l'état du serveur, proxy `/api` en développement.
- **Tests** : 49 tests unitaires (Vitest), une base MongoDB en mémoire pour les tests, aucun service externe nécessaire.
- **Intégration continue** : GitHub Actions lance le lint, les tests et le build à chaque push.

**Difficulté :** Angular 22 exige Node.js 22.22.3 ou plus récent ; la machine avait Node 22.19. Node.js a été mis à jour en version 26 LTS (ADR-017).

### Étape 1 — Authentification

**Objectif :** que chaque étudiant ait un compte, et que tout le contenu soit réservé aux utilisateurs connectés.

**Réalisé :**
- **API** : inscription (`POST /api/auth/register`), connexion (`POST /api/auth/login`), utilisateur courant (`GET /api/auth/me`) et modification du profil (`PATCH /api/users/me`). Mots de passe hachés avec bcrypt, sessions par jeton JWT (HS256, 7 jours), middlewares `requireAuth` et `requireRole`, limitation à 10 tentatives de connexion par 15 minutes et 10 inscriptions par heure.
- **Sécurité** : même réponse (et même temps de réponse) pour un e-mail inconnu ou un mauvais mot de passe ; le hash n'est jamais renvoyé ; impossible de se donner un rôle par l'API ; un compte supprimé perd l'accès immédiatement ; le jeton n'est envoyé qu'à l'API.
- **Angular** : pages **Connexion**, **Inscription** et **Mon profil**, menu du compte dans la barre du haut, redirection des visiteurs vers la connexion puis retour à la page demandée, session conservée après un rechargement, déconnexion automatique quand la session expire, bandeau « Réveil du serveur… » quand l'API (Render) se réveille.
- **Règles communes** : les règles du nom d'utilisateur et du mot de passe sont écrites une seule fois dans le paquet `shared`, et utilisées par MongoDB, la validation du serveur et les formulaires Angular.

**Difficultés :**
- npm 11 ne lance plus les scripts d'installation : la bibliothèque `bcrypt` (native) a été remplacée par `bcryptjs`, en JavaScript (ADR-020).
- Une route vide chargée à la demande capturait l'adresse `/` et affichait une page blanche ; repéré lors de la vérification dans le navigateur, corrigé et couvert par un test de routes (ADR-021).
- Le bundle initial dépassait 500 Ko : la structure de page est désormais chargée à la demande (466 Ko).

### Étape 2 — Fiches et fichiers

**Objectif :** qu'un étudiant puisse déposer ses fiches, choisir leur visibilité, les faire vivre (brouillon, publiée, archivée) et télécharger leurs fichiers.

**Réalisé :**
- **API** : création d'une fiche avec 1 à 5 fichiers (formulaire multipart), « mes fiches » par état avec compteurs et pagination, lecture, modification, changement d'état, ajout et retrait de fichiers, suppression, lien de téléchargement, quota (`GET /api/users/me/quota`).
- **Fichiers** : Multer garde les fichiers en mémoire ; leur **contenu réel** est vérifié (`file-type`), un faux PDF est refusé ; chemin de stockage `users/{userId}/{uuid}.{ext}`, jamais le nom d'origine. Stockage dans Supabase (bucket privé) en production, en mémoire en développement et en test, derrière la même interface (ADR-023).
- **Règles** : table des transitions d'état (`sheet.state.ts`) et règle d'accès centralisée (`sheet.policy.ts`) : une fiche invisible renvoie 404, comme si elle n'existait pas. Une fiche signalée ne peut pas être modifiée.
- **Quota de 50 Mo** réservé par une seule opération MongoDB : deux envois simultanés ne peuvent pas le dépasser. En cas d'échec, les fichiers déjà envoyés sont supprimés et l'espace rendu (ADR-024).
- **Téléchargement** : l'API renvoie un lien signé valable 5 minutes, que le navigateur ouvre ; le fichier ne passe pas par le serveur (ADR-022).
- **Angular** : pages **Mes fiches** (onglets, quota, pagination), **Nouvelle fiche / Modifier** (mots-clés en puces, zone de glisser-déposer avec barre de progression, brouillon ou publication) et **Détail** ; composants réutilisables (carte, pastille d'état, visibilité, zone de dépôt, confirmation, liste vide) ; bouton « Nouvelle fiche » dans la barre du haut.

**Difficultés :**
- Mongoose 9 refuse une mise à jour en pipeline sans l'option `updatePipeline` : la libération du quota échouait sans bruit. Repéré par les tests, corrigé.
- L'option `sanitizeFilter` (protection contre l'injection) neutralisait aussi les opérateurs écrits par le code (`$lte`, `$in`) : ils sont désormais marqués `mongoose.trusted`.
- Une redirection `302` vers le fichier ne marchait pas depuis un simple lien, faute de jeton : l'API renvoie l'adresse en JSON.
- Un commit est passé avec des erreurs de lint, masquées par un `| tail` dans la commande : corrigé dans le commit suivant, et le code de sortie est désormais vérifié.
- Le hook de journalisation enregistrait les notifications automatiques comme des prompts : il les ignore désormais.

### Étape 3 — Découverte

**Objectif :** retrouver facilement les fiches des autres : les nouveautés sur l'accueil et une vraie recherche.

**Réalisé :**
- **API** : `GET /api/sheets/recent` (dernières fiches publiques) et `GET /api/sheets/search` : mots-clés, matière, niveau, type de fichier (PDF ou image), tri (pertinence, date, téléchargements) et pagination.
- **Recherche plein texte** MongoDB en français, sur le titre, les mots-clés et la description, avec un poids plus fort pour le titre ; « jointure » trouve « jointures » (ADR-025).
- **Règle d'accès des listes** : `buildVisibleSheetsFilter` traduit la règle de `canViewSheet` en requête MongoDB. Un brouillon, une fiche privée d'un autre, une fiche archivée ou signalée n'apparaissent jamais. Le filtre est déjà prêt pour les partages de l'étape 5.
- **Angular** : page **Recherche** dont l'adresse décrit toute la recherche (`/search?q=sql&level=M1&page=2`) : elle se recharge, se partage et suit les boutons Précédent et Suivant. Section **Récemment ajoutées** sur l'accueil, **recherche rapide** dans la barre du haut, entrée « Recherche » dans le menu.

**Difficultés :**
- L'option `sanitizeFilter` aurait neutralisé `$text` : l'opérateur est marqué `mongoose.trusted`, comme les autres opérateurs écrits par le code ; les mots-clés restent une simple chaîne.
- Le serveur de développement d'Angular gardait en cache une ancienne version du paquet `shared`, sans les nouvelles constantes : page blanche. Le paquet est désormais exclu du pré-assemblage (ADR-018).
- Sur téléphone, le nouveau bouton de recherche faisait déborder la barre du haut de 32 px : les boutons sans libellé prennent maintenant la largeur d'une icône.

### Étape 4 — Amis

**Objectif :** construire le réseau d'amis, prérequis du partage de l'étape 5.

**Réalisé :**
- **API** : recherche d'utilisateurs par nom, profil d'un utilisateur (avec notre lien et son nombre de fiches publiques) et ses fiches visibles ; invitations (envoyer, lister, accepter, refuser, annuler), liste d'amis et retrait.
- **Règles** : un seul lien par paire d'utilisateurs (index unique `pairKey`) ; si l'autre m'avait déjà invité, mon invitation nous rend amis directement, même si les deux invitations partent au même moment ; après un refus, on peut réinviter (ADR-026). Seul le destinataire répond, seul l'expéditeur annule.
- **Angular** : page **Amis** (recherche avec bouton d'invitation, onglets Mes amis / Invitations reçues / Invitations envoyées), page **profil d'un utilisateur** (`/users/:id`), bouton de relation réutilisable, nom de l'auteur cliquable sur les cartes et le détail d'une fiche, entrée « Amis » dans le menu.

**Difficultés :**
- Le service des utilisateurs, utilisé par les amis et les fiches, aurait dû importer leurs services pour la recherche et les profils : import circulaire. Ces fonctions vont dans un fichier séparé, `user-directory.service.ts`.
- Dans les tests, le changement d'onglet de Material n'affichait jamais le nouveau contenu : l'environnement de test n'émet pas la fin des transitions CSS. Les tests utilisent le harnais de Material et désactivent l'animation des onglets.
- Les serveurs de développement lancés pendant les vérifications restaient actifs après leur arrêt (Windows n'arrête pas les processus enfants) : à fermer à la main.

### Étape 5 — Groupes et partage

**Objectif :** le cœur du sujet : partager ses fiches avec ses amis, et pouvoir arrêter ce partage.

**Réalisé :**
- **Groupes** : création, modification, suppression par le créateur ; ajout de membres parmi ses amis (50 au plus) ; départ d'un membre ; fiches partagées avec le groupe.
- **Partages** : une fiche est partagée avec un ami ou un groupe dont on est membre ; **arrêter le partage retire l'accès immédiatement** (lecture et téléchargement), et le partage reste dans l'historique.
- **Règle d'accès complète** : une fiche publiée privée est visible par les destinataires de ses partages actifs, directement ou par un groupe ; la recherche, les profils et le téléchargement en tiennent compte. Jamais un brouillon ni une fiche archivée.
- **Cascades** : retirer un ami arrête les partages directs dans les deux sens ; quitter un groupe retire l'accès à ses fiches et arrête ses propres partages vers lui ; supprimer un groupe arrête les partages vers lui ; supprimer une fiche supprime ses partages (ADR-027).
- **Angular** : pages **Groupes** et **détail d'un groupe**, **fenêtre de partage** sur le détail d'une fiche, section **Partagées avec moi** sur l'accueil, entrée « Groupes » du menu.

**Difficultés :**
- Les fiches, les amis et les groupes ont tous besoin des partages, et les partages ont besoin des fiches : les requêtes d'accès et les cascades sont dans un fichier sans dépendance (`share-access.ts`) pour éviter les imports circulaires.
- MongoDB n'accepte pas une égalité à `null` dans un index partiel : l'unicité des partages actifs s'écrit avec `{ $type: 'null' }`.
- Un test de recherche existant échouait par intermittence : il n'attendait pas la construction de l'index texte.
- Dans les tests, la fenêtre de partage utilisait le vrai service de fenêtres de Material au lieu du faux : un composant qui importe `MatDialogModule` fournit son propre `MatDialog`.

### Étape 6 — Fil d'activité

**Objectif :** donner envie de revenir : voir sur l'accueil ce que font ses amis.

**Réalisé :**
- **Bus d'événements** typé (`core/events.ts`) : les fiches, les amis et les groupes annoncent ce qui s'est passé ; le module d'activité écoute et enregistre, sans que les autres modules dépendent de lui. Les écouteurs sont attendus avant la réponse, et leur échec ne fait jamais échouer l'action.
- **Activités** : fiche publiée, amitié acceptée, membre ajouté à un groupe ; conservées 90 jours (index TTL).
- **Fil** (`GET /api/activity/feed`) : seulement les activités de mes amis ; une fiche n'y apparaît que si je peux la voir (même règle d'accès, partages compris) ; un ajout à un groupe seulement si j'en fais partie. Les activités devenues fausses sont retirées (ADR-029).
- **Angular** : section **Activité de mes amis** sur l'accueil, phrases en français (« Léa vous a ajouté au groupe BDD M1 »), liens, « Voir plus ».

**Difficultés :**
- Le fil doit rester juste quand une fiche change d'état ou qu'un partage s'arrête : plutôt que de modifier les activités, la règle d'accès est appliquée au moment de la lecture.
- Afficher les ajouts à n'importe quel groupe aurait dévoilé la composition de groupes privés : ils ne sont visibles que par les membres.

### Étape 7 — Modération

**Objectif :** compléter le cycle de vie des fiches avec l'état « signalée », et donner aux modérateurs les moyens de trancher.

**Réalisé :**
- **Signalement** d'une fiche visible (pas la sienne, une fois par personne) avec un motif et un commentaire ; au **3e signalement ouvert**, la fiche passe à « signalée » : elle quitte la recherche, les fiches récentes, les profils et le fil, et son propriétaire ne peut plus la modifier.
- **File de modération** (`/moderation`, modérateurs seulement) : fiches signalées, plus anciennes d'abord, avec leurs signalements ; **Republier** (signalements rejetés) ou **Archiver** (signalements acceptés, le propriétaire ne pourra plus republier) (ADR-030).
- **Rôle modérateur** : jamais par l'API ; script `npm run make-moderator -- <email>`, et un compte modérateur de démonstration avec la base en mémoire.
- **Angular** : bouton et fenêtre **Signaler**, page **Modération**, `roleGuard`, entrée de menu réservée aux modérateurs.

**Difficultés :**
- Le script `make-moderator` ne peut pas joindre la base en mémoire de `npm run dev` : un compte modérateur de démonstration permet d'essayer la modération sans base réelle.
- La vérification dans le navigateur a révélé un chevauchement dans la barre du haut entre 600 et 800 px de large, corrigé.

### Identité visuelle (hors étape)

**Objectif :** une interface propre et fluide, aux couleurs de la MIAGE de l'Université Côte d'Azur.

**Réalisé :** palettes Material 3 générées à partir du bleu `#004864` et de l'orangé `#F9B054` relevés sur le site de l'université, polices Outfit et Inter, barre du haut et bandeaux en dégradé bleu, cartes qui se soulèvent au survol, menu latéral en sections avec une carte du compte, mode sombre automatique, transitions de page (ADR-031).

**Difficultés :** aucune charte n'est publiée : les couleurs ont été lues dans les variables CSS du site de l'université. La police officielle est commerciale.

### Étape 8 — Déploiement (en cours)

**Objectif :** mettre StudyShare en ligne sur Render, avec MongoDB Atlas et Supabase.

**Réalisé :**
- `render.yaml` (Blueprint) : API et site Angular, sur `main`, redéployés seulement si l'intégration continue réussit ; `JWT_SECRET` généré par Render, aucun secret dans Git (ADR-032).
- Appel de `/api/health?deep=1` deux fois par semaine par GitHub Actions, pour que Supabase ne suspende pas le projet gratuit.
- Revue de sécurité (secrets, journaux, XSS, règle d'accès, en-têtes du site) et `npm audit` : 0 vulnérabilité après mise à jour d'ESLint.

**Reste à faire :** créer les services (après la fusion dans `main`), vérifications en ligne, bilan final.

## 4. Choix techniques principaux

| Sujet | Choix | Pourquoi (résumé) |
|---|---|---|
| Langage | TypeScript partout, types partagés | Erreurs détectées à la compilation entre front et back |
| Architecture | Découpage par fonctionnalité, front et back | Lisible et facile à faire évoluer étape par étape |
| Base de données | MongoDB Atlas + Mongoose | Adapté aux fiches avec tags et fichiers ; recherche plein texte |
| Stockage | Supabase Storage, bucket privé | Gratuit sans carte bancaire, URLs signées |
| Hébergement | Render | Express fonctionne comme en local, déploiement automatique |
| Fichiers | Envoi via Express, téléchargement par URL signée | Simple, aucun fichier orphelin, partage vraiment révocable |
| Recherche | Index texte MongoDB (`$text`), recherche décrite par l'adresse de la page | Gratuit, testable hors ligne ; recherche rechargeable et partageable |
| Partage | Accès recalculé à chaque requête à partir des partages actifs ; arrêt par `revokedAt` | Arrêt du partage immédiat, historique gardé |
| Authentification | JWT (en-tête Bearer), bcrypt (`bcryptjs`), limitation des tentatives | Simple, sans état côté serveur, sans compilation native |
| Session côté Angular | Restauration non bloquante attendue par les guards | Pas d'écran blanc pendant le réveil du serveur |
| État du front | Stores à base de signals | Suffisant, sans la lourdeur de NgRx |
| Tests | Vitest, Supertest, MongoDB en mémoire | Un seul outil, tests sans connexion internet |
| Versions | Node 26, Angular 22, TypeScript 6.0, Express 5 | Dernières versions stables au début du projet |

Détail et alternatives étudiées : [docs/DECISIONS.md](docs/DECISIONS.md).

## 5. Fonctionnalités implémentées

| Fonctionnalité | Étape | État |
|---|---|---|
| État du serveur (`GET /api/health`, affiché sur la page d'accueil) | 0 | ✅ |
| Structure de page (barre du haut, menu, version téléphone) | 0 | ✅ |
| Inscription, connexion, déconnexion, session conservée | 1 | ✅ |
| Profil (filière, niveau, présentation) | 1 | ✅ |
| Pages réservées aux utilisateurs connectés | 1 | ✅ |
| Bandeau « Réveil du serveur… » | 1 | ✅ |
| Fiches : création, modification, suppression, états (brouillon, publiée, archivée) | 2 | ✅ |
| Fichiers publics et privés : envoi (PDF, PNG, JPG), vérification du contenu, téléchargement par lien signé | 2 | ✅ |
| Quota de stockage par utilisateur | 2 | ✅ |
| Fiches récemment ajoutées (accueil) | 3 | ✅ |
| Recherche par mots-clés, matière, niveau, type de fichier ; tri ; pagination | 3 | ✅ |
| Amis : recherche d'étudiants, invitations, liste, retrait ; profils | 4 | ✅ |
| Groupes ; partage avec un ami ou un groupe ; **arrêt du partage** ; « Partagées avec moi » | 5 | ✅ |
| Fil d'activité des amis sur l'accueil | 6 | ✅ |
| Signalement et modération (état « signalée », file, décisions) | 7 | ✅ |
| Identité visuelle aux couleurs de l'Université Côte d'Azur, mode sombre, menu en sections | — | ✅ |
| Déploiement : `render.yaml`, appel de santé planifié, revue de sécurité (mise en ligne à faire) | 8 | 🔄 |

## 6. Résultats des tests

Détail par fichier de test : [docs/TESTS.md](docs/TESTS.md).

| Date | Suite | Tests | Réussis | Échoués | Couverture (lignes) |
|---|---|---|---|---|---|
| 2026-11-30 (étape 8) | Serveur | 308 | 308 | 0 | — |
| 2026-11-30 (étape 8) | Client | 289 | 289 | 0 | — |
| 2026-11-30 (étape 7) | Serveur | 308 | 308 | 0 | 95,3 % |
| 2026-11-30 (étape 7) | Client | 281 | 281 | 0 | 77,4 % |
| 2026-11-30 (étape 6) | Serveur | 288 | 288 | 0 | 96,4 % |
| 2026-11-30 (étape 6) | Client | 264 | 264 | 0 | 78,4 % |
| 2026-11-30 (étape 5) | Serveur | 271 | 271 | 0 | 96,2 % |
| 2026-11-30 (étape 5) | Client | 256 | 256 | 0 | 79,3 % |
| 2026-11-30 (étape 4) | Serveur | 237 | 237 | 0 | 95,3 % |
| 2026-11-30 (étape 4) | Client | 219 | 219 | 0 | 85,2 % |
| 2026-11-30 (étape 3) | Serveur | 202 | 202 | 0 | 94,1 % |
| 2026-11-30 (étape 3) | Client | 188 | 188 | 0 | 89,2 % |
| 2026-11-30 (étape 2) | Serveur | 180 | 180 | 0 | 93,7 % |
| 2026-11-30 (étape 2) | Client | 160 | 160 | 0 | 90,8 % |
| 2026-11-29 (étape 1) | Serveur | 87 | 87 | 0 | 93,4 % |
| 2026-11-29 (étape 1) | Client | 92 | 92 | 0 | 97,7 % |
| 2026-11-04 (étape 0) | Serveur | 38 | 38 | 0 | 95,2 % |
| 2026-11-04 (étape 0) | Client | 11 | 11 | 0 | 97,0 % |

Le lint (`npm run lint`) et la compilation de production (`npm run build`) passent également. Les parcours de l'étape 1 (inscription, connexion, profil, déconnexion) de l'étape 2 (création, publication, téléchargement, modification, suppression d'une fiche) de l'étape 3 (accueil, recherche rapide, filtres, adresse rechargée, téléphone) de l'étape 4 (invitations, acceptation, annulation, retrait, profils) de l'étape 5 (groupes, partage, arrêt du partage vérifié du côté du destinataire, départ d'un groupe) de l'étape 6 (fil d'activité) et de l'étape 7 (signalement, file de modération, archivage) ont aussi été vérifiés à la main dans le navigateur.

## 7. Utilisation de l'IA

_À compléter : bilan de l'utilisation de Claude Code (ce qui a bien fonctionné, ce qui a dû être corrigé, part du travail)._

## 8. Difficultés rencontrées

_À compléter._

## 9. Perspectives

_À compléter : fonctionnalités bonus non réalisées, améliorations possibles._
