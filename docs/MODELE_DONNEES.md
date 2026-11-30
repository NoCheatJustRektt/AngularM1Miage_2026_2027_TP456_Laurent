# Modèle de données

> Base : **MongoDB Atlas**, schémas définis avec **Mongoose** dans `server/src/modules/*/*.model.ts`.
> Les fichiers eux-mêmes sont dans **Supabase Storage** : MongoDB ne contient que leurs informations (nom, type, taille, chemin de stockage).
>
> État : 🔲 prévu · ✅ implémenté

## Vue d'ensemble

```mermaid
erDiagram
    USER ||--o{ SHEET : "possède"
    USER ||--o{ FRIENDSHIP : "envoie / reçoit"
    USER ||--o{ GROUP : "crée"
    GROUP }o--o{ USER : "a pour membres"
    SHEET ||--o{ SHARE : "est partagée par"
    SHARE }o--o| USER : "avec un ami"
    SHARE }o--o| GROUP : "avec un groupe"
    SHEET ||--o{ REPORT : "est signalée par"
    USER ||--o{ REPORT : "signale"
    USER ||--o{ ACTIVITY : "est l'auteur de"
    SHEET ||--|{ SHEET_FILE : "contient (1 à 5)"
```

| Collection | Rôle | État |
|---|---|---|
| `users` | Comptes utilisateurs | ✅ étape 1 |
| `sheets` | Fiches, avec leurs fichiers (sous-documents) | ✅ |
| `friendships` | Invitations et liens d'amitié | ✅ |
| `groups` | Groupes de révision | ✅ |
| `shares` | Partages d'une fiche avec un ami ou un groupe | ✅ |
| `reports` | Signalements | ✅ |
| `activities` | Événements du fil d'activité | ✅ |
| `favorites` | Fiches mises en favori (bonus) | 🔲 |

Tous les documents ont `_id` (ObjectId) et, sauf mention contraire, `createdAt` et `updatedAt` (option `timestamps` de Mongoose). Dans l'API, `_id` est renvoyé sous le nom `id`.

---

## `users`

| Champ | Type | Contraintes |
|---|---|---|
| `username` | string | Requis, unique, 3 à 30 caractères, `[a-z0-9._-]`, enregistré en minuscules |
| `email` | string | Requis, unique, enregistré en minuscules |
| `passwordHash` | string | Requis, hash bcrypt (coût `BCRYPT_ROUNDS`, 12 par défaut), **jamais renvoyé** (`select: false`) |
| `role` | `'user'` \| `'moderator'` | Requis, défaut `'user'` |
| `program` | string \| null | Filière (ex. « MIAGE »), 60 caractères au maximum, défaut `null` |
| `level` | `Level` \| null | Voir les valeurs plus bas, défaut `null` |
| `bio` | string \| null | 300 caractères au maximum, défaut `null` |
| `storageUsed` | number | Octets utilisés, ≥ 0, défaut 0. Réservé de façon atomique avant chaque envoi (`findOneAndUpdate` sous condition `storageUsed ≤ USER_QUOTA_BYTES − taille`, 50 Mo), libéré à chaque suppression sans jamais descendre sous 0 |
| `createdAt`, `updatedAt` | Date | Ajoutés par Mongoose |

**Index :** `username` (unique), `email` (unique). Si deux inscriptions simultanées passent la vérification préalable, c'est l'index unique qui tranche (erreur MongoDB `11000` traduite en `409`).

**Règles partagées :** les longueurs et formats sont définis une seule fois dans `shared/src/constants/user.constants.ts`, utilisés par le schéma Mongoose, la validation Zod et les formulaires Angular.

**Modérateurs :** il n'y a pas de route pour devenir modérateur. Le rôle est donné par un script (`npm run make-moderator -- <email>`, avec une vraie base : `MONGODB_URI`) ou directement dans la base. Avec la base en mémoire du développement, un compte modérateur de démonstration est créé au démarrage (ADR-028, ADR-030).

## `sheets`

