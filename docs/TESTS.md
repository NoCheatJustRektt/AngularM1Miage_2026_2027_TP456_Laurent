# Tests

> Stratégie de tests, commandes, et résultats datés.
> Le sujet exige **des tests unitaires pour toutes les nouvelles fonctionnalités**.

## 1. Outils

| Outil | Rôle |
|---|---|
| **Vitest** | Lanceur de tests et assertions, pour `shared`, `server` et `client` |
| **Supertest** | Appels HTTP sur l'application Express sans la démarrer sur un port |
| **mongodb-memory-server** | Une vraie base MongoDB en mémoire, recréée pour chaque fichier de test |
| **MemoryStorage** | Remplace Supabase dans les tests (`STORAGE_DRIVER=memory`) |
| **Angular TestBed** + `provideHttpClientTesting` | Tests des composants, stores, guards et interceptors |
| **@vitest/coverage-v8** | Mesure de la couverture |

Aucun test n'a besoin d'internet ni d'un compte cloud.

## 2. Commandes

| Commande | Effet |
|---|---|
| `npm test` | Compile `shared`, puis lance les tests du serveur et du client |
| `npm test -w server` | Tests du serveur seulement |
| `npm test -w client` | Tests du client seulement |
| `npm run test:coverage` | Tous les tests avec rapport de couverture (dossiers `server/coverage/` et `client/coverage/`) |
| `npm run test:watch -w server` | Relance les tests du serveur à chaque modification |

Le paquet `shared` ne contient pour l'instant que des types et des constantes : il n'a pas de tests propres.

### Fonctionnement côté serveur

- `vitest.config.ts` fixe les variables d'environnement de test (`NODE_ENV=test`, `STORAGE_DRIVER=memory`…). Le fichier `server/.env` n'est jamais chargé pendant les tests.
- `tests/global-setup.ts` démarre **une seule** base MongoDB en mémoire pour toute la suite. Le premier lancement télécharge le binaire MongoDB (mis en cache ensuite).
- `tests/setup.ts` connecte chaque fichier de test à **sa propre base**, vidée après chaque test et supprimée à la fin.
- `tests/factories.ts` crée les données : `createUser({ role: 'moderator' })` renvoie l'utilisateur, son mot de passe et un jeton ; `authHeader(token)` prépare l'en-tête pour Supertest.
- Le coût bcrypt est réduit à 4 (`BCRYPT_ROUNDS`) et le secret JWT est fixé dans `vitest.config.ts` : les tests restent rapides et reproductibles.

### Fonctionnement côté client

`ng test` utilise le constructeur de tests d'Angular avec **Vitest** et **jsdom** (pas de navigateur à installer). Les données communes (utilisateur, jeton) sont dans `client/src/testing/fixtures.ts` ; les services sont remplacés par des doublures (`{ provide: AuthStore, useValue: … }`) et les appels HTTP par `HttpTestingController`.

## 3. Ce qu'on teste, et à quel niveau

| Niveau | Cible | Exemples |
|---|---|---|
| **Unitaire, fonctions pures** | `*.policy.ts`, `*.state.ts`, mappers, utilitaires, pipes | `canViewSheet` dans chaque cas ; chaque transition d'état, autorisée ou refusée |
| **Unitaire, services** | `*.service.ts` avec MongoDB en mémoire et `MemoryStorage` | Création d'une fiche, quota, suppression des fichiers orphelins si l'enregistrement échoue |
| **Routes** | `*.routes.spec.ts` avec Supertest | Codes HTTP, format des erreurs, authentification exigée, validation des entrées |
| **Front, logique** | Stores, guards, interceptors, `*.api.ts` | Le guard redirige vers `/login` ; l'interceptor n'ajoute le jeton qu'aux appels `/api` |
| **Front, composants** | Pages et composants | Le formulaire affiche les erreurs ; la zone de dépôt refuse un fichier trop gros ; la pastille affiche la bonne couleur |

### Cas obligatoires pour chaque nouvelle route

1. le cas normal (succès) ;
2. sans jeton → `401` ;
3. entrée invalide → `400 VALIDATION_ERROR` ;
4. accès refusé (pas propriétaire, pas ami, pas membre, mauvais rôle) ;
5. ressource inexistante ou invisible → `404` ;
6. chaque erreur métier documentée dans [APIs.md](APIs.md).

### Priorité absolue : la règle d'accès

La matrice suivante est entièrement couverte par `sheet.policy.spec.ts` et par des tests de routes :

| Lecteur \ Fiche | Brouillon | Publiée publique | Publiée privée | Signalée | Archivée |
|---|---|---|---|---|---|
| Propriétaire | ✔ | ✔ | ✔ | ✔ | ✔ |
| Ami avec partage direct actif | ✘ | ✔ | ✔ | ✘ | ✘ |
| Membre d'un groupe avec partage actif | ✘ | ✔ | ✔ | ✘ | ✘ |
| Ancien destinataire (partage arrêté) | ✘ | ✔ | ✘ | ✘ | ✘ |
| Autre utilisateur | ✘ | ✔ | ✘ | ✘ | ✘ |
| Modérateur | ✘ | ✔ | ✘ | ✔ | ✘ |

## 4. Règles d'écriture

- Un fichier `.spec.ts` à côté de chaque fichier testé.
- Noms en français décrivant le comportement attendu.
- Structure Préparer / Agir / Vérifier.
- Données créées avec `server/src/tests/factories.ts` (`createUser()`, `createSheet({ visibility: 'private' })`, `createFriendship(a, b)`…).
- Fichiers de test réels dans `server/src/tests/fixtures/` : un petit PDF, une petite image PNG et un « faux PDF » (texte renommé).
- Chaque test est indépendant : la base est vidée entre les tests.

