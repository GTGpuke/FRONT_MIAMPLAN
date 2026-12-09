# MiamPlan : front

Application web de MiamPlan, l'application personnelle de recettes, de planning des repas, de meal prep et
de courses : React 19, react-router 8, Vite 8, Sass, TypeScript strict, Vitest.

Elle parle au backend de MiamPlan (son propre dépôt) par son API REST.

## Démarrage rapide

```bash
npm install
cp .env.example .env     # VITE_API_URL et VITE_APP_KEY
npm run dev
```

L'application s'ouvre sur `http://localhost:5173`. Le backend doit tourner, et autoriser cette origine
(`CORS_ORIGIN`).

```bash
npm test                 # toute la suite
npm run test:watch       # en continu
npm run test:coverage    # avec le plancher de couverture, comme la CI
npm run lint             # ESLint
npx tsc -b               # les types (voir « Vérifier les types »)
npm run build            # types puis bundle, dans dist/
```

## Configuration

| Variable | Rôle |
|---|---|
| `VITE_API_URL` | Adresse du backend, sans slash final. **Vide en production** : le navigateur appelle `/api` sur l'origine du front, et nginx relaie |
| `VITE_APP_KEY` | Clé applicative, identique à `APP_KEY` du backend |

Les deux sont figées dans le bundle au moment du build.

L'identité de l'application (nom, marque, clés de stockage du jeton et de la frise) est dans
`src/lib/identite.ts` ; le titre de l'onglet dans `index.html` ; les visuels dans `public/`.

### Vérifier les types

Le `tsconfig.json` racine ne liste aucun fichier : il renvoie à `tsconfig.app.json` et `tsconfig.node.json`.
`npx tsc --noEmit` n'y vérifie donc **rien** et sort sans erreur. La bonne commande est `npx tsc -b`. Les
tests ont leur propre périmètre : `npx tsc -p tests/tsconfig.json --noEmit`.

## Architecture

```
src/
├── main.tsx                  Montage sur #root
├── App.tsx                   Fournisseurs et routes
├── views/                    Un écran par fichier
│   ├── Accueil.tsx, Aliments.tsx, GestionAdmin.tsx, Recettes.tsx
│   ├── aliments/AlimentDetail.tsx
│   ├── recettes/             Fiche d'une recette, ajout et modification (RecetteDetail, NouvelleRecette, ModifierRecette)
│   ├── login/                Connexion, mot de passe oublié, choix du mot de passe
│   ├── profile/Profile.tsx
│   └── status/NotFound.tsx
├── components/
│   ├── ui/                   Le design system : boutons, champs, badges, onglets, infobulles…
│   ├── table/, modal/        Tableau paginé, fenêtres
│   ├── layout/, system/      Gabarits de page, écrans de chargement et d'indisponibilité
│   ├── navigation/           Barre de navigation, menu du compte, retour et frise des pages précédentes
│   ├── historique/           Fenêtre d'historique d'une fiche
│   ├── foods/                Les blocs propres aux aliments : champs, cartes de la fiche, fenêtres des conversions
│   ├── recipes/              Les blocs propres aux recettes : carte de la liste, cartes de la fiche, champs du formulaire, choix d'un aliment
│   ├── admins/               Les fenêtres de Gestion Admin et leur encart du mot de passe de gestion
│   └── profile/              Les blocs propres au profil : le lien « Mot de passe oublié ? »
├── api/                      Un module par ressource : une fonction par route du serveur
├── hooks/                    État des chargements (useFoods, useRecipes, useAdmins…), toasts, frise, ouverture d'une fenêtre
├── contexts/                 Session, compte connecté, toasts, frise
├── lib/                      Logique pure : http, formats, saisies, aliments, recettes, historique, identité, mot de passe, email
├── types/                    Ce que le serveur rend
├── styles/                   Une feuille par vue et par composant
└── assets/
    ├── config/global.scss    Les jetons : couleurs, polices, espacements, rayons, points de rupture, mixins
    ├── config/polices.scss   La déclaration des polices, chargée une seule fois par App.tsx
    └── fonts/                Les fichiers des polices, et leur licence (OFL.txt)
```

