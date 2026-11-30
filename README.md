# Vela

Application de gestion de projet : projets, tâches, Kanban, calendrier, boîte de
réception et gestion d'équipe.

Collaboration multi-utilisateurs : chaque personne crée son compte, ajoute des
amis puis les invite sur ses projets. Les données sont stockées dans
**PostgreSQL** — PGlite embarqué en local, base managée Wasmer en production.

## Stack

- Next.js 16 (App Router) + React 19
- Tailwind CSS 4
- PostgreSQL (PGlite en développement, `pg` en production) et requêtes SQL brutes
- Authentification maison (email + mot de passe, sessions persistantes en cookie)
- Comptes d'équipe partagés, amis et invitations de projets
- TanStack Query, Radix UI, dnd-kit

## Démarrage

```bash
npm install
npm run dev
```

L'application est disponible sur [http://localhost:3000](http://localhost:3000).

Au premier démarrage :

1. PGlite initialise un PostgreSQL embarqué dans `data/pglite`.
2. Le schéma de `src/lib/server/schema.ts` est appliqué automatiquement.
3. Vous pouvez créer un compte, puis votre premier espace de travail.

Aucune installation de PostgreSQL n'est nécessaire en local. Pour utiliser un
vrai serveur PostgreSQL, renseignez `DB_HOST`, `DB_PORT`, `DB_NAME`,
`DB_USERNAME` et `DB_PASSWORD` (ou `DATABASE_URL`) dans `.env.local`.

Pour repartir de zéro en local, arrêtez le serveur puis supprimez
`data/pglite`.

## Base de données

- Schéma : `src/lib/server/schema.ts` (embarqué dans le bundle, dialecte PostgreSQL)
- Local : PGlite dans `data/pglite`
- Production : PostgreSQL via `DB_*` ou `DATABASE_URL`, TLS activé
- Pièces jointes : colonne `BYTEA` de la table `attachments`

Le schéma est appliqué à chaque démarrage (`CREATE TABLE IF NOT EXISTS`), ce qui
permet de déployer sans étape manuelle.

### Migrer une ancienne base SQLite

Si vous aviez des données dans `data/vela.db` (ancienne version locale) :

```bash
npm run migrate:sqlite
```

Le script applique le schéma PostgreSQL puis copie les lignes table par table.
Les doublons sont ignorés : la migration peut être relancée sans risque. Il
cible PGlite en local, ou PostgreSQL si `DB_*` / `DATABASE_URL` est défini.

### Déploiement sur Wasmer Edge

Le fichier `app.yaml` déclare une base PostgreSQL managée dans la seule région
qui l'héberge (`fr-roub1`).

1. Remplacez `owner` dans `app.yaml` par votre compte Wasmer.
2. Déployez :

```bash
wasmer deploy
```

Wasmer construit l'application Next.js, crée la base au premier déploiement et
injecte `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USERNAME`, `DB_PASSWORD`. Le TLS
est activé automatiquement (`rejectUnauthorized: false`, certificat émis par
une autorité privée).

Pour migrer des données vers la base de production, récupérez les identifiants
(`wasmer app database list --with-password`) puis lancez le script avec les
variables `DB_*` correspondantes.


## Menus contextuels

Un clic droit (ou `Maj+F10` au clavier) ouvre des actions rapides :

- **Projets** — barre latérale, cartes de la vue d'ensemble et en-tête de
  projet : ouvrir, copier le lien, modifier, archiver ou supprimer
  définitivement. La suppression est confirmée et retire en cascade les tâches,
  commentaires et pièces jointes.
- **Tâches** — cartes Kanban et lignes de la vue liste : ouvrir, s'assigner,
  copier l'identifiant ou le lien, supprimer après confirmation.

Les permissions existantes (`project:manage`, `task:delete`) filtrent les
actions proposées.

## Thèmes

Le sélecteur d'apparence est disponible dans **Paramètres → Apparence** et via
l'icône palette de la barre supérieure. Le thème est mémorisé sur l'appareil.

Thèmes inclus : Système, Clair, Sombre, Frost, Catppuccin Latte, Frappé,
Macchiato, Mocha, Nord, Gruvbox Dark et Gruvbox Light.

Les palettes sont définies dans `src/app/globals.css` (blocs
`[data-theme="…"]`) et déclarées dans `src/lib/themes.ts`.

### Gestionnaire de thème avancé

Le bouton **Personnaliser…** (menu d'apparence ou Paramètres → Apparence) ouvre
un gestionnaire qui complète les palettes, sans les remplacer :

- **Accent** : couleur libre ou préréglages, avec déclinaisons hover, soft et
  sélection calculées automatiquement.
- **Fond d'écran** : dégradés intégrés, image importée (redimensionnée et
  stockée en `localStorage`) ou URL, avec flou, voile et saturation.
- **Surfaces** : opacité du verre, flou d'arrière-plan, barre latérale
  translucide et arrondi global des angles.
- **Logo & marque** : emblème du workspace, marque Vela, logo importé
  (forme arrondie/cercle/carré) et nom de marque affiché sur les écrans
  d'accueil.

La personnalisation est propre à l'appareil (clé
`vela.theme.customization`), s'applique en direct via des variables CSS et peut
être réinitialisée ou copiée en JSON depuis le gestionnaire.

### Thèmes personnalisés

Depuis **Apparence → Créer un thème**, composez votre propre palette à partir de
quatre couleurs (fond, cartes, texte, accent) et d'un mode clair/sombre. Les
bordures, survols, surfaces, couleurs sémantiques et contrastes sont générés par
`buildThemeTokens` (`src/lib/custom-themes.ts`). Les palettes de départ
Gruvbox, Nord, Rosé Pine, Solarized et Menthe sont proposées, ainsi que la
reprise des couleurs du thème actuellement appliqué.

Les thèmes créés sont stockés dans `vela.theme.customThemes`, injectés sous
forme de règles `[data-theme="custom-…"]` avant le premier rendu (script
d'initialisation) puis maintenus par le `ThemeProvider`. Ils apparaissent dans
le sélecteur, le menu d'apparence et le gestionnaire, où ils peuvent être
modifiés ou supprimés.



## Authentification et collaboration

- Inscription et connexion par email + mot de passe, mots de passe hachés avec scrypt.
- Sessions stockées en base et dans un cookie `httpOnly` persistant (30 jours) :
  pas besoin de se reconnecter à chaque visite.
- Les invitations par email sont acceptées automatiquement à l'inscription.

### Amis

Depuis le menu du compte → **Amis**, recherchez une personne déjà inscrite par
nom ou email, envoyez une demande, puis acceptez ou refusez les demandes reçues.
Une amitié doit être acceptée par les deux personnes.

### Partager un projet

Dans **Paramètres du projet → Partager avec un ami**, invitez un ami. Il rejoint
l'espace de travail avec le rôle Membre et voit l'ensemble des projets de
l'espace. Seuls les rôles disposant de `member:manage` peuvent inviter.

### Comptes d'équipe

Dans **Paramètres → Membres → Compte d'équipe**, créez un identifiant partagé
(nom, email, mot de passe, rôle). Plusieurs personnes peuvent se connecter avec
ce même email et ce même mot de passe. Le créateur du compte peut changer le
mot de passe à tout moment, ce qui déconnecte les sessions en cours.

## Scripts

```bash
npm run dev             # serveur de développement
npm run build           # build de production
npm run start           # serveur de production
npm run lint            # ESLint
npm run migrate:sqlite  # importe data/vela.db vers PostgreSQL
```