## 5. Objectifs de couverture

| Zone | Objectif |
|---|---|
| `*.policy.ts`, `*.state.ts` | 100 % |
| Services et routes du serveur | ≥ 80 % |
| Client (stores, guards, interceptors) | ≥ 80 % |
| Client (composants) | ≥ 60 % |

## 6. Intégration continue

GitHub Actions (`.github/workflows/ci.yml`) lance `npm run lint` et `npm test` à chaque push et chaque pull request. Un push dont les tests échouent ne doit pas être déployé.

## 7. Résultats

> Mis à jour à chaque fois que les tests sont lancés à la fin d'une tâche. Le plus récent en haut.

| Date | Étape | Suite | Tests | Réussis | Échoués | Couverture (lignes) | Remarques |
|---|---|---|---|---|---|---|---|
| 2026-11-30 | 8 | server (26 fichiers) | 308 | 308 | 0 | — | Après `npm audit fix` (ESLint 10.16, typescript-eslint 8.74) ; aucun code de l'application modifié |
| 2026-11-30 | 8 | client (62 fichiers) | 289 | 289 | 0 | — | Adresse de l'API de production vérifiée dans le build |
| 2026-11-30 | — (menu latéral) | client (62 fichiers) | 289 | 289 | 0 | — | Sections du menu, page courante, carte du compte |
| 2026-11-30 | — (identité visuelle) | server (26 fichiers) | 308 | 308 | 0 | — | Inchangé (aucun code serveur modifié) |
| 2026-11-30 | — (identité visuelle) | client (61 fichiers) | 281 | 281 | 0 | — | Styles seulement : aucun test ajouté, aucun test cassé par les nouveaux gabarits |
| 2026-11-30 | 7 | server (26 fichiers) | 308 | 308 | 0 | 95,3 % | Signalements, seuil, file de modération, décisions, comptes de démonstration |
| 2026-11-30 | 7 | client (61 fichiers) | 281 | 281 | 0 | 77,4 % (fonctions 75,2 %) | Fenêtre de signalement, file de modération, roleGuard, menu |
| 2026-11-30 | 6 | server (25 fichiers) | 288 | 288 | 0 | 96,4 % | Bus d'événements, fil d'activité |
| 2026-11-30 | 6 | client (57 fichiers) | 264 | 264 | 0 | 78,4 % (fonctions 75,4 %) | Fil d'activité sur l'accueil |
| 2026-11-30 | — (compte de démonstration) | server (23 fichiers) | 274 | 274 | 0 | 96,2 % | `demo-account.spec.ts` : création, connexion, pas de doublon, mot de passe haché |
| 2026-11-30 | — (compte de démonstration) | client (55 fichiers) | 256 | 256 | 0 | 79,3 % | Inchangé |
| 2026-11-30 | 5 | server (22 fichiers) | 271 | 271 | 0 | 96,2 % | Groupes, partages, règle d'accès avec partages, cascades, « partagées avec moi » |
| 2026-11-30 | 5 | client (55 fichiers) | 256 | 256 | 0 | 79,3 % (fonctions 75,0 %) | Pages des groupes, fenêtre de partage, accueil, menu actif |
| 2026-11-30 | 4 | server (20 fichiers) | 237 | 237 | 0 | 95,3 % | Invitations, amis, recherche d'utilisateurs, profils |
| 2026-11-30 | 4 | client (47 fichiers) | 219 | 219 | 0 | 85,2 % (fonctions 74,8 %) | Page Amis, profil d'un utilisateur, bouton de relation |
| 2026-11-30 | 3 | server (18 fichiers) | 202 | 202 | 0 | 94,1 % | Fiches récentes, recherche plein texte, règle d'accès des listes |
| 2026-11-30 | 3 | client (41 fichiers) | 188 | 188 | 0 | 89,2 % (fonctions 75,9 %) | Page Recherche, accueil, recherche rapide |
| 2026-11-30 | 2 | server (17 fichiers) | 180 | 180 | 0 | 93,7 % | Fiches, envoi de fichiers, stockage, quota, états, règle d'accès |
| 2026-11-30 | 2 | client (35 fichiers) | 160 | 160 | 0 | 90,8 % (fonctions 74,7 %) | Store et pages des fiches, composants partagés, pipes |
| 2026-11-29 | 1 | server (11 fichiers) | 87 | 87 | 0 | 93,4 % (instructions 92,0 %) | Authentification, profil, middlewares |
| 2026-11-29 | 1 | client (20 fichiers) | 92 | 92 | 0 | 97,7 % (instructions 97,0 %) | Session, guards, interceptors, pages |
| 2026-11-04 | 0 (correctif) | server (6 fichiers) | 39 | 39 | 0 | — | URI factices sans identifiants dans `env.spec.ts` ; ajout du cas `mongodb://` local |
| 2026-11-04 | 0 | server (6 fichiers) | 38 | 38 | 0 | 95,2 % (instructions 92,6 %) | Seule partie peu couverte : `logger.ts`, muet pendant les tests |
| 2026-11-04 | 0 | client (4 fichiers) | 11 | 11 | 0 | 97,0 % (instructions 96,5 %) | — |

### Étape 8 — préparation du déploiement (2026-11-30)

Pas de nouveau test unitaire : `render.yaml`, `keep-alive.yml` et la documentation ne changent pas le code de l'application. Vérifications faites :

