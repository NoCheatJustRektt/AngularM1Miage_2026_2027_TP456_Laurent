# API de StudyShare

> Liste de toutes les routes de l'API Express.
> État : 🔲 prévue · 🔄 en cours · ✅ implémentée et testée
> Modèle de données : [MODELE_DONNEES.md](MODELE_DONNEES.md). Règle d'accès : [MODELE_DONNEES.md#règle-daccès](MODELE_DONNEES.md#règle-daccès).

## Règles générales

| Sujet | Règle |
|---|---|
| Adresse de base | `/api` (développement : `http://localhost:3000/api`) |
| Format | JSON (`Content-Type: application/json`), sauf envoi de fichiers (`multipart/form-data`) |
| Authentification | En-tête `Authorization: Bearer <jeton JWT>`. **Toutes les routes l'exigent**, sauf celles marquées « Public » |
| Identifiants | Chaînes de 24 caractères hexadécimaux (ObjectId). Un identifiant mal formé renvoie `400 VALIDATION_ERROR` (le champ fautif est indiqué dans `details`) |
| Dates | Format ISO 8601 (`2026-11-04T18:30:00.000Z`) |
| Pagination | Paramètres `page` (défaut 1) et `limit` (défaut 20, maximum 50). Réponse : `{ "items": [...], "page": 1, "limit": 20, "total": 134 }` |
| Fiche invisible | Une fiche que l'utilisateur n'a pas le droit de voir renvoie `404 SHEET_NOT_FOUND`, comme si elle n'existait pas |

### Format des erreurs

```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Le titre doit contenir au moins 3 caractères.",
    "details": [{ "field": "title", "message": "Au moins 3 caractères" }]
  }
}
```

### Erreurs communes à toutes les routes

| Code HTTP | `code` | Quand |
|---|---|---|
| 400 | `VALIDATION_ERROR` | Contenu de la requête invalide (`details` liste les champs) |
| 400 | `INVALID_JSON` | Corps de requête qui n'est pas un JSON valide |
| 413 | `PAYLOAD_TOO_LARGE` | Corps JSON de plus de 100 Ko |
| 401 | `UNAUTHENTICATED` | Jeton absent, invalide ou expiré |
| 403 | `FORBIDDEN` | Connecté mais pas le droit (rôle, propriétaire) |
| 404 | `ROUTE_NOT_FOUND` | Route inexistante |
| 429 | `TOO_MANY_REQUESTS` | Trop de tentatives (connexion, inscription) |
| 500 | `INTERNAL_ERROR` | Erreur inattendue (aucun détail technique renvoyé) |

### Objets renvoyés

