# StudyShare
Laurent DUPUIS - Vidéo explicative : https://youtu.be/vcFqfAvLHFc
> Plateforme de partage de fiches de révision entre étudiants.
> Projet WEB — M1 MIAGE 2026-2027, Technologies Web (TP4 à TP6).

Les étudiants déposent leurs fiches (PDF, images), choisissent si elles sont **publiques** ou **privées**, les partagent avec leurs **amis** ou leurs **groupes de révision**, et retrouvent les fiches des autres grâce à la **recherche**.

**État du projet :** étape 7 (modération) terminée : on peut créer un compte, déposer des fiches (PDF, PNG, JPG), les publier, les modifier, les archiver, les supprimer, télécharger leurs fichiers, voir les fiches récemment ajoutées sur l'accueil, rechercher une fiche par mots-clés et filtres, trouver d'autres étudiants, les inviter comme amis, créer des groupes, partager une fiche avec un ami ou un groupe et arrêter ce partage, suivre l'activité de ses amis sur l'accueil, et signaler une fiche, traitée ensuite par un modérateur. Étape 8 en cours : le déploiement sur Render est prêt (`render.yaml`), la mise en ligne reste à faire (voir [docs/ROADMAP.md](docs/ROADMAP.md)). En développement, les fichiers sont gardés en mémoire (`STORAGE_DRIVER=memory`) : aucun compte Supabase n'est nécessaire.

## Technologies

| Couche | Choix |
|---|---|
| Front-end | Angular 22 + Angular Material 3 (TypeScript 6.0) |
| Back-end | Node.js 26 + Express 5 (TypeScript), validation Zod |
| Base de données | MongoDB Atlas + Mongoose 9 |
| Stockage des fichiers | Supabase Storage (bucket privé) |
| Hébergement | Render (site statique + service web) |
| Tests | Vitest, Supertest, mongodb-memory-server |
| Qualité | ESLint, Prettier, GitHub Actions |

## Prérequis

- **Node.js 22.22.3+, 24.15+ ou 26+** (exigé par Angular 22 ; le projet est développé avec Node 26 LTS) et npm
- Git

## Installation et lancement

```bash
npm install
```

```bash
npm run dev
```

```bash
npm test
```

| Commande | Effet |
|---|---|
| `npm run dev` | Lance l'API (http://localhost:3000/api) et Angular (http://localhost:4200) |
| `npm test` | Lance tous les tests (serveur et client) |
| `npm run test:coverage` | Lance les tests avec mesure de la couverture |
| `npm run lint` | Vérifie le code (ESLint) et sa mise en forme (Prettier) |
| `npm run format` | Remet le code en forme (Prettier) |
| `npm run build` | Compile le projet pour la production |

Ouvrir ensuite http://localhost:4200 : l'application affiche la page de connexion. Se connecter avec le **compte de démonstration** ci-dessous, ou cliquer sur **Créer un compte**.

### Comptes de démonstration

Tant que la base de données n'est pas branchée (pas de `MONGODB_URI`), l'API crée ces comptes à chaque démarrage :

| Rôle | E-mail | Mot de passe | Nom d'utilisateur |
|---|---|---|---|
| Étudiant | `demo@studyshare.test` | `Etudiant2026` | `demo.etudiant` |
| Modérateur | `moderateur@studyshare.test` | `Moderateur2026` | `demo.moderateur` |

Ces comptes n'existent que dans la base **en mémoire**, sur votre poste : ils disparaissent à l'arrêt de l'API et reviennent au démarrage suivant. Ils ne sont jamais créés avec une vraie base (`MONGODB_URI` renseignée) ni en production. Les comptes créés en plus (inscription) sont perdus à chaque redémarrage.

### Donner le rôle modérateur

Avec une vraie base (`MONGODB_URI` dans `server/.env`) :

```bash
npm run make-moderator -- <email>
```

En développement sans `MONGODB_URI` ni `JWT_SECRET`, la base et le secret de session sont recréés à chaque redémarrage de l'API : il faut alors se reconnecter. Pour les garder, renseigner ces deux variables dans `server/.env` (voir `server/.env.example`).

La configuration se fait dans `server/.env` (modèle : `server/.env.example`). En développement, aucun compte cloud n'est nécessaire : sans `MONGODB_URI`, l'API démarre une base MongoDB **en mémoire** (données perdues à l'arrêt), et les fichiers sont stockés en mémoire. Le premier lancement télécharge le binaire MongoDB (environ 100 Mo).

## Branches

```
main ← develop ← feature/… | fix/… | enhancement/… | docs/… | chore/… | refactor/… | test/…
```

Tout le travail se fait sur une branche créée depuis `develop`. Chaque fusion dans `develop` est validée par l'auteur ; seul l'auteur fusionne dans `main`. Détail : [docs/CONVENTIONS.md](docs/CONVENTIONS.md#8-git).

## Site en ligne

- **Site :** https://studyshare-veld.onrender.com
- **API :** https://studyshare-api-6vw7.onrender.com/api (santé : `/api/health`)

Hébergement Render, offre gratuite : l'API se met en veille après environ 15 minutes sans requête, et la première visite peut attendre 30 à 60 secondes. Détails : [docs/DEPLOIEMENT.md](docs/DEPLOIEMENT.md).

## Documentation

| Document | Contenu |
|---|---|
| [REPORT.md](REPORT.md) | **Rapport du projet** (exigé par le sujet) |
| [docs/PRESENTATION.md](docs/PRESENTATION.md) | Ce qu'est StudyShare, à qui il s'adresse |
| [docs/FONCTIONNALITES.md](docs/FONCTIONNALITES.md) | Comment fonctionne chaque page, côté utilisateur |
| [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) | Architecture et arborescence complète |
| [docs/MODELE_DONNEES.md](docs/MODELE_DONNEES.md) | Collections MongoDB, cycle de vie d'une fiche, règle d'accès |
| [docs/APIs.md](docs/APIs.md) | Toutes les routes de l'API |
| [docs/CONVENTIONS.md](docs/CONVENTIONS.md) | Règles de code à respecter |
| [docs/SECURITE.md](docs/SECURITE.md) | Mesures de sécurité |
| [docs/DECISIONS.md](docs/DECISIONS.md) | Journal des choix techniques |
| [docs/TESTS.md](docs/TESTS.md) | Stratégie et résultats des tests |
| [docs/DEPLOIEMENT.md](docs/DEPLOIEMENT.md) | Guide de déploiement |
| [docs/ROADMAP.md](docs/ROADMAP.md) | Étapes du projet et avancement |
| [docs/RAPPORT_IA.md](docs/RAPPORT_IA.md) | Journal des prompts envoyés à l'assistant IA |
| [CLAUDE.md](CLAUDE.md) | Règles suivies par l'assistant IA (Claude Code) |

## Auteur

Laurent Dupuis — M1 MIAGE, 2026-2027.