### La chaîne d'un écran

```
vue  →  hook  →  module d'API  →  lib/http.ts  →  serveur
```

`lib/http.ts` pose la clé applicative, sérialise le corps, lève une `HttpError` qui porte le statut et le
motif du serveur, et signale un 401 à toute l'application : la session se ferme et l'écran de connexion
revient, avec un message.

### Routes

| Adresse | Écran | Accès |
|---|---|---|
| `/` | Aujourd'hui, l'accueil | session |
| `/recettes` | Mes recettes : recherche dans le titre et les ingrédients, filtres par famille de plats, « ≤ 30 min » et « Congelable », tous gardés dans l'adresse | session |
| `/recettes/nouvelle` | Ajouter une recette, d'où qu'on vienne (bouton « + Recette » de la barre) | session |
| `/recettes/:id` | Fiche d'une recette : calories et macros par portion, temps, conservation, ingrédients ajustés aux portions, préparation, allergènes et régime, historique | session |
| `/recettes/:id/modifier` | Modifier une recette | session |
| `/aliments`, `/aliments/:id` | Liste et fiche des aliments (Ciqual et personnels) : valeurs pour 100 g, allergènes et régime, conversions | session |
| `/gestion-admin` | Gestion des administrateurs | session |
| `/profile` | Profil du compte connecté | session |
| `/forgot-password` | Mot de passe oublié : dit comment obtenir un lien, MiamPlan n'envoyant aucun email | public |
| `/welcome`, `/reset-password` | Choix du mot de passe depuis un lien créé sur le serveur (commande `lien-mot-de-passe` du back) | public |

Sans session, toute adresse protégée affiche l'écran de connexion.

### Choix de structure

**Le design system est obligatoire.** Aucun `<button>` ni `<input>` brut là où un composant existe :
l'accessibilité, la charte et le clavier y sont réglés une fois.