| Objet | Contenu |
|---|---|
| `User` | `id`, `username`, `email`, `role` (`user` ou `moderator`), `program`, `level`, `bio`, `storageUsed` (octets), `createdAt` (seulement pour soi-même). Jamais de mot de passe ni de hash |
| `PublicUser` | `id`, `username`, `program`, `level`, `bio` (`program`, `level` et `bio` valent `null` s'ils ne sont pas renseignés) |
| `Sheet` | `id`, `title`, `description`, `subject`, `level`, `tags`, `owner` (`PublicUser`), `visibility`, `status`, `archivedByModerator`, `files` (`SheetFile[]`), `downloadsCount`, `publishedAt`, `createdAt`, `updatedAt` |
| `SheetSummary` | Comme `Sheet`, sans `description` ; `files` réduit à `fileCount` et `fileTypes` (pour les listes) |
| `SheetFile` | `id`, `originalName`, `mimeType`, `size` (jamais `storageKey`) |
| `Share` | `id`, `targetType`, `target` (`PublicUser` ou `{ id, name }` du groupe), `createdAt` |
| `SharedSheet` | `SheetSummary` avec `sharedBy` (`PublicUser`), `sharedVia` (`"direct"` ou `{ id, name }` du groupe) et `sharedAt` |
| `Group` | `id`, `name`, `description`, `owner` (`PublicUser`), `members` (`PublicUser[]`), `createdAt` |
| `Activity` | `id`, `type`, `actor` (`PublicUser`), `sheet` (`SheetSummary` ou `null`), `targetUser` (`PublicUser` ou `null`), `group` (`{ id, name }` ou `null`), `createdAt` |

---

## Santé

| État | Méthode | Chemin | Accès | Étape |
|---|---|---|---|---|
| ✅ | GET | `/api/health` | Public | 0 |

### `GET /api/health`

- **Paramètre facultatif :** `deep` (`1`, `true`, `0` ou `false`). `deep=1` vérifie aussi MongoDB et le stockage.
- **200** `{ "status": "ok", "uptime": 123.4 }` (`uptime` : secondes depuis le démarrage du serveur)
- **200** avec `deep=1` : `{ "status": "ok", "database": "ok", "storage": "ok" }`
- **503** avec `deep=1`, si la base ou le stockage ne répond pas : `{ "status": "error", "database": "error", "storage": "ok" }` (ce format, plutôt que le format d'erreur habituel, permet de voir quel service est en panne)
- **Erreurs :** `400 VALIDATION_ERROR` si `deep` a une autre valeur.
- **Utilisé par :** la page d'accueil (état du serveur), la vérification de santé de Render.

---

## Authentification

| État | Méthode | Chemin | Accès | Étape |
|---|---|---|---|---|
| ✅ | POST | `/api/auth/register` | Public | 1 |
| ✅ | POST | `/api/auth/login` | Public | 1 |
| ✅ | GET | `/api/auth/me` | Connecté | 1 |

### `POST /api/auth/register`

- **Corps :** `{ "username": "lea.martin", "email": "lea@example.net", "password": "motdepasse1" }`
- **Conditions :**
  - nom d'utilisateur : 3 à 30 caractères `[a-z0-9._-]`, enregistré en minuscules (« Lea.Martin » devient « lea.martin ») ;
  - e-mail valide, enregistré en minuscules ;
  - mot de passe : 8 à 64 caractères, avec au moins une lettre et un chiffre (bcrypt ignore au-delà de 72 octets) ;
  - limité à 10 requêtes par heure et par adresse IP.
- **201** `{ "token": "…", "user": User }` — l'utilisateur est directement connecté.
- **Erreurs :** `400 VALIDATION_ERROR` (champ indiqué dans `details`), `409 USERNAME_TAKEN`, `409 EMAIL_TAKEN`, `429 TOO_MANY_REQUESTS`

### `POST /api/auth/login`

- **Corps :** `{ "email": "lea@example.net", "password": "motdepasse1" }`
- **Conditions :** l'e-mail n'est pas sensible à la casse ; limité à 10 requêtes par 15 minutes et par adresse IP.
- **200** `{ "token": "…", "user": User }` — le jeton expire après `JWT_EXPIRES_IN` (7 jours par défaut).
- **Erreurs :** `400 VALIDATION_ERROR` (champ manquant), `401 INVALID_CREDENTIALS` (même réponse, et même durée de traitement, que l'e-mail soit inconnu ou le mot de passe faux), `429 TOO_MANY_REQUESTS`

### `GET /api/auth/me`

- **200** `User` — l'utilisateur correspondant au jeton, relu en base.
- **Erreurs :** `401 UNAUTHENTICATED` si le jeton est absent, mal formé, invalide, expiré, ou si le compte a été supprimé.
- **Utilisé par :** Angular au chargement de la page, pour retrouver la session enregistrée.

### Jeton de session

- Format JWT signé en **HS256** avec `JWT_SECRET` ; contenu : `sub` (identifiant de l'utilisateur), `role`, `iat`, `exp`. Tout autre algorithme est refusé.
- À envoyer dans l'en-tête `Authorization: Bearer <jeton>` (le mot « Bearer » n'est pas sensible à la casse).

---

## Utilisateurs

| État | Méthode | Chemin | Accès | Étape |
|---|---|---|---|---|
| ✅ | PATCH | `/api/users/me` | Connecté | 1 |
| ✅ | GET | `/api/users/me/quota` | Connecté | 2 |
| ✅ | GET | `/api/users/search` | Connecté | 4 |
| ✅ | GET | `/api/users/:userId` | Connecté | 4 |

### `PATCH /api/users/me`

- **Corps (tout facultatif) :** `{ "program": "MIAGE", "level": "M1", "bio": "…" }`
- **Conditions :**
  - seuls les champs envoyés sont modifiés ;
  - `program` : 60 caractères au maximum ; `bio` : 300 caractères au maximum ; les espaces autour sont retirés ;
  - `level` : `L1`, `L2`, `L3`, `M1`, `M2` ou `other` ;
  - une chaîne vide ou `null` efface la valeur ;
  - **tout autre champ est refusé** (`role`, `email`, `storageUsed`…) : on ne peut pas se donner un rôle.
- **200** `User`
- **Erreurs :** `400 VALIDATION_ERROR`, `401 UNAUTHENTICATED`

### `GET /api/users/me/quota`

- **200** `{ "used": 12582912, "limit": 52428800 }` (en octets ; la limite vaut 50 Mo)
- **Remarque :** le quota est réservé de façon atomique à chaque envoi : deux envois simultanés ne peuvent pas le dépasser.

### `GET /api/users/search?q=lea`

- **Conditions :** `q` de 2 à 30 caractères ; cherche les noms qui **contiennent** `q` (sans tenir compte des majuscules ; les caractères spéciaux sont pris comme du texte) ; s'exclut soi-même ; triés par nom ; 20 résultats au maximum.
- **200** `UserSearchResult[]` = `[{ ...PublicUser, "relation": "none" | "friend" | "request_sent" | "request_received" }]`
- **Erreurs :** `400 VALIDATION_ERROR` (moins de 2 caractères)

### `GET /api/users/:userId`

- **200** `UserProfile` = `PublicUser` avec `relation` (`self` sur mon propre profil) et `publicSheetsCount` (fiches publiées et publiques)
- **Erreurs :** `400 VALIDATION_ERROR` (identifiant mal formé), `404 USER_NOT_FOUND`

---

## Fiches

| État | Méthode | Chemin | Accès | Étape |
|---|---|---|---|---|
| ✅ | POST | `/api/sheets` | Connecté | 2 |
| ✅ | GET | `/api/sheets/mine` | Connecté | 2 |
| ✅ | GET | `/api/sheets/:sheetId` | Règle d'accès | 2 |
| ✅ | PATCH | `/api/sheets/:sheetId` | Propriétaire | 2 |
| ✅ | DELETE | `/api/sheets/:sheetId` | Propriétaire | 2 |
| ✅ | PATCH | `/api/sheets/:sheetId/status` | Propriétaire | 2 |
| ✅ | POST | `/api/sheets/:sheetId/files` | Propriétaire | 2 |
| ✅ | DELETE | `/api/sheets/:sheetId/files/:fileId` | Propriétaire | 2 |
| ✅ | GET | `/api/sheets/:sheetId/files/:fileId/download` | Règle d'accès | 2 |
| ✅ | GET | `/api/storage/memory/:key` | Public, lien signé | 2 (développement et tests uniquement) |
| ✅ | GET | `/api/sheets/recent` | Connecté | 3 |
| ✅ | GET | `/api/sheets/search` | Connecté | 3 |
| ✅ | GET | `/api/sheets/shared-with-me` | Connecté | 5 |
| ✅ | GET | `/api/users/:userId/sheets` | Connecté | 4 |

Toutes les routes `/api/sheets/*` exigent une connexion, vérifiée **avant** de recevoir le moindre fichier. Les chemins fixes (`/mine`, `/recent`, `/search`, `/shared-with-me`) sont déclarés avant `/:sheetId`.

La règle d'accès (`canViewSheet`) tient compte des partages actifs depuis l'étape 5 : une fiche publiée et privée est visible par un ami avec qui elle est partagée, ou par les membres d'un groupe avec lequel elle est partagée. La lecture, le téléchargement, la recherche et les fiches d'un utilisateur l'appliquent.

### `POST /api/sheets`

- **Corps (`multipart/form-data`) :**
  - `title` (requis, 3 à 120 caractères), `description` (2 000 caractères au maximum ; vide = aucune), `subject` (requis), `level` (requis), `visibility` (`public` | `private`, défaut `private`) ;
  - `tags` : tableau JSON en texte (`["sql","jointures"]`) ou liste séparée par des virgules (`sql, jointures`) ; 10 au maximum, 2 à 30 caractères chacun, mis en minuscules, sans doublon ;
  - `files` : 1 à 5 fichiers PDF, PNG ou JPG, 20 Mo au maximum chacun.
- **Conditions :**
  - aucun autre champ n'est accepté (`owner`, `status`…) ;
  - le **contenu réel** de chaque fichier est vérifié (premiers octets) : un texte renommé en `.pdf` est refusé ;
  - le quota de 50 Mo de l'utilisateur ne doit pas être dépassé ;
  - les fichiers sont rangés sous `users/{userId}/{uuid}.{ext}` ; si l'enregistrement échoue, ils sont supprimés et le quota est libéré.
- **201** `Sheet` — à l'état `draft`.
- **Erreurs :** `400 VALIDATION_ERROR`, `400 NO_FILE`, `400 TOO_MANY_FILES`, `413 FILE_TOO_LARGE`, `415 UNSUPPORTED_FILE_TYPE`, `403 QUOTA_EXCEEDED`

### `GET /api/sheets/mine?status=published,reported&page=1&limit=12`

- **Paramètres :** `status` facultatif, un ou plusieurs états séparés par des virgules (`draft`, `published`, `reported`, `archived`) ; pagination.
- **200** `{ "items": SheetSummary[], "page", "limit", "total", "counts": { "draft": 1, "published": 2, "reported": 0, "archived": 0 } }` — mes fiches, les plus récemment modifiées d'abord ; `counts` donne le nombre de fiches de chaque état (pour les onglets de « Mes fiches »).

### `GET /api/sheets/:sheetId`

- **Conditions :** `canViewSheet` (propriétaire ; modérateur si signalée ; publiée et publique ; publiée et partagée avec moi ou un de mes groupes — partages à l'étape 5).
- **200** `Sheet` (l'auteur est renvoyé en `PublicUser`, sans e-mail)
- **Erreurs :** `404 SHEET_NOT_FOUND`

### `PATCH /api/sheets/:sheetId`

- **Corps (tout facultatif) :** `title`, `description`, `subject`, `level`, `tags`, `visibility` (JSON ; mêmes règles que la création, aucun autre champ accepté)
- **Conditions :** propriétaire ; fiche pas à l'état `reported`.
- **200** `Sheet`
- **Erreurs :** `404 SHEET_NOT_FOUND` (fiche invisible), `403 FORBIDDEN` (fiche visible mais pas à moi), `409 SHEET_LOCKED`

### `DELETE /api/sheets/:sheetId`

- **Conditions :** propriétaire.
- **Effets :** supprime la fiche, ses fichiers dans le stockage, ses partages, ses activités et ses signalements, et libère le quota.
- **204** (pas de contenu)
- **Erreurs :** `404 SHEET_NOT_FOUND`, `403 FORBIDDEN`

### `PATCH /api/sheets/:sheetId/status`

- **Corps :** `{ "status": "published" }`
- **Conditions :** propriétaire ; transition autorisée par `sheet.state.ts` (`draft → published`, `published → draft`, `published → archived`, `archived → published` si pas archivée par un modérateur).
- **Effets :** une publication renseigne `publishedAt` et crée (ou remplace) l'activité `sheet.published`.
- **200** `Sheet`
- **Erreurs :** `400 VALIDATION_ERROR` (état inconnu), `403 FORBIDDEN`, `404 SHEET_NOT_FOUND`, `409 INVALID_TRANSITION`, `409 ARCHIVED_BY_MODERATOR`

### `POST /api/sheets/:sheetId/files`

- **Corps (`multipart/form-data`) :** `files` (1 ou plusieurs)
- **Conditions :** propriétaire ; pas plus de 5 fichiers au total ; mêmes vérifications que la création.
- **201** `Sheet`
- **Erreurs :** comme `POST /api/sheets`, plus `409 SHEET_LOCKED`

### `DELETE /api/sheets/:sheetId/files/:fileId`

- **Conditions :** propriétaire ; il doit rester au moins un fichier ; fiche pas à l'état `reported`.
- **Effets :** le fichier est supprimé du stockage et son espace est libéré.
- **200** `Sheet`
- **Erreurs :** `404 FILE_NOT_FOUND`, `409 LAST_FILE`, `409 SHEET_LOCKED`

### `GET /api/sheets/:sheetId/files/:fileId/download`

- **Conditions :** `canViewSheet`.
- **Effets :** incrémente `downloadsCount` (sauf pour le propriétaire).
- **200** `{ "url": "…", "expiresAt": "2026-11-30T00:05:00.000Z" }` — lien signé, valable **5 minutes**, qui télécharge le fichier sous son nom d'origine (`Content-Disposition: attachment`). Le client ouvre ce lien lui-même.
- **Pourquoi pas une redirection 302 :** le navigateur n'envoie pas l'en-tête `Authorization` quand on clique sur un lien ; Angular demande donc le lien avec son jeton, puis l'ouvre (voir [DECISIONS.md](DECISIONS.md), ADR-022).
- **Erreurs :** `404 SHEET_NOT_FOUND`, `404 FILE_NOT_FOUND`

### `GET /api/storage/memory/:key?download=…&expires=…&signature=…`

- **Uniquement quand `STORAGE_DRIVER=memory`** (développement, tests) : sert un fichier du stockage en mémoire, comme le ferait Supabase. En production (Supabase), cette route n'existe pas.
- **Conditions :** signature HMAC valide (clé, nom proposé et date d'expiration) et lien non expiré.
- **200** le fichier, avec son type et `Content-Disposition: attachment`.
- **Erreurs :** `403 INVALID_DOWNLOAD_LINK` (lien modifié ou expiré)

### `GET /api/sheets/recent?limit=12`

- **Conditions :** fiches `published` et `public` (de tous les auteurs, y compris moi), triées par `publishedAt` décroissant. `limit` de 1 à 50, défaut 12.
- **200** `SheetSummary[]` (une fiche dont l'auteur n'existe plus est ignorée)
- **Erreurs :** `400 VALIDATION_ERROR` (limite hors bornes)

### `GET /api/sheets/search`

- **Paramètres (tous facultatifs) :** `q` (mots-clés, 100 caractères au maximum), `subject`, `level`, `fileType` (`pdf` | `image`), `sort` (`relevance` | `recent` | `downloads`, défaut `relevance` si `q`, sinon `recent`), pagination. Un paramètre vide (`?subject=`) compte comme absent.
- **Conditions :** uniquement les fiches visibles (`buildVisibleSheetsFilter`) : publiées et publiques, mes fiches publiées (et, à l'étape 5, publiées et partagées avec moi). Jamais un brouillon, une fiche privée d'un autre, archivée ou signalée.
- **Mots-clés :** recherche plein texte MongoDB dans le titre (poids 10), les mots-clés (5) et la description (1), en français : un mot trouve ses variantes (« jointure » → « jointures »), mais pas un début de mot. `relevance` trie par score ; sans `q`, `relevance` revient à `recent`. `downloads` trie par téléchargements puis par date.
- **200** `Paginated<SheetSummary>`
- **Erreurs :** `400 VALIDATION_ERROR` (valeur inconnue, mots-clés trop longs, page ou limite invalides)

### `GET /api/sheets/shared-with-me?page=1`

- **Conditions :** fiches `published` avec un partage actif vers moi ou un de mes groupes, **sauf les miennes** (partagées avec un de mes groupes), une seule fois chacune (le partage le plus récent), triées par date de partage. Pagination `page` et `limit`.
- **200** `Paginated<SharedSheet>`

### `GET /api/users/:userId/sheets?page=1`

- **Conditions :** fiches de cet utilisateur qui me sont visibles (`buildVisibleSheetsFilter`), les plus récentes d'abord : ses fiches publiques publiées (et, sur mon propre profil, mes fiches publiées privées).
- **200** `Paginated<SheetSummary>`
- **Erreurs :** `404 USER_NOT_FOUND`

---

## Partages

| État | Méthode | Chemin | Accès | Étape |
|---|---|---|---|---|
| ✅ | GET | `/api/sheets/:sheetId/shares` | Propriétaire | 5 |
| ✅ | POST | `/api/sheets/:sheetId/shares` | Propriétaire | 5 |
| ✅ | DELETE | `/api/sheets/:sheetId/shares/:shareId` | Propriétaire | 5 |

### `GET /api/sheets/:sheetId/shares`

- **Conditions :** propriétaire (403 sur une fiche visible qui n'est pas à moi, 404 sinon).
- **200** `Share[]` — partages actifs de la fiche, les plus récents d'abord.

### `POST /api/sheets/:sheetId/shares`

- **Corps :** `{ "targetType": "user", "targetId": "…" }` ou `{ "targetType": "group", "targetId": "…" }`
- **Conditions :** propriétaire ; `user` : doit être un ami (moi-même compris : refusé) ; `group` : le propriétaire doit en être membre ; pas de partage actif identique (vérifié aussi par un index unique partiel). Un partage est possible quel que soit l'état de la fiche, mais il ne donne accès qu'à une fiche publiée. Aucun autre champ accepté.
- **201** `Share`
- **Erreurs :** `400 NOT_A_FRIEND`, `403 NOT_GROUP_MEMBER`, `404 GROUP_NOT_FOUND`, `409 ALREADY_SHARED`

### `DELETE /api/sheets/:sheetId/shares/:shareId`

- **Effets :** renseigne `revokedAt` (le partage reste dans l'historique) ; l'accès est retiré immédiatement, téléchargement compris. Un nouveau partage identique est ensuite possible.
- **204**
- **Erreurs :** `404 SHARE_NOT_FOUND` (inconnu, déjà arrêté ou d'une autre fiche)

---

## Amis

| État | Méthode | Chemin | Accès | Étape |
|---|---|---|---|---|
| ✅ | GET | `/api/friends` | Connecté | 4 |
| ✅ | DELETE | `/api/friends/:userId` | Connecté | 4 |
| ✅ | GET | `/api/friends/requests` | Connecté | 4 |
| ✅ | POST | `/api/friends/requests` | Connecté | 4 |
| ✅ | PATCH | `/api/friends/requests/:requestId` | Destinataire | 4 |
| ✅ | DELETE | `/api/friends/requests/:requestId` | Expéditeur | 4 |

### `GET /api/friends`

- **200** `PublicUser[]` — mes amis (invitations acceptées, dans les deux sens), triés par nom.

### `DELETE /api/friends/:userId`

- **Effets :** supprime l'amitié ; arrête les partages directs dans les deux sens. Ne retire pas l'ami des groupes (le créateur du groupe le fait s'il le souhaite).
- **204**
- **Erreurs :** `404 NOT_FRIENDS`

### `GET /api/friends/requests?direction=received`

- **Paramètres :** `direction` = `received` (défaut) ou `sent`.
- **200** `FriendRequest[]` = `[{ "id", "user": PublicUser, "createdAt" }]` — invitations en attente, les plus récentes d'abord ; `user` est l'autre personne.
- **Erreurs :** `400 VALIDATION_ERROR` (sens inconnu)

### `POST /api/friends/requests`

- **Corps :** `{ "userId": "…" }`
- **Conditions :** pas soi-même ; pas déjà amis ; pas d'invitation en attente dans ce sens. **Si l'autre utilisateur m'avait déjà invité, l'amitié est acceptée directement.** Après un refus, une nouvelle invitation est possible (le même lien est réutilisé). Aucun autre champ que `userId` n'est accepté.
- **201** `{ "id", "status": "pending" | "accepted" }`
- **Erreurs :** `400 CANNOT_FRIEND_SELF`, `404 USER_NOT_FOUND`, `409 ALREADY_FRIENDS`, `409 REQUEST_PENDING`

### `PATCH /api/friends/requests/:requestId`

- **Corps :** `{ "action": "accept" }` ou `{ "action": "decline" }`
- **Conditions :** je suis le destinataire ; invitation en attente.
- **Effets :** `accept` crée l'activité `friendship.accepted`.
- **200** `{ "id", "status" }`
- **Erreurs :** `400 VALIDATION_ERROR` (action inconnue), `404 REQUEST_NOT_FOUND` (inconnue, déjà traitée, ou je n'en suis pas le destinataire)

### `DELETE /api/friends/requests/:requestId`

- **Conditions :** je suis l'expéditeur ; invitation en attente.
- **204**
- **Erreurs :** `404 REQUEST_NOT_FOUND`

---

## Groupes

| État | Méthode | Chemin | Accès | Étape |
|---|---|---|---|---|
| ✅ | GET | `/api/groups` | Connecté | 5 |
| ✅ | POST | `/api/groups` | Connecté | 5 |
| ✅ | GET | `/api/groups/:groupId` | Membre | 5 |
| ✅ | PATCH | `/api/groups/:groupId` | Créateur | 5 |
| ✅ | DELETE | `/api/groups/:groupId` | Créateur | 5 |
| ✅ | POST | `/api/groups/:groupId/members` | Créateur | 5 |
| ✅ | DELETE | `/api/groups/:groupId/members/:userId` | Créateur, ou le membre lui-même | 5 |
| ✅ | GET | `/api/groups/:groupId/sheets` | Membre | 5 |

### `GET /api/groups`

- **200** `Group[]` — les groupes dont je suis membre, par nom.

### `POST /api/groups`

- **Corps :** `{ "name": "BDD M1", "description": "…" }` (nom de 3 à 60 caractères, description de 500 au maximum, vide → `null` ; aucun autre champ accepté)
- **201** `Group` — je suis créateur et premier membre.
- **Erreurs :** `400 VALIDATION_ERROR`

### `GET /api/groups/:groupId`

- **Conditions :** je suis membre (sinon `404 GROUP_NOT_FOUND`).
- **200** `Group`

### `PATCH /api/groups/:groupId`

- **Corps :** `name`, `description` (facultatifs)
- **Conditions :** je suis le créateur (`403 FORBIDDEN` pour un simple membre, `404 GROUP_NOT_FOUND` pour un non-membre).
- **200** `Group`

### `DELETE /api/groups/:groupId`

- **Conditions :** je suis le créateur (403 / 404 comme ci-dessus).
- **Effets :** arrête tous les partages vers ce groupe.
- **204**

### `POST /api/groups/:groupId/members`

- **Corps :** `{ "userId": "…" }`
- **Conditions :** je suis le créateur ; l'utilisateur est mon ami ; pas déjà membre ; 50 membres au maximum.
- **Effets :** crée l'activité `group.member_added`.
- **201** `Group`
- **Erreurs :** `400 NOT_A_FRIEND`, `403 FORBIDDEN` (pas le créateur), `409 ALREADY_MEMBER`, `409 GROUP_FULL`

### `DELETE /api/groups/:groupId/members/:userId`

- **Conditions :** le créateur retire un membre, ou un membre se retire lui-même. Le créateur ne peut pas se retirer.
- **Effets :** le membre perd l'accès aux fiches partagées avec le groupe ; les partages qu'il avait faits vers le groupe sont arrêtés.
- **204**
- **Erreurs :** `403 FORBIDDEN` (un membre retire quelqu'un d'autre), `404 GROUP_NOT_FOUND`, `404 MEMBER_NOT_FOUND`, `409 OWNER_CANNOT_LEAVE`

### `GET /api/groups/:groupId/sheets?page=1`

- **200** `Paginated<SharedSheet>` — fiches publiées partagées (activement) avec ce groupe, par date de partage.
- **Erreurs :** `404 GROUP_NOT_FOUND` (je ne suis pas membre)

---

## Fil d'activité

| État | Méthode | Chemin | Accès | Étape |
|---|---|---|---|---|
| ✅ | GET | `/api/activity/feed` | Connecté | 6 |

### `GET /api/activity/feed?page=1`

- **Conditions :** activités de mes amis, des 90 derniers jours, plus récentes d'abord. Une activité `sheet.published` n'apparaît que si la fiche m'est visible (règle d'accès, partages compris). Une activité `friendship.accepted` apparaît si l'un des deux est mon ami. Une activité `group.member_added` n'apparaît que si je fais partie du groupe. Mes propres activités n'y sont pas. Pagination `page` et `limit` (défaut 20).
- **Origine :** les activités sont enregistrées par le bus d'événements lors d'une publication (`PATCH /api/sheets/:sheetId/status`), d'une amitié acceptée (réponse à une invitation, ou invitation croisée) et d'un ajout à un groupe.
- **200** `Paginated<Activity>`
- **Erreurs :** `400 VALIDATION_ERROR` (pagination invalide), `401 UNAUTHENTICATED`

---

## Modération

| État | Méthode | Chemin | Accès | Étape |
|---|---|---|---|---|
| ✅ | POST | `/api/sheets/:sheetId/reports` | Règle d'accès, sauf propriétaire | 7 |
| ✅ | GET | `/api/moderation/sheets` | Modérateur | 7 |
| ✅ | PATCH | `/api/moderation/sheets/:sheetId` | Modérateur | 7 |

### `POST /api/sheets/:sheetId/reports`

- **Corps :** `{ "reason": "copyright", "comment": "…" }` — `reason` parmi `inappropriate`, `copyright`, `spam`, `other`.
- **Corps (suite) :** `comment` facultatif, 500 caractères au maximum, vide → `null` ; aucun autre champ accepté.
- **Conditions :** fiche visible (sinon 404) ; je ne suis pas le propriétaire ; un seul signalement par personne et par fiche.
- **Effets :** au 3e signalement ouvert, la fiche publiée passe à `reported` : elle disparaît de la recherche, des fiches récentes, des profils et du fil, et ne peut plus être modifiée par son propriétaire (`409 SHEET_LOCKED`).
- **201** `{ "id", "sheetStatus": "published" | "reported" }`
- **Erreurs :** `400 VALIDATION_ERROR`, `403 CANNOT_REPORT_OWN_SHEET`, `404 SHEET_NOT_FOUND`, `409 ALREADY_REPORTED`

### `GET /api/moderation/sheets?page=1`

- **Conditions :** rôle `moderator`.
- **200** `Paginated<ModerationSheet>` = `Paginated<SheetSummary & { reports: [{ reason, comment, reporter: PublicUser, createdAt }] }>` — fiches à l'état `reported`, les plus anciennes d'abord, avec leurs signalements **ouverts**.
- **Erreurs :** `401 UNAUTHENTICATED`, `403 FORBIDDEN` (pas modérateur)

### `PATCH /api/moderation/sheets/:sheetId`

- **Corps :** `{ "decision": "restore" }` ou `{ "decision": "archive" }`
- **Conditions :** rôle `moderator` ; fiche à l'état `reported`.
- **Effets :** `restore` → fiche `published`, signalements `rejected` ; `archive` → fiche `archived`, `archivedByModerator = true`, signalements `accepted`.
- **200** `Sheet`
- **Erreurs :** `400 VALIDATION_ERROR` (décision inconnue), `403 FORBIDDEN` (pas modérateur), `404 SHEET_NOT_FOUND`, `409 INVALID_TRANSITION` (fiche qui n'est pas signalée)
- **Remarque :** un modérateur peut ouvrir une fiche signalée (`GET /api/sheets/:sheetId`) et télécharger ses fichiers pour l'examiner.

---

## Favoris (bonus)

| État | Méthode | Chemin | Accès | Étape |
|---|---|---|---|---|
| 🔲 | GET | `/api/sheets/favorites` | Connecté | 8 |
| 🔲 | PUT | `/api/sheets/:sheetId/favorite` | Règle d'accès | 8 |
| 🔲 | DELETE | `/api/sheets/:sheetId/favorite` | Connecté | 8 |

- `PUT` ajoute la fiche à mes favoris (sans effet si elle y est déjà) → **204**.
- `DELETE` la retire → **204**.
- `GET` → `Paginated<SheetSummary>` des favoris encore visibles.