| Champ | Type | Contraintes |
|---|---|---|
| `title` | string | Requis, 3 à 120 caractères |
| `description` | string | Facultatif, 2 000 caractères au maximum |
| `subject` | `Subject` | Requis — voir les valeurs plus bas |
| `level` | `Level` | Requis |
| `tags` | string[] | 0 à 10, chacun 2 à 30 caractères, en minuscules, sans doublon |
| `owner` | ObjectId → `users` | Requis |
| `visibility` | `'public'` \| `'private'` | Requis, défaut `'private'` |
| `status` | `'draft'` \| `'published'` \| `'reported'` \| `'archived'` | Défaut `'draft'` |
| `archivedByModerator` | boolean | Défaut `false`. Si `true`, le propriétaire ne peut pas republier |
| `files` | `SheetFile[]` | 1 à 5 éléments |
| `downloadsCount` | number | Défaut 0 |
| `publishedAt` | Date | null | Renseignée à chaque publication, défaut `null` |
| `createdAt`, `updatedAt` | Date | Ajoutés par Mongoose |

### Sous-document `SheetFile`

| Champ | Type | Contraintes |
|---|---|---|
| `_id` | ObjectId | Identifiant du fichier dans la fiche |
| `storageKey` | string | Chemin dans Supabase : `users/{userId}/{uuid}.{ext}` |
| `originalName` | string | Nom d'origine, nettoyé, 255 caractères au maximum |
| `mimeType` | `'application/pdf'` \| `'image/png'` \| `'image/jpeg'` | Vérifié sur le contenu réel du fichier |
| `size` | number | Octets, 20 Mo au maximum |

**Index :**
- texte : `title` (poids 10), `tags` (poids 5), `description` (poids 1), langue française : utilisé par la recherche (`$text`), qui reconnaît les mots entiers et leurs variantes (« jointure » trouve « jointures »), pas les débuts de mots ;
- `{ status: 1, visibility: 1, publishedAt: -1 }` pour les fiches récentes ;
- `{ owner: 1, status: 1, updatedAt: -1 }` pour « Mes fiches » ;
- `{ subject: 1, level: 1 }` pour les filtres.

## `friendships`

| Champ | Type | Contraintes |
|---|---|---|
| `requester` | ObjectId → `users` | Celui qui invite |
| `recipient` | ObjectId → `users` | Celui qui est invité |
| `pairKey` | string | Les deux identifiants triés et joints (`idA_idB`). Garantit **un seul lien** par paire |
| `status` | `'pending'` \| `'accepted'` \| `'declined'` | Défaut `'pending'` |
| `respondedAt` | Date \| null | Date d'acceptation ou de refus |
| `createdAt`, `updatedAt` | Date | Ajoutés par Mongoose |

**Index :** `pairKey` (unique), `{ recipient: 1, status: 1 }`, `{ requester: 1, status: 1 }`.

Retirer un ami supprime le document ; annuler une invitation aussi. Un refus le passe à `declined`, ce qui permet de réinviter plus tard (le document est alors réutilisé, dans le sens de la nouvelle invitation). Si deux invitations croisées arrivent en même temps, l'index unique sur `pairKey` refuse la seconde création, qui est rejouée et devient une acceptation.

**Lien entre deux utilisateurs** (`relation`, calculé, non stocké) : `self` (moi), `none`, `friend` (`accepted`), `request_sent` (`pending`, je suis `requester`), `request_received` (`pending`, je suis `recipient`). Un refus redonne `none`.

## `groups`

| Champ | Type | Contraintes |
|---|---|---|
| `name` | string | Requis, 3 à 60 caractères |
| `description` | string | Facultatif, 500 caractères au maximum |
| `owner` | ObjectId → `users` | Le créateur |
| `members` | ObjectId[] → `users` | Contient toujours le créateur, 50 membres au maximum ; ajout par `$addToSet` (pas de doublon) |
| `createdAt`, `updatedAt` | Date | Ajoutés par Mongoose |

**Index :** `members` (pour retrouver « mes groupes »).

## `shares`

| Champ | Type | Contraintes |
|---|---|---|
| `sheet` | ObjectId → `sheets` | Requis |
| `sharedBy` | ObjectId → `users` | Le propriétaire de la fiche |
| `targetType` | `'user'` \| `'group'` | Requis |
| `targetUser` | ObjectId → `users` | Requis si `targetType = 'user'` |
| `targetGroup` | ObjectId → `groups` | Requis si `targetType = 'group'` |
| `revokedAt` | Date \| null | `null` tant que le partage est actif |
| `createdAt`, `updatedAt` | Date | Ajoutés par Mongoose ; `createdAt` est la date de partage |

Un partage arrêté n'est **pas supprimé** : `revokedAt` est renseigné, ce qui garde un historique.