**La navigation tient en une barre** (`components/navigation/BarreDeNavigation.tsx`). Sur ordinateur, elle
porte en haut le logo, les onglets (Aujourd'hui, Recettes, Aliments), le bouton « + Recette » et l'avatar du
compte ; sous 1024 px, les onglets descendent en bas de l'écran, et chaque page leur laisse leur place
(`$hauteur-onglets`). Un écran qu'on rejoint d'un onglet s'ajoute à `ONGLETS` ; le profil, la gestion des
administrateurs et la déconnexion vivent dans le menu du compte (`MenuDuCompte.tsx`), derrière l'avatar.

**Une vue assemble, elle ne détaille pas.** Une fenêtre (créer, modifier, supprimer) est un composant de
`components/<domaine>/` : elle porte sa saisie et son envoi, et annonce le résultat par une prop (`onCreated`,
`onUpdated`, `onDeleted`). La vue sait seulement laquelle est ouverte, et décide de la suite. Une fonction qui
répond à un geste s'appelle `handle…`, une prop d'événement `on…`.

**Une liste garde son état dans l'adresse** (recherche, page, tri, filtres) : revenir d'une fiche la rend telle
qu'on l'a laissée. La frise des pages précédentes suit le chemin réellement parcouru. Les filtres d'une liste
de cartes sont des puces à bascule (`Chip`, `aria-pressed`) ; celle des recettes réunit les entrées et les
salades sous « Entrées », envoyées au serveur comme deux types de plat.

**Rien n'est annoncé avant la réponse du serveur** : ni toast de succès, ni étape cochée. Chaque erreur de
saisie s'affiche sous son champ.

**Le CSS est global** : le préfixe de classe d'une vue est sa seule isolation. Les couleurs sont des variables
sémantiques, par rôle (`--color-primary`, `--color-text`…), tirées de la palette « Marché » de `global.scss`.
Un seul thème, clair.

**L'allure est celle des maquettes du projet**, réglée à la source : les jetons et les gabarits de
`global.scss` (carte posée à plat, grand titre avec un mot en italique, surtitre de rubrique, cadre des
champs), puis la feuille de chaque composant. Une page pose son en-tête par `PageHeader` : le surtitre (un
compte), le titre, la recherche et les boutons à droite. Une recette sans photo montre une vignette teintée
selon son type de plat (`--color-vignette-*` : plat, entrée, accompagnement, sucré). Seul écart voulu : le
contour des champs est plus foncé que les filets de la maquette, pour atteindre 3:1, le minimum d'un contour
de champ (WCAG 1.4.11).

**Les polices de la charte sont servies par l'application.** DM Sans (texte), Bricolage Grotesque (titres) et
Fraunces (mots en italique, cartes de restaurant) sont livrées dans `src/assets/fonts/`, sous licence OFL
(`OFL.txt` à côté), et déclarées une seule fois dans `src/assets/config/polices.scss`. Le même rendu sur tous
les appareils, sans requête vers un service extérieur : la politique de sécurité de `nginx.conf` n'autorise
que les polices de l'application (`font-src 'self'`).

### Vocabulaire

Un seul mot par notion, dans les écrans comme dans le code :

| Mot | Sens | Plutôt que |
|---|---|---|
| Planning | les repas prévus sur une période | « Semaine » |
| Meal prep | l'organisation des boîtes de la semaine | |
| Batch | la séance où l'on cuisine pour plusieurs repas | « batch cooking » dans les textes courts |
| Boîte | un repas préparé à l'avance | « portion préparée » |
| Portion | la part d'une recette (« 4 portions ») | |
| Réception | un repas avec des invités | « événement », « dîner avec invités » |
| Invité | une personne du carnet d'invités | |
| Aliment | une entrée de la base nutritionnelle (Ciqual, Open Food Facts, personnel) | |
| Conversion | le poids d'une unité d'un aliment (« 13 g pour 1 c. à s. ») | « équivalence » |
| À vérifier, vérifiés | les allergènes et le régime d'un aliment : proposés d'après son groupe Ciqual, puis confirmés par quelqu'un | « non vérifiés », « validés » |
| Ingrédient | un aliment dans une recette, avec sa quantité et son unité | |
| Article | une ligne de la liste de courses | « ligne de courses » |
| Stock | ce qu'il y a à la maison (placard, frigo, congélateur) | |
| Journal | ce qui a été réellement mangé | |
| Aujourd'hui | l'accueil | « Tableau de bord » |

Les textes tutoient (« Il te reste 823 kcal »).

## Tests

`npm test` tourne dans jsdom, sans réseau.

- **Unitaires** (`tests/api`, `components`, `contexts`, `hooks`, `lib`).
- **Intégration** (`tests/integration`) : la vraie application (`App.tsx`) montée à une adresse, face à un
  serveur factice qui répond par méthode et par chemin. Un appel non déclaré fait échouer le test.
- **Non-régression** (`tests/non-regression`) : les décisions du projet, figées.

Le plancher de couverture vit dans `vitest.config.ts` : il se relève, il ne se baisse jamais.

## Intégration continue et déploiement

| Workflow | Déclencheur | Rôle |
|---|---|---|
| `ci-quality.yml` | tout push hors `main`, demandes de fusion vers `dev` et `main` | Types, types des tests, ESLint, audit, tests avec couverture, build |
| `ci-deploy.yml` | push sur `main` | Les mêmes portes. Le job de déploiement (SSH, conteneur) est écrit mais **coupé** |

**Rien ne se déploie pour l'instant** : le job `deploy` porte `if: false`. Un push sur `main` ne lance que
les portes de qualité. Pour l'ouvrir : remplir le bloc « À ADAPTER » du workflow, poser ses secrets
(`SSH_HOST`, `SSH_USER`, `SSH_PRIVATE_KEY`, `VITE_APP_KEY`), régler l'adresse du backend dans `nginx.conf`,
puis remplacer `false` par la condition écrite en commentaire au-dessus.

Une fois ouvert, le déploiement construit l'image sur la machine (`Dockerfile` : build Vite, puis nginx sans
droits root), remplace le conteneur, interroge `/health` et remet le précédent en cas d'échec.

L'audit (`audit-ci.jsonc`) ne porte que sur les dépendances de production ; sa liste de tolérances est vide,
et doit le rester autant que possible.
