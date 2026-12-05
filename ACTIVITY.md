# Historique et conversation : emplacement et UX/UI (phase 1)

Trois directions jouables derrière un sélecteur de démo (en bas à gauche, « Demo »), plus la version actuelle pour
comparer. Le feature-set ne change pas : seuls l'emplacement, le conteneur et l'UX/UI changent.
**Phase 1 : en attente du choix de Matthieu.**

Lancer : `npx ng serve --port 4240`. Chaque scénario a son URL : `?dir=current|a|b|c`,
`&post=new|quiet|active|client`, `&view=comments|history|feed`, `&filter=all|comments|history`, `&custom=4`.

## Benchmark

| Outil | Ce qu'il fait | Ce que je retiens |
|---|---|---|
| **Prod Agorapulse, composer** | Deux icônes jumelles dans l'en-tête. L'historique et les commentaires glissent **à la place du formulaire** (panes à 200 %), l'aperçu reste visible. Point rouge de non-lu sur l'icône. Icônes désactivées sur un post neuf (« No history yet », « No conversation yet »). | La prod garde l'aperçu en vue pendant la discussion : c'est le modèle de B. |
| **Prod, post publié** | Panneau à onglets : Reports & ROI, Properties, **Conversation**, **History**. | Le produit range déjà la conversation et l'historique en onglets d'un même objet : c'est le modèle de A. |
| [Later](https://mobbin.com/screens/e47dea86-41a1-4dec-a1ae-4a398f7a7c4b) | En tête du composer : « Activity · 0 comments ». | Le compteur s'écrit avec son nom, en texte, au bon endroit : repris dans B et C. |
| [Linear](https://mobbin.com/screens/beb9d6b3-ec34-46d7-9332-320fcb32a338), [Assembly](https://mobbin.com/screens/ff810dc0-33f3-411c-baa2-3563375067fb) | « Activity » sous l'objet : changements en lignes grises d'une ligne, commentaires en blocs, champ en bas. Pas de conteneur. | Un seul fil, l'historique en sourdine : modèle de C (et du fil de B). |
| [Jira](https://mobbin.com/screens/b09fa12a-6435-41bb-8b58-20a6228bc28e), [Todoist](https://mobbin.com/screens/f6060f4a-0567-4aaa-ba66-a84405cb74c0) | Filtre « All / Comments / History » ; Jira met le champ en haut et le plus récent en premier. | Fil unique mais filtrable ; ordre antichronologique avec le champ en haut, ce qui garde l'historique « le plus récent en premier » : repris dans B. |
| [Notion](https://mobbin.com/screens/780626a3-20f5-4795-ac3b-bdbaef325210), [Plane](https://mobbin.com/screens/afc55a5a-4236-4f12-859d-9d38a55bd06d), [Fibery](https://mobbin.com/screens/714aa790-1b39-4ef7-ab48-9402ebeb7aea) | L'historique des versions est un **mode** à part, groupé par jour, avec « Restore version ». | Groupes par jour (prod les a aussi : Today, Yesterday) ; la restauration reste une option. |
| [Front](https://mobbin.com/screens/74e847e1-7e4d-441d-aa0a-bb73be7cabb1), [Workable](https://mobbin.com/screens/542af3cc-6840-4cf3-b13f-fc1ef34d3c6b), [GitLab](https://mobbin.com/screens/a85369f7-9454-4d4f-a4ca-8a7736db5aee) | Sous le champ : « Comment will be visible to you and Alex Smith » ; « Visible to: All hiring team » ; « Internal note » marqué sur le message. | Internal / External, c'est une **visibilité**, pas deux salles. On la dit en mots au moment d'écrire, et on la marque sur chaque message. |
| [Hootsuite](https://mobbin.com/screens/2af34033-1702-4e4c-ab2d-064415ac3c0c), [Buffer](https://mobbin.com/screens/40204dde-1502-49f5-92b8-fd850d21beec) | Le panneau d'assistant remplace la colonne d'aperçu. | Remplacer une colonne existante plutôt qu'en ajouter une. |

Non trouvés sur Mobbin : Planable, Sprout (approbateurs externes), Figma, Google Docs.

## Ce qui est commun aux trois directions

- **Pas de 4e colonne, pas de couche flottante.** Chaque direction réutilise une colonne existante ou s'insère dans le
  formulaire. Le DS n'a ni tiroir ni panneau, et le composer est déjà une surface élevée.
- **Post neuf : rien.** Il n'y a ni historique ni conversation à montrer, et la prod n'autorise pas de commentaire avant le
  premier enregistrement. A, B et C n'affichent aucun déclencheur. « Current » garde les icônes désactivées de la prod.
- **Audience en clair.** Le composer de commentaire dit qui verra le message : « Visible to your team only » ou « Visible
  to your team and shared calendar viewers ». Le bouton répète le choix (« Send internally » / « Send externally »).
  Sur chaque message, un tag Internal (gris) ou External (orange), avec la même phrase en infobulle. Un client qui
  écrit depuis un calendrier partagé est signalé « via shared calendar ».
- **Le nouveau se dit en texte**, à partir des données, sans état de lecture : « 4 comments », « latest from Claire D.
  4 min ago », « Last change by Matt B. ». Aucun badge seul sur une icône.
- Un composant par bloc, dans `src/app/create-post/activity/` : `history-row`, `history-list`, `comment-message`,
  `comment-thread`, `comment-composer`, puis un conteneur par direction (`activity-panel` pour l'actuel,
  `activity-tabs`, `activity-feed`, `activity-inline`), les déclencheurs (`activity-triggers`) et la barre de démo.
  `create-post.ts` perd ~280 lignes.

## Direction A : onglets de l'aperçu

```
┌ Create post ───────────────────────────────────────────────────────────────── × ┐
├──────────┬───────────────────────┬──────────────────────────────────────────────┤
│ Profiles │ Your Post             │  Preview   Comments 4   History              │
│          │ [editor]              │ ───────────────────────────────────────────── │
│          │ [media]               │  Claire D. via shared calendar   [External]  │
│          │ [options]             │  …                                            │
│          │                       │ ( Internal | External )  Visible to your team │
│          │                       │ [Write a reply here…]          [Send internally]│
└──────────┴───────────────────────┴──────────────────────────────────────────────┘
```

- **Principe** : la colonne de droite devient « ce qu'on sait du post » : son aperçu, ses commentaires, son historique.
  Ce sont les onglets du post publié, au même endroit.
- **Geste audacieux** : l'en-tête n'a plus aucun déclencheur. Le nombre de commentaires reste visible en permanence dans
  l'onglet.
- **Pour** : aucune colonne en plus ; l'éditeur reste visible pendant qu'on lit une remarque, on peut la traiter tout de
  suite ; cohérent avec le post publié ; deux natures, deux onglets.
- **Contre** : on ne voit plus l'aperçu en lisant les commentaires, alors qu'on commente souvent le rendu. Les onglets
  et le titre « Social Media Preview » se répètent : à fusionner en phase 2. Le compteur n'apprend pas *qui* a écrit.

## Direction B : un fil à la place du formulaire

```
┌ Create post  [Activity]  4 comments, latest from Claire D. 4 min ago ──────── × ┐
├──────────┬───────────────────────┬──────────────────────────────────────────────┤
│ Profiles │ ← Go back to your post │ Social Media Preview                         │
│          │ Activity  (All|Comments|History)                                      │
│          │ [composer]            │ [l'aperçu reste visible]                      │
│          │ Today                 │                                               │
│          │  Post text modified   │                                               │
│          │  Claire D. …          │                                               │
└──────────┴───────────────────────┴──────────────────────────────────────────────┘
```

- **Principe** : un seul fil d'activité, changements et commentaires mêlés, le plus récent en premier, champ en haut.
  Il prend la place du formulaire, comme le fait la prod, et l'aperçu reste visible.
- **Geste audacieux** : la phrase d'en-tête qui dit ce qui est nouveau, en mots.
- **Pour** : on voit le rendu en le commentant ; un seul déclencheur ; le résumé signale le nouveau sans ouvrir ; le
  filtre rend les deux vues séparées à la demande. « Go back to your post » est le libellé prod.
- **Contre** : le formulaire disparaît, il faut revenir pour corriger ; le fil mêlé est plus dense ; l'ordre
  antichronologique se lit à l'envers d'une conversation (une réponse apparaît au-dessus du message cité).

## Direction C : dans le post

```
┌ Create post  [4 comments] ─────────────────────────────────────────────────── × ┐
├──────────┬───────────────────────┬──────────────────────────────────────────────┤
│ Profiles │ Your Post / Media / … │ Social Media Preview                          │
│          │ ┌ Comments ──────────┐│                                               │
│          │ │ messages           ││                                               │
│          │ │ composer           ││                                               │
│          │ │ Last change by Matt B., 2 min ago   Show all 5 changes            │
│          │ └────────────────────┘│                                               │
└──────────┴───────────────────────┴──────────────────────────────────────────────┘
```

- **Principe** : pas de conteneur. La conversation est le dernier bloc du formulaire, l'historique se replie en une ligne.
- **Geste audacieux** : rien ne s'ouvre ni ne se ferme ; le bouton d'en-tête porte le compte et descend au bloc.
- **Pour** : tout est visible en même temps (formulaire, aperçu, conversation) ; aucune couche à gérer.
- **Contre** : le bloc est au bout d'un formulaire long (options par réseau) ; il apparaît aussi sous l'onglet
  « Customized posts » ; l'historique est relégué ; Escape n'a pas de couche à fermer : il rend seulement le focus au
  bouton d'en-tête si on est venu par lui.

## Captures (Chrome headless, 1280 × 800)

| Scénario | Current | A | B | C |
|---|---|---|---|---|
| Post neuf | ![](docs/activity/current-new.jpg) | ![](docs/activity/a-new.jpg) | ![](docs/activity/b-new.jpg) | ![](docs/activity/c-new.jpg) |
| Post existant, sans commentaire | ![](docs/activity/current-quiet.jpg) | ![](docs/activity/a-quiet.jpg) | ![](docs/activity/b-quiet.jpg) | ![](docs/activity/c-quiet.jpg) |
| Post existant avec activité | ![](docs/activity/current-active.jpg) | ![](docs/activity/a-active.jpg) | ![](docs/activity/b-active.jpg) | ![](docs/activity/c-active.jpg) |
| Message externe reçu (client) | ![](docs/activity/current-client.jpg) | ![](docs/activity/a-client.jpg) | ![](docs/activity/b-client.jpg) | ![](docs/activity/c-client.jpg) |
| 4 profils customisés, 1280 px | ![](docs/activity/current-custom4.jpg) | ![](docs/activity/a-custom4.jpg) | ![](docs/activity/b-custom4.jpg) | ![](docs/activity/c-custom4.jpg) |
| Historique | ![](docs/activity/current-history.jpg) | ![](docs/activity/a-history.jpg) | ![](docs/activity/b-history.jpg) | ![](docs/activity/c-history.jpg) |

Avant (main) : [fermé](docs/activity/before-closed.jpg), [historique](docs/activity/before-history.jpg),
[conversation](docs/activity/before-conversation.jpg). À 1280 px, le panneau actuel de 300 px écrase le formulaire :
« Customized posts » chevauche « This is a draft ».

**Clavier et Escape** (vérifié dans le navigateur intégré, pas en capture) :
- Current : ouvrir à la souris, Escape ferme, le focus revient à l'icône (« Post conversation », « Post history »).
- A : clic sur l'onglet History, Escape revient à Preview, le focus reste sur l'onglet.
- B : « Activity », Escape ferme le fil, le focus revient au bouton « Activity ».
- C : « 4 comments » descend au bloc et place le curseur dans le champ ; Escape rend le focus à « 4 comments ».
- Escape ne ferme jamais la vue quand une couche interne est ouverte (popover emoji, dialogue) : elle se ferme d'abord.
- Les déclencheurs actifs sont bleus (icône de Current, bouton Activity de B, onglet sélectionné de A).

## Cohabitation avec la planification

La session planification propose une modale (direction D), avec une question ouverte : sortir les dates par profil
vers la personnalisation du post. Règle proposée : **l'activité n'ajoute jamais de colonne, et une colonne n'a qu'un
occupant à la fois.**
- Si la planification reste une modale : aucune interaction avec A, B ou C.
- Si les dates par profil passent dans la personnalisation (colonne centrale) : A et C les laissent visibles ; B les
  masque tant que le fil est ouvert, comme tout le formulaire.
- Si la planification devient un panneau : il prendrait la place de l'aperçu, comme les vues de A, une seule à la fois.
  Avec B ou C, le panneau de planification aurait la colonne de droite pour lui seul.

## Exceptions au DS et libellés

- **Panneaux faits main** : le DS n'a ni panneau ni tiroir (interaction-patterns §8). A et B réutilisent les colonnes
  du composer.
- **Composer de commentaire fait main** : `ap-add-comment` du DS n'a qu'un champ et une action, sans audience ni
  pièces jointes. Il assemble `ap-segmented-control`, le textarea CSS-UI, `ap-tag`, `ap-icon-button`, `ap-button` et
  l'emoji picker du composer.
- **Règles maison appliquées** : le tag Internal passe de bleu à gris (le bleu est réservé à l'interactif) ; la citation
  d'un message n'a plus de barre bleue à gauche, c'est une boîte grise bordée grey-20.
- **Libellés prod** : « Write a reply here... », « Send internally / Send externally », « Internal / External »,
  « No comments yet, be the first to add one », « Add a comment », « Go back to your post », « No history yet », « No
  conversation yet », « No history available. », « Today / Yesterday ».
- **Libellés inventés** : « Visible to your team only », « Visible to your team and shared calendar viewers » (la prod
  dit « visible to internal users » / « visible to external (shared calendar) users »), « via shared calendar »,
  « Activity », « 4 comments, latest from… », « No comments. Last change by… », « Last change by… », « Show all 5
  changes », « Hide history », les onglets « Preview / Comments / History » (la prod dit « Conversation » sur le post
  publié).
- Le bouton d'envoi n'envoie rien, comme avant.

## Options signalées, non construites

- **Restaurer une version** (existe en prod : « Are you sure you want to restore this version? »).
- **Non-lus réels** et le point rouge de la prod sur l'icône ; **notifications** ; **mentions**.
- **Répondre à un message externe** pourrait présélectionner External.
- **A + résumé de B** : garder les onglets de A et ajouter la phrase « latest from Claire D. » sous l'onglet.

## Recommandation

**A, onglets de l'aperçu.** C'est le seul modèle qui règle les trois problèmes de place sans rien masquer
d'indispensable. Il n'ajoute pas de colonne. L'éditeur reste visible pour agir sur une remarque. Les deux natures
(lire l'historique, écrire dans la conversation) ont chacune leur onglet. Le produit utilise déjà ces onglets sur le
post publié, donc le composer et le post publié parleraient la même langue. Son défaut, ne plus voir l'aperçu en
lisant, se compense par l'onglet Preview à un clic, alors que B masque le formulaire et que C enterre la conversation.

B est le meilleur second si Matthieu tient à garder l'aperçu en vue pendant la discussion : c'est le modèle de la prod,
amélioré par le fil unique et le résumé d'en-tête.

## Vérifié

- `ng build` sans erreur (avertissements CommonJS préexistants).
- Console du navigateur : aucune erreur sur A, B, C et Current.
- Les quatre états de post sur les quatre variantes, en capture ; clavier et Escape comme décrit plus haut.
- Emoji : le picker du composer insère dans le champ de commentaire et y rend le focus.
- Non vérifié : lecteur d'écran ; l'ajout de pièces jointes via le sélecteur de fichiers (même logique qu'avant).

## Checklist de parité (à cocher en phase 2)

- [ ] Historique : avatar, action, auteur, date relative, extrait de diff, le plus récent en premier.
- [ ] Conversation : avatar, auteur, heure, Internal / External, citation du message cité, pièces jointes téléchargeables.
- [ ] Composer : Internal / External, texte, emoji, pièces jointes (ajout, retrait en tag), libellé du bouton qui suit le
  choix, bandeau « Replying to … » annulable.
- [ ] État vide « No comments yet, be the first to add one ».
- [ ] Ouvrir et fermer chaque vue au clavier et à la souris ; Escape ferme la couche ouverte ; focus rendu au
  déclencheur ; état actif visible.
