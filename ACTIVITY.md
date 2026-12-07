# Historique et conversation : onglets de l'aperçu

Retenu par Matthieu en phase 1 : **direction A**. La colonne aperçu reçoit les onglets du post publié
(Preview, Conversation, History). Le feature-set ne change pas. Les directions B (fil à la place du formulaire),
C (dans le post) et le sélecteur de démo sont retirés ; elles restent lisibles au commit `bae5cdf`,
avec le benchmark (prod, Later, Linear, Jira, Notion, Front…) et la revue contre le brief de la phase 1.

Lancer : `npx ng serve --port 4240`. Deux paramètres d'URL, sans interface, servent aux captures :
`?post=new|quiet|active|client` (post neuf, enregistré sans commentaire, avec commentaires de l'équipe, avec une réponse
client) et `&view=comments|history` (onglet ouvert, conservé au rechargement).

```
┌ Create post ───────────────────────────────────────────────────────────────── × ┐
├──────────┬───────────────────────┬──────────────────────────────────────────────┤
│ Profiles │ Base post  Customized │  Preview   Conversation 4   History          │
│          │ [editor]              │ ───────────────────────────────────────────── │
│          │ [media]               │  Claire D. via shared calendar   [External]  │
│          │ [options]             │  …                                            │
│          │                       │ ( Internal | External )  Visible to your team │
│          │                       │ [Write a reply here…]          [Send internally]│
└──────────┴───────────────────────┴──────────────────────────────────────────────┘
```

## Ce qui change

- **Plus de déclencheur dans l'en-tête, plus de 4e colonne.** Conversation et History prennent la place de l'aperçu ;
  l'éditeur reste visible, on peut traiter une remarque tout de suite. L'aperçu est masqué (`display: none`), pas
  détruit : son défilement est conservé (vérifié).
- **Post neuf : Preview + Recommendations seulement.** Conversation et History n'ont rien à montrer ; la prod
  désactive aussi leurs icônes avant le premier enregistrement. `?post=new&view=comments` retombe sur Preview.