- `npm run lint`, `npm test` (serveur 308/308, client 289/289) et `npm run build` passent après `npm audit fix` ; `npm audit` : 0 vulnérabilité.
- Le build de production contient bien l'adresse `https://studyshare-api.onrender.com/api`.
- `render.yaml` et `keep-alive.yml` sont du YAML valide (analysés par Prettier).
- **Échecs passagers :** une suite complète lancée juste après `npm audit fix` a eu 8 échecs côté serveur (inscription, compte de démonstration, quota), et la première suite après la fusion de l'identité visuelle 13 côté client ; les relances passent. Ils coïncident avec une recompilation des serveurs de développement ouverts à côté (dépendances ou branche modifiées) : surcharge de la machine, pas d'erreur du code.
- **Non vérifié :** le déploiement lui-même (services pas encore créés) et la tâche planifiée (elle ne tourne que sur `main`). Voir la liste de [DEPLOIEMENT.md](DEPLOIEMENT.md), section 4.

### Étape 8 — adresses réelles des services Render (2026-11-30)

| Fichier de test | Ce qui est vérifié |
|---|---|
| `server/src/storage/supabase.storage.spec.ts` | Nouveau cas : quand le bucket ne répond pas (erreur Supabase ou réseau), la cause est écrite dans les journaux avec le nom du bucket |

- `npm run lint` ; `npm test` : serveur 309/309, client 289/289 ; `npm run build` : passent.
- Le build de production contient l'adresse `https://studyshare-api-6vw7.onrender.com/api`.
- **En ligne :** site `https://studyshare-veld.onrender.com` affiché (page de connexion, aucune erreur) ; `GET /api/health` → 200 `{ "status": "ok" }` ; `GET /api/health?deep=1` → 503, `database: ok` mais `storage: error` ; appel de l'API depuis le site bloqué par CORS (l'API autorise encore `https://studyshare.onrender.com`), corrigé par cette branche.
- **Non vérifié :** inscription, envoi et téléchargement de fichiers en production (après la fusion dans `main` et la correction de Supabase).

### Menu latéral (2026-11-30)

| Fichier de test | Ce qui est vérifié |
|---|---|
| `client/src/app/core/layout/shell/shell.component.spec.ts` (4 nouveaux cas) | Sections « Découvrir », « Mon espace », « Communauté », et « Administration » pour un modérateur seulement ; `aria-current="page"` sur la seule entrée active ; carte du compte présente avec un lien vers le profil ; sur téléphone, un clic sur la carte referme le menu |
| `client/src/app/core/layout/account-card/account-card.component.spec.ts` (4) | Initiale, nom, lien et libellé accessible ; « Étudiant » par défaut ; « MIAGE · M1 » avec formation et niveau ; « Modérateur » en priorité |

**Vérification dans le navigateur :** sur une instance temporaire (API en mémoire sur le port 3001, Angular sur 4300), connecté avec le compte modérateur de démonstration. À 1280 × 800 en clair : quatre sections, entrée active en pastille avec repère orangé, carte du compte en bas (y = 698 px) et mention de l'université dessous, dans la hauteur de l'écran. En sombre à 375 × 812 : menu en surimpression, couleurs lisibles, aucun défilement horizontal. Vérifié avant de sortir la carte dans `AccountCardComponent` (mêmes styles, déplacés). Une première suite client lancée pendant que l'instance temporaire tournait a eu 4 échecs dus à la charge ; deux relances complètes passent.

### Identité visuelle (2026-11-30)

Changement de styles uniquement (ADR-031) : pas de nouvelle logique, donc pas de nouveau test unitaire. `npm run lint`, `npm test` et `npm run build` passent.

**Vérification dans le navigateur :** page de connexion à 1280 × 800 en mode sombre (fond sombre, titre et bouton en bleu clair, panneau d'accueil en dégradé bleu, pastille orangée) et en mode clair (fond gris chaud `#f6f5f3`) ; à 375 × 812, panneau compact de 156 px au-dessus du formulaire, points forts masqués, aucun défilement horizontal. **Non vérifié dans le navigateur :** les pages connectées (accueil, barre du haut, menu, cartes), le compte de démonstration n'existant pas dans la base utilisée par l'API lancée ; ces pages compilent et leurs tests passent.

### Détail de l'étape 7

| Fichier de test | Ce qui est vérifié |
|---|---|
| `server/src/modules/moderation/moderation.routes.spec.ts` (18) | **Signaler** : enregistrement (commentaire nettoyé), fiche publiée sous le seuil, passage à « signalée » au 3e, puis absente des fiches récentes, de la recherche et du détail pour les autres ; sa propre fiche (403) ; doublon (409) ; fiche invisible (404) ; motif inconnu, commentaire trop long, champ en plus (400) ; connexion exigée. **File** : fiches signalées et leurs signalements, sans e-mail ; réservée aux modérateurs (403) et aux connectés (401). **Décisions** : « restore » (republiée, signalements rejetés, modérateur enregistré) ; « archive » (archivée, signalements acceptés, republication refusée au propriétaire) ; le modérateur voit la fiche signalée, son propriétaire ne peut plus la modifier ; fiche non signalée (409) ou inconnue (404) ; décision inconnue (400) ; non-modérateur (403) ; après une republication, un nouveau signalement ne suffit pas ; suppression de la fiche → signalements supprimés |
| `server/src/dev/demo-account.spec.ts` (nouveaux cas) | Compte modérateur de démonstration (une seule fois, accès à la file) ; `grantModeratorRole` (e-mail en majuscules et espaces, e-mail inconnu → 404) |
| `client/src/app/core/auth/role.guard.spec.ts` | Modérateur accepté après le rechargement de la session ; simple utilisateur renvoyé vers l'accueil |
| `client/src/app/features/sheets/components/report-dialog/report-dialog.component.spec.ts` | Motifs en français, motif obligatoire, valeurs renvoyées (commentaire nettoyé) |
| `client/src/app/features/sheets/pages/sheet-detail/sheet-detail.page.spec.ts` (nouveaux cas) | Bouton « Signaler » sur la fiche publiée d'un autre, envoi et message ; absent sur sa propre fiche et sur un brouillon |
| `client/src/app/features/moderation/*.spec.ts` | Store (chargement, fiche traitée retirée, erreur) ; page (signalements affichés, republication directe, archivage confirmé ou annulé, file vide) |
| `client/src/app/core/layout/shell/shell.component.spec.ts` (nouveau cas) | Entrée « Modération » pour un modérateur seulement |

**Vérification manuelle dans le navigateur (2026-11-30) :** fiche signalée deux fois par des comptes de test ; 3e signalement depuis l'interface avec le compte de démonstration (retour à l'accueil, message) ; `/moderation` refusé à un simple utilisateur ; file vue par le compte modérateur de démonstration (3 signalements, commentaire), archivage confirmé, file vide. Défaut repéré et corrigé : à 650 px de large, « Nouvelle fiche » chevauchait le nom du compte (libellés désormais masqués sous 800 px, vérifié à 650 et 820 px). Script `make-moderator` lancé sans `MONGODB_URI` et sans e-mail : messages d'erreur clairs.

