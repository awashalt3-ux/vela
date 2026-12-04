# Vela

Application de gestion de projet : projets, tâches, Kanban, calendrier, boîte de
réception et gestion d'équipe.

**Comptes** : chaque personne crée un compte (email, pseudo, mot de passe) et
se connecte. Une session persistante la garde connectée sur son appareil. On
ajoute ensuite des membres à un espace de travail via leur pseudo, avec un rôle
(propriétaire, administrateur, membre, lecteur). Les données sont stockées dans
**PostgreSQL** — PGlite embarqué en local, base managée Wasmer en production.

## Stack

- Next.js 16 (App Router) + React 19
- Tailwind CSS 4
- PostgreSQL (PGlite en développement, `pg` en production) et requêtes SQL brutes
- Comptes email + pseudo + mot de passe (scrypt), sessions 30 jours en cookie `httpOnly`
- Rôles par espace de travail, vérifiés côté serveur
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
3. Créez un compte depuis `/login` : votre espace de travail personnel est créé
   avec ses statuts et libellés par défaut.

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
qui l'héberge (`fr-roub1`) et rattache l'application au compte Wasmer
`awashalt3-ux`.

1. Déclarez les variables d'environnement dans Wasmer (voir ci-dessous).
2. Déployez :

```bash
wasmer deploy
```

Wasmer construit l'application Next.js, crée la base au premier déploiement et
injecte `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USERNAME`, `DB_PASSWORD`. Le TLS
est activé automatiquement (`rejectUnauthorized: false`, certificat émis par
une autorité privée).

Le schéma (tables, index, colonnes ajoutées) est appliqué à chaque démarrage :
un déploiement de mise à jour n'exige aucune étape SQL manuelle.

#### Variables d'environnement à définir

| Variable | Obligatoire | Rôle |
| --- | --- | --- |
| `CRON_SECRET` | Non | Active `POST /api/cron/due` (rappels d'échéance). Sans elle, la route répond 503. Envoyée dans l'en-tête `Authorization`. |
| `VELA_TRUST_PROXY` | Recommandé (`1`) | Autorise la lecture de `x-forwarded-for` pour limiter la connexion **par adresse IP**. Sans elle, tous les visiteurs partagent un compteur (100 tentatives / 15 min). À n'activer que derrière un proxy qui réécrit l'en-tête — c'est le cas de Wasmer Edge. |
| `VELA_DB_POOL_MAX` | Non | Taille du pool PostgreSQL (défaut : 5). |

Il n'y a plus de `VELA_ACCESS_PASSWORD` : les comptes sont créés depuis
`/login` et stockés en base.

#### Depuis le tableau de bord wasmer.io

L'application se crée par `wasmer deploy` (ou par l'un des flux « Import from
Git » / « Deploy from upload » du site). Une fois l'app créée, l'essentiel se
règle sur sa page : `https://wasmer.io/apps/awashalt3-ux/velaware`.

**Base de données — onglet « Databases »**

- Le bouton « Create database » n'apparaît que si l'app n'a pas encore de base.
- Choisissez impérativement **PostgreSQL** : MySQL est l'option par défaut.
- Le nom doit faire au moins 5 caractères, commencer par une lettre et être
  unique sur la plateforme.
- La base reste en région `fr-roub1` ; c'est la seule qui l'héberge. Si vous
déployez avec `wasmer deploy`, `app.yaml` la crée déjà en PostgreSQL — ne la
créez pas à la main dans ce cas.

**Variables — onglet « Settings » → « Environment Vars »**

- « Add variable », puis nom et valeur, puis **Save and Redeploy** (le
  redéploiement est nécessaire pour que la variable soit injectée).
- `VELA_TRUST_PROXY=1` (compteur de connexion par IP au lieu d'un compteur
  partagé) et, si vous voulez les rappels d'échéance, `CRON_SECRET`.

Les identifiants de la base (`DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USERNAME`,
`DB_PASSWORD`) sont injectés automatiquement : ne les saisissez pas à la main.

#### Rappels d'échéance

`POST /api/cron/due` (ou `GET`) crée au plus un rappel par tâche et par jour
pour les tâches dues ou en retard. Wasmer Edge sait planifier des requêtes
(section `jobs` d'`app.yaml` : `trigger` cron + `action.fetch`), mais l'en-tête
`Authorization` y serait écrit en clair dans un fichier versionné — utilisez
plutôt un planificateur externe (GitHub Actions, cron-job.org…) qui garde le
secret de son côté, ou demandez-moi de brancher la section `jobs`. Sans
planificateur, la fonctionnalité reste simplement inactive.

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



## Accès et profils

- **Créer un compte** : email, pseudo unique et mot de passe (8 caractères
  minimum). Le mot de passe est dérivé avec scrypt ; la base ne stocke jamais
  le mot de passe en clair.
- **Se connecter** : par email ou par pseudo. La session (cookie
  `vela_session`, `httpOnly`, 30 jours) survit à la fermeture du navigateur.
- **Ajouter un membre** : **Paramètres → Membres**, saisissez le pseudo. La
  personne reçoit une notification et accède immédiatement à l'espace avec le
  rôle choisi.
- **Rôles** : propriétaire (tout), administrateur (projets, membres, libellés),
  membre (tâches et commentaires), lecteur (consultation). Le serveur refuse
  toute action non autorisée.
- Un espace conserve toujours au moins un propriétaire.

### Amis

Depuis le menu du compte → **Amis**, recherchez un profil par nom ou email,
envoyez une demande, puis acceptez ou refusez les demandes reçues.

### Partager un projet

Dans **Paramètres du projet → Partager avec un ami**, invitez un ami. Il rejoint
l'espace de travail et voit l'ensemble des projets.

## Scripts

```bash
npm run dev             # serveur de développement
npm run build           # build de production
npm run start           # serveur de production
npm run lint            # ESLint
npm run migrate:sqlite  # importe data/vela.db vers PostgreSQL
```
