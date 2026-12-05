# Audit — compose-claude (« Create post »)

Branche `claude/composer-audit-parity-2fc0be`, base `553305e`. Audit du 2026-12-04, clos le 2026-12-05 (bilan en §4).

- **Proto** : `src/app/create-post/` (Angular 22, DS `@agorapulse/ui-components` 21.1.17, `ui-symbol` 21.0.6).
- **Prod de référence** : `~/code/platform/content/publishing/frontend` (checkout local `b94abd0` du 19/11 ;
  `origin/master` connu localement = `0700fb7` du 30/11, dernier fetch, non rafraîchi : repo en lecture seule).
- **Règles appliquées** : skill `design-guidelines` (house rules, interaction-patterns, silent-failures) et
  `agorapulse-product` (module Publishing). Les règles maison priment sur les checklists génériques.
- **État vérifié dans le navigateur** (1440×900, `ng serve` port 4201) : `ng build` OK (seul warning : lottie CJS),
  console propre, 0 `ap-symbol` vide. Prédicat calibré sur le template de `ap-symbol` (`ui-symbol` fesm2022) : un id
  inconnu ne rend **aucun** élément `.svg` ; le check cherche donc un hôte sans `svg *` ni `img`.

Sévérités : **P0** casse une interaction, l'accessibilité ou la cohérence des données · **P1** règle maison ou
composant DS non respecté, visible · **P2** dette ou finition.

---

## 1. Écarts UI / DS

### P0