### Détail de l'étape 6

| Fichier de test | Ce qui est vérifié |
|---|---|
| `server/src/core/events.spec.ts` (3) | Écouteurs attendus dans l'ordre ; l'échec d'un écouteur ne fait pas échouer `emit` et n'empêche pas les suivants ; désabonnement |
| `server/src/modules/activity/activity.routes.spec.ts` (11) | Activités créées par les **vraies routes** : fiche publique d'un ami (pas celle d'un inconnu), fiche privée cachée puis visible une fois partagée, cachée de nouveau après l'arrêt du partage ; une seule activité après une republication, aucune pendant l'archivage ; suppression de la fiche ; nouvelle amitié d'un ami, oubliée s'ils ne sont plus amis ; amitié par invitation croisée ; ajout à un groupe visible seulement pour ses membres, retiré à la suppression du groupe ; pas mes propres activités ; plus de 90 jours exclues, tri du plus récent au plus ancien ; pagination ; connexion exigée |
| `client/src/app/features/activity/data/activity.store.spec.ts` | Première page puis suivante mises bout à bout, « Voir plus » tant qu'il en reste, message d'erreur |
| `client/src/app/features/activity/components/activity-feed/activity-feed.component.spec.ts` | Phrase en français pour chaque type, « vous » quand l'activité me concerne, liens vers les profils, la fiche et le groupe, date, « Voir plus », fil vide |
| `client/src/app/features/home/pages/home/home.page.spec.ts` (nouveau cas) | Section « Activité de mes amis » |

**Vérification manuelle dans le navigateur (2026-11-30) :** compte de démonstration et deux comptes de test ; fil de l'accueil avec la fiche publique publiée par une amie (sa fiche privée absente), la nouvelle amitié entre cette amie et un tiers, les deux ajouts au groupe commun (« vous a ajouté » pour moi) ; affichage sur téléphone sans défilement horizontal.

### Compte de démonstration (2026-11-30)

| Fichier de test | Ce qui est vérifié |
|---|---|
| `server/src/dev/demo-account.spec.ts` (3) | Le compte est créé et peut se connecter (profil MIAGE, M1, rôle `user`) ; un deuxième appel ne crée pas de doublon ; le mot de passe est enregistré haché (bcrypt), jamais en clair |

**Vérification manuelle (2026-11-30) :** au démarrage de l'API sans `MONGODB_URI`, le journal annonce le compte (e-mail seulement) ; connexion par le formulaire de l'application avec les identifiants du README, arrivée sur l'accueil « Bonjour demo.etudiant ».

### Détail de l'étape 5

