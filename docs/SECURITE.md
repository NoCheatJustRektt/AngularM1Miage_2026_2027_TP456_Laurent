# Sécurité

> Mesures de sécurité prévues pour StudyShare et leur état.
> État : 🔲 prévue · ✅ en place et testée

## 1. Comptes et mots de passe

| Mesure | Détail | État |
|---|---|---|
| Mots de passe hachés | Hash **bcrypt** (bibliothèque `bcryptjs`, coût `BCRYPT_ROUNDS` = 12 par défaut, sel aléatoire par mot de passe). Le mot de passe en clair n'est jamais stocké ni journalisé (testé) | ✅ |
| Champ protégé | `passwordHash` a `select: false` dans Mongoose et les mappers ne le renvoient jamais, même s'il a été chargé (testé) | ✅ |
| Règles de mot de passe | 8 à 64 caractères, au moins une lettre et un chiffre (limite haute : bcrypt ignore au-delà de 72 octets) | ✅ |
| Message de connexion neutre | « E-mail ou mot de passe incorrect. » dans les deux cas (testé) | ✅ |
| Temps de réponse neutre | Pour un e-mail inconnu, le mot de passe est quand même comparé à un hash de référence : la réponse prend le même temps et ne révèle pas si le compte existe | ✅ |
| Limitation des tentatives | `express-rate-limit` : 10 connexions par 15 minutes et 10 inscriptions par heure, par adresse IP ; 429 au-delà (testé). En production, `trust proxy` est activé pour lire la vraie IP derrière le proxy de Render | ✅ |
| Rôle non modifiable | `PATCH /api/users/me` refuse tout champ autre que filière, niveau et présentation : impossible de se donner le rôle modérateur (testé) | ✅ |
| Comptes de démonstration | Identifiants publics (`README.md`), créés **seulement** quand l'API tourne avec la base en mémoire (aucune `MONGODB_URI`, donc jamais en production, où `MONGODB_URI` est obligatoire) : un étudiant (rôle `user`) et un modérateur. Mots de passe hachés comme les autres, jamais écrits dans les journaux (ADR-028, ADR-030) | ✅ |

## 2. Jeton d'authentification (JWT)