| # | Où | Constat | Correction proposée |
|---|----|---------|---------------------|
| U1 | `preview-panel.ts:73-83`, `164-174`, `256-266`, `358-368` | `<ap-icon-button>` (donc un `<button>`) à l'intérieur de `<button class="network-header">` : 4 boutons imbriqués (HTML invalide, deux arrêts de tab, clic ambigu). | Un seul `<button>` d'en-tête, chevron en `ap-symbol` non interactif ; mieux : le même `.ap-accordion` que la colonne Compose (un seul motif de repli dans l'écran). |
| U2 | `compose-panel.ts:561, 572, 604, 608, 614-627, 631-641` | Dans une carte de **customisation**, les toggles IG (mobile notif, PulseLink), X (card, thread), TikTok et YouTube écrivent dans les signaux **globaux** : modifier la carte d'un profil change la base et tous les autres profils. | Modèle d'override par profil dans `Customization` (lot 1), lu par l'aperçu et la validation. |
| U3 | `compose-panel.ts:965-966, 974` | Format (`fbPostType`, `igPostType`) et tags utilisateurs (`savedTags`) vivent dans le composant, hors du store : l'aperçu et la validation ne peuvent pas les lire. | Les remonter dans `compose-state` (lot 1). |
| U4 | `compose-panel.ts:422-430` | En-tête « Customizations » = `<div (click)>` : ni focusable ni annoncé. Le repli est en plus inutile (seule section de l'onglet). | Supprimer le repli ; titre statique + compteur. |
| U5 | voir tableau de parité §2 | Contrôles visibles sans effet ni signal : emoji / location / hashtag / variable (`compose-panel.ts:75-78, 497-501`), Boost Post (`200, 555`), Tag products (`263, 584`), audience LinkedIn (`291-293, 597-599`), « From Library » (`1124`), Date & Time (`create-post.ts:217`), items du menu Schedule sans `(itemClick)` (`218-219`), onglet Queues vide (`profiles-panel.ts:110-115`). Le « + » média d'une customisation ajoute une image Unsplash aléatoire (`compose-panel.ts:1109-1114`) au lieu d'ouvrir l'upload. | Soit câblés (lots 4-8), soit stub honnête : désactivé + `[apTooltip]` qui dit pourquoi (interaction-patterns §16). Hors périmètre (Writing Assistant, approbation, advocacy, conversation) : laissés en l'état, comme demandé. |
| U6a | `preview-panel.ts:127-128, 224-225, 306-307` ; `compose-panel.ts:147, 529` | Boutons natifs icône seule **sans nom accessible** : flèches du carrousel, tuile « + » d'ajout de média (celle de la customisation n'a qu'un tooltip). | `aria-label` (« Previous media », « Next media », « Add media ») ; la tuile « + » en `ap-icon-button` ou bouton DS. |
| U6b | `preview-panel.ts:143-145, 240-243` | Boutons Like / Comment / Share / Repost / Send des aperçus FB et LI : de vrais `<button>` focusables qui ne font rien (le chrome réseau doit être visuel). | `<span>` (ou `aria-hidden` + `tabindex="-1"`), comme les actions X et IG déjà en `<span>` / `ap-symbol`. |
| U6c | `compose-panel.ts:186, 361, 382-394` | `label.field-label` non associés à leur champ (ni `for`, ni imbrication). | `ap-form-field` + label lié (`for`/`id`). |
| U6 | `create-post.ts:48` | Fermer le composer (×) émet `close` sans rien demander, même avec du contenu modifié. Le composer de prod confirme (interaction-patterns §7, *Decided*). | `ConfirmModalComponent` « Discard changes » si l'état a changé depuis l'ouverture. |

### P1

| # | Où | Constat | Correction proposée |
|---|----|---------|---------------------|
| U7 | 30 occurrences de `--sys-border-color-default` (tout `create-post/`) ; `compose-panel.ts:753` | Bordures et séparateurs en grey-10 ; zone d'upload en pointillés **grey-40**. House rule : toute bordure est `--ref-color-grey-20`. | Remplacement global par `--ref-color-grey-20` (y compris le pointillé). Les composants DS gardent leur grey-10 interne (on ne retouche pas leurs internes). **Décision D5.** |
| U8 | `profiles-panel.ts:229` | « 6 profiles selected » en `electric-blue-100` : donnée statique teintée en couleur interactive (fausse affordance). | `--sys-text-color-light` (grey-80). |
| U9 | `preview-panel.ts:493-511` | Carte d'aperçu customisée : fond `electric-blue-05` + bandeau `electric-blue-10`. Le bleu en aplat se lit « sélectionné », pas « personnalisé ». | Surface neutre ; l'état est porté par le badge « Customized » (déjà présent) dans le contenu, pas par le cadre. |
| U10 | `profiles-panel.ts:28-33, 145`, `compose-panel.ts:38-43, 676` | `::ng-deep .ap-tabs__content { display:none }` : `ap-tabs` détourné en barre de navigation sans contenu. | Profiles / Queues : `ap-segmented-control` (la prod utilise un toggle-group segmenté). Base / Customized : `ap-tabs` avec le contenu projeté dans chaque `ap-tab`, sans `::ng-deep`. |
| U11 | `compose-panel.ts:44-47, 670-673, 678-690` ; `create-post.ts:198-222` | Brouillon = toggle dans la barre d'onglets, qui repeint la barre en jaune. La prod met un `ap-toggle` « This is a draft » **sous l'éditeur de base**, et c'est lui qui transforme le CTA en « Save draft ». | Déplacer le toggle sous l'éditeur avec le libellé prod ; retirer la teinte jaune ; garder la bascule du CTA. |
| U12 | `compose-panel.ts:701-717, 857-870` | Deux textareas refaits à la main (`.text-editor/.post-textarea`, `.field-textarea`) qui recopient les tokens `--comp-input-*`, alors que `.ap-textarea-field` est déjà utilisé ailleurs dans le même fichier (`207, 243`). | Un seul composant éditeur (textarea DS + barre d'outils), réutilisé base / customisation / titre vidéo / first comment. |
| U13 | `tag-modal.component.ts:35`, `collab-modal.component.ts:51-55` | Boutons « × » faits main pour retirer un tag ou un collaborateur. | `ap-tag [clearable]` (déjà utilisé dans `create-post.ts:145`). |
| U13b | `collab-modal.component.ts` (`.collab-modal-subtitle`, `.collab-max-reached`), `tag-modal.component.ts` (`.tag-modal-no-image`) | Texte en `--ref-color-grey-60` (réservé au *disabled*, 3.26:1, sous AA). | `--sys-text-color-light` (grey-80). Le chip collaborateur fait main disparaît avec U13. |
| U14 | `compose-panel.ts:383, 387, 395` | `<select class="ap-native-select">` (YouTube). House rule : jamais de select natif. | Disparaît avec YouTube (**D4**) ; sinon `ap-select`. |
| U15 | `create-post.ts:204-214` ; `compose-state.ts:52-54` | CTA Schedule laissé actif malgré les erreurs, avec un bouton « N to fix » rouge à côté. La prod **désactive** le CTA avec le tooltip `validation.error-notifs` « You can't perform this action. The post has {{value}} error(s) that must to be fixed first. », comme le veut interaction-patterns §6 (*Decided*). Suppressions sans confirmation mais avec **Undo** en snackbar : *TO ARBITRATE* dans les patterns (le produit n'a aucun undo). | **Décisions D1 et D6** avant d'y toucher. |
| U16 | `create-post.ts:168-195` | Footer : Advocacy campaign et Select approval type à gauche, actions à droite. House rule : actions groupées à droite ; une action à gauche est une exception assumée. | Hors périmètre fonctionnel : on garde, en l'assumant (« contexte du post, pas une action de sortie »). **D7** si tu préfères les regrouper. |

### P2

| # | Où | Constat | Correction proposée |
|---|----|---------|---------------------|
| U17 | `profiles-panel.ts:119-126` (220), `create-post.ts:273, 281` (300), `compose-panel.ts:696` (640), `708, 753, 759` (96), `883-884` (48), `preview-panel.ts:473` (500), `544, 549` (280/200), `collab-modal.component.ts:86` (360), `tag-modal.component.ts:73, 103` (400 / 200) | Largeurs et tailles en px dispersés. Le DS n'a pas de token de largeur de colonne. | Les regrouper en custom properties nommées sur le shell (`--cp-col-profiles`, etc.), un seul endroit ; tailles de vignettes alignées sur des multiples de `--ref-spacing-*`. |
| U18 | `preview-panel.ts:422` ; `compose-panel.ts:194, 369` | Styles inline (spacer de 24px, padding). | Classes / padding du conteneur. |
| U19 | `profiles-panel.ts:65-69, 87-91` | Ligne de profil : clic sur la ligne **et** `(change)` sur la case. Testé au vrai clic (case et nom) : une seule bascule, état juste. Handlers redondants seulement (le `<label>` interne d'`ap-checkbox` est vide, 0×0). | La case porte le libellé (avatar + nom dans `ap-checkbox`), un seul handler. |
| U20 | `compose-panel.ts:86-115` | Compteurs : icône réseau + nombre, le nom n'est que dans un tooltip ; sans profil sélectionné, un compteur Facebook gris s'affiche quand même. | Libellé accessible « characters left » + nom du réseau en `aria-label` ; rien quand aucun profil. |
| U21 | `compose-panel.ts:58` | Étoile `blood-orange` devant « Base post » : l'orange est réservé à l'IA / l'action spotlight. | Retirer l'icône (le titre suffit). |
| U22 | `compose-panel.ts:806-811` ; `tag-modal.component.ts:90` | Flash de mise en évidence d'une carte en `box-shadow` animé ; ombre sous le pin de tag. | Flash : bordure bleue temporaire (langage du hover de carte), sans ombre. Pin : posé sur la photo, c'est du chrome réseau (`--net-pin-shadow`), on le garde. |
| U23 | `compose-panel.ts:153`, `preview-panel.ts:123` | `alt="Media"` / `alt="Post"` génériques. | Alt text réel (lot 6) ; à défaut `alt=""` dans l'aperçu (décoratif). |
| U24 | `preview-panel.ts:213, 338, 567` | `.see-more` en bleu DS dans le chrome réseau, avec `cursor: pointer` mais aucune action. | Couleur de `_network-chrome.scss`, curseur par défaut (ou déplier le texte au clic). |
| U25 | `compose-panel.ts:1044-1047` vs `compose-state.ts:309-312, 330-340` | Limites de caractères définies trois fois (méthode du store, copie dans le panneau, constantes `fb/ig/li/twitterCharLimit`). | Une table de règles réseau dans le store (lot 1). |
| U26 | `compose-panel.ts:198-264` vs `546-610` | Lignes d'options recopiées entre base et customisation (et déjà divergentes : Reel/Story absents côté customisation). | Un composant d'options par réseau, paramétré par la cible (base ou profil). |
| U27 | ap-symbol `instagram-official` | Rendu en `<img src="../../assets/lib-ui-symbol/…">` (chemin relatif du DS) : OK à la racine, à vérifier sous le sous-chemin GitHub Pages au moment du déploiement. | Vérif au déploiement, pas de correctif côté proto. |

Vu mais hors périmètre (panneau Conversation) : barre colorée `border-left` sur la citation de réponse
(`create-post.ts:322`), contraire à la house rule « jamais de barre d'accent ». Non corrigé.

Choses saines à garder : store en signals unique, `ap-infobox` pour les messages de validation, barre de statut
cliquable de l'aperçu, `_network-chrome.scss` isolé (couleurs réseau hors DS, documenté), accordéons DS
`.ap-accordion` en `<button>` dans la colonne Compose, `ap-action-dropdown` pour les menus.

---

## 2. Parité avec la prod

Références complètes (clé i18n + texte EN + fichier:ligne pour chaque libellé et chaque règle) dans les deux notes de
lecture prod, hors repo : `side-session-notes/…/prod-composer-core.md` et `prod-network-options-validation.md`.
Chemins prod ci-dessous relatifs à `content/publishing/frontend/` ; `C` = `libs/publishing/composer`,
`P` = `libs/publishing/commons`. États : **absent** · **factice** (visible, sans effet) · **partiel** · **ok**.

### 2.1 Ce que la prod fait autrement que ce que le brief supposait

- **Pas de menu Schedule unique.** Sans date : un seul CTA orange « Publish now ». Dès qu'un profil a une date :
  split button « Schedule », avec « Publish now » (caption « Close composer after publishing ») dans le menu.
  « Save draft » vient du toggle « This is a draft » (sous l'éditeur) ; « Add to queue » du mode Queues. Un post vierge
  démarre **sans date**. (`C/ui-smart/services/composer/toolbar-button-definitions.ts:90-146` ; `C/store/toolbar/store/composer-toolbar-mode.logic.ts:13-71`)
- **Customisation par profil, sans reset.** En prod, on customise depuis la carte d'aperçu (bouton crayon « Customize
  post »), avec une modale de confirmation la première fois. Aucune action « reset » : seule la désélection du profil
  (ou le passage Profiles ↔ Queues) retire une customisation. Le proto garde son onglet « Customized posts » et son
  reset : c'est le concept à conserver (cf. D3).
- **Variables = « Custom fields »** dans l'UI (`publishing-composer.variable-picker.*`), insérées comme chip, résolues
  par profil dans l'aperçu et dans le comptage (un profil sans valeur rend une chaîne vide).
- **Location : Facebook et Instagram seulement** (`placeEnabled` faux pour X et LinkedIn ; `P/utils/…/features-by-service.model.ts:75, 104, 164`).
  Le brief listait X : cf. D8.
- **X : un seul profil X sélectionnable** à la fois (« X (Twitter) does not allow simultaneous posting of identical
  content to multiple profiles. »).
- **Aucune validation de niveau « info »** en prod : erreurs (bloquantes, sauf pour un brouillon) et warnings (jamais
  bloquants). Le CTA est désactivé tant qu'il reste une erreur.
- **Pas de « Tag users » sur X sans feature switch**, et seulement sur une photo ; FB collaborators = Reel seulement,
  1 Page max.
- **Éditeur prod = `@agorapulse/wysiwyg` (Lexical), package privé** absent de npm public : le proto (qui se build sur
  les paquets npm publics) ne peut pas l'utiliser. Emoji picker, mentions et chips de variables sont donc
  construits à la main (`contenteditable` + chips), au plus près du rendu prod (§2.2). Le DS n'a pas de picker d'emoji.

### 2.2 Tableau de parité

| # | Feature (périmètre) | Proto | Réf. prod | Plan |
|---|---|---|---|---|
| **1. Profils** | | | | |
| 1.1 | Recherche, groupes, Select all | ok | `SHELL/composer-nav-accounts-selector/*` (placeholder « Search an account », vide « No account found. ») | Wording prod ; Select all ne coche que les profils visibles. |
| 1.2 | Mode Queues | factice (onglet vide) | `publishing-composer.profile.mode` / `.queue.mode` ; confirm `switch-nav-selector-mode-confirmation-modal.*` | Segmented Profiles / Queues ; 3-4 queues mockées (nom, pastille couleur, avatar du 1er profil) ; sélectionner une queue sélectionne ses profils ; confirmation au changement de mode (« You will lose any customization… »). |
| 1.3 | Schedule as a group / as separate posts | absent | `C/ui-smart/components/publishing-group-of-posts/*` ; modale `C/ui/modals/group-of-posts-selection-modal/*` | Icon button (tooltip « Group of post options ») + modale à deux `ap-radio-button-card`, warning « Once they've been scheduled, separate posts can't be grouped. » ; désactivé si 1 profil / brouillon / queue, avec le tooltip prod. |
| 1.4 | Règle « 1 seul profil X » | absent | `abstract-composer.component.ts:1172` | Les autres profils X désactivés + tooltip prod. |
| **2. Contenu** | | | | |
| 2.1 | Base + customisation par profil | ok (concept proto) | `ActivateAccountEdition` | Conservé. Customisation = override de **tous** les champs du profil (texte, média, options réseau, first comment), cf. D3. |
| 2.2 | Wording prod | partiel | `publishing-composer.subtitle.label`, `.preview.customized.label`, `.edit-post.label`, `publishing-preview.title.label` | « Changes made below will only be applied to non customized posts » sous le titre quand ≥1 customisation ; badge `ap-status` « Customized » ; « Customize post » ; titre « Social Media Preview » ; « Your Post ». |
| 2.3 | Toggle brouillon | partiel (mal placé) | `publishing-composer.draft.toggle` « This is a draft » | Sous l'éditeur de base (U11). |
| **3. Outils de texte** | | | | |
| 3.1 | Emoji picker | factice | `ap-wysiwyg-emoji-picker` (catégories, recherche « Search », grille 8 colonnes) ; typeahead `:` | Popover fait main (DS absent) : catégories + recherche + grille, jeu d'emojis restreint ; insertion au curseur ; dans l'éditeur base, customisation et first comment. |
| 3.2 | Mentions | absent | `@` + 2 caractères, liste « Loading » / « No results », rangée avatar + nom (+ `@handle` X) | Liste de suggestions mockée par réseau sous le textarea ; insertion `@handle`. |
| 3.3 | Groupes de hashtags | factice | `C/ui-smart/components/hashtag-list/*` (« Hashtags », « Saved Hashtags lists », recherche, insertion `' ' + text`) | Popmenu avec 4 groupes mockés, recherche, insertion. Création / édition de groupe : reportée (cf. §3). |
| 3.4 | Variables (org / groupe / profil) | factice | `publishing-message-variable-picker/*` (« Select custom field », recherche, panneau de détails par portée) | Picker avec ~4 champs mockés couvrant les 3 portées ; insertion d'un chip `{{nom}}` au curseur ; résolution par profil dans l'aperçu **et** dans les compteurs ; valeur manquante = vide, comme en prod. |
| 3.5 | Compteurs par réseau | ok | `publishing-editor.component.html:106-149` | Lus depuis la table de règles du store ; X compte les URL à 23 (pondération twitter-text simplifiée, `ponytail:`). |
| **4. Média** | | | | |
| 4.1 | Upload, drag & drop | ok · **v3** | `C/ui-smart/components/publishing-media-browser/*` | Wording prod (« Upload from computer », « Drag & drop files anywhere », « Browse files »). v3 (MEDIA.md §9) : de nouveau une carte « Media » (`app-composer-card`, « one block, one component »), vide = zone de dépôt, vignettes 96 px, édition dans une modale DS unique ; ⌘V de fichiers vers le bloc de l'éditeur focalisé. |
| 4.2 | Réordonner | **fait (lot média)** | CDK `cdkDropList` horizontal | `@angular/cdk/drag-drop` (déjà installé). |
| 4.3 | Alt text | **fait (lot média, v2)** | modale `C/ui/modals/add-alternative-text/*` ; max = plus petit `imageAlternativeTextMaxLength` des réseaux (FB 50000, IG 1000, LI 4086, X 1000) | v2 : « +ALT » sur la vignette → panneau ancré (textarea + limite), écrit à la frappe, Échap restaure ; plus de modale. `alt` de l'aperçu. |
| 4.4 | Recadrage / règle de crop | **fait (lot média, v2)** | cropper `libs/publishing-cropper/*`, ratios par réseau | v2 : ratios prod en un clic dans le panneau (recadrage centré) ; « Adjust crop » ouvre la modale réduite (scène + zoom + presets, Save bleu). Recadrage en `object-position`/ratio, pas de vrai traitement d'image. |
| 4.5 | Library / Drive / Canva | **fait (lot média)** | menu source prod (« Upload from Library », « Upload from Google Drive », « Import from Canva ») | Stubs honnêtes : désactivés + tooltip. |
| **5. Options réseau** | | | | |
| 5.1 | FB : Post / Reel / Story | **fait (6a)** | `publishing-facebook-options.component.html:17-156` | Segments selon le type de média (Reel seulement pour une vidéo) ; lu par l'aperçu et la validation. |
| 5.2 | FB : first comment | **fait (6a)** | « First comment » / « Publish a first comment with your post. » ; pas sur Story | Affiché dans l'aperçu FB ; masqué en Story. |
| 5.3 | FB : titre vidéo | **fait (6a)** | « Video Title », max 200, erreur `facebookVideoTitleCharLimitReached` | Visible seulement pour une vidéo non-Reel ; compteur 200. |
| 5.4 | FB : collaborators | **fait (6a)** | Reel seulement, 1 Page max | Bouton « Invite collaborators » → modale (Pages mockées), Reel uniquement. |
| 5.5 | IG : Post / Reel / Story | **fait (6b)** | `calculateInstagramPostTypes` : 1 vidéo → Reel ou Story ; sinon Post ou Story | Idem, lu par l'aperçu (cadre Reel / Story). |
| 5.6 | IG : first comment | **fait (6b)** | max 2200, 30 hashtags, pas sur Story, incompatible avec la notif mobile | Règles + messages prod. |
| 5.7 | IG : PulseLink in bio | **fait (6b)** | « PulseLink in bio » + champ URL, erreur « PulseLink must be a valid URL » | Champ URL + validation. |
| 5.8 | IG : tag users | fait (6b) | max 20, photo seulement | État dans le store, pins dans l'aperçu IG. |
| 5.9 | IG : product tags | fait (6b, photo seulement) | max 5, modale | Modale avec catalogue mocké (5 max). |
| 5.10 | IG : collaborators | ok (3 max) | max 3 | « × » faits main → `ap-tag` (U13). |
| 5.11 | IG : share Reel to feed | **fait (6b)** | « Also share to Feed », défaut on, Reel seulement | Désactivé quand la notif mobile est on (tooltip prod). |
| 5.12 | IG : Story via notif mobile | **fait (6b)** | « Publish via Mobile notification » + « Select a Mobile Owner » ; exclusif avec first comment / PulseLink | Sélecteur de propriétaire mocké, exclusions et tooltips prod. |
| 5.13 | LI : poll + durée | fait (6c) | question 140, 2-4 options de 30, durée 1 day / 3 days (défaut) / 1 week / 2 weeks, interdit avec un média | Toggle « Poll » → formulaire DS ; aperçu poll LinkedIn ; validations prod. |
| 5.14 | LI : titre de document | absent (reporté : le proto n'accepte pas de PDF) | max 58, requis | Upload PDF accepté (LinkedIn seulement), champ « Document title », aperçu document. |
| 5.15 | X : thread | fait (6d, texte seul) | « X (Twitter) thread », items « #2 Post »…, « Add new Post », 280 par item | Liste d'items éditables (texte, compteur), aperçu en fil. |
| 5.16 | X : tag users | fait (6d) | photo seulement, max 10 | Réutilise la modale de tags (handles X). |
| 5.17 | Location | fait (6e) | icône dans la barre d'outils, FB + IG | Popover « Location » : recherche dans une liste de lieux mockée par réseau ; affiché dans l'aperçu FB (cf. D8). |
| 5.18 | TikTok / YouTube | à moitié faits | — | **Retirés** (profils mock, options, signaux), conformément au brief. |
| 5.19 | Hors liste du brief mais en prod (Album, Boost, Targeting, Audio on Reels, AI-generated content, X card…) | Boost, audience LI : factices ; X card : toggle sans effet | — | Selon **D9**. Le reste : non ajouté. |
| **6. Aperçus + validation** | | | | |
| 6.1 | Aperçu lit tout l'état | fait (lots 6-7 ; document LI reporté avec 5.14) | `P/ui/components/publishing-*-preview/*` | Format (Reel / Story), first comment base **et** custom, tags, collaborators IG, thread X, poll / document LI, location FB, variables résolues, alt text. |
| 6.2 | Règles des `*-publishing-validation.service.ts` | fait (lot 7) | `C/utils/services/{facebook,instagram,linkedin,twitter}-publishing-validation.service.ts` | Table de règles dans le store, limitée à ce que le proto peut mesurer (texte, nombre / type / ratio / durée des médias, first comment, hashtags, tags, poll, titres, thread). Titres prod (« Post is too long »…) + détail (« {{length}} characters, limit is {{maxLength}} »). |
| 6.3 | Blocage | fait (D1) | erreurs = CTA désactivé + tooltip ; warnings jamais bloquants | Selon D1. |
| **7. Planification** | | | | |
| 7.1 | Modale date / heure par profil avec fuseau | fait (lot 8) | `C/ui-smart/modals/scheduling-modal/*` (« Select date & time », « Add date to all profiles », fuseau par profil) | Modale : une ligne par profil (avatar, fuseau mocké + heure locale), dates multiples, `ap-neo-date-picker` dans le popover d'ajout. Calendrier latéral des posts existants : reporté. |
| 7.2 | Plusieurs dates par profil | fait (lot 8) | « Add another date » ; désactivé pour X (tooltip prod) | Inclus. |
| 7.3 | Best times (mock) | fait (lot 8) | « Show recommended times », 3 créneaux, badge « Most active hour » | 3 créneaux mockés par profil. |
| 7.4 | Publish now / Schedule | fait (lot 8, sans split button) | cf. §2.1 | CTA selon l'état : « Publish now » sans date, split button « Schedule » + « Publish now » avec date ; bouton Date & time qui affiche « {{date}} at {{time}} » / « {{date}} +{{count}} ». Confirmation simulée : écran de succès ou snackbar (seul résultat non visible à l'écran). |
| 7.5 | Ajout à la queue | hors périmètre (Queues désactivé) | mode Queues → CTA « Add to queue » ; « Queue options » (position, récurrence) | CTA « Add to queue » ; « Queue options » réduit à la position Top / Bottom (récurrence reportée). |
| 7.6 | Fermeture avec changements | absent | « Discard your changes? » / « Discard changes » / « Minimize » | Confirmation à la fermeture (U6). Minimize : non (pas de shell autour). |

---

## 3. Décisions à trancher (avant le lot concerné)

| # | Question | Options | Ma recommandation |
|---|---|---|---|
| **D1** | Bloquer le CTA quand il y a des erreurs ? | (a) comme la prod : CTA désactivé + tooltip, la barre de statut de l'aperçu sert à naviguer vers les erreurs ; (b) garder le CTA actif + « N to fix » (choix du proto). | (a). C'est la règle *Decided* et le comportement prod ; la barre de statut garde la navigation. |
| **D2** | Les 5 messages inventés par le proto (« Tip: shorter tweets… », « Text will be collapsed » LI 700, « Caption will be truncated » IG 125, recadrage auto FB / IG « landscape ») | (a) les retirer au profit des seules règles prod ; (b) les garder comme ajouts du proto, marqués comme tels. | (a). La troncature reste visible dans l'aperçu lui-même (« … see more ») ; le recadrage devient la règle prod de ratio IG (erreur hors 9:16–1.91:1, warning hors 3:4 / 4:5). |
| **D3** | Champs qu'une customisation peut surcharger | (a) tout (texte, média, options réseau, first comment), comme la prod ; (b) texte + média + first comment seulement, options réseau toujours globales. | (a). C'est le modèle prod et ça corrige U2 proprement. |
| **D4** | Reset d'une customisation : la prod n'en a pas. | (a) garder le reset du proto ; (b) l'enlever. | (a). C'est un apport du concept proto ; à signaler comme tel. |
| **D5** | Passer toutes les bordures en grey-20 (30 occurrences, effet visible partout) | oui / non | Oui, dans le lot UI. |
| **D6** | Undo en snackbar après suppression (média, customisation) : *TO ARBITRATE*, absent du produit (la prod supprime un média **sans** confirmation ni undo). | (a) garder l'undo ; (b) suppression directe comme la prod ; (c) confirm modal. | (a) pour la customisation (perte de texte), (b) pour un média, comme la prod. À valider. |
| **D7** | Footer : Advocacy et approval à gauche | garder / regrouper à droite | Garder : la prod les place dans la rangée droite, mais ils sont hors périmètre ; je ne les touche pas. |
| **D8** | Location sur X (demandé par le brief, absent en prod) | (a) FB + IG comme la prod ; (b) ajouter X. | (a). |
| **D9** | Contrôles présents dans le proto mais ni dans le brief ni dans le plan : Boost Post (FB), audience LinkedIn (« Add industry »…), toggle X card | (a) les retirer ; (b) les garder désactivés + tooltip « Not available in this prototype » ; (c) les laisser tels quels. | (b) pour Boost et l'audience (ils existent en prod) ; X card : (a), en prod il n'apparaît que pour un post lien, que le proto ne gère pas. |

### Décisions prises (Matthieu, 2026-12-04)

| # | Réponse | Conséquence |
|---|---|---|
| D1 | Comme la prod | CTA désactivé + tooltip tant qu'il reste une erreur ; la barre de statut de l'aperçu garde la navigation vers les erreurs. |
| D2 | (b) | Les 5 messages propres au proto restent, marqués comme ajouts du proto (pas des règles prod). |
| D3 | (a) | Une customisation surcharge tout : texte, média, options réseau, first comment. |
| D4 | (a) | Le reset de customisation reste. |
| D5 | Oui | Toutes les bordures en `--ref-color-grey-20`. |
| D6 | Reco | Undo en snackbar pour une customisation supprimée ; suppression directe d'un média, comme la prod. |
| D7 | Comme la prod | Advocacy et approbation passent dans le groupe de droite du footer. |
| D8 | (a) | Location sur Facebook et Instagram. |
| D9 | (b) | Boost, audience LinkedIn **et** X card : désactivés + tooltip. |

### Réorientation du lot 2 (Matthieu, 2026-12-04)

> « Reprendre l'UI telle qu'elle est actuellement en prod le plus proche possible, et y adapter toute la partie customize. »

- La customisation reste éditée dans l'onglet central « Customized posts » (choix de Matthieu), pas dans la carte
  d'aperçu comme en prod. C'est la seule divergence structurelle voulue dans la colonne centrale.
- Référence : le code prod (templates, scss, i18n), pas de capture.
- Arbitrage : la prod donne la structure, l'ordre, le wording et les dimensions ; les house rules et D1-D9 décident
  des tokens (ex. bordures grey-20 même là où la prod est en grey-10). Chaque écart est listé ici.
- Hors périmètre, non reproduit même si la prod l'affiche : approbation, Minimize.

### Changement de périmètre (Matthieu, 2026-12-04)

- **Labels obligatoires : dans le périmètre**, faits par une autre session sous forme de composant autonome,
  `labels/labels-select.ts`. Matthieu a choisi le placement de la prod : bouton icône `tag` dans la ligne de titre
  (« Your Post », et aussi « Customized posts »), pas dans le footer. Le lot 2e n'a donc pas d'emplacement à prévoir.
  Voir « Labels obligatoires » plus bas.
- **Lot média délégué** à une session dédiée : upload, réordonner, alt text, recadrage, stubs Library / Canva / Drive
  et refonte de `media-section.ts`. Ce plan n'y touche plus.
- Les deux sessions partent de `claude/composer-audit-parity-2fc0be`, écrivent chacune dans un bloc séparé de
  `compose-state.ts` et ouvrent leur PR vers cette branche. Merge seulement avec l'accord de Matthieu.
- Fond des en-têtes des panels d'options : la teinte réseau (`--ref-color-<réseau>-10`) est remise, à la demande
  de Matthieu (le lot 2b l'avait retirée pour coller au blanc de la prod).

Lot 2 découpé en commits vérifiés : **2a** correctifs indépendants de la mise en page (modales U13/U13b, U6b, U8,
U21-U24, U7, suppression média sans undo D6) ; **2b** shell + colonne centrale ; **2c** sélecteur de profils ;
**2d** colonne d'aperçu ; **2e** footer (D1, D7) + fermeture (U6).

Référence complétée par une capture de la beta (app.beta, 1440×900, lecture seule, rien enregistré).

**2b fait** (colonne centrale) :
- Ordre prod : « Your Post » (h2, 18/700) ; sous-titre « Changes made below will only be applied to non customized
  posts » dès qu'une personnalisation existe ; éditeur + bandeau de compteurs détaché (radius 8 8 0 0 / 0 0 8 8,
  fond grey-05) ; toggle « This is a draft » sous l'éditeur, à droite ; carte Media (zone pointillée « Drag & drop
  files anywhere » + « Browse files » qui ouvre le menu d'upload existant) ; une carte « <Réseau> options » par
  réseau, en-tête blanc 16px de padding, lignes titre + sous-titre + contrôle à droite. Wording copié de `en.json`.
- Seule divergence structurelle : les onglets Base post / Customized posts en tête de colonne.
- Retiré (absent en prod) : titre « Compose your post », h4 « Base post », bloc « Network options » et son texte,
  bandeau d'onglets jaune en mode brouillon, en-têtes d'options teintés.
- D9 : Boost Post, Targeting (FB, LinkedIn) et X (Twitter) card désactivés + tooltip « Not available in this
  prototype ». Les audiences LinkedIn inventées (Add industry…) remplacées par la ligne prod « Targeting options ».
- Outils morts de l'éditeur (emoji, lieu, hashtag, variable, Writing Assistant) désactivés + même tooltip jusqu'au lot 4.
- Écarts tokens : bordures grey-20 (D5) là où la prod et l'accordéon DS sont en grey-10.
- Le toggle brouillon n'existe que sur l'onglet Base post ; le footer reflète l'état brouillon sur les deux onglets.
- a11y : tous les toggles ont un nom accessible. `ap-toggle` ne transmet pas `aria-label` à son input (bug DS,
  v21.1.17) : on passe par `aria-labelledby` vers le titre de la ligne.
- Aussi désactivés + tooltip : emoji et Writing Assistant du titre vidéo Facebook, « Tag products » Instagram ;
  « From Library » désactivé dans le menu d'upload (seul « From computer » est actif).
- Largeur : on garde la décision du proto (3453339) : sections jusqu'à 640px, centrées, 16px de marge ; pas les 500px fixes de la prod.
- Rythme et typo relevés sur la beta : titres de ligne 14/700, sous-titres 14/400 grey-60, lignes 24px 16px, compteurs 14px.
- Mesures à 1440×900 (proto / beta) : contenu jusqu'à 640 / 500 fixe ; titre 18/700 / 18/700 ; en-têtes de cartes 52 / 50 ;
  bandeau de compteurs 33 / 38 ; textarea plafonnée à 200px par `apAutosize` (DS) contre ~160 en prod.
- Écart visible restant, pour le lot 3 : la carte Facebook affiche Post/Reel/Story et « Video title » sans vidéo,
  ce que la beta ne fait pas. Également au lot 3 : Poll LinkedIn (absent du store), parité fine des options.

**2d fait** (colonne d'aperçu, relevée sur la beta) :
- Titre « Social Media Preview » + « | n customized post(s) » ; panneau d'issues 500px (en-tête red-10 / tag-orange-10,
  « 1 error • 2 warnings », lignes groupées par type d'issue : titre, avatars, « n posts · détail ») ; cliquer une
  ligne fait défiler jusqu'à la carte et l'entoure en bleu, les clics suivants parcourent les profils (« 1 / 2 »).
  Le bouton « n to fix » du footer arrive sur la première erreur.
- Une carte par profil, dans l'ordre de sélection : réseau (« Facebook », « Linkedin », « Twitter » comme en prod),
  statuts « Customized » / « Needs attention », crayon « Customize post ». Bordure de carte neutre (la prod l'est
  aussi en mode statut).
- Crayon : modale prod « You are about to customize a post » (Cancel ne crée rien ; « Don't show this again » vaut
  pour la session) ; un profil déjà personnalisé s'ouvre directement. L'édition reste dans l'onglet central.
- Titres d'issues = wording prod (« Post is too long », « Image ratio isn't the recommended one », détails
  « 870 characters, limit is 280 »). Les 3 conseils inventés (D2) restent, en « tips » non bloquants.
- Retiré (validé par Matthieu) : barre « ready / warnings / errors », bandeau « Edit customization », infobox dans les
  aperçus. Retiré aussi parce que la prod ne l'a pas : regroupement repliable par réseau avec « n post(s) », ordre
  fixe FB/LI/IG/X, masquage des warnings. Confirmé par Matthieu (2026-12-04) : on reste comme la prod.
- Non repris : lien « Why is that? » (cible inconnue).
- Bug DS repéré : `ap-avatar` avec réseau Instagram rend un symbole vide (`instagram-official` absent de ui-symbol 21.0.6).

**2c fait** (colonne de profils, comme `composer-nav-accounts-selector` en prod) :
- Le sélecteur fait main est remplacé par le `ap-nav-selector` du DS en mode multiple : titre « Social Profiles »,
  bouton réduire, recherche « Search an account », groupes avec case à cocher et dossier, avatars à pastille réseau.
  Textes EN de la prod.
- `#contentHeader` comme en prod : bascule Profiles / Queues (`ap-segmented-control` à la place du mat-button-toggle
  de la prod), puis « Select all ». Queues est désactivé (hors périmètre, comme D9b) ; le contrôle DS n'a pas de
  tooltip par option.
- Largeur 250px, celle du composant DS et de la beta (220px avant ; ce n'était pas une décision, juste la valeur du
  premier commit). La colonne centrale garde son max de 640px.
- Sous 1280px le sélecteur se réduit tout seul, comme en prod (pas de `forceExpanded`) ; rouvert à cette largeur, le
  DS le met à 224px.
- Mesures : en-tête 12px 16px, lignes 36px, nom 12px (gras si sélectionné), « Select all » 14/400 : comme la beta. La
  bascule fait 38px de haut contre 36px en beta (hauteur native du `ap-segmented-control`).
- Retiré : le résumé « n profiles selected » (pas en prod).
- Écart de version : la beta a un bouton filtre à côté de la recherche ; le `ap-nav-selector` 21.1.17 ne l'a pas,
  donc pas de bouton fait main.
- Le DS demande `es-toolkit` en peer dep : ajouté (`--legacy-peer-deps`, à cause d'un conflit ui-animations /
  ui-theme qui existait déjà).
- Le bug Instagram de `ap-avatar` se voit maintenant sur chaque profil Instagram de la colonne.

**2e fait** (footer et fermeture, relevés sur la beta) :
- Footer comme le `composer-toolbar` de prod en création : 60px, padding 0 24px, 16px entre les éléments, tout à
  droite (D7). « Advocacy campaign » + bouton « No campaign » (menu : No campaign / Summer Promo 2025), séparateur,
  « Select approval type », « Date & time », CTA orange. Boutons `stroked-transparent` gris ; largeurs identiques à la
  beta (146 / 192 / 135 / 110px). Bordure haute grey-20 (D5).
- CTA : « Publish now », « Save draft » en brouillon. D1 : désactivé avec la raison prod en tooltip (« You can't
  perform this action. The post has n error(s)… », « At least one valid profile… », « A draft must contain at least a
  message or a media »). Le nombre d'erreurs est celui du panneau d'issues. Les raisons sont une liste ordonnée
  (`ctaBlockers`) : les labels obligatoires y ajouteront la leur (« Add the required labels before posting… »).
- Un clic sur le CTA affiche un snackbar « Post published » / « Draft saved » (wording inventé, la prod ferme le
  composer) ; la vraie publication et le bouton Schedule arrivent avec le lot 8.
- Désactivés avec la raison prod : approbation (hors périmètre ; en brouillon « It's not possible to assign a draft
  post… »), Date & time (lot 8 ; « No profile selected », « You cannot perform this action on a draft »), advocacy en
  brouillon.
- Retiré : le bouton rouge « n to fix » (D1 ; la navigation vers les erreurs reste dans le panneau d'issues) et le
  chip « Draft » du footer (absent en prod).
- Emplacement des labels : une ligne commentée en tête du footer dans `create-post.ts`.
- Fermeture (U6) : si rien n'a changé depuis l'ouverture, le × ferme directement ; sinon modale DS « Discard your
  changes? » / Cancel / « Discard changes ». Sans shell autour, fermer recharge un composer neuf. Texte prod amputé
  de la phrase sur Minimize (hors périmètre). Le « a changé » suit texte, médias, brouillon, campagne, options,
  customisations et profils ; l'état ajouté par les sessions labels / média n'y est pas.

---

### Labels obligatoires (fait, session mandatory-labels)

- **Prod** (`ap-tags` dans commons `content-ui/tags`, règle `TagPolicy`, `composer-validation.feature.ts`) : bouton
  icône `tag` stroked à droite du titre, qui ouvre le `ap-selection-dropdown` DS (« Apply labels », recherche,
  « Create label "x" »). Rouge tant qu'une règle active n'est pas satisfaite, bleu si le post a des labels. Une
  règle est satisfaite dès qu'un de ses labels est sur le post. Les labels s'appliquent au post entier.
- **Ce que fait le proto** :
  - Un bloc additif « Labels » dans `compose-state.ts` : catalogue, deux règles mockées (Campaign, Content type),
    `postLabelIds`, `unsatisfiedLabelRules` et `labelsBlocking`. `labelsBlocking` est faux en brouillon, comme en
    prod.
  - Une seule ligne d'erreur dans le panneau d'issues, au niveau du post, avec tous les profils en avatars et le
    wording prod. Un clic sur la ligne ouvre le dropdown. L'erreur n'est pas mise dans `buildValidations` : sinon
    elle ferait une ligne par réseau et ajouterait « Needs attention » sur chaque carte.
  - Le CTA principal est désactivé (D1, `ctaBlockers` du lot 2e) avec la raison prod « Add the required labels
    before posting. N mandatory label rule(s) are not satisfied. ». En brouillon, rien n'est bloqué.
- **Écarts assumés** :
  - En-têtes de groupe en casse phrase (« Required - Campaign ») : la prod écrit « REQUIRED - Campaign », ce qui
    va contre la règle maison sur les majuscules.
  - Pas de « Manage labels » ni d'écran de réglage.
  - Pas de couleur par label : ni la prod ni le label DS n'en ont.
  - Plan Custom considéré comme acquis.
  - Les labels choisis n'apparaissent qu'au survol, dans le tooltip du bouton (`ap-overflow-list` n'existe pas en
    21.1.17).

### Règle : un bloc, un composant (Matthieu, 2026-12-04)

Un bloc du composer n'existe qu'une fois, en composant paramétré par `profileId` (null = la base) ou par un mode,
jamais en markup recopié. La base et le customize rendent les mêmes composants, avec le même rendu :
- `app-composer-card` : la carte repliable (coque `.ap-accordion`, en-tête bouton, icône, titre, teinte, chevron),
  seule à porter ce markup et ce CSS. Utilisée par Media et par les options réseau.
- `app-network-options-card` : « <Réseau> options » = la carte + `app-network-options`, en base comme en customize.
- `app-media-section` : une seule carte Media ; en customize, mode hérité en lecture seule puis mode propre au profil
  (voir MEDIA.md §3.6). La grille de vignettes recopiée et le mode `.flat` du customize sont supprimés.
- `app-post-editor` : déjà partagé ; le customize ne l'enveloppe plus d'un padding à lui.
- **Validé par Matthieu (2026-12-04, « Oui, valide »)** : la personnalisation n'est plus une carte encadrée qui en contient d'autres : une ligne profil (avatar, nom, reset,
  retrait) puis les mêmes blocs que la base, avec le même rythme (16 / 24 / 16). Le surlignage du crayon passe en
  contour bleu autour de la section.
- Une seule `title-row` dans `compose-panel`, titre et sous-titre calculés selon l'onglet.
- `app-severity-icon` : le glyphe erreur / warning / tip (symbole + couleur), avant écrit trois fois (badges média,
  panneau d'issues).
- Les deux onglets restent montés (masqués) : une carte repliée le reste quand on change d'onglet ; un fichier déposé
  sur la colonne pendant que « Customized posts » est affiché ne part plus dans les médias de base.
- Restent séparés, à dessein : les champs texte des options (titre vidéo, first comment) ne sont pas l'éditeur de post
  (pas de compteurs ni de réseaux) ; les vignettes des modales média et de l'aperçu sont d'autres rendus (cropper,
  rendu réseau), pas une copie de la carte Media.

## 4. Lots

Un lot = un commit, vérifié dans le navigateur (captures pleine échelle des zones touchées, console propre, aucun
`ap-symbol` vide, `ng build` OK). Ordre : structure, puis UI, puis features par zone.

| Lot | Contenu | Touche |
|---|---|---|
| **1. Store et découpage** | Table de règles réseau unique (limites, symbole, libellé, couleur, `placeEnabled`, alt text, médias) ; modèle `NetworkOptions` par réseau (base + override par profil, D3) ; format, tags, collaborators, thread, poll dans le store (U2, U3, U25) ; **validateurs déplacés dans le store** (un par réseau, même sortie qu'aujourd'hui) ; retrait TikTok / YouTube (5.18) ; découpage de `compose-panel` en `post-editor` (textarea + barre d'outils + compteurs, réutilisé partout, U12), `media-section`, un composant d'options par réseau paramétré par la cible (U26), `customization-card` ; découpage de `preview-panel` en une carte par réseau. Comportement visible inchangé (sauf TikTok / YouTube retirés). | `compose-state.ts`, `compose-panel/*`, `preview-panel/*` |
| **2. UI / DS** | U1, U4, U6a-c, U7-U10, U13, U13b, U17-U24 ; wording prod (2.2) ; toggle brouillon (U11) ; boutons morts restants → désactivés + tooltip (U5, D9) ; confirmation de fermeture (U6) ; D1 / D6 appliquées. | tous les panneaux |
| **3. Profils** | Mode Queues, règle X, Schedule as a group / separate posts (1.2-1.4). | `profiles-panel`, store, modale |
| **4. Outils de texte** | Emoji, mentions, hashtags, custom fields, avec leur effet dans l'aperçu et les compteurs (3.1-3.5). | `post-editor`, store, aperçus |
| **5. Média** *(délégué, livré : voir MEDIA.md §7)* | Réordonner, alt text, recadrage simple, stubs de sources, upload PDF pour LinkedIn, avec les règles média prod mesurables (4.2-4.5, 5.14 côté média). | `media-section`, modales, validateurs |
| **6a-6d. Options réseau** | Un commit par réseau (FB 5.1-5.4, IG 5.5-5.12, LI 5.13-5.14, X 5.15-5.16), puis location (5.17) ; chacun livre son rendu dans l'aperçu et ses règles de validation. | options, aperçu et validateur du réseau |
| **7. Validation, finitions** | D2 (retrait des messages inventés), titres + détails prod, 6.3 ; ce qui reste de 6.1. | validateurs, `preview-panel` |
| **8. Planification** | 7.1-7.5. | footer, modale de dates, store |
| **9. Clôture** | AUDIT.md à jour (fait / reporté / pourquoi), PR avec captures. | — |

Chaque lot de feature (3 à 6) livre en même temps le contrôle, l'état dans le store, l'effet dans l'aperçu et la
règle de validation qui va avec : pas de contrôle « en attente » du lot 7.

### Bilan de clôture (2026-12-05)

| Lot | État | Commits |
|---|---|---|
| 1. Store et découpage | fait | `6e2aca7` |
| 2. UI / DS | fait (2a à 2e, puis bloc unique base / customize) | `2bc344c` … `85a4808`, `7eb7841` … `06e7d86` |
| 3. Profils | fait, sauf Queues (désactivé, décision Matthieu) | `a245140`, `293504d`, `6c083fc` |
| 4. Outils de texte | fait (emoji, hashtags, custom fields, mentions en chips) | `17edf37` … `f839afd` |
| 5. Média | fait, session déléguée (PR #2, mergée dans cette branche) | voir MEDIA.md §7 |
| Labels obligatoires | fait, session déléguée (PR #1, mergée dans cette branche) | `215425f` |
| 6a-6e. Options réseau | fait (FB, IG, LI, X, location), puis une seule anatomie des options | `4326c7e` … `3864765`, `76d9cfa` |
| 7. Validation, finitions | fait | `8a07a8a`, `1bfd3ff` |
| 8. Planification | fait (7.1-7.4) ; 7.5 hors périmètre avec Queues | `5077e8c`, `2e434c9`, `6f5dfb4` |
| 9. Clôture | ce bilan, PR avec captures | — |

**Reporté, et pourquoi**
- Queues et « Add to queue » (1.2, 7.5) : désactivés à la demande de Matthieu.
- 5.14, upload PDF LinkedIn : signalé, hors du lot média livré.
- Product tags sur les Reels, médias dans les Posts d'un fil X : coupés pour garder les lots 6b et 6d bornés.
- Modale de planification : calendrier latéral des posts déjà planifiés, avertissements d'heure de l'appareil et de
  fuseau non défini, planification des brouillons (modale à part en prod).
- `ap-split-button` (paquet privé requis par le barrel du DS) et timepicker (absent du DS npm) : remplacés, voir
  lot 8.
- Montée de version du DS (21 → 22) : PR à part.

**Écarts assumés avec la prod** (tous notés dans leur lot) : anatomie unique des options réseau, Apply autorisé sans
aucune date, « Publish now » en bouton séparé, snackbars de confirmation au lieu de fermer le composer, fuseaux
mockés sans conversion.

### Ce que je ne ferai pas

- Hors périmètre, laissés en l'état : Writing Assistant, approbation, lien / UTM, advocacy, historique,
  conversation, réseaux autres que FB / IG / LI / X.
- Pas de vrai éditeur riche (Lexical) : un `contenteditable` en texte brut, avec mentions et custom fields en chips.
- Pas de traitement d'image réel dans le recadrage (ratio + cadrage visuel).
- Règles média non mesurables côté navigateur sans coût (taille en Mo des vidéos distantes, formats exotiques,
  sous-titres, documents > 100 Mo) : on garde celles qu'on peut lire (nombre, type, ratio, dimensions, durée, poids
  d'un fichier uploadé).
- Prod non reprise : Album, Boost réel, Targeting, Audio on Reels, AI-generated content, Minimize, verrou de
  brouillon, calendrier latéral de la modale de dates, récurrence de queue, création / édition de groupes de hashtags
  et de custom fields.
- Pas de montée de version du DS (installé 21.1.17, `latest` npm 22.14.0) : à faire dans un PR à part si voulu.

### Lot 2 — header (2026-12-04)

Aligned on beta (`publishing-composer-header`): 60px, padding 0 16 0 24, title then History and Conversation as stroked 36px icon buttons (8px apart, blue while their panel is open), Close alone on the right. Minimize is out of scope; the hand-built divider is gone. Gap: prod's title is 20px/800, the DS has no 800 weight, so the proto uses h0 (20px/900).

### Customize — one group per profile (2026-12-04)

Matthieu: « il faut pouvoir regrouper en 1 seul "groupe" tout ça. » Each customized profile is now one collapsible `app-composer-card`: the header is the profile row (avatar, name, error, reset, remove, chevron), the body is a grey-bg frame holding the same editor, Media and options blocks as the base. This replaces the flat profile row + divider layout validated earlier; inner blocks are 32px narrower than the base column, on purpose.
`app-composer-card` gained a `[cardLead]` slot (avatar in place of the icon) and a `[cardActions]` slot (clicks there don't toggle); the whole header toggles, the inner button carries focus and `aria-expanded`. Collapsing a group keeps its inner cards' state; the preview pencil reopens a collapsed group. Group header is 57px (the 24px avatar) vs 51px for block cards.
Validated by Matthieu: « Keep it » (2026-12-04).

### Lot 3 — profils

**1.4 Un seul profil X (fait, corrigé).** Comme en prod (`composer-nav-accounts-selector` `checkMaxNumberReachedDisableReason`) : dès qu'un profil X est coché, les autres profils X sont désactivés dans la colonne avec le tooltip prod « X (Twitter) does not allow simultaneous posting of identical content to multiple profiles. » ; décocher le X les réactive. `setSelected` garde un filet pour Select all (`filterTwitterAccounts`) : le X déjà coché, sinon le premier de la liste. La première version (« le X coché remplace l'autre », sans message) reposait sur une lecture incomplète de la prod. `toggleProfile` (mort) supprimé.
**1.3 Schedule as a group / separate posts (fait).** Bouton stroked à côté de Labels (`app-split-option`), icône `multiple-posts` / `note` selon le choix ; modale « Group of posts options » sur deux `ap-radio-button-card` (wording prod, warning si séparé, Save désactivé tant que rien ne change). Désactivé avec le tooltip prod si ≤ 1 profil ou brouillon. `splitPosts` entre dans le snapshot de fermeture.
**1.2 Queues** : reste désactivé, hors périmètre (Matthieu : « Keep disabled », 2026-12-04). 7.5 « Add to queue » tombe avec. Lot 3 clos.

**Customize condensé (Matthieu : « Même pas besoin du "Facebook options" […] Le header avec le nom du compte peut porter les couleurs du network. »)** Dans un groupe, les options du réseau sont posées directement (bloc blanc bordé, sans en-tête ni repli) : le groupe est déjà le post de ce réseau. L'en-tête du groupe prend la teinte du réseau (`NETWORK_RULES[n].tint`). Les blocs du groupe sont à 16px les uns des autres (24px avant Media dans le post de base).
Média hérité sur une ligne (Matthieu : « Yes, one row ») : tant qu'un profil customisé utilise les médias de base, la carte Media devient une ligne blanche de 54px (icône, « Media », « Same as base post », jusqu'à 4 vignettes de 32px puis « +n », une icône de sévérité qui regroupe les problèmes média, « Customize media » à droite). « Customize media » rend la carte complète ; « Use base media » revient à la ligne.
Une seule boîte (Matthieu : « trop de boîtes imbriquées ») : dans un groupe, plus de fond grey-bg ni de blocs bordés. Le groupe est la seule boîte ; l'éditeur garde sa bordure de champ ; Media (ligne ou carte complète) et les options sont des sections à plat, séparées par des filets grey-20.

### Lot 4 — outils de texte

**3.1 Emoji (fait).** `app-emoji-picker` (fait main, le DS n'en a pas) : overlay CDK, recherche `ap-input-search` « Search », onglets de catégories, grille de 8 colonnes, « No emoji found ». Jeu restreint de 96 emojis (6 catégories, `ponytail:`). Branché dans l'éditeur de base, chaque customisation, le titre vidéo Facebook et le first comment. Tous les outils insèrent par `insertAtCaret` (un seul chemin : remplace la sélection et repasse par l'événement `input` de la frappe, donc état, autosize et curseur suivent). Pas de typeahead `:` (prod l'a, via Lexical).
**3.3 Hashtags (fait).** `app-hashtag-picker`, même overlay que l'emoji (sous le bouton, retourné au-dessus s'il manque de place) : « Hashtags », « Saved Hashtags lists » + `ap-counter`, recherche « Search for a group of hashtags », 4 listes mockées (nom en gras + hashtags tronqués, tooltip complet) ; un clic insère `' ' + text` comme la prod. Crayon d'édition et « New hashtag list » désactivés + tooltip (création / édition reportées) ; « Generate hashtags » (IA) non repris.
**3.4 Custom fields (fait).** `app-custom-field-picker` : « Select custom field », « Manage fields » désactivé + tooltip, recherche « Search by name », « n fields », liste `{{key}}`, panneau de détails au survol / focus (Description, « (value applying to all profiles) », valeur par groupe, valeur par profil avec avatar). 4 champs mockés : organisation (`website`), groupe (`city`), profil (`promo_code`, absent pour X), mixte (`signature`). Insertion au curseur, affichée en chip gris dans l'éditeur (voir « Chips » plus bas).
Résolution dans `getDisplayText` (aperçus **et** validation) : valeur du profil, sinon du groupe, sinon de l'organisation (ordre supposé, `ponytail:`, la prod résout côté serveur) ; champ connu sans valeur = vide, `{{inconnu}}` laissé tel quel.
**3.5 Compteurs (corrigé).** « ok » dans le tableau était faux : compteur et validateur comptaient `.length` brut. Une seule fonction `captionLength(text, network)` (X compte chaque URL à 23) sert aux deux. Le compteur de l'éditeur de base affiche le plus long texte résolu parmi les profils non customisés du réseau ; celui d'une customisation, son profil.
**3.2 Mentions (fait).** Comme en prod, une mention est un groupe avec un handle par réseau (« You can search your mentions individually for each social network »). Dans l'éditeur : « @ » en début de mot + 2 caractères ouvre la liste (avatar, nom, handles), flèches / Entrée / Tab / Échap, « No result ». Le choix insère un token `@[Nom]`, résolu par profil comme les custom fields : `@handle` sur Instagram et X, nom de la page sur Facebook et LinkedIn, le nom seul si le réseau n'a pas de handle. Aperçus, validation et compteurs suivent. 5 comptes mockés. Écarts : pas de modale « Add mention » ni de « Mention name », pas de limite « multiple LinkedIn pages ». Une adresse e-mail n'ouvre pas la liste.
**Un popover, un composant.** Emoji, hashtags et custom fields partagent `app-text-tool-popover` (bouton de barre d'outils, boîte, positions sous / au-dessus, clic extérieur et Échap). Le focus entre dans le popover (champ de recherche) à l'ouverture et revient au bouton à la fermeture ; choisir un élément le rend au champ de texte.

**Chips dans l'éditeur (fait, choix de Matthieu : « Want chips »).** L'éditeur de post (base et customisations) est un
`contenteditable="plaintext-only"` ; le modèle reste une chaîne (`@[Nom]`, `{{key}}`), donc aperçus, validation et
compteurs ne changent pas. `rich-text.ts` fait le seul pont chaîne ↔ DOM : une mention connue devient un chip bleu,
un custom field connu un chip gris (recette du tag DS « mini » sur ses tokens `--comp-tag-*`, le projet npm n'ayant pas
la couche CSS-UI) ; un token inconnu reste du texte, comme dans le résolveur. Le DOM n'est reconstruit que pour un
changement venu d'ailleurs (reset, undo, customisation). Emoji, hashtags, custom fields et mentions passent par un seul
chemin d'insertion au dernier curseur connu. Retour arrière supprime un chip entier. Entrée écrit un seul saut de ligne
(Chrome en écrit deux en fin de champ). Le collage passe en texte brut par le même chemin (un `@[Nom]` collé devient
un chip). Annuler / rétablir (Cmd+Z, Cmd+Shift+Z, menu Édition) : historique propre à l'éditeur, une entrée par pause de
frappe, car nos insertions vident la pile native du navigateur.

### Lot 6a — options Facebook (2026-12-04)

- **Type de post** (`postTypesFor` / `postTypeFor` dans compose-state, lus par le panneau, l'aperçu, les règles média et
  la validation) : comme `publishing-facebook-options`, « Post type » n'apparaît que si le média le permet. Une vidéo
  seule donne Post / Reel / Story, des images seules donnent Post / Story, et sans média ou avec un mélange image +
  vidéo il n'y a pas de sélecteur (Post). Un type que le média n'autorise plus repasse en Post. Écart : le choix
  stocké revient si le média le permet de nouveau, alors que la prod remet l'onglet à zéro.
- **Post** : « Video Title » (vidéo seule), sous-titre prod, compteur restant 200 avec le logo Facebook, rouge sous
  zéro. Erreur `VIDEO_TITLE_CHAR_LIMIT` « Video title is too long » si > 200. Titre en gras au-dessus du texte dans
  l'aperçu. Puis Boost (désactivé, D9), First comment, Targeting (désactivé).
- **Reel** : « Invite collaborators » (1 Page max, `FACEBOOK_REEL_MAX_COLLABORATORS`). Modale prod : recherche
  « Facebook Page » sur 5 Pages mockées, ligne avatar + retirer, infobox d'invitation, « Save list of collaborators ».
  Une fois une Page choisie, menu « … » : « Edit collaborators » / « Remove all collaborators ». Puis First comment.
  Collaborateurs et first comment sur Reel sont derrière des feature switches en prod, ici considérés actifs.
  Aperçu : « Reels · » dans l'en-tête, cadre 9:16.
- **Story** : « No options available for Facebook Stories ». Aperçu : média seul en 9:16, ni texte, ni actions, ni
  first comment.
- Écarts : le texte du Reel reste sous la vidéo (la prod le superpose) ; le compte « n Page(s)… » reste gris (la prod
  le passe en bleu, ce qui va contre la règle maison « bleu = interactif ») ; Album et « AI-generated content » ne
  sont pas faits.
- Corrigé au passage : l'icône `user--plus` (inexistante, rendue vide) des boutons Instagram devient `user-plus`.

### Lot 6b — options Instagram, 1re partie (2026-12-04)

- **Type de post**, comme `calculateInstagramPostTypes` : une vidéo seule donne Reel / Story (pas de Post), tout le
  reste donne Post / Story. Le sélecteur est toujours là. Lu par le panneau, l'aperçu (« Reels » / « Story » dans
  l'en-tête, cadre 9:16, une story sans légende ni actions), les règles média et la validation.
- **Exclusions prod** (`instagramEffective`) : la notif mobile demande un média ; elle coupe first comment, PulseLink
  et « Also share to Feed », chacun désactivé avec le tooltip prod. Le first comment désactive la notif mobile en
  retour. Pas de first comment ni de PulseLink sur une story.
- **Publish via Mobile notification** : « Select a Mobile Owner » (3 propriétaires mockés, un désactivé « Please
  connect first to your Agorapulse mobile app »). Le premier propriétaire connecté est choisi à l'activation, donc
  l'erreur « missing manager » ne peut pas arriver. Sur une story : « Link to copy in smartphone’s clipboard » et son
  message d'URL invalide.
- **First comment** : compteur restant 2200 avec le logo Instagram, « n/30 hashtags ». Erreurs FIRST_COMMENT_BLANK,
  FIRST_COMMENT_CHAR_LIMIT, FIRST_COMMENT_MAX_HASHTAG, COMBINED_FIRST_COMMENT_MAX_HASHTAG ; MAX_HASHTAG sur la
  légende. Le commentaire résout mentions et custom fields comme le post.
- **PulseLink in bio** : champ URL (« Link to the content you would like to redirect to », « yourwebsite.com/page »),
  erreur « PulseLink must be a valid URL », vide compris, comme la prod. Sur le post de base avec plusieurs profils
  Instagram non customisés : désactivé avec le tooltip prod qui renvoie à la customisation.
- **Story** : avertissement TEXT_IN_STORY_NOT_SUPPORTED « Text won't appear in the story » s'il y a du texte.
- Champs en DS : `ap-form-field`, `ap-input-group` + `apInput`, `ap-form-message`. Le propriétaire passe par
  `ap-action-dropdown` (le select DS repose sur `@ng-select`, absent du proto).
- Reste pour la 2e partie : pins des tags utilisateurs dans l'aperçu (5.8), product tags (5.9).

**Options plus compactes (Matthieu, 2026-12-04 : « le séparateur est vraiment collé… plus compact »).** Lignes
d'options à 12px 16px au lieu des 24px 16px de la prod, titre et sous-titre à 4px. Le bloc « Post type » a 12px sous
le sélecteur avant son séparateur. Écart de densité voulu par rapport à la prod.

### Lot 6b — options Instagram, 2e partie (2026-12-04)

- **Tag users / Tag products** comme `publishing-tag-users-options` : ligne « Tag users » / « Tag products » avec
  « n user(s) » / « No users », « n product(s) » / « No products ». Bouton stroked tant qu'il n'y a pas de tag,
  puis menu « more » : « Edit tagging » / « Remove all ».
- Une seule image exigée (« Tags can only be applied when there is one image »), sur un Post. Les tags hors de ces
  conditions ne partent pas (`instagramEffective`). Product tags : désactivé sur le post de base avec plusieurs
  profils Instagram non customisés (tooltip prod).
- **Modale** : la même pour les deux, en mode users (max 20, « Save tagged users ») ou products (catalogue mocké,
  max 5 par photo, « Search for a product », « Save tags »). Consignes prod « Click on the image to start tagging
  public accounts » / « Click anywhere on the image to tag products ».
- **Aperçu IG** : badge utilisateur en bas à gauche de la photo ; un clic affiche les tags à leur position.
  La modale montre l'image à son ratio et avec son recadrage, comme l'aperçu, pour que les pins tombent au même
  endroit. Le recadrage est verrouillé dès qu'il y a des tags utilisateurs ou produits.
- Écart : pas de product tags sur un Reel (30 en prod), le proto ne gère pas de couverture de Reel taggable.

### Lot 6c — options LinkedIn (2026-12-04)

- **Poll** comme `publishing-linkedin-poll-options` : toggle « Poll » / « Publish a Poll », « Poll Question »
  (max. 140), l'avertissement LinkedIn sur les données sensibles, « Answer Options » (Option 1* à 4*, max. 30,
  corbeille à partir de la 3e, « Add option » jusqu'à 4), « Poll Duration » 1 day / 3 days (défaut) / 1 week /
  2 weeks. Durée par `ap-action-dropdown` (le select DS repose sur `@ng-select`).
- Toggle désactivé s'il y a un média, tooltip prod. Un poll déjà actif reste désactivable ; s'il coexiste avec un
  média, erreur « You can't select both a media and a poll for the same post ». Erreurs question vide / trop
  longue, option vide / trop longue.
- **Aperçu LinkedIn** : carte de sondage à la place du média (« You can see how people vote », options en
  pilules, « 0 votes · 3 days poll »).
- **Document title (5.14) reporté** : il faut d'abord l'upload PDF, absent du proto. À trancher avec Matthieu.

### Lot 6d — options X (2026-12-04)

- **Thread** : sous le toggle « X (Twitter) thread », des items « #2 Post », « #3 Post »… avec « Write a Post here »,
  emoji, compteur 280 et corbeille (dès 2 items), puis « Add new Post » (stroked-transparent bleu, comme la prod).
  Erreur « You have reached the maximum character limit for the thread » au-delà de 280.
- **Aperçu X** : les Posts du fil suivent le Post principal, chacun avec avatar et handle ; les items vides ne
  s'affichent pas.
- **Tag users** (photo seulement, comme la prod) : même ligne et même menu que sur Instagram. La modale de tags a
  un mode liste pour X (pas de position sur l'image), « You can tag up to 10 users » et l'avertissement prod sur
  les comptes non taggables. Aperçu : « @a », « @a and @b », « @a and n others » sous le média.
- Écart : un item de fil n'a pas de média ni de mentions/chips (zone de texte simple).

### Lot 6e — Location (2026-12-04)

- Icône « Location » de la barre d'outils de l'éditeur (base et customisation), comme le popover `places` de la
  prod : une ligne par réseau qui l'accepte (Facebook, Instagram), puis une recherche « Type to search » dans une
  liste de lieux mockée. Le lieu choisi remplace le nom du réseau sur sa ligne, avec une corbeille.
- Tooltips prod : « Add your location here », « Location tagged », « Locations are only available for Facebook
  pages and Instagram » (icône désactivée sans FB ni IG).
- Exclusions prod : pas de lieu avec une vidéo (« You can not set a Location on Facebook if a video is uploaded. »,
  « Location is disabled on Instagram for video posts. »). Sur le post de base avec plusieurs profils Instagram non
  customisés, Instagram est désactivé (« Instagram places must be set by profile… »).
- Aperçu : Facebook « Page is at Lieu », Instagram le lieu sous le nom du compte.
- X : la prod propose aussi X avec la géolocalisation activée ; hors périmètre ici.

### Lot 7 — validation, finitions (2026-12-04)

- **Titres et détails prod** (`publishing-composer.validation.*`) : pas de détail là où la prod n'en a pas
  (FIRST_COMMENT_BLANK, TEXT_IN_STORY_NOT_SUPPORTED, MEDIA_REQUIRED) ; la ligne du panneau n'affiche plus de « · »
  vide.
- **Règles ajoutées** : EMPTY_POST « Post is empty » (ni texte ni média), EMPTY_THREAD_ELEMENT « A post in the
  thread is empty », un Post de fil trop long en « Post is too long » + « n characters, limit is 280 », MAX_USER_TAG
  sur X (10).
- Les erreurs du poll LinkedIn restent des titres du proto : la prod les affiche dans le formulaire, sans clé de
  validation.
- EMPTY_POST vérifié contre la prod (`publishing-validation.service.ts` › `isPostEmpty`) : ni texte, ni média, ni
  lien crawlé. Un poll LinkedIn sans texte reste « Post is empty », comme en prod.
- **6.3** : déjà en place (D1) — CTA désactivé avec le tooltip prod tant qu'il reste une erreur ; warnings et tips
  ne bloquent jamais. Les tips du proto (D2 b) gardent « Won’t block publishing ».
- **6.1** : l'aperçu LinkedIn montre le first comment ; l'aperçu Facebook d'un Reel nomme la Page collaboratrice
  (« Page and Nike »).

### Options — une seule anatomie (2026-12-05, écart assumé avec la prod)

La prod empile des blocs hétérogènes (toggle à gauche ici, bouton à droite là, champs sans fond). Les options des
quatre réseaux suivent maintenant une seule anatomie :
- **Ligne d'option** : libellé + hint à gauche, contrôle à droite (toggle, bouton stroked, menu « more »).
  Séparateur grey-20 entre options, aucun sur la première.
- **Corps révélé** (toggle actif) : zone inset grey-05 sous la ligne, champs au format DS form-field (label
  `--comp-forms-label-*`, compteur à droite du label, emoji sous le champ).
- **Listes** (collaborateurs, user tags, product tags, tags X) : bouton stroked tant que la liste est vide, puis le
  compte devient le hint et un menu Edit / Remove all remplace le bouton. Plus d'icône de tête : le compte est
  nommé en texte.
- « Add option » (poll) et « Add new Post » (fil X) : même bouton ghost bleu avec un plus.
- First comment LinkedIn : compteur 1250 (`firstCommentMessageMaxLength`) et erreur FIRST_COMMENT_CHAR_LIMIT.
- Exception assumée : les groupes de champs (options du poll, Posts du fil X avec leur corbeille, radios de durée,
  mobile owner) gardent un `.field` local stylé aux tokens `--comp-forms-label-*` ; `ap-form-field` n'accepte pas
  d'action dans la ligne de label. Un champ seul reste dans `ap-form-field`.
- Passe ux-heuristics (Nielsen) : cohérence et standards réglés (un seul motif par type de contrôle) ; état visible
  (le compte nommé en hint) ; prévention d'erreur (contrôles désactivés avec la raison en tooltip). Reste mineur
  (sévérité 1) : « Edit » passe dans le menu « more », un clic de plus qu'un bouton visible.

### Lot 8 — planification (2026-12-05)

- **Modale « Select date & time »** (`scheduling-modal.ts`, d'après `scheduling-modal.component.*`) : sous-titre
  prod, bandeau « Selected Profiles (n) » + « Add date to all profiles », une section par profil (avatar, nom, fuseau
  mocké), « Add date » puis une ligne par date (jour → popover `ap-neo-date-picker`, heure, corbeille « Clear date »),
  « Add another date ». Pied : « Clear all dates » à gauche (choix prod, exception assumée au pied groupé à droite),
  Cancel, Apply orange.
- **Règles prod** : heure par défaut = maintenant + 2 h, à l'heure pile (`defaultSlotOf`) ; une seule date sur X, y
  compris via « Add date to all profiles » (`onAddOneDate`), lien désactivé avec le tooltip prod ; erreurs en ligne
  « publication date has passed » et « already scheduled at this date & time » ; Apply désactivé avec les raisons
  prod (`validateDisabledTooltip`) dans l'ordre prod. Écart : Apply reste actif quand il n'y a plus aucune date, pour
  pouvoir retirer la planification (en prod, une date par profil est exigée).
- **Best times** : « Show recommended times » ouvre 3 créneaux mockés par réseau, le premier avec le badge
  « Most active hour » ; un créneau passé est désactivé (« This time is in the past »). Le lien d'aide et le radio
  « Use recommended times » du popover d'ajout ne sont pas repris.
- **Footer** : le bouton Date & time affiche « {date} at {time} », puis « {date} +n » (dates distinctes, 99 max) ;
  gris, bleu une fois daté, ghost rouge avec une date passée (tooltip « You can’t schedule your post in the past »).
  Les dates d'un profil décoché ne comptent plus ; un profil coché sans date ajoute « There are n profile(s) with
  missing scheduling date » sur Schedule.
- **CTA** : sans date, « Publish now » ; avec date, « Schedule » (orange) qui ajoute aux raisons communes les
  `schedulingChecks` (dates manquantes, dates passées), et « Publish now » qui les ignore. En brouillon, « Save draft »
  seul ; le bouton Date & time reste désactivé (la modale de planification des brouillons est hors périmètre).
  Confirmation : snackbar « Post scheduled » (wording inventé, la prod ferme le composer). Les dates entrent dans
  l'instantané de fermeture : fermer après avoir seulement daté demande confirmation.
- **Écarts techniques à arbitrer** :
  - `ap-split-button` importe le barrel racine de `@agorapulse/ui-components`, qui tire
    `@agorapulse/ngx-daterangepicker-material` (paquet privé, introuvable sur npm public) : le build casse. « Publish
    now » est donc un bouton stroked à côté de « Schedule » au lieu du menu du split button. **Validé par Matthieu
    (2026-12-05, « on garde les 2 »).**
  - Le DS npm ne livre pas de timepicker (`ap-neo-timepicker` vit dans la plateforme) : `input type="time"` avec
    `apInput`.
  - Fuseaux : libellé seul, sans conversion. Le contrôle « date passée » relit l'horloge à chaque rendu, sans timer.
- **Correctif transverse** : CDK 22 place les dialogs dans la top layer du navigateur, alors que le tooltip DS se
  monte sur `<body>` : tout tooltip dans une modale passait dessous (et mal placé). `OVERLAY_DEFAULT_CONFIG
  { usePopover: false }` dans `app.config.ts` les remet dans le conteneur d'overlay.
- Dépendances ajoutées (peers déclarés du DS, requis par `ap-neo-date-picker`) : `dayjs`, `ngxtension@7.2.0`,
  installées avec `--legacy-peer-deps` à cause du conflit existant `ui-animations` / `ui-theme`.
- « Add another date » et « Show recommended times » sont des `ap-button` ghost bleus (comme « Add option » au lot 7).
  Exceptions assumées : le déclencheur de jour (`.day`, hauteur `--comp-input-height`) et les créneaux recommandés
  (`.slot`) restent des boutons locaux aux tokens DS, faute de composant DS équivalent.
- Contrôles « date passée » : relus au rendu, au clic sur Schedule et au clic sur Apply de la modale.
- Reporté : le calendrier latéral des posts déjà planifiés, l'avertissement d'heure de l'appareil, les fuseaux non
  définis.