| Fichier de test | Ce qui est vérifié |
|---|---|
| `server/src/modules/shares/share.routes.spec.ts` | **Partager** : avec un ami (qui voit alors la fiche), refus pour un non-ami ou moi-même (400), doublon actif (409), avec un groupe dont je suis membre (tous ses membres voient la fiche), refus pour un groupe dont je ne suis pas membre (403) ou inconnu (404), propriétaire seulement (403 / 404), corps invalide (400). **Lister et arrêter** : partages actifs, **arrêt effectif immédiat** (lecture et téléchargement refusés, historique gardé), nouveau partage possible, 404 pour un partage arrêté ou d'une autre fiche, le destinataire ne voit ni n'arrête les partages. **Règle d'accès** : jamais un brouillon ni une fiche archivée, un non-membre ne voit pas la fiche du groupe ; **cascades** : retrait d'un ami (dans les deux sens), départ d'un groupe (accès perdu et partages du membre arrêtés), suppression d'un groupe, suppression de la fiche |
| `server/src/modules/groups/group.routes.spec.ts` | Création (nom nettoyé, description vide → null, champ en plus refusé), liste de mes groupes par nom, groupe visible par ses membres seulement ; modification et suppression par le créateur seulement ; membres : ajout d'un ami, refus d'un non-ami, d'un doublon, d'un ajout par un simple membre, groupe plein (51e membre), départ, retrait par le créateur, le créateur ne peut pas partir, un membre ne retire pas un autre, membre inconnu ; fiches du groupe (publiées seulement, membres seulement) |
| `server/src/modules/sheets/sheet.routes.spec.ts` (nouveaux cas) | « Partagées avec moi » : partages directs et de groupe, fiches publiées seulement, sans les miennes, une seule fois par fiche ; la recherche et le profil montrent une fiche privée partagée avec moi |
| `client/src/app/features/groups/data/*.spec.ts` | Requêtes HTTP des groupes ; store : chargement, « Groupe introuvable », création triée, retrait d'un membre |
| `client/src/app/features/groups/components/*.spec.ts` | Sélecteur de membre (seulement les amis non membres) ; fenêtre de groupe (validation, valeurs nettoyées, préremplissage) |
| `client/src/app/features/groups/pages/*.spec.ts` | Liste (lien, nombre de membres, créateur, création puis ouverture, annulation, liste vide) ; détail (membres, fiches partagées, ajout, retrait, suppression par le créateur, départ d'un simple membre, confirmation annulée, groupe introuvable) |
| `client/src/app/features/sheets/data/shares.store.spec.ts`, `components/share-dialog/share-dialog.component.spec.ts` | Destinataires possibles (sans ceux qui ont déjà accès), partage, arrêt après confirmation, annulation, erreur de chargement, rappel pour une fiche publique |
| `client/src/app/features/sheets/pages/sheet-detail/sheet-detail.page.spec.ts`, `features/home/*`, `core/layout/shell/shell.component.spec.ts` (nouveaux cas) | Bouton « Partager » du propriétaire seulement ; « Partagées avec moi » sur l'accueil ; entrée du menu active sur ses sous-pages, accueil seulement sur « / » |

**Corrigé dans les tests :** `sheet.routes.spec.ts` attend maintenant la construction de l'index texte (`SheetModel.init()`) : la recherche par mots-clés y passait jusqu'ici par chance, et a échoué (500) quand la suite est devenue plus longue.

**Vérification manuelle dans le navigateur (2026-11-30) :** avec deux comptes amis : accueil « Partagées avec moi » (partage direct et partage de groupe), liste et détail du groupe (vue d'un simple membre), fenêtre de partage (amis et groupes proposés, partage avec le groupe, arrêt après confirmation), **accès de l'autre compte vérifié avant (200) et après l'arrêt (404)**, départ du groupe (retour à la liste, partage de groupe disparu de l'accueil), entrée « Groupes » du menu active sur le détail (défaut repéré et corrigé), affichage sur téléphone.

### Détail de l'étape 4

| Fichier de test | Ce qui est vérifié |
|---|---|
| `server/src/modules/friends/friend.routes.spec.ts` | **Invitation** : en attente ; à soi-même refusée (400) ; utilisateur inconnu (404) ; doublon dans le même sens (409 `REQUEST_PENDING`) ; invitation croisée acceptée directement (un seul lien) ; déjà amis (409) ; refus puis nouvelle invitation avec le même lien ; identifiant mal formé ou champ en plus (400) ; connexion exigée. **Listes** : reçues (par défaut) et envoyées, sans e-mail ; invitation traitée retirée ; sens inconnu (400). **Réponse** : accepter (amis des deux côtés), refuser ; ni l'expéditeur, ni un tiers, ni une deuxième réponse (404) ; action inconnue (400). **Annulation** par l'expéditeur seulement. **Amis** : triés par nom, sans les invitations ; retrait dans les deux sens ; 404 `NOT_FRIENDS` |
| `server/src/modules/friends/friend.service.spec.ts` | `toPairKey` indépendant de l'ordre ; **deux invitations croisées simultanées** : un seul lien, une invitation et une acceptation ; `getRelations` (self, request_sent, request_received, none) |
| `server/src/modules/users/user.routes.spec.ts` (nouveaux cas) | Recherche d'utilisateurs : noms qui contiennent le texte, sans moi, triés, avec le lien, sans e-mail ; `.*` pris comme du texte ; moins de 2 caractères (400) ; connexion exigée. Profil : informations publiques, lien, nombre de fiches publiques seulement ; `self` ; 404 et 400. Fiches d'un utilisateur : seulement celles que je peux voir, mes fiches privées publiées sur mon profil, 404 |
| `client/src/app/shared/ui/relation-button/relation-button.component.spec.ts` | Bouton selon chaque lien, demande émise, rien pour moi-même, bouton désactivé pendant l'envoi |
| `client/src/app/features/friends/data/friends.api.spec.ts` / `friends.store.spec.ts` | Requêtes HTTP ; chargement et erreur ; recherche à partir de 2 caractères ; lien mis à jour après une invitation (envoyée ou croisée) ; refus et retrait enlevés des listes |
| `client/src/app/features/friends/components/user-search/user-search.component.spec.ts` | Attente de la fin de la frappe ; résultats avec études, lien vers le profil et invitation ; aucun résultat |
| `client/src/app/features/friends/pages/friends/friends.page.spec.ts` | Compteurs des onglets, lien vers le profil ; inviter, accepter, retirer après confirmation, annulation de la confirmation, erreur affichée, liste vide |
| `client/src/app/features/profile/pages/user-profile/user-profile.page.spec.ts`, `data/users.api.spec.ts` (nouveaux cas) | Profil, études, présentation, nombre de fiches et fiches ; invitation ; « Modifier mon profil » sur ma page ; « Utilisateur introuvable » ; autre erreur ; requêtes HTTP |
| `client/src/app/shared/ui/sheet-card/sheet-card.component.spec.ts`, `core/layout/shell/shell.component.spec.ts` (mis à jour) | Lien vers le profil de l'auteur ; entrée « Amis » du menu |

**Remarque :** dans les tests de la page Amis, les onglets sont changés avec `MatTabGroupHarness` et sans animation (`MAT_TABS_CONFIG`) : l'environnement de test n'émet pas la fin des transitions CSS, et le contenu de l'onglet ne changerait jamais.

**Vérification manuelle dans le navigateur (2026-11-30) :** avec quatre comptes de test : recherche « demo » (liens corrects, moi exclu), invitation de demo.ami, acceptation de l'invitation de demo.camille depuis la recherche, compteurs des onglets mis à jour, profil de demo.ami (« Invitation envoyée », sa fiche), annulation de l'invitation, retrait de demo.camille après confirmation, « Utilisateur introuvable », affichage sur téléphone sans défilement horizontal.

### Détail de l'étape 3

| Fichier de test | Ce qui est vérifié |
|---|---|
| `server/src/modules/sheets/sheet-search.service.spec.ts` | **Fiches récentes** : publiques publiées seulement, plus récentes d'abord, limite, auteur supprimé ignoré. **Recherche** : seules mes fiches publiées et les fiches publiques publiées des autres apparaissent (jamais un brouillon, une fiche privée d'un autre, archivée ou signalée, même pour un modérateur, même avec des mots-clés) ; mots-clés dans le titre, les mots-clés et la description, avec les variantes (« jointure » → « Jointures ») ; le titre compte plus que la description ; aucun résultat ; filtres matière, niveau et type de fichier ; tri par date sans mots-clés, par téléchargements ; pagination et total |
| `server/src/modules/sheets/sheet.routes.spec.ts` (nouveaux cas) | `GET /recent` : résumés sans chemin de stockage, limite hors bornes (400), connexion exigée ; `GET /search` : page de résultats, paramètres vides ignorés, tri inconnu ou mots-clés trop longs (400), connexion exigée |
| `server/src/modules/sheets/sheet.policy.spec.ts` (nouveaux cas) | Forme du filtre `buildVisibleSheetsFilter`, branche des fiches partagées ajoutée seulement s'il y en a |
| `client/src/app/features/search/data/search-params.spec.ts` | Lecture de l'adresse (mots-clés, filtres, tri, page), valeurs inconnues ignorées, mots-clés coupés à 100 caractères ; écriture des seuls paramètres utiles ; relecture identique |
| `client/src/app/features/search/data/search.api.spec.ts` / `search.store.spec.ts` | Paramètres envoyés ; résultats et total, chargement, message d'erreur, réponse d'une recherche remplacée ignorée |
| `client/src/app/features/search/components/search-filters/search-filters.component.spec.ts` | Valeurs affichées, tri par défaut selon les mots-clés, filtre émis (ou retiré), bouton « Effacer les filtres » |
| `client/src/app/features/search/pages/search/search.page.spec.ts` | Recherche lancée depuis l'adresse, relancée quand l'adresse change ; mots-clés et filtres écrits dans l'adresse (retour à la page 1) ; résultats, nombre, pagination ; « aucun résultat » et « aucune fiche publiée » ; erreur |
| `client/src/app/features/home/data/home.api.spec.ts` / `pages/home/home.page.spec.ts` (nouveaux cas) | Les 12 dernières fiches ; cartes et lien « Voir tout » ; invitation quand il n'y a rien ; erreur de chargement |
| `client/src/app/core/layout/shell/shell.component.spec.ts`, `app.routes.spec.ts` (nouveaux cas) | Entrée « Recherche » du menu ; recherche rapide qui ouvre la page Recherche puis se vide ; loupe sur téléphone ; `/search?q=sql` réservé aux utilisateurs connectés, adresse conservée |