- **Onglet Recommendations (ajout proto, pas de prod), `?view=tips`.** En haut, un bandeau « Try Archie » (bouton
  MermAId, comme Writing Assistant ; pas d'intégration, un snackbar confirme). Dessous, une seule liste : une ligne
  repliable par network sélectionné (« 3 of 5 done »), conseils à faire d'abord (seuls à porter un détail) puis conseils
  fixes ; les conseils faits restent résumés dans le compteur (« Show 3 done » les affiche), à côté du lien vers le
  guide officiel du network (aucun pour X : sa page business est en 404). 861 px contre 1150 px pour la v1, à 22
  conseils au lieu de 14.
  Les conseils sont vérifiés sur le post tel qu'il sera publié (texte, médias et options effectives de chaque profil) ;
  ceux sur la vidéo, les liens, les images ou le format n'apparaissent que si le post en a, et aucun ne contredit une
  règle du composer (pas de média sur un sondage LinkedIn, pas de légende sur une story, pas de lieu sur une vidéo).
  Un conseil n'est « fait » que si tous les profils concernés le respectent ; un post vide n'en coche aucun.
  Sources : guides Facebook, Meta Reels et LinkedIn Pages, Sprout Social, Hootsuite, Buffer. Règles dans
  `network-rules.ts` (`networkTips`, `OFFICIAL_GUIDES`, `TRUNCATE_AT` partagé avec les issues info de l'aperçu : le
  « see more » LinkedIn passe de 700 à 210 caractères, chiffre desktop des guides tiers), vérifiées par
  `tools/network-tips.check.ts`.
- **Chaque onglet a son titre**, au style et à la hauteur de « Social Media Preview » : « Post conversation » et
  « Post history », libellés de la prod.
- **Le nombre de commentaires reste visible** dans l'onglet (« Conversation 4 », compteur DS).
- **Audience en clair.** Le composer dit qui verra le message (« Visible to your team only » / « Visible to your team
  and shared calendar viewers ») ; le bouton répète le choix ; chaque message porte un tag Internal (gris) ou External
  (orange) avec la même phrase en infobulle ; un client signalé « via shared calendar ».
- **Historique groupé par jour** (Today, Yesterday, comme la prod), le plus récent en premier.
- **Un composant par bloc**, dans `src/app/create-post/activity/` : `activity-tabs` (conteneur), `history-list`,
  `history-row`, `comment-thread`, `comment-message`, `comment-composer`, et `activity.service` (mocks, onglet ouvert,
  brouillon). `create-post.ts` perd le panneau en ligne et ses déclencheurs.

## Coût connu

Tant que Conversation ou History est ouvert, on ne voit ni le rendu, ni le panneau d'erreurs, ni les crayons
« Customize ». Aucune action extérieure ne vise l'aperçu masqué (vérifié : le défilement vers une carte et les crayons
partent tous de l'aperçu lui-même). L'onglet Preview est à un clic.

## Captures (Chrome headless, 1280 × 800)

| Avant (main) | Après |
|---|---|
| ![](docs/activity/before-closed.jpg) | ![](docs/activity/after-closed.jpg) |
| ![](docs/activity/before-conversation.jpg) | ![](docs/activity/after-conversation.jpg) |
| ![](docs/activity/before-history.jpg) | ![](docs/activity/after-history.jpg) |

Après : post neuf `after-new`, état vide `after-empty`, réponse avec pièce jointe en attente `after-reply`, clavier
`after-kbd-open` (Entrée sur l'onglet), `after-kbd-escape` (Escape ferme, focus rendu à l'onglet) et
`after-preview-tab` (Entrée sur Preview, le focus y reste). Régénérer :
`node tools/capture.mjs tools/activity-shots.json`, serveur lancé.

## Clavier

- Tab jusqu'à un onglet, puis Entrée (onglets `ap-tabs` du DS).
- **Escape** revient à Preview seulement si c'est la couche la plus haute (aucun popover ni dialogue ouvert : le popover
  emoji se ferme d'abord) et si le focus est dans les onglets, la vue, ou nulle part. Escape dans l'éditeur du post ne
  ferme rien.
- Après Escape, le focus revient à l'onglet de la vue fermée, avec son anneau `:focus-visible`. Choisir l'onglet
  Preview laisse le focus sur Preview.
- Quand le composer grandit (bandeau de réponse, pièce jointe), le fil reste calé sur le dernier message s'il y était.

## Cohabitation avec la planification

La session planification propose une modale (direction D), avec une question ouverte : sortir les dates par profil
vers la personnalisation du post. Règle proposée : **l'activité n'ajoute jamais de colonne, et une colonne n'a qu'un
occupant à la fois.**
- Si la planification reste une modale : aucune interaction.
- Si les dates par profil passent dans la personnalisation (colonne centrale) : elles restent visibles pendant qu'on
  lit la conversation, puisque les onglets n'occupent que la colonne aperçu.
- Si la planification devient un panneau : il prendrait la place de l'aperçu, comme Conversation et History, une seule
  vue à la fois.

## Exceptions au DS et libellés

- **Panneaux faits main** : le DS n'a ni panneau ni tiroir (interaction-patterns §8). Les onglets réutilisent la colonne
  aperçu du composer.
- **Composer de commentaire fait main** : `ap-add-comment` du DS n'a qu'un champ et une action, sans audience ni
  pièces jointes. Il assemble `ap-segmented-control`, le textarea CSS-UI, `ap-tag`, `ap-icon-button`, `ap-button` et
  l'emoji picker du composer.
- **Règles maison appliquées** : le tag Internal passe de bleu à gris (le bleu est réservé à l'interactif) ; la citation
  d'un message n'a plus de barre bleue à gauche, c'est une boîte grise bordée grey-20.
- **Libellés prod** : « Write a reply here... », « Send internally / Send externally », « Internal / External »,
  « No comments yet, be the first to add one », « Add a comment », « No history », « Every change made to this post will be listed here. », « Today / Yesterday », les verbes de `publishing-history.*` (« modified this post », « Failed to publish on »…), « Post conversation », « Post history ».
- **Libellés inventés** : « Visible to your team only », « Visible to your team and shared calendar viewers » (la prod
  dit « visible to internal users » / « visible to external (shared calendar) users »), « via shared calendar ».
- **Onglets** : « Conversation » et « History » reprennent les onglets du post publié en prod ; « Preview » est ajouté.
  En phase 1 l'onglet s'appelait « Comments » : renommé pour s'aligner sur la prod, réversible en une ligne.
- Le bouton d'envoi n'envoie rien, comme avant.

## Options signalées, non construites

- **Restaurer une version** (existe en prod : « Are you sure you want to restore this version? »).
- **Non-lus réels** et le point rouge de la prod sur l'icône ; **notifications** ; **mentions**.
- **Répondre à un message externe** pourrait présélectionner External.
- **Résumé sous l'onglet** : « latest from Claire D. 4 min ago », pour dire *qui* a écrit, pas seulement combien.

## Vérifié

- `ng build` sans erreur (avertissements CommonJS préexistants).
- Console du navigateur vide sur les quatre états de post, onglets ouverts.
- Vraies touches, après le nettoyage du service : Entrée ouvre ; Shift+Tab puis Entrée sur Preview ferme et y laisse le
  focus ; Conversation → Tab → History → Escape rend le focus à History ; Escape ferme le popover emoji puis la vue ;
  Escape dans l'éditeur du post ne ferme rien.
- Pièce jointe : ajout par le champ fichier (événement `change`), retrait par la croix du tag.
- Défilement de la liste d'aperçus (`.preview-list`) conservé après un aller-retour Conversation → Preview (900 px → 900 px).
- Non vérifié : lecteur d'écran.

## Checklist de parité

- [x] Historique : refonte prod (pastille d'icône par ton, phrase acteur + verbe + compte, heure, citation, workflow,
  « restored from previous version »), groupée par jour, tri Latest / Oldest first (`after-history`). Ajouts proto :
  « Show changes » repliable sous chaque modification et en-têtes de jour collants. Détails dans `docs/history/`.
- [x] Conversation : avatar, auteur, heure, Internal / External, citation du message cité, pièces jointes
  téléchargeables (`after-conversation`).
- [x] Composer : Internal / External, texte, emoji, pièces jointes (ajout, retrait en tag), libellé du bouton qui suit
  le choix, bandeau « Replying to … » annulable (`after-reply`).
- [x] État vide « No comments yet, be the first to add one » (`after-empty`).
- [x] Ouvrir et fermer au clavier et à la souris ; Escape ferme la couche ouverte ; focus rendu au déclencheur ; état
  actif visible (`after-kbd-open`, `after-kbd-escape`).
