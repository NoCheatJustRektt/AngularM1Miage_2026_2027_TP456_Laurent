# Fonctionnalités de StudyShare

> Ce document répond, page par page, à la question : **« En tant qu'utilisateur, comment fonctionne cette page ? »**
>
> État de chaque page : 🔲 prévue · 🔄 en cours · ✅ disponible

## Sommaire

| Page | Adresse | Accès | État |
|---|---|---|---|
| [Inscription](#inscription) | `/register` | Visiteur | ✅ |
| [Connexion](#connexion) | `/login` | Visiteur | ✅ |
| [Structure commune](#structure-commune-à-toutes-les-pages) | — | Connecté | 🔄 barre du haut, menu du compte, menu latéral (Accueil seul) |
| [Accueil](#accueil) | `/` | Connecté | 🔄 salutation et état du serveur |
| [Recherche](#recherche) | `/search` | Connecté | ✅ |
| [Mes fiches](#mes-fiches) | `/my-sheets` | Connecté | ✅ |
| [Créer ou modifier une fiche](#créer-ou-modifier-une-fiche) | `/sheets/new`, `/sheets/:id/edit` | Propriétaire | ✅ |
| [Détail d'une fiche](#détail-dune-fiche) | `/sheets/:id` | Selon la règle d'accès | ✅ |
| [Fenêtre de partage](#fenêtre-de-partage) | (dans le détail) | Propriétaire | ✅ |
| [Amis](#amis) | `/friends` | Connecté | ✅ |
| [Groupes](#groupes) | `/groups`, `/groups/:id` | Membre | ✅ |
| [Modération](#modération) | `/moderation` | Modérateur | ✅ |
| [Profil](#profil) | `/profile`, `/users/:id` | Connecté | ✅ |

**Visiteur non connecté :** toute adresse autre que `/login` et `/register` le renvoie vers la page de connexion. Après connexion, il arrive sur la page qu'il voulait ouvrir.

---

## Inscription

**Objectif :** créer mon compte StudyShare.

**Ce que je vois :** un formulaire avec nom d'utilisateur, e-mail, mot de passe et confirmation, et un lien vers la connexion. À gauche, un panneau bleu aux couleurs de l'Université Côte d'Azur présente StudyShare (même présentation que la connexion).

**Comment ça marche :**
1. Je remplis le formulaire. Une aide sous le nom d'utilisateur et le mot de passe rappelle les règles ; les erreurs s'affichent sous chaque champ dès que je le quitte.
2. Je clique sur **Créer mon compte**. Le bouton est désactivé, avec un indicateur de chargement, le temps de la réponse.
3. Si tout est correct, je suis connecté automatiquement et j'arrive sur l'accueil.

**Règles :**
- Nom d'utilisateur : 3 à 30 caractères, lettres sans accent, chiffres, `.`, `_` ou `-`, unique. Il est enregistré en minuscules (« Lea.Martin » devient « lea.martin »).
- E-mail valide et unique (sans tenir compte des majuscules).
- Mot de passe : 8 à 64 caractères, avec au moins une lettre et un chiffre.
- Pas plus de 10 inscriptions par heure depuis une même adresse.

**Messages possibles :** « Ce nom d'utilisateur est déjà pris » et « Un compte existe déjà avec cet e-mail » (sous le champ concerné), « Les mots de passe ne correspondent pas », « Au moins une lettre et un chiffre », « Inscription impossible pour le moment. Réessayez. » (serveur injoignable).

## Connexion

**Objectif :** accéder à mon espace.

**Ce que je vois :** à gauche, un panneau bleu aux couleurs de l'Université Côte d'Azur (logo StudyShare, « Les fiches de révision de la MIAGE, partagées entre étudiants. » et trois points forts : déposer ses fiches, les partager avec ses amis et ses groupes, retrouver celles des autres) ; à droite, le formulaire. Sur téléphone, le panneau devient un bandeau compact au-dessus du formulaire.

**Comment ça marche :**
1. Je saisis mon e-mail et mon mot de passe, puis je clique sur **Se connecter**.
2. J'arrive sur la page que je voulais ouvrir, ou sur l'accueil.
3. Je reste connecté, même en rechargeant la page ou en fermant le navigateur, jusqu'à ce que je me déconnecte ou que ma session expire (7 jours). À l'expiration, je suis renvoyé vers la connexion avec le message « Votre session a expiré. Reconnectez-vous. ».

**Messages possibles :** « E-mail ou mot de passe incorrect. » (volontairement sans préciser lequel des deux), « Trop de tentatives de connexion. Réessayez dans 15 minutes. » (après 10 essais), « Connexion impossible pour le moment. Réessayez. » (serveur injoignable).

**Cas particulier :** si le serveur était en veille, un bandeau **« Réveil du serveur… »** apparaît en haut de l'écran après 2 secondes d'attente et disparaît dès que le serveur répond (cela peut prendre jusqu'à une minute).

## Structure commune à toutes les pages

Une fois connecté, chaque page contient :

- **une barre en haut** : le logo, une barre de recherche rapide, un bouton **+ Nouvelle fiche** et mon avatar (menu : Profil, Déconnexion) ;
- **un menu latéral** : Accueil, Recherche, Mes fiches, Amis, Groupes, et Modération si je suis modérateur. Sur téléphone, il se replie derrière un bouton ☰ ;
- **des messages temporaires** en bas de l'écran pour confirmer une action (« Fiche publiée ») ou signaler une erreur.

> **Disponible aujourd'hui (étape 3) :** la barre du haut avec le logo, la **recherche rapide** (Entrée ouvre la page Recherche avec ces mots-clés ; sur téléphone, une simple icône loupe), le bouton **+ Nouvelle fiche** et **mon nom d'utilisateur**, qui ouvre un menu **Mon profil / Se déconnecter** (sur téléphone, seules les icônes restent visibles) ; le menu latéral avec **Accueil**, **Recherche**, **Mes fiches**, **Amis**, **Groupes** et, pour un modérateur, **Modération** (l'entrée reste en évidence sur ses sous-pages, par exemple le détail d'un groupe) ; sur un écran de moins de 800 px, « Nouvelle fiche » et le nom du compte n'affichent que leur icône ; les messages temporaires. Les autres entrées du menu arrivent avec leurs étapes.

Les fiches sont affichées sous forme de **cartes** : titre, matière, niveau, auteur, date, une pastille d'état (gris = brouillon, vert = publiée, orange = signalée, bleu = archivée) et un 🔒 si la fiche est privée.

**Apparence (ADR-031) :** couleurs de l'Université Côte d'Azur. La barre du haut est bleue avec un liseré orangé et la marque « StudyShare · MIAGE · Université Côte d'Azur » ; le menu latéral range ses entrées en sections (**Découvrir** : Accueil, Recherche ; **Mon espace** : Mes fiches ; **Communauté** : Amis, Groupes ; **Administration** : Modération, pour un modérateur), l'entrée active est une pastille bleu clair avec un repère orangé à gauche, et le bas du menu montre une **carte de mon compte** (initiale, nom, formation et niveau, ou « Modérateur ») qui ouvre mon profil ; les cartes ont un liseré bleu à gauche, qui passe à l'orangé quand la carte se soulève au survol. Les changements de page se font en fondu. Le site suit le mode clair ou sombre du système, et coupe les animations si le système demande de les réduire.

## Accueil

**Objectif :** voir d'un coup d'œil ce qui est nouveau pour moi.

> **Disponible aujourd'hui (étape 3) :** un bandeau bleu « Bonjour *mon nom*, bienvenue sur StudyShare » avec deux boutons, **Nouvelle fiche** (orangé) et **Rechercher**, la section **Récemment ajoutées** (les 12 dernières fiches publiques, en cartes, avec **Voir tout** qui ouvre la recherche triée par date ; si aucune fiche publique n'existe, un bouton invite à partager la première) et une carte **« État du serveur »** (« Le serveur répond. » ou « Le serveur ne répond pas. » avec **Réessayer**). Depuis l'étape 5, la section **Partagées avec moi** montre les 6 dernières fiches partagées avec moi, directement ou par un de mes groupes, avec « Partagée par *nom* » et le groupe ; sans partage, un bouton **Trouver des amis**. Depuis l'étape 6, la section **Activité de mes amis** liste, avec la date et l'heure, les fiches publiées par mes amis (si je peux les voir), leurs nouvelles amitiés et les ajouts à mes groupes (« Léa vous a ajouté au groupe *BDD M1* »). Chaque nom, fiche et groupe est un lien. **Voir plus** charge les 10 activités suivantes ; sans activité, un bouton **Trouver des amis**.

**Ce que je verrai, en trois sections :**
1. **Récemment ajoutées** : les dernières fiches publiques publiées sur la plateforme.
2. **Partagées avec moi** : les dernières fiches que mes amis ou mes groupes ont partagées avec moi.
3. **Activité de mes amis** : « Léa a publié *Fiche SQL — jointures* », « Tom et Inès sont maintenant amis », « Léa a ajouté Tom au groupe *BDD M1* ».

**Ce que je peux faire :** ouvrir une fiche, cliquer sur « Voir tout » pour aller à la recherche ou à la liste complète.

**Si c'est vide :** un message m'invite à créer ma première fiche ou à ajouter des amis.

## Recherche

**Objectif :** trouver une fiche parmi toutes celles auxquelles j'ai accès.

**Ce que je vois :** une barre de recherche, des filtres à gauche et les résultats en cartes (ou en liste, au choix).

**Comment ça marche :**
1. Je tape des mots-clés : ils sont cherchés dans le titre, les mots-clés et la description.
2. J'affine avec les filtres : **matière**, **niveau** (L1 à M2), **type de fichier** (PDF, image).
3. Je trie par **pertinence**, **date** ou **nombre de téléchargements**.
4. Les résultats sont paginés (20 par page). L'adresse de la page garde ma recherche : je peux la recharger ou la partager.

**Ce que la recherche montre :** les fiches publiées **publiques**, les fiches publiées **partagées avec moi**, et mes propres fiches publiées. Elle ne montre jamais les brouillons des autres, les fiches privées non partagées, ni les fiches signalées.

> **Disponible aujourd'hui (étape 3) :** tout ce qui précède, sauf les fiches partagées (étape 5) et l'affichage en liste : les résultats sont toujours en cartes. Les mots-clés trouvent les mots entiers et leurs variantes (« jointure » trouve « jointures »), pas les débuts de mots. Le tri **Pertinence** n'est proposé qu'avec des mots-clés ; sans mots-clés, les fiches les plus récentes viennent d'abord. Un bouton **Effacer les filtres** apparaît dès qu'un filtre est choisi. Sur téléphone, les filtres passent au-dessus des résultats. Si rien ne correspond : « Aucune fiche ne correspond à votre recherche. »

## Mes fiches

**Objectif :** gérer toutes mes fiches.

**Ce que je vois :** trois onglets, **Brouillons**, **Publiées** et **Archivées**, avec le nombre de fiches dans chacun, et l'espace de stockage utilisé (par exemple « 12 Mo sur 50 Mo »).

**Ce que je peux faire sur chaque fiche :**

| Action | Possible quand la fiche est… |
|---|---|
| Publier | brouillon |
| Repasser en brouillon (dépublier) | publiée |
| Archiver | publiée |
| Republier | archivée (sauf si un modérateur l'a archivée) |
| Modifier | brouillon, publiée ou archivée (pas signalée) |
| Supprimer définitivement | toujours, après confirmation |

Une fiche **signalée** apparaît dans l'onglet Publiées avec la pastille orange et le message « En cours de vérification par un modérateur » ; elle ne peut pas être modifiée en attendant.

> **Disponible aujourd'hui (étape 2) :** les trois onglets avec leur compteur, l’indication « Espace utilisé : X sur 50 Mo », les cartes (12 par page, avec pagination) et, sur chaque carte, les boutons ci-dessus selon l'état. La suppression demande une confirmation, puis libère l'espace de stockage. Un onglet vide affiche un message et, pour les brouillons, un bouton **Créer ma première fiche**. Le signalement lui-même arrive à l'étape 7.

## Créer ou modifier une fiche

**Objectif :** déposer une nouvelle fiche ou corriger une fiche existante.

**Ce que je vois :** un formulaire et une **zone de dépôt** de fichiers.

**Comment ça marche :**
1. Je remplis le **titre** (3 à 120 caractères), la **description** (facultative, 2 000 caractères au maximum), la **matière**, le **niveau** et jusqu'à **10 mots-clés**.
2. Je choisis la **visibilité** : publique ou privée.
3. Je **glisse mes fichiers** dans la zone, ou je clique pour les choisir. Chaque fichier affiche son nom, sa taille et une **barre de progression** pendant l'envoi. Je peux en retirer un avant d'enregistrer.
4. Je clique sur **Enregistrer en brouillon** ou sur **Publier**.

**Règles :**
- 1 à 5 fichiers par fiche, au format PDF, PNG ou JPG, 20 Mo au maximum chacun.
- Le **contenu réel** du fichier est vérifié : un fichier renommé en `.pdf` qui n'en est pas un est refusé.
- Le total de mes fichiers ne doit pas dépasser mon quota de 50 Mo.

**Messages possibles :** « Ce type de fichier n'est pas accepté », « Le fichier dépasse 20 Mo », « Espace de stockage insuffisant : il vous reste 4,0 Mo ».

> **Disponible aujourd'hui (étape 2) :** le formulaire complet. Les mots-clés se saisissent comme des puces (Entrée ou virgule). La zone de dépôt vérifie le type, la taille et le nombre de fichiers **avant** l'envoi, puis affiche une barre de progression. **Publier** crée la fiche puis la publie. En modification, le formulaire est prérempli ; je peux retirer un fichier existant (pas le dernier) ou en ajouter. Une fiche signalée s'affiche en lecture seule.

## Détail d'une fiche

**Objectif :** consulter une fiche et ses fichiers.

**Ce que je vois :** le titre, l'auteur (lien vers son profil), la matière, le niveau, les mots-clés, la description, la date de publication, le nombre de téléchargements et la liste des fichiers avec un **aperçu** (vignette pour les images).

**Ce que je peux faire :**
- **Télécharger** un fichier : il s'ouvre sous son nom d'origine. Le lien de téléchargement n'est valable que quelques minutes : il ne sert à rien de le copier.
- **Signaler** la fiche si elle pose problème (pas sur mes propres fiches).
- **Si c'est ma fiche** : la modifier, changer son état, la supprimer et ouvrir la **fenêtre de partage**.

**Si je n'ai pas accès** (fiche privée non partagée avec moi, brouillon d'un autre, partage arrêté) : la page affiche « Fiche introuvable », exactement comme si elle n'existait pas.

> **Disponible aujourd'hui (étape 2) :** titre, visibilité, matière, niveau, auteur (lien vers son profil depuis l'étape 4), date de publication, nombre de téléchargements, mots-clés, description, et liste des fichiers avec une icône PDF ou image (pas encore de vignette). **Télécharger** demande à l'API un lien signé valable 5 minutes, puis l'ouvre ; mes propres téléchargements ne sont pas comptés. Les actions du propriétaire (changer l'état, modifier, supprimer) n'apparaissent que sur mes fiches. Depuis l'étape 5, le bouton **Partager** du propriétaire ouvre la fenêtre de partage, et une fiche privée partagée avec moi s'ouvre normalement. Depuis l'étape 7, sur la fiche publiée d'un autre, le bouton **Signaler** ouvre une fenêtre avec le motif (contenu inapproprié, droits d'auteur, spam, autre) et un commentaire facultatif ; « Merci, votre signalement a été envoyé. » confirme. Si mon signalement est le 3e, la fiche part en modération : un message le dit et je reviens à l'accueil.

## Fenêtre de partage

**Objectif :** choisir qui peut voir ma fiche, et retirer cet accès.

**Ce que je vois :** un champ de recherche « Ajouter un ami ou un groupe » et la liste des personnes et groupes qui ont déjà accès, chacun avec un bouton ✕.

**Comment ça marche :**
1. Je tape le nom d'un ami ou d'un groupe dont je fais partie, et je le sélectionne.
2. Il apparaît dans la liste : il voit maintenant la fiche (si elle est publiée) dans « Partagées avec moi ».
3. Pour arrêter le partage, je clique sur ✕ et je confirme. L'accès est retiré **immédiatement**, y compris aux liens de téléchargement déjà ouverts une fois qu'ils expirent (5 minutes au maximum).

**Règles :**
- Je ne peux partager qu'avec **mes amis** ou des **groupes dont je suis membre**.
- Si je retire un ami, tous mes partages directs avec lui sont arrêtés automatiquement.
- Une fiche publique est déjà visible par tous ; le partage sert alors seulement à la mettre en avant dans « Partagées avec moi ».

> **Disponible aujourd'hui (étape 5) :** tout ce qui précède. Le choix se fait dans une liste qui regroupe **Amis** et **Groupes** et ne propose que ceux qui n'ont pas encore accès ; le bouton **Partager** valide. Chaque partage est confirmé par un message. Si la fiche est publique, la fenêtre le rappelle. Si je n'ai ni ami ni groupe, elle m'invite à en ajouter. Si je quitte un groupe, les partages que j'avais faits vers lui sont arrêtés.

## Amis

**Objectif :** gérer mon réseau.

**Ce que je vois, en trois onglets :**
1. **Mes amis** : la liste, avec un bouton pour retirer un ami.
2. **Invitations reçues** : avec les boutons **Accepter** et **Refuser**.
3. **Invitations envoyées** : avec un bouton **Annuler**.

**Comment ajouter un ami :**
1. Je cherche un utilisateur par son nom (au moins 2 caractères).
2. Je clique sur **Inviter**. Il reçoit l'invitation dans son onglet « Invitations reçues ».
3. S'il m'avait déjà invité, nous devenons amis directement.

**Règles :** je ne peux pas m'inviter moi-même ni inviter quelqu'un deux fois.

> **Disponible aujourd'hui (étape 4) :** tout ce qui précède. La recherche se lance seule après une courte pause dans la frappe (au moins 2 caractères) et trouve les noms qui contiennent le texte tapé. Chaque résultat montre la filière et le niveau, un lien vers le profil et, selon notre lien, **Inviter**, **Accepter l'invitation**, « Invitation envoyée » ou « Ami ». Les onglets affichent leur nombre d'éléments. Retirer un ami demande une confirmation. Chaque action est confirmée par un message.

## Groupes

**Objectif :** partager des fiches avec plusieurs amis d'un coup.

**Liste des groupes (`/groups`) :** les groupes dont je fais partie, avec un bouton **Créer un groupe** (nom et description).

**Détail d'un groupe (`/groups/:id`) :**
- les **membres** du groupe ;
- les **fiches partagées** avec le groupe ;
- si j'ai créé le groupe : ajouter un de mes amis, retirer un membre, modifier ou supprimer le groupe ;
- si je suis simple membre : **quitter le groupe**.

**Règles :**
- Seul le créateur du groupe peut ajouter des membres, et seulement parmi ses amis.
- Le créateur ne peut pas quitter son groupe : il peut le supprimer.
- Supprimer un groupe arrête tous les partages faits avec lui.

> **Disponible aujourd'hui (étape 5) :** la liste des groupes (cartes avec le nombre de membres et le créateur) et **Créer un groupe** (fenêtre avec nom et description, puis ouverture du groupe). Le détail montre la description, les membres (liens vers leurs profils), les fiches partagées avec le groupe (« Partagée par… », 12 par page) et, pour le créateur, **Ajouter un ami** (liste de mes amis pas encore membres), le retrait d'un membre, **Modifier** et **Supprimer** ; un simple membre voit **Quitter le groupe**. Chaque action importante demande une confirmation. Un groupe dont je ne fais pas partie affiche « Groupe introuvable ».

## Modération

**Accès :** réservé aux modérateurs. Le lien n'apparaît pas dans le menu pour les autres utilisateurs.

**Objectif :** traiter les fiches signalées.

**Comment ça marche :**
1. Un utilisateur qui a accès à une fiche peut la **signaler**, en choisissant un motif (contenu inapproprié, droits d'auteur, spam, autre) et en ajoutant un commentaire.
2. Quand une fiche reçoit **3 signalements**, elle passe à l'état **signalée** : elle disparaît de la recherche et des fiches récentes, et arrive dans la file de modération.
3. Le modérateur consulte la fiche et les motifs, puis décide :
   - **Republier** : les signalements sont rejetés et la fiche redevient visible ;
   - **Archiver** : la fiche est retirée et son propriétaire ne peut plus la republier.

> **Disponible aujourd'hui (étape 7) :** la file montre chaque fiche signalée (carte avec un lien vers la fiche, qu'un modérateur peut ouvrir et télécharger) et, à côté, ses signalements : motif, auteur, date et commentaire. **Republier** agit tout de suite ; **Archiver** demande une confirmation. La fiche traitée quitte la file. Un utilisateur qui n'est pas modérateur et ouvre `/moderation` revient à l'accueil. Le rôle se donne avec `npm run make-moderator -- <email>` (vraie base) ; en développement, un compte modérateur de démonstration existe (README.md).

## Profil

**Objectif :** gérer mes informations.

**Accès :** menu du compte (mon nom en haut à droite) → **Mon profil**, ou l'adresse `/profile`.

**Ce que je vois :**
- une carte **compte** : mon nom d'utilisateur, mon e-mail, ma date d'inscription, l'espace de stockage utilisé (par exemple « 0,0 Mo ») et, si c'est le cas, mon rôle de modérateur ;
- un formulaire **Mes informations**, visibles par les autres étudiants : **filière** (texte libre, 60 caractères au maximum), **niveau** (liste : Non renseigné, Licence 1 à Master 2, Autre) et **présentation** (300 caractères au maximum, avec un compteur).

**Comment ça marche :**
1. Je modifie un ou plusieurs champs. Le bouton **Enregistrer** ne s'active qu'à partir d'une modification.
2. Je clique sur **Enregistrer** : le message « Profil enregistré. » confirme, et mon profil est à jour partout dans l'application.
3. Vider un champ efface l'information correspondante.
4. Le bouton **Se déconnecter**, en bas de page, ferme ma session (comme le menu du compte).

**Ce que je ne peux pas changer :** mon nom d'utilisateur, mon e-mail et mon rôle.

**Le profil d'un autre utilisateur** (`/users/:id`, depuis le nom d'un auteur sur une carte ou le détail d'une fiche, ou depuis la page Amis) montre son nom, sa filière, son niveau, sa présentation, son nombre de fiches publiques, ses fiches (12 par page) et, selon notre lien, **Inviter**, **Accepter l'invitation**, « Invitation envoyée » ou « Ami ». Sur mon propre profil, un bouton **Modifier mon profil** remplace l'invitation. Un compte inconnu affiche « Utilisateur introuvable ».