| Mesure | Détail | État |
|---|---|---|
| Signature | HS256 avec `JWT_SECRET` : obligatoire en production, 32 caractères minimum (64 conseillés), différent par environnement. Seul HS256 est accepté à la vérification : un jeton « alg: none » ou signé avec un autre secret est refusé (testé) | ✅ |
| Durée de vie | `JWT_EXPIRES_IN`, 7 jours par défaut. Contenu limité à `sub` (id utilisateur) et `role` ; un jeton expiré est refusé (testé) | ✅ |
| Vérification | `requireAuth` vérifie la signature et l'expiration, puis recharge l'utilisateur : un compte supprimé perd l'accès (testé) | ✅ |
| Secret en développement | Sans `JWT_SECRET`, un secret aléatoire est généré à chaque démarrage (jamais de secret écrit en dur dans le code) | ✅ |
| Stockage côté navigateur | `localStorage` (choix assumé, voir [DECISIONS.md](DECISIONS.md#adr-008--authentification-par-jwt-en-en-tête-bearer)). Contrepartie : se protéger contre le XSS (section 6). Si le stockage est bloqué, l'application ne plante pas | ✅ |
| Envoi limité | L'interceptor n'ajoute le jeton **qu'aux requêtes vers l'API**, jamais vers Supabase ou un autre site (testé) | ✅ |
| Déconnexion | Le jeton est effacé du navigateur ; une réponse 401 à une requête authentifiée déconnecte automatiquement (testé) | ✅ |
| Redirection après connexion | Le paramètre `returnUrl` n'accepte que des adresses internes (`/…`, pas `//autre-site`) : pas de redirection vers un site pirate (testé) | ✅ |

## 3. Droits d'accès

| Mesure | Détail | État |
|---|---|---|
| Règle centralisée | Toute lecture de fiche passe par `sheet.policy.ts` : `canViewSheet` et `canEditSheet` pour une fiche ; `buildVisibleSheetsFilter` pour la recherche (testé sur une vraie base : brouillons, fiches privées, archivées et signalées n'apparaissent jamais) | ✅ |
| Pas de fuite d'existence | Une fiche non visible renvoie **404**, pas 403 (`findVisibleSheet`). Une fiche visible mais pas à soi renvoie 403 pour une modification (`findEditableSheet`) | ✅ |
| Propriétaire uniquement | Modifier, changer l'état, gérer les fichiers, supprimer : vérifié côté serveur (testé), jamais seulement en masquant un bouton. Partager : étape 5 | ✅ |
| Rôle modérateur | `requireRole('moderator')` sur `/api/moderation/*` (403 sinon, testé) ; le rôle ne peut pas être changé par l'API, seulement par le script `make-moderator` (accès à la base nécessaire). Côté Angular, `roleGuard` n'est qu'un confort | ✅ |
| Signalements | Seulement sur une fiche visible, pas la sienne, une fois par personne (index unique) : un utilisateur seul ne peut pas faire tomber une fiche. Le passage à « signalée » est atomique | ✅ |
| Pages réservées | Côté Angular, `authGuard` renvoie vers la connexion ; ce n'est qu'un confort : chaque route de l'API vérifie elle-même le jeton | ✅ |
| Partage limité | Partage seulement avec un ami ou un groupe dont on est membre, par le propriétaire de la fiche (testé) ; un partage ne rend jamais visible un brouillon, une fiche archivée ou signalée | ✅ |
| Arrêt du partage effectif | Arrêter un partage, retirer un ami, quitter ou supprimer un groupe retire l'accès **immédiatement** : la règle est recalculée à chaque requête (lecture, téléchargement, listes). Les liens de téléchargement déjà délivrés expirent en 5 minutes au plus | ✅ |
| Groupes | Un groupe n'est visible que par ses membres (404 sinon) ; seul le créateur le modifie, le supprime et ajoute des membres, et seulement parmi ses amis | ✅ |
| Amitiés | Seul le destinataire répond à une invitation, seul l'expéditeur l'annule (404 sinon, sans dire qu'elle existe) ; on ne peut pas s'inviter soi-même ; un seul lien par paire (index unique) | ✅ |
| Fil d'activité | Une fiche n'y apparaît que si le lecteur peut la voir (même règle d'accès, partages compris) ; un ajout à un groupe n'y apparaît que pour les membres de ce groupe ; les activités devenues fausses (fiche supprimée, amitié rompue, groupe supprimé) sont retirées (testé) | ✅ |
| Profils publics | Les profils, la recherche d'utilisateurs et les invitations ne renvoient que `PublicUser` : jamais d'e-mail, de rôle ni de quota (testé) | ✅ |
| Tests dédiés | Chaque cas de la règle d'accès a un test, y compris les refus et les partages directs et de groupe (`sheet.policy.spec.ts`, `sheet.routes.spec.ts`, `share.routes.spec.ts`, `group.routes.spec.ts`) | ✅ |

## 4. Fichiers

| Mesure | Détail | État |
|---|---|---|
| Types acceptés | PDF, PNG, JPG uniquement (415 `UNSUPPORTED_FILE_TYPE` sinon) | ✅ |
| Vérification du contenu réel | Bibliothèque `file-type` : on lit les premiers octets, on ne fait pas confiance à l'extension ni au type annoncé par le navigateur (testé avec un faux PDF) | ✅ |
| Tailles | 20 Mo par fichier (413), 5 fichiers par fiche (400), 50 Mo par utilisateur (403 `QUOTA_EXCEEDED`). Le quota est réservé par **une seule opération atomique** : deux envois simultanés ne peuvent pas le dépasser (testé) | ✅ |
| Nom de stockage | `users/{userId}/{uuid}.{ext}` : le nom d'origine n'est **jamais** utilisé comme chemin (pas de `../`, pas de collision) | ✅ |
| Nom d'origine nettoyé | Caractères de contrôle et séparateurs retirés, 255 caractères maximum ; affiché comme texte, jamais comme HTML (`sanitizeFileName`, testé) | ✅ |
| Bucket privé | Aucun fichier n'est accessible sans URL signée. Le code n'utilise que des liens signés ; le bucket doit être créé **privé** dans Supabase (voir [DEPLOIEMENT.md](DEPLOIEMENT.md)). En développement, les liens du stockage en mémoire sont signés par HMAC et vérifiés par `/api/storage/memory/:key` (403 si la signature est fausse ou expirée) | ✅ |
| URL signée courte | Valable 5 minutes, générée après vérification de la règle d'accès. Arrêter un partage est donc effectif. L'URL est renvoyée en JSON, jamais écrite dans les journaux | ✅ |
| Pas d'orphelins | Si l'envoi ou l'enregistrement en base échoue, les fichiers envoyés sont supprimés et le quota libéré (testé dans `sheet.service.spec.ts`). La suppression d'une fiche ou d'un fichier supprime aussi le fichier stocké | ✅ |
| Téléchargement forcé | Les fichiers sont servis en téléchargement (`Content-Disposition: attachment`), pas exécutés dans le navigateur (option `download` de Supabase ; `res.attachment` en mémoire) | ✅ |

## 5. Secrets et configuration

| Mesure | Détail | État |
|---|---|---|
| Fichier `.env` | Jamais committé (`.gitignore`). Le dépôt contient seulement `server/.env.example`, sans valeur secrète | ✅ |
| Validation au démarrage | `config/env.ts` refuse de démarrer si une variable manque ou est invalide ; en production, `MONGODB_URI`, `CORS_ORIGIN` et `JWT_SECRET` sont obligatoires et `STORAGE_DRIVER` doit valoir `supabase` (avec `SUPABASE_URL` et `SUPABASE_SERVICE_ROLE_KEY`) | ✅ |
| Clé Supabase `service_role` | Donne tous les droits sur le stockage : **uniquement côté serveur**, dans les variables Render. Jamais dans Angular, jamais dans Git. Lue seulement par `config/env.ts` et passée à `SupabaseStorage` | ✅ |
| MongoDB Atlas | Utilisateur dédié avec droits limités à la base du projet ; mot de passe long et aléatoire. Render n'ayant pas d'IP fixe, l'accès réseau est ouvert (`0.0.0.0/0`) : la sécurité repose sur ces identifiants | 🔲 |
| Journaux | Ne contiennent ni mot de passe, ni jeton, ni clé, ni URL signée : l'API ne journalise pas les requêtes, seulement le démarrage, les erreurs inattendues et la cause d'un stockage Supabase indisponible (message de Supabase et nom du bucket, jamais la clé) (revue du 2026-11-30, étape 8) | ✅ |
| `JWT_SECRET` en production | **Généré par Render** (`generateValue: true` dans `render.yaml`) : il n'est jamais tapé, copié ni connu en dehors du service | ✅ |
| Secrets du Blueprint | `render.yaml` ne contient aucune valeur secrète : `MONGODB_URI`, `SUPABASE_URL` et `SUPABASE_SERVICE_ROLE_KEY` sont déclarées `sync: false` et saisies dans Render à la création | ✅ |
| Dépôt Git | Revue du 2026-11-30 : aucune clé, aucun jeton ni URI avec identifiants dans les fichiers suivis par Git | ✅ |
| Pas de faux secrets dans le code | Les tests et exemples n'utilisent jamais de valeur qui ressemble à un secret (voir [CONVENTIONS.md](CONVENTIONS.md#7-tests)) | ✅ |

### Incident du 2026-11-04 : alerte GitHub « MongoDB Atlas Database URI with credentials »

- **Ce qui s'est passé :** au premier push, le *secret scanning* de GitHub a signalé `server/src/config/env.spec.ts`, ligne 30 (commit `835d65d`). Le test utilisait l'URI `mongodb+srv://app:secret@cluster0.mongodb.net/studyshare`.
- **Gravité :** **aucune fuite réelle.** C'était une valeur inventée pour le test : aucun cluster ni compte Atlas n'existe encore pour le projet (ils seront créés à l'étape 8). Il n'y a donc rien à révoquer.
- **Correction :** les tests utilisent maintenant des URI sans identifiants sur le domaine réservé `example.net`, et une règle a été ajoutée aux conventions.
- **Historique git :** la valeur reste visible dans l'ancien commit. Réécrire l'historique de `main` (déjà poussé) n'est pas justifié pour une valeur fictive ; l'alerte est à fermer sur GitHub avec le motif « Used in tests ».

## 6. Protection de l'application web

| Mesure | Détail | État |
|---|---|---|
| En-têtes HTTP | `helmet` sur l'API (testé dans `app.spec.ts`) | ✅ |
| CORS | Seule l'adresse du front (`CORS_ORIGIN`) est autorisée (testé dans `app.spec.ts`) | ✅ |
| XSS | Angular échappe automatiquement le contenu affiché ; `innerHTML` et `bypassSecurityTrust*` interdits avec du contenu utilisateur. Revue du 2026-11-30 : aucun `innerHTML`, `outerHTML`, `document.write` ni `bypassSecurityTrust*` dans le client | ✅ |
| En-têtes du site Angular | Sur le site statique Render (`render.yaml`) : `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY` (pas d'affichage dans un cadre d'un autre site), `Referrer-Policy: strict-origin-when-cross-origin`. Pas encore de `Content-Security-Policy` (les styles en ligne d'Angular Material et les polices Google demandent une mise au point) | ✅ |
| Injection MongoDB | Toutes les entrées passent par Zod (middleware `validate` en place) ; option `sanitizeFilter` de Mongoose activée dans `core/db.ts` : un opérateur `$` voulu par le code doit être marqué `mongoose.trusted(...)` (quota, filtre par états, ADR-024) ; les paramètres de recherche sont validés (listes de valeurs, longueur) ; les mots-clés ne sont qu'une chaîne passée à `$search`, jamais un opérateur ; la recherche d'utilisateurs **échappe** le texte tapé avant d'en faire une expression régulière (testé avec `.*`) | ✅ |
| Taille des requêtes | `express.json({ limit: '100kb' })` (413 au-delà) ; Multer limite les fichiers (20 Mo, 5 fichiers) et les champs texte | ✅ |
| Erreurs | Les erreurs inattendues renvoient `INTERNAL_ERROR` sans pile d'appels ni détail technique (testé) | ✅ |
| HTTPS | Fourni par Render pour le front et l'API | 🔲 |

## 7. Dépendances

- `npm audit` lancé à chaque étape ; les failles « high » et « critical » sont corrigées avant de déployer.
- Audit du 2026-11-04 (étape 0) : aucune faille « high » ou « critical ». 15 alertes « moderate », toutes dues à `minimatch` (risque de déni de service), utilisé uniquement par ESLint et typescript-eslint : outils de développement, absents du serveur en production. À revoir quand ESLint publiera une mise à jour (la correction proposée par `npm audit fix --force` casserait ESLint).
- Audit du 2026-11-30 (étape 8) : les 9 alertes « moderate » restantes (`minimatch`, via ESLint et typescript-eslint) sont corrigées par `npm audit fix`, sans `--force` (ESLint 10.16, typescript-eslint 8.74). **`npm audit` : 0 vulnérabilité**, dépendances de développement comprises.
- npm 11 ne lance plus automatiquement les scripts d'installation des dépendances (`allowScripts`) : c'est une protection contre les paquets malveillants. Aucun script n'est nécessaire au projet, ni en local ni sur Render (le binaire MongoDB des tests est téléchargé au premier lancement des tests).
- Versions verrouillées par `package-lock.json`.

## 8. Limites connues (projet d'école)

- Pas de vérification de l'adresse e-mail ni de réinitialisation du mot de passe.
- Pas de révocation des jetons avant leur expiration (hors suppression du compte).
- Pas d'antivirus sur les fichiers envoyés : la vérification du type réel et le téléchargement forcé limitent le risque.