**Index :**
- unique partiel `{ sheet, targetType, targetUser, targetGroup }` quand `revokedAt` est `null` (pas deux partages actifs identiques). La condition s'écrit `{ revokedAt: { $type: 'null' } }` : MongoDB n'accepte pas une égalité à `null` dans un index partiel. `targetUser` et `targetGroup` valent `null` quand ils ne servent pas, pour que la clé soit complète ;
- `{ targetUser: 1, revokedAt: 1 }` et `{ targetGroup: 1, revokedAt: 1 }` pour « Partagées avec moi ».

## `reports`

| Champ | Type | Contraintes |
|---|---|---|
| `sheet` | ObjectId → `sheets` | Requis |
| `reporter` | ObjectId → `users` | Requis |
| `reason` | `'inappropriate'` \| `'copyright'` \| `'spam'` \| `'other'` | Requis |
| `comment` | string | Facultatif, 500 caractères au maximum |
| `status` | `'open'` \| `'accepted'` \| `'rejected'` | Défaut `'open'` |
| `resolvedBy` | ObjectId → `users` | Le modérateur |
| `resolvedAt` | Date | |

**Index :** `{ sheet, reporter }` (unique : un seul signalement par personne et par fiche), `{ status: 1, createdAt: 1 }`.

**Seuil :** au 3e signalement **ouvert** (`REPORT_THRESHOLD`), une fiche publiée passe à `reported` (mise à jour atomique, seulement si elle est encore publiée). Une décision du modérateur ferme tous les signalements ouverts (`rejected` pour une republication, `accepted` pour un archivage) : une fiche republiée a besoin de 3 nouveaux signalements pour revenir en modération. Supprimer une fiche supprime ses signalements.

## `activities`

| Champ | Type | Contraintes |
|---|---|---|
| `actor` | ObjectId → `users` | Qui a fait l'action |
| `type` | `ActivityType` | Voir ci-dessous |
| `sheet` | ObjectId → `sheets` | Selon le type |
| `targetUser` | ObjectId → `users` | Selon le type |
| `group` | ObjectId → `groups` | Selon le type |
| `createdAt` | Date | Pas de `updatedAt` |

| `ActivityType` | Signification | Champs utilisés |
|---|---|---|
| `sheet.published` | `actor` a publié `sheet` | `sheet` |
| `friendship.accepted` | `actor` et `targetUser` sont devenus amis | `targetUser` |
| `group.member_added` | `actor` a ajouté `targetUser` au groupe `group` | `targetUser`, `group` |

**Index :** `{ actor: 1, createdAt: -1 }`, et un index TTL qui supprime les activités de plus de 90 jours (`ACTIVITY_RETENTION_DAYS`).

Les champs qui ne servent pas à un type valent `null`.

**Ce que le fil montre** (`activity.service.ts`), parmi les activités des 90 derniers jours :
- `sheet.published` d'un ami, seulement si la fiche m'est **visible** aujourd'hui (règle d'accès ci-dessous, partages compris) ;
- `friendship.accepted` dont l'un des deux est mon ami (pas celle que j'ai moi-même acceptée) ;
- `group.member_added` par un ami, seulement si **je fais partie du groupe** (la composition des autres groupes reste privée).