**Vérification manuelle dans le navigateur (2026-11-30) :** avec deux comptes de test et sept fiches (dont une privée et un brouillon d'un autre compte) : accueil avec les quatre fiches publiques, recherche rapide « jointure » (titre et description trouvés, tri par pertinence), filtre matière ajouté à l'adresse, « Effacer les filtres », effacement des mots-clés (tri par date), adresse rechargée avec `fileType=image`, adresse invalide (`sort=title&page=abc`) sans erreur, « Aucune fiche ne correspond », affichage sur téléphone. Un défilement horizontal de 32 px sur téléphone a été repéré puis corrigé.

### Détail de l'étape 2

| Fichier de test | Ce qui est vérifié |
|---|---|
| `server/src/modules/sheets/sheet.state.spec.ts` | Chaque transition autorisée ; transitions refusées (409 `INVALID_TRANSITION`) ; republication refusée après un archivage par un modérateur (`ARCHIVED_BY_MODERATOR`) ; `reported` réservé à la modération |
| `server/src/modules/sheets/sheet.policy.spec.ts` | Qui voit quoi selon l'état et la visibilité ; un partage actif (préparé pour l'étape 5) donne accès à une fiche privée publiée, jamais à un brouillon ; seul le propriétaire modifie ; seules les fiches signalées sont bloquées |
| `server/src/modules/sheets/sheet.routes.spec.ts` | Création (brouillon privé, nom de stockage aléatoire, quota compté, plusieurs types), sans fichier (400), informations invalides ou faux PDF (415) **sans rien stocker**, champ non prévu (propriétaire, état) refusé, quota atteint (403) ; lecture (404 pour une fiche inexistante, 400 pour un identifiant mal formé) ; « mes fiches » avec comptes par état et pagination ; modification (403 pour la fiche publique d'un autre, 404 pour sa fiche privée, 409 si signalée) ; publication et date, transition interdite, republication après un archivage par un modérateur ; suppression (fichiers et quota libérés), ajout et retrait de fichiers (`LAST_FILE`, fichier inconnu, 5 fichiers au plus) ; lien de téléchargement (nom d'origine, compté sauf pour le propriétaire, 404 sur une fiche privée d'un autre, lien modifié refusé) ; connexion exigée |
| `server/src/modules/sheets/sheet.service.spec.ts` | **Aucun fichier orphelin** : si l'enregistrement échoue, les fichiers envoyés sont supprimés et le quota rendu |
| `server/src/core/middlewares/upload.middleware.spec.ts` | PDF, PNG et JPG reconnus à leur contenu ; faux PDF refusé (415) ; plus de 20 Mo (413) ; plus de 5 fichiers (400) ; autre champ que « files » refusé ; requête sans fichier acceptée ; autres champs transmis ; noms accentués conservés, nom limité à 255 caractères en gardant l'extension |
| `server/src/storage/memory.storage.spec.ts` / `supabase.storage.spec.ts` | Enregistrement, remplacement sous la même clé, lien signé valide relu, lien modifié ou expiré refusé, suppression ; avec un faux client Supabase : envoi dans le bucket avec le type, lien signé avec le nom de téléchargement, suppression groupée, erreurs transformées en exceptions, état de santé |
| `server/src/modules/users/user.routes.spec.ts` (nouveaux cas) | `GET /me/quota` ; deux envois simultanés ne dépassent pas le quota |
| `server/src/config/env.spec.ts` (nouveaux cas) | `STORAGE_DRIVER=supabase` exige l'URL et la clé ; `supabase` obligatoire en production |
| `client/src/app/features/sheets/data/sheets.api.spec.ts` / `sheets.store.spec.ts` | Requêtes HTTP (multipart avec progression) ; onglets et comptes, quota, fiche ouverte, « Fiche introuvable », création, changement d'état, suppression, téléchargement |
| `client/src/app/features/sheets/pages/my-sheets/my-sheets.page.spec.ts` | Brouillons et quota chargés à l'ouverture, compteurs des onglets (signalées avec les publiées), cartes avec actions, invitation à créer une première fiche, publication avec message, erreur du serveur, suppression après confirmation, annulation |
| `client/src/app/features/sheets/pages/sheet-form/sheet-form.page.spec.ts` | Au moins un fichier, champs obligatoires, brouillon puis ouverture de la fiche, « Publier » (création puis publication), erreur du serveur, préremplissage en modification, enregistrement, impossible de retirer le dernier fichier |
| `client/src/app/features/sheets/pages/sheet-detail/sheet-detail.page.spec.ts` | Informations et fichiers, état et actions montrés au propriétaire seulement, téléchargement, « Fiche introuvable », suppression après confirmation puis retour à « Mes fiches » |
| `client/src/app/features/sheets/components/status-actions/status-actions.component.spec.ts` | Fiche signalée en cours de vérification, pas de republication après un archivage par un modérateur, nouvel état et suppression émis, lien « Modifier » |
| `client/src/app/shared/ui/*` | Zone de dépôt (types acceptés, type refusé expliqué, taille, nombre, retrait, progression même à 0 %), carte, pastille d'état, icône de visibilité, liste vide, fenêtre de confirmation |
| `client/src/app/shared/pipes/*`, `shared/utils/download.spec.ts` | Tailles en français (« 1,5 Mo »), libellés des matières, niveaux et états ; ouverture du lien de téléchargement |
| `client/src/app/core/layout/shell/shell.component.spec.ts`, `app.routes.spec.ts` | Entrée « Mes fiches » et bouton « Nouvelle fiche » ; délai du test de redirection porté à 15 s (il dépassait 5 s dans la suite complète) |

**Vérification manuelle dans le navigateur (2026-11-30) :** « Mes fiches » vide, création d'une fiche avec un PDF puis publication, page de détail, lien de téléchargement (200, `application/pdf`, `attachment`), modification (préremplissage, passage en publique), onglets, suppression avec confirmation (quota revenu à 0), affichage sur téléphone sans défilement horizontal.

### Détail de l'étape 1

| Fichier de test | Ce qui est vérifié |
|---|---|
| `server/src/config/env.spec.ts` (13, dont 4 nouveaux) | Secret JWT aléatoire hors production, secret trop court, durée de session mal écrite, coût bcrypt hors limites, `JWT_SECRET` obligatoire en production |
| `server/src/modules/auth/auth.service.spec.ts` (13) | Mot de passe haché (jamais en clair), valeurs par défaut du compte, jeton valide, nom ou e-mail déjà pris ; connexion réussie, mauvais mot de passe, e-mail inconnu ; jetons modifié, expiré, signé avec un autre secret ou sans algorithme refusés |
| `server/src/modules/auth/auth.routes.spec.ts` (16) | Inscription 201 (nom et e-mail en minuscules), aucun mot de passe ni hash renvoyé, validations (mot de passe sans chiffre, nom ou e-mail invalides), e-mail déjà pris quelle que soit la casse, 429 après 10 inscriptions ; connexion, réponse identique pour un mauvais mot de passe et un e-mail inconnu, champ manquant, 429 après 10 tentatives ; `/me` avec et sans jeton, en-tête mal formé, jeton invalide, compte supprimé |
| `server/src/core/middlewares/auth.middleware.spec.ts` (6) | Accès avec jeton, « bearer » en minuscules, 401 sans jeton, 403 sans le rôle demandé, accès avec le rôle, 401 si `requireAuth` est oublié |
| `server/src/modules/users/user.routes.spec.ts` (7) | Mise à jour du profil, seuls les champs envoyés changent, effacement par chaîne vide ou `null`, **refus de modifier le rôle ou l'e-mail**, niveau inconnu, présentation trop longue, connexion exigée |
| `server/src/modules/users/user.mapper.spec.ts` (2) | Le profil public ne révèle ni e-mail ni rôle ; le hash n'est jamais renvoyé |
| `client/src/app/app.routes.spec.ts` (3) | Un visiteur est renvoyé de `/` vers la connexion, accès à l'inscription, adresse inconnue |
| `client/src/app/core/auth/token.storage.spec.ts` (4) | Lecture, écriture, effacement, stockage du navigateur indisponible |
| `client/src/app/core/auth/auth.api.spec.ts` (3) | `POST /auth/register`, `POST /auth/login`, `GET /auth/me` |
| `client/src/app/core/auth/auth.store.spec.ts` (9) | État initial, connexion, inscription, déconnexion, mise à jour du profil ; restauration : sans jeton, une seule fois, jeton refusé (401) oublié, jeton conservé si le serveur est injoignable |
| `client/src/app/core/auth/auth.interceptor.spec.ts` (3) | Jeton ajouté vers l'API, jamais vers un autre site, rien sans connexion |
| `client/src/app/core/auth/auth.guard.spec.ts` (3) / `guest.guard.spec.ts` (2) | Attente de la restauration, accès accordé, redirection avec `returnUrl` ; visiteur accepté, utilisateur connecté renvoyé à l'accueil |
| `client/src/app/core/http/error.interceptor.spec.ts` (5) | Session expirée → déconnexion et message, 401 sans jeton laissé à la page, serveur injoignable, erreur 500, erreur métier laissée à la page |
| `client/src/app/core/notifications/notification.service.spec.ts` (2) | Messages de réussite et d'erreur |
| `client/src/app/core/layout/server-wakeup/server-wakeup.component.spec.ts` (3) | Rien si le serveur répond vite ; bandeau après 2 s, retiré à la réponse ou à l'erreur |
| `client/src/app/shared/utils/form-errors.spec.ts` (19) / `api-errors.spec.ts` (3) | Messages en français, validateurs du nom, du mot de passe et de la confirmation ; lecture des erreurs de l'API |
| `client/src/app/features/auth/pages/login/login.page.spec.ts` (7) | Formulaire incomplet, connexion puis accueil, retour à la page demandée, adresse de retour externe refusée, identifiants incorrects, serveur injoignable, lien vers l'inscription |
| `client/src/app/features/auth/pages/register/register.page.spec.ts` (6) | Inscription puis accueil, mots de passe différents, mot de passe trop simple, nom invalide, nom déjà pris affiché sous le champ, erreur générale |
| `client/src/app/features/profile/data/users.api.spec.ts` (1) / `pages/my-profile/my-profile.page.spec.ts` (6) | `PATCH /users/me` ; informations du compte, formulaire prérempli, bouton désactivé sans modification, enregistrement, échec, déconnexion |
| `client/src/app/core/layout/shell/shell.component.spec.ts` (6, dont 2 nouveaux) | Nom de l'utilisateur dans la barre, menu « Mon profil » / « Se déconnecter » |

**Vérification manuelle dans le navigateur (2026-11-29) :** visiteur renvoyé vers la connexion, inscription (erreur de confirmation puis succès), accueil avec salutation, rechargement de la page (session conservée), profil enregistré, déconnexion par le menu, connexion refusée avec un mauvais mot de passe puis acceptée, affichage sur téléphone.

### Détail de l'étape 0

| Fichier de test | Ce qui est vérifié |
|---|---|
| `server/src/config/env.spec.ts` (9) | Valeurs par défaut, conversion du port, refus d'un port, d'une URI MongoDB ou d'un pilote de stockage invalides, URI Atlas et locale acceptées, variables obligatoires en production |
| `server/src/core/middlewares/error-handler.middleware.spec.ts` (6) | Format `{ error: { code, message, details } }`, erreurs asynchrones, 500 sans détail technique, JSON mal formé (400), corps trop gros (413), route inconnue (404) |
| `server/src/core/middlewares/validate.middleware.spec.ts` (6) | Conversion et valeurs par défaut, 400 avec le champ fautif, erreurs regroupées, messages en français, requête valide |
| `server/src/storage/memory.storage.spec.ts` (7) | Envoi, remplacement, URL de téléchargement avec nom et expiration, fichier absent, suppression, santé, instance unique |
| `server/src/modules/health/health.routes.spec.ts` (7) | 200 simple, accès sans connexion, `deep=1` et `deep=true`, 503 si le stockage ou la base ne répond pas, `deep` invalide |
| `server/src/app.spec.ts` (4) | En-têtes de sécurité, CORS autorisé pour le front et refusé ailleurs, 404 au format JSON |
| `client/src/app/app.component.spec.ts` (1) | Le composant racine affiche la structure de page |
| `client/src/app/core/layout/shell/shell.component.spec.ts` (4) | Nom et lien d'accueil, menu, menu toujours ouvert sur ordinateur, bouton ☰ sur téléphone |
| `client/src/app/core/health/health.api.spec.ts` (1) | Appel `GET /api/health` |
| `client/src/app/features/home/pages/home/home.page.spec.ts` (5) | Titre, état « connexion », « le serveur répond », « ne répond pas » avec bouton Réessayer, nouvelle tentative |