**Tenue à jour** (écouteurs du bus d'événements) : une seule activité `sheet.published` par fiche (une republication remplace la précédente) ; supprimer une fiche supprime ses activités ; retirer un ami supprime l'activité « sont maintenant amis » ; supprimer un groupe supprime ses activités.

## `favorites` (bonus)

| Champ | Type | Contraintes |
|---|---|---|
| `user` | ObjectId → `users` | |
| `sheet` | ObjectId → `sheets` | |

**Index :** `{ user, sheet }` (unique).

---

## Valeurs fixes (dans `shared/src/constants/`)

| Type | Valeurs |
|---|---|
| `Level` | `L1`, `L2`, `L3`, `M1`, `M2`, `other` |
| `Subject` | `computer-science`, `mathematics`, `management`, `economics`, `law`, `languages`, `physics`, `chemistry`, `biology`, `other` (libellés français dans l'interface) |
| Types de fichier acceptés | `application/pdf`, `image/png`, `image/jpeg` |
| Taille maximale d'un fichier | 20 Mo (`MAX_FILE_SIZE_MB`) |
| Fichiers par fiche | 1 à 5 |
| Quota par utilisateur | 50 Mo (`USER_QUOTA_MB`) |
| Seuil de signalements | 3 (`REPORT_THRESHOLD`) |

---

## Cycle de vie d'une fiche

```mermaid
stateDiagram-v2
    [*] --> draft : création
    draft --> published : publier (propriétaire)
    published --> draft : dépublier (propriétaire)
    published --> archived : archiver (propriétaire)
    archived --> published : republier (propriétaire, sauf si archivée par un modérateur)
    published --> reported : 3e signalement (automatique)
    reported --> published : republier (modérateur)
    reported --> archived : archiver (modérateur)
```

| Transition | Qui | Conditions | Effets |
|---|---|---|---|
| `draft → published` | Propriétaire | Au moins 1 fichier | `publishedAt` = maintenant ; activité `sheet.published` |
| `published → draft` | Propriétaire | — | La fiche disparaît pour les autres |
| `published → archived` | Propriétaire | — | La fiche disparaît pour les autres |
| `archived → published` | Propriétaire | `archivedByModerator = false` | `publishedAt` = maintenant |
| `published → reported` | Système | Nombre de signalements `open` ≥ `REPORT_THRESHOLD` | Masquée de la recherche ; modification bloquée |
| `reported → published` | Modérateur | — | Signalements passés à `rejected` |
| `reported → archived` | Modérateur | — | Signalements passés à `accepted` ; `archivedByModerator = true` |

Toute autre transition est refusée avec l'erreur `409 INVALID_TRANSITION`. La suppression d'une fiche est possible à tout moment par son propriétaire.

Ces règles sont codées dans `server/src/modules/sheets/sheet.state.ts` (table des transitions + `assertTransition`).

---

## Règle d'accès

C'est la règle centrale du projet. Elle est codée **à un seul endroit** : `server/src/modules/sheets/sheet.policy.ts`.

### Pour une fiche donnée : `canViewSheet(user, sheet)`

Un utilisateur peut voir une fiche si **au moins une** de ces conditions est vraie :

1. il en est le **propriétaire** (quel que soit l'état) ;
2. il est **modérateur** et la fiche est **signalée** ;
3. la fiche est **publiée** et **publique** ;
4. la fiche est **publiée** et il existe un **partage actif** (`revokedAt = null`) :
   - vers lui directement, **ou**
   - vers un **groupe dont il est membre**.

Sinon, l'API répond `404 SHEET_NOT_FOUND`, sans révéler que la fiche existe.

### Pour une fiche donnée, côté code

`sheet.service.ts` ne cherche un partage actif (`hasActiveShare`, dans `shares/share-access.ts`) que si la réponse en dépend : fiche publiée et privée d'un autre utilisateur.

### Pour une liste de fiches : `buildVisibleSheetsFilter(user, { sharedSheetIds })`

Pour la recherche et « Partagées avec moi », la même règle est traduite en **requête MongoDB**, utilisée partout. Les fiches récentes, elles, ne montrent que les fiches **publiées et publiques** (un sous-ensemble). Une fiche signalée n'apparaît dans aucune liste, même pour un modérateur (il les retrouve dans sa file, étape 7) :

```ts
// sharedSheetIds : fiches partagées avec l'utilisateur ou un de ses groupes (partages actifs, étape 5).
// La branche _id n'est ajoutée que s'il y en a.
{
  status: 'published',
  $or: [
    { visibility: 'public' },
    { owner: userId },
    { _id: { $in: sharedSheetIds } },
  ],
}
```

### Modification : `canEditSheet(user, sheet)`

Seul le **propriétaire** peut modifier, changer l'état, partager ou supprimer sa fiche. La modification est bloquée tant que la fiche est **signalée**.

### Effets en cascade

| Événement | Conséquence |
|---|---|
| Un ami est retiré | Les partages directs entre les deux utilisateurs sont arrêtés |
| Un membre quitte un groupe ou en est retiré | Il perd l'accès aux fiches partagées avec ce groupe (automatique, par la règle) ; **les partages qu'il avait faits vers ce groupe sont arrêtés** |
| Un groupe est supprimé | Les partages vers ce groupe sont arrêtés |
| Une fiche est supprimée | Ses fichiers sont supprimés de Supabase ; ses partages, signalements, activités et favoris sont supprimés ; le quota du propriétaire est libéré |
