# Média — refonte du media uploader (compose-claude)

Branche `claude/media-uploader-rework-0c9b36`, base `a64d758` (`claude/composer-audit-parity-2fc0be`). 2026-12-04.
Absorbe le **lot 5 (Média)** d'AUDIT.md : 4.1-4.5, U6a (tuile « + » sans nom), U23 (alt génériques), et la part
média de 5.14 et 6.2.

**Statut : M1-M6 livrés (un commit par lot), bilan au §7.**

---

## 1. Benchmark

Sources : Mobbin (web), captures citées. Le composer prod Agorapulse est relu dans le code
(`content/publishing/frontend`, notes `prod-composer-core.md` §5 et `prod-network-options-validation.md`).
**Non vérifié** : Planable et Linear (pas trouvés sur Mobbin dans le temps imparti), et la page Canva « upload ».
Je n'en dis rien plutôt que de citer de mémoire.

| Produit | Ce qu'il fait bien | Capture |
|---|---|---|
| **Buffer** (composer) | Tuile « Drag & drop or select a file » **dans** la rangée de vignettes. Badge ⚠ **sur la vignette fautive** + bandeau « Action needed » avec un lien « Crop your images » qui mène au correctif. Barre d'actions au survol (tag, ALT, éditer). | [IG ratio](https://mobbin.com/screens/5db7e313-a808-414c-ab2d-9f5e3b583631), [4 images](https://mobbin.com/screens/860cbbd4-0fee-4567-8f46-6cb53ca60626) |
| **Buffer** (crop) | Modale « Edit Image », ratios en pastilles sous l'image (4:5, 1:1, 1080:566, Custom), Cancel / Apply. | [Edit Image](https://mobbin.com/screens/445e27e9-0de3-481b-861f-6373cd84e465) |
| **Hootsuite** | Alt text : liste des réseaux qui le supportent, compteur « 98 / 4086 characters », image à côté du champ. Crop : presets **groupés par réseau** (Instagram Square / Portrait / Story, Facebook Post / Highlighted), rotation, flip. | [Alt text](https://mobbin.com/screens/70b54a87-d343-4b39-9ccc-1b75e2695bfc), [Crop](https://mobbin.com/screens/318aad0d-99a8-443b-964d-7e41403ceb0f) |
| **Later** | Alt text avec une **pellicule des médias** sous l'image : on enchaîne les alt texts de tout le carrousel sans fermer la modale ; « 957 characters left ». | [Add Alt Text](https://mobbin.com/screens/d28412c0-782a-4269-8042-1a0e3dc9d12c) |
| **X** | Une seule modale « Edit image description » avec onglets Crop / ALT / signalement : toutes les retouches d'un média au même endroit. | [Edit image](https://mobbin.com/screens/380d204a-d741-4990-aac0-be6c4b031a9b) |
| **Canva** | Alt text : compteur 20/250, conseil d'écriture sous le champ, case « Mark as decorative ». | [Alternative text](https://mobbin.com/screens/228a294c-2eed-4bb6-bc7b-ba31b602b2c3) |
| **Sprout Social** | Section repliable « Attached Images (2) », crayon par vignette, **pastille d'alerte sur la vignette** ; menu de sources groupé « My Media » / « Shared Media » (Canva, Dropbox, Drive, Asset Library). | [Attached images](https://mobbin.com/screens/f9035ab2-a782-461d-bf96-aab43a331bad), [Sources](https://mobbin.com/screens/ecd8378c-35a1-4f82-920d-74eec18d46c5) |
| **Whop** | Chaque fichier dit son problème **et** son correctif (« Needs cropping to valid size » + bouton Crop) ; récap en pied « 4 files need cropping · 1 invalid file ». Ratios en cartes avec la taille en px. | [Bulk upload](https://mobbin.com/screens/03fc821c-eec1-4278-bf97-8f8ac202d34c), [Crop](https://mobbin.com/screens/3b0b3e02-6de7-432d-a926-31078c9ca549) |
| **YouTube / Turo / Pinterest** | La règle est écrite là où on agit : « Drag to reorder! Add up to 5 images. », « Upload up to 20 photos… Drag to reorder. », « Guests see this photo first », numéros d'ordre sur les vignettes. | [YouTube](https://mobbin.com/screens/5c9e5c48-311c-4b99-af30-ad0d5a7bc1fb), [Turo](https://mobbin.com/screens/fe3e6532-c123-4c04-b3f5-1a0c4d410fa5), [Pinterest](https://mobbin.com/screens/4a5ff5c2-de03-4601-af48-8e8f633b7db7) |
| **Digg** | Compteur de la limite dans la zone : « 3/10 », « Max 20MB » à côté du lien d'upload. | [Image block](https://mobbin.com/screens/4efd9c46-d9b6-4bb5-85ea-6b1fd935bd1e) |
| **Gamma** | Échec d'upload **sur la vignette** (« Error uploading image ») plutôt qu'un toast détaché. | [Logo](https://mobbin.com/screens/18fa0322-c359-4fe0-ae01-90d2834f744b) |
| **Agorapulse prod** | Structure déjà reprise au lot 2b : carte « Media » repliable, zone pointillée, tuile « + » 102 px, vignettes 102 px, survol `more` + `trash`, DnD CDK horizontal, « {n}% » pendant l'upload, menu image « Edit image » / « Add alternative text » / « Delete image », cropper plein écran avec presets par réseau, erreurs d'upload en infobox rouge en tête de panneau. | code prod |

### Ce que j'en retiens

1. **L'erreur vit sur le média fautif**, avec son correctif à un clic (Buffer, Sprout, Whop, Gamma). La prod ne
   marque la vignette qu'en cas d'échec d'upload ; les erreurs de règles réseau n'apparaissent que dans le panneau
   d'issues de l'aperçu.
2. **La limite se lit avant d'être dépassée** (YouTube, Turo, Digg), en texte.
3. **Une seule modale pour retoucher un média**, avec la pellicule du carrousel (X, Later) : on fait l'alt text de
   4 images sans rouvrir 4 fois une modale.
4. **Crop = presets des réseaux concernés** (Hootsuite, prod), pas une liste de ratios abstraits.
5. **Alt text : compteur + réseaux concernés** (Hootsuite, prod), pas plus.

---

## 2. Cadre et frontières

### Ce que je touche

- `compose-panel/media-section.ts` : réécrit, et paramétré par la cible (`profileId` null = base, sinon un profil).
- `compose-panel/customization-card.ts` : seulement le bloc média, remplacé par `<app-media-section [profileId]>`.
- `preview-panel/post-preview.ts` : le carrousel (ordre, alt, recadrage, vidéo).
- Nouveaux fichiers à moi : `media-rules.ts` (règles par réseau, validateurs purs, wording prod) et
  `compose-panel/media-editor-modal.ts` (recadrage + alt text), `compose-panel/media-library-modal.ts` (stub Library).
- `compose-state.ts` : **ajouts seulement**.
  - `MediaItem` gagne des champs **optionnels** (`name`, `mime`, `sizeBytes`, `durationSec`, `alt`, `crop`, `upload`).
  - Un bloc séparé `// ── Media (lot média) ──` : `reorderMedia`, `updateMedia`, `removeMedia` (cible base ou profil).
  - Une ligne dans `buildValidations` : `out.push(...mediaValidations(...))`.
  - `getDisplayMedia(profileId)` garde sa signature (`network-options.ts:201` l'appelle).

### Ce que je ne touche pas (et à qui je le signale)

- **Footer** (`create-post.ts`) : la prod désactive le CTA pendant un upload (« You cannot schedule or publish
  content while a media is uploading. »). Mon upload est simulé (1 à 2 s), je ne le reproduis pas ; je le signale à
  compose-audit, qui possède le footer.
- **`network-options.ts`** : le champ « Document title » (PDF LinkedIn) et les règles de **format** (Reel = une
  vidéo, Story = un média) restent chez compose-audit, qui retravaille `postType`. Mes validateurs lisent
  `optionsFor(network, id).postType` tel qu'il est, sans le modifier. Dépendance nommée : si `postType` change de
  forme, mes règles Reel / Story suivent.
- `.claude/launch.json` : j'y ai ajouté une config `compose-media` (port 4210) pour mon serveur ; **jamais commitée**.

### DS (vérifié sur les versions installées : ui-components 21.1.17, ui-symbol 21.0.6)

- Disponibles et utilisés : `ap-modal` (`ModalComponent.openDialog`), `ap-action-dropdown` (les items ont
  `itemTooltipText` et `featureLockEnabled` : un item désactivé peut dire pourquoi), `ap-icon-button`, `ap-button`,
  `ap-infobox`, `ap-tooltip`, `ap-segmented-control`, `ap-range-slider`, `ap-textarea` / form-field, `ap-loader`
  (`@agorapulse/ui-animations`), `ap-snackbars-thread`, `@angular/cdk/drag-drop`.
- **Absents de 21.1.17** (présents dans les specs distantes) : popover, overflow-list, dropdown-panel. Pas de
  composant dropzone, ni de barre de progression : la zone reste le motif prod en tokens, la progression est le
  « {n}% » + loader de la prod.
- `media-display-overlay` : spec sans entrées, c'est une visionneuse plein écran. Non utilisé.
- Icônes vérifiées : `multiple-images`, `laptop`, `feature-library`, `google-drive-official`, `canva-official`,
  `feature-lock`, `cropper`, `alt-text`, `closed-captions`, `more`, `trash`, `plus`, `upload`, `move`,
  `rotate-left`, `rotate-right`. **Pièges** : la prod écrit `play_fill` et `warning_fill`, qui n'existent pas en
  21.0.6 ; les bons ids sont `play-fill` et `warning-fill`. Pas d'icône `drag` ni `undo`.
- Pas de réordonnancement clavier dans le CDK : fait main, avec une région `aria-live`.

---

## 3. Direction UX proposée

Principe : **la structure et le wording de la prod** (déjà posés au lot 2b), **plus** les quatre apports du
benchmark : erreur sur la vignette, limite lisible, éditeur unique avec pellicule, presets par réseau.

### 3.1 États de la carte Media

| État | Rendu |
|---|---|
| **Vide** | Comme aujourd'hui (prod) : zone pointillée, « Drag & drop files anywhere », bouton « Browse files » qui ouvre le menu de sources. Sous la zone, une ligne d'aide qui nomme la limite la plus stricte des réseaux sélectionnés : « Up to 4 images or 1 video for X (Twitter) ». |
| **Glisser au-dessus** | Toute la colonne centrale accepte le dépôt (prod : « anywhere »). La carte Media passe en bordure bleue pointillée, fond `electric-blue-05`, texte « Drag and drop files to upload » (clé prod). |
| **Upload** | La vignette apparaît tout de suite à sa place, image floutée derrière `ap-loader` + « {n}% » (prod). **Progression simulée** (pas de serveur) : 0 → 100 % en ~1,5 s selon la taille. Réordonner, éditer et les sources sont désactivés pendant ce temps, tooltip prod « Please wait for the end of the upload ». |
| **Erreur d'upload** | Rien n'est ajouté ; infobox rouge en tête de carte avec le texte prod (type non supporté, fichier trop lourd, types mélangés), fermable. Règles globales prod : image 30 Mo, GIF 15 Mo, vidéo 10 Go, extensions autorisées. |
| **Rempli** | Tuile « + » (102 px, `ap-icon-button` avec `aria-label="Add media"`, corrige U6a) puis vignettes 102 px. Sous la rangée : « 3 images · Drag to reorder » et, s'il y a un plafond, la limite nommée en texte. |
| **Règle réseau violée** | Badge `warning-fill` ou `error` en haut à gauche de la vignette fautive, tooltip « Instagram: Image ratio is out of range ». La même règle remonte dans le panneau d'issues et dans « N to fix » (store). Les vignettes au-delà d'un plafond (5ᵉ image sur X) portent le badge. |

### 3.2 Vignette

- Image en `object-fit: cover` **dans le cadrage choisi** (le recadrage se voit dès la vignette).
- Vidéo : `<video>` muet sur la première image, pastille ronde `play-fill` au centre (prod), durée en bas à droite
  (« 0:42 »).
- Badge **ALT** en bas à gauche quand l'alt text est rempli (Buffer, X) : on voit d'un coup d'œil ce qui manque.
- Survol / focus : `more` en haut à droite, `trash` en bas à droite (prod, 24 px, fond ardoise 60 %).
- Menu `more` (image) : « Edit image », « Add alternative text » (désactivé + tooltip si aucun réseau sélectionné ne
  le supporte), séparateur, « Delete image ». Vidéo : « Delete video » (« Edit video », miniature de vidéo, hors
  périmètre).

### 3.3 Réordonner

- Souris : `cdkDropList` horizontal, placeholder de la taille d'une tuile (prod).
- Clavier (fait main, motif « saisir / déplacer / déposer ») : focus sur la vignette, **Espace** la saisit, **←/→**
  la déplacent, **Espace** la pose, **Échap** annule. Annonces `aria-live` : « Image 2 of 4 grabbed », « Moved to
  position 3 », « Image dropped at position 3 ». Instruction liée par `aria-describedby`.
- L'ordre est écrit dans le store à chaque déplacement : les aperçus suivent en direct.

### 3.4 Éditeur de média (une modale, deux onglets) — Option B recommandée

Ouvert par « Edit image » (onglet Crop) ou « Add alternative text » (onglet Alt text), ou par le lien « Fix » d'une
erreur de ratio.

- En tête : `ap-segmented-control` **Crop | Alternative text**.
- Sous l'image : **pellicule** des images de la cible ; cliquer en change sans fermer (Later).
- **Crop** : presets des **réseaux sélectionnés seulement**, groupés par réseau, libellés prod (Facebook Post
  1.91:1, Highlighted 1.67:1, Carousel 1:1 · Instagram Landscape 1.91:1, Portrait 4:5, Standard 3:4, Story 9:16,
  Square 1:1 · X Post 2:1 · LinkedIn Post 1.91:1) + « Original ». Glisser l'image pour la cadrer, zoom par
  `ap-range-slider`. Sous les presets, la règle du réseau en texte : « Instagram accepts 9:16 to 1.91:1, recommends
  4:5 or 3:4 ». **Non destructif** : on stocke `{ ratio, x, y, zoom }`, l'image d'origine ne change pas.
  Désactivé si l'image porte des tags Instagram (tooltip prod « You cannot crop an image while it has tags »).
- **Alternative text** : textarea, limite = le plus petit plafond des réseaux sélectionnés qui le supportent
  (FB 50000, IG 1000, LI 4086, X 1000), compteur, wording prod (« Alternative text is available only on these
  networks: … », infobox « Character limit is set to the minimum… »).
- Pied : Cancel (ghost grey) · **Save** (primary). Save enregistre les changements de toutes les images de la
  pellicule d'un coup.

*Option A (prod stricte)* : deux modales séparées, sans pellicule. Moins de code, mais 4 ouvertures pour 4 alt texts.

### 3.5 Sources

Menu (même liste depuis « Browse files » et la tuile « + », libellés prod) :

| Item | Comportement dans le proto |
|---|---|
| Upload from computer (`laptop`) | Sélecteur de fichiers natif, multiple. |
| Upload from Library (`feature-library`) | **Stub vivant** : petite modale « Library » avec 8 images mockées (vraies dimensions variées, dont un 9:16 et un très large pour déclencher les règles) ; cocher puis « Add » ajoute au post. Sert aussi de chemin de démo sans fichier sous la main. |
| Upload from Google Drive (`google-drive-official`) | Désactivé, `featureLockEnabled`, tooltip « Not available in this prototype » (même phrase que D9). |
| Import from Canva (`canva-official`) | Idem. |

### 3.6 Médias de base et médias par profil

Voir **Q3**. Recommandation (b) :

- Une carte de personnalisation montre d'abord « Same as base post » : les vignettes de la base, en lecture seule,
  et un bouton **« Customize media »**.
- Ce bouton copie les médias de base (avec alt et recadrage) dans le profil ; la carte affiche alors le même
  `app-media-section` que la base, branché sur le profil, avec ses limites **à lui** (un profil X ne voit que les
  règles X), et un lien « Use base media » pour revenir.
- Règle prod reprise : on ne personnalise pas les médias d'un profil si la base n'en a aucun (« It is not possible
  to upload a file in the Previews if there is no file uploaded in central input. »).
- Disparaît : l'ajout d'une image Unsplash aléatoire (U5).
- Mise en œuvre (2026-12-04) : un seul composant. La personnalisation affiche le même `app-media-section` (même carte
  « Media », même en-tête) en mode hérité : vignettes de la base en lecture seule (pas de tuile « + », de menu, de
  suppression, de réordonnancement ni de dépôt de fichiers), « Same as base post » + « Customize media » ; puis mode
  propre au profil avec « Use base media ». Plus de mode `.flat` ni de grille de vignettes à part.

### 3.7 Règles réseau (store → issues → « N to fix »)

Seulement ce que le navigateur mesure sans coût : nombre, type, mélange, poids, dimensions, ratio, durée vidéo.
Titres et détails = clés prod `publishing-composer.validation.*` (« Too many images » / « 5 images, limit is 4 »).

| | Facebook | Instagram | LinkedIn | X (Twitter) |
|---|---|---|---|---|
| Nombre | 1 vidéo | 10 médias ; Reel 1, Story 1 | 20 images, 1 vidéo | 4 images, 1 vidéo |
| Mélange photo + vidéo | erreur | autorisé | erreur | erreur |
| Média requis | — | erreur « An image or a video is required » | — | — |
| Image | 30 Mo ; ≤ 30000 px | 8 Mo ; ratio 9:16–1.91:1 (erreur), 4:5 ou 3:4 recommandés (warning) | 8 Mo ; ≤ 6012 px | 5 Mo (GIF 15 Mo) ; png / jpg ; 4–8192 px |
| GIF | warning « won't be animated » si > 1 photo | warning | — | erreur si > 1 image |
| Vidéo | 1 s–45 min ; ratio 1:4–4:1 ; Reel 3–90 s | feed 3–59 s ; Reel 3–900 s ; Story 3–60 s | 3 s–30 min | 0,5–140 s ; ratio 1:3–3:1 |

Les ratios sont lus **après recadrage** : recadrer en 4:5 fait disparaître l'erreur Instagram, dans la vignette,
le panneau d'issues et « N to fix ». Les médias seed (Unsplash, sans fichier) n'ont ni poids ni format : seules les
règles de nombre, ratio et dimensions s'y appliquent.

### 3.8 Aperçus

- Ordre du store, `alt` réel sur chaque `<img>` (U23), vidéo jouable sans son.
- Recadrage rendu par `aspect-ratio` + `object-position` / `scale` : l'aperçu montre exactement le cadre choisi.
- Instagram : le carrousel prend le ratio de la **première** image, comme l'app Instagram.
- X : badge « ALT » sur l'image quand un alt text existe (rendu natif de X).

### 3.9 Suppression

Voir **Q1**. Trash immédiat dans les deux cas ; la vignette disparaît, l'aperçu suit.

---

## 4. Décisions ouvertes

| # | Question | Options | Ma reco |
|---|---|---|---|
| **Q1** | Suppression d'un média : le brief demande un undo, **D6** (décidé ce matin) dit suppression directe comme la prod, et l'undo en snackbar est *TO ARBITRATE* dans interaction-patterns §2. (Les chaînes prod « Delete this image? » existent dans en.json mais ne sont plus utilisées par le composer.) | (a) undo en snackbar, comme la customisation ; (b) directe, comme la prod (D6). | (a) : le même écran a déjà l'undo pour une customisation, et un média emporte son alt text et son recadrage. À signaler en revue design comme motif à arbitrer. |
| **Q2** | Ratio Instagram : D2 (b) a gardé l'avertissement « landscape » inventé. La vraie règle prod (erreur hors 9:16–1.91:1, warning hors 4:5 / 3:4) le remplacerait. | (a) règle prod pour IG, l'avertissement FB inventé reste (marqué ajout proto) ; (b) garder les deux avertissements inventés tels quels ; (c) règles prod seulement, FB n'a plus rien. | (a). Même titre, plus juste, et corrigeable par le recadrage. |
| **Q3** | Médias d'un profil personnalisé. Aujourd'hui « override vide = hérite de la base ». La prod copie les médias de base à la création de la customisation, puis ils vivent seuls. | (a) comme la prod : copie à la création ; (b) hérite de la base jusqu'au clic « Customize media », puis copie ; retour possible par « Use base media ». | (b) : un profil qui ne change que le texte suit les médias de base ; la personnalisation des médias devient un geste explicite et réversible. |
| **Q4** | Profondeur du recadrage. | (a) vrai éditeur : presets des réseaux, glisser pour cadrer, zoom, non destructif, un recadrage par média ; (b) presets de ratio seulement (cadrage centré), règles visibles. | (a). Un recadrage par média, comme la prod ; un recadrage différent par réseau passe par les médias personnalisés du profil (Q3). |

### Décisions prises (Matthieu, 2026-12-04)

| # | Réponse | Conséquence |
|---|---|---|
| Q1 | (a) undo | Trash immédiat + snackbar « Undo » (8 s, comme la customisation). Remplace D6 pour les médias ; motif à arbitrer en revue design. |
| Q2 | (c) prod seulement | Instagram : règles prod (erreur hors 9:16–1.91:1, warning hors 4:5 / 3:4). L'avertissement « landscape » inventé de Facebook est retiré (révise D2 pour le ratio). |
| Q3 | (b) | Hérite de la base jusqu'à « Customize media », qui copie ; « Use base media » pour revenir. |
| Q4 | (a) | Vrai éditeur : presets, glisser, zoom, non destructif, un recadrage par média. |

Choix par défaut que je prends sauf avis contraire : éditeur unique avec pellicule (§3.4, option B), Library en stub
vivant et Drive / Canva verrouillés (§3.5), réordonnancement clavier Espace / flèches (§3.3).

---

## 5. Lots

Un lot = un commit vérifié : captures **1440×900** des zones touchées, console propre, aucun `ap-symbol` vide,
`ng build` OK.

| Lot | Contenu | Fichiers |
|---|---|---|
| **M1. Modèle et règles** | `MediaItem` étendu (optionnel) ; `media-rules.ts` : plafonds par réseau, validateurs purs, wording prod ; hook dans `buildValidations` ; Q2 appliquée ; mutations `reorderMedia` / `updateMedia` / `removeMedia` par cible. Visible : les règles média dans le panneau d'issues et « N to fix ». | `media-rules.ts`, `compose-state.ts` (ajouts) |
| **M2. Upload et états** | Carte Media réécrite, paramétrée par la cible ; dépôt sur toute la colonne ; progression simulée ; erreurs d'upload (infobox prod) ; lecture réelle des dimensions et de la durée vidéo ; menu de sources (Library stub, Drive / Canva verrouillés). | `media-section.ts`, `media-library-modal.ts` |
| **M3. Vignettes, ordre, suppression** | Tuile « + » accessible ; vignette (vidéo, ALT, badges d'erreur) ; ligne de limite ; DnD CDK + clavier + `aria-live` ; suppression selon Q1. | `media-section.ts`, `compose-state.ts` (bloc média) |
| **M4. Éditeur de média** | Modale Crop / Alternative text avec pellicule ; recadrage selon Q4 ; alt text avec plafond min ; lien « Fix » depuis un badge de ratio. | `media-editor-modal.ts`, `media-section.ts` |
| **M5. Médias par profil** | Selon Q3 dans `customization-card` ; limites du seul réseau du profil. | `customization-card.ts` (bloc média) |
| **M6. Aperçus** | Ordre, alt, recadrage, vidéo, ratio de carrousel IG, badge ALT de X. | `post-preview.ts` (+ scss) |
| **M7. Clôture** | MEDIA.md et la section média d'AUDIT.md à jour (fait / reporté / pourquoi), rebase sur `origin/claude/composer-audit-parity-2fc0be`, PR vers cette branche avec captures. | — |

PDF LinkedIn (5.14) : **reporté**, sauf demande. Il exige le champ « Document title » de `network-options.ts`
(compose-audit) et un aperçu document ; je peux accepter le fichier et poser ses règles (1 document, 100 Mo) si
compose-audit fait le titre.

### Vérification dans le navigateur intégré

Le navigateur intégré ne pilote ni le sélecteur de fichiers de l'OS ni un vrai glisser-déposer de fichier. Pour chaque
lot :

- **Dépôt synthétique** : `javascript_tool` fabrique des `File` (PNG de taille voulue via `canvas.toBlob`, vidéo
  WebM de durée voulue via `canvas.captureStream` + `MediaRecorder`) et les dépose avec un `DataTransfer` sur la
  colonne, ou les pousse dans l'`<input type=file>`.
- **Chemin sans fichier** : la modale Library (images mockées, dont des ratios hors règles).
- **Erreurs déterministes** : un `.txt` (type refusé), une image + une vidéo (mélange), un PNG 1080×1920 sur
  Instagram (ratio), 5 images sur X (plafond), une vidéo de 3 min sur X (durée).
- Réordonnancement clavier testé au vrai clavier (`computer` key), lecture des annonces dans l'arbre a11y.

---

## 6. Hors périmètre

Miniature de vidéo (« Edit video »), sous-titres, Dropbox, vrai traitement d'image (rotation et flip du cropper
prod), alt text généré par IA, tags produits, blocage du CTA pendant l'upload (footer, compose-audit), formats exotiques
non lisibles côté navigateur.

---

## 7. Bilan (2026-12-04)

| Lot | Fait | Écart au plan, et pourquoi |
|---|---|---|
| M1 | `media-rules.ts` (règles prod FB / IG / LI / X, wording prod), branché dans `buildValidations` ; Q2 : warnings « landscape » inventés retirés. Auto-test : `node --experimental-strip-types tools/media-rules.check.ts`. | — |
| M2 | Carte Media paramétrée par la cible ; dépôt sur toute la colonne ; progression simulée ; erreurs d'upload prod ; dimensions et durée réelles ; Library (stub vivant), Drive / Canva désactivés + tooltip. | — |
| M3 | Tuile « + » nommée ; vignettes (badge d'erreur, ALT, durée vidéo) ; DnD CDK ; clavier Espace / flèches / Échap annoncé en `aria-live` ; suppression + undo (Q1). | Le snackbar d'undo s'affiche **sans style DS** : voir « Suites ». |
| M4 | Une modale Crop / Alternative text avec pellicule ; presets prod des réseaux sélectionnés + Original ; glisser ou flèches pour cadrer ; zoom ; taille de sortie ; recadrage non destructif ; le badge de ratio ouvre l'éditeur (correctif) ; alt plafonné au plus petit réseau. | Zoom en `<input type="range">` natif : `ap-range-slider` est un double curseur min / max, pas un réglage de valeur (la prod utilise `mat-slider`). Le recadrage est verrouillé dès qu'un profil Instagram a des tags (tags au niveau du post dans le proto, par image en prod). |
| M5 | « Same as base post » en lecture seule, « Customize media » (copie alt et recadrage), « Use base media » avec undo ; désactivé sans média de base, message prod. L'ajout Unsplash aléatoire est retiré. | `addCustomizationMedia` / `removeCustomizationMedia` supprimés (plus d'appelant). |
| M6 | Ordre, alt réel, recadrage, vidéo muette jouable ; ratio du carrousel = 1re image ; badge ALT de X. | X n'affichait aucun média : ajouté. Le cadre est borné 4:5 à 1.91:1 (2:1 sur X) pour tous les réseaux (`ponytail:`). |

### Choix faits sans arbitrage (à relire)

- Zoom en `<input type="range">` natif (voir M4).
- Verrou de recadrage au niveau du post dès qu'un profil Instagram a des tags.
- Une seule bande de ratio pour le cadre des aperçus ; médias ajoutés à l'aperçu X.
- Vidéo des aperçus en lecture auto, muette, en boucle (comme les fils) plutôt que des contrôles natifs sous les points.
- Échap ne ferme pas l'éditeur : défaut DS de `ModalComponent.openDialog` (`backdropCloseEnable` absent), comme les
  autres modales du proto.
- **Tranché (Matthieu, 2026-12-04) : un profil personnalisé peut publier sans média alors que la base en a.**
  `Customization.ownMedia` (optionnel) distingue « hérite de la base » d'une liste propre, même vide ; supprimer
  son dernier média laisse la zone de dépôt du profil et « Use base media ».

### Suites (hors de ma zone)

- **Snackbar sans style** : `styles.scss` n'importe pas `css-ui/_snackbar` (il dépend de `ap-icons-data`, absent du
  paquet npm). L'undo marche (clic vérifié) mais le texte flotte sans fond. Touche aussi l'undo de customisation.
  À traiter côté compose-audit (styles globaux) ou à remonter à l'équipe DS.
- **Blocage du CTA pendant l'upload** (« You cannot schedule or publish content while a media is uploading. ») :
  côté footer, compose-audit.
- PDF LinkedIn, miniature vidéo, rotation / flip : toujours hors périmètre (§6).

---

> **Mise à jour 2026-12-05 (Matthieu).** Les erreurs de règles réseau ne s'affichent plus dans le bloc Media ni
> dans l'éditeur : plus de marque de règle sur les vignettes, plus de résumé « n image(s) need(s) cropping » ni de
> Fix. Elles vivent dans les vérifications de la colonne d'aperçu. Ce qui suit sur les marques de règle et le
> résumé des règles est historique. Voir [MEDIA-EDITOR.md](MEDIA-EDITOR.md) §7.

## 8. v2 : bande média (2026-12-05)

Prompt : `docs/media/PROMPT-media-uploader-v2.md` (non commité). Objectif : un bloc média **compact** (vide = une
ligne, rempli = une rangée de vignettes) et **facile** (chaque geste à un clic ou une touche, au plus près du média).

### Arbitrages de Matthieu (Q-A à Q-H)

| Question | Choix |
|---|---|
| Q-A Emplacement | **B** : bande sœur collée sous l'éditeur (8 px), `post-editor.ts` intact. |
| Q-B Carte « Media » | **En-tête minimal** : « Media » est le libellé en tête de ligne, pas de repli. |
| Q-C Vignettes | **56 px**. |
| Q-D Détail | **Popover ancré**, écriture directe ; recadrage fin en modale Cancel / Save. |
| Q-E Marqueur d'alt | Chip **« +ALT »** (sigle) ; rempli = icône `alt-text` + tooltip. |
| Q-F Alt par IA | Bouton mermaid **désactivé**, tooltip « Not available in this prototype ». |
| Q-G Entrée | **Ouvre le détail** ; Espace saisit pour réordonner. |
| Q-H Snackbar | Traité **dans cette PR** (surface neutre tokenisée). |

### Hauteurs mesurées (`app-media-section`, 1440×900, `getBoundingClientRect().height`)

| Zone | Avant (v1) | Après (v2) | Cible |
|---|---|---|---|
| Base, aucun média | 245 px | **36 px** | ≤ 40 |
| Base, 1 à 7 médias (une rangée à 1440) | 219 px | **96 px** avec un bouton Fix ou « Use base media », 78 px sans | ≤ 96 |
| Base, 8 médias et plus | — | 142 px : la bande passe à la ligne (8 vignettes + la tuile Ajouter = 568 px pour une colonne de 562 px), jamais de défilement horizontal | ≤ 96 dépassé, assumé |
| Profil qui hérite | 53 px | **52 px** (36 + padding de la carte) | ≤ 52 |
| Profil personnalisé, rempli | 282 px | **112 px** (bande 96 + padding 16) | — |
| Alt text sur 4 images | 4 × (menu au survol → modale → Save) | **4 × (clic sur « +ALT » → taper)**, vérifié au vrai clavier | — |

### Lots

| Lot | Fait | Écart, et pourquoi |
|---|---|---|
| V0 | Mesures et captures avant (`docs/media/v2/before-*`). | — |
| V1 | Bande, vignette 56 px (marques : upload > règle > alt > durée > supprimer), tuile d'ajout, ligne vide, ligne de statut (refus > requis > règles > compte), suppression + undo, spike du panneau (overlay CDK). | Supprimer = **`ap-close-button`** (20 px) et non `ap-icon-button` (36 px : 64 % de la vignette). |
| V2 | Panneau : alt (compteur, plafond min), « Generate with AI » désactivé, ratios en un clic, verrous (upload, aucun profil, tags IG), vidéo (aperçu muet, Delete video), clavier (Entrée, Suppr / Retour arrière, Échap). | Ratios en **boutons DS qui passent à la ligne** (sélection = stroked blue) : `ap-segmented-control` ne passe pas à la ligne, 8 ratios ne tiennent pas. Panneau en **360 px** (et non 320) pour 2 rangées de ratios. Texte « Character limit is set to the minimum… » en tooltip d'une icône info près du compteur (3 lignes de moins). |
| V3 | Modale réduite à scène + zoom + presets, une seule image, Save **primary blue** ; onglet Alt et pellicule retirés. À la fermeture, le panneau se rouvre sur la même vignette. | — |
| V4 | ⌘V de fichiers vers la bande de l'éditeur focalisé ; profil qui hérite : rien n'est ajouté, message 6 s ; bande alignée dans la carte de personnalisation ; liste vide d'un profil personnalisé + « Use base media ». | Sur un profil, l'indice vide n'affiche que la limite : « Drag & drop files anywhere » est faux (seule sa bande prend le dépôt). L'indice tronque sur une ligne, texte complet en tooltip. |
| V5 | Aperçus non régressés (ordre, `alt` réel, recadrage, badge ALT de X), cette section, `AUDIT.md` 4.1 / 4.3 / 4.4. | — |

### Comportements choisis (à relire)

- **Panneau sans backdrop** : un clic sur une autre vignette y déplace le panneau en un clic (critère alt). Clic dehors,
  Échap ou Done le ferment ; le focus revient à la vignette.
- **Le panneau ne couvre jamais la bande** : dimensions flexibles + défilement interne ; s'il manque de place sous la
  vignette, la colonne remonte d'abord (`scroll-margin-top` 60 px).
- **Alt text** : écrit à la frappe (Q-D), espaces de bord retirés en quittant le média, **Échap restaure** le texte
  d'ouverture (règle maison §9 : pas d'enregistrement implicite irréversible).
- **Refus d'upload** : lignes de statut empilées avec un seul `close`, au-dessus de la ligne de statut ; elles
  disparaissent au prochain ajout réussi. Remplace l'infobox prod.
- Résumé des règles : ratio en erreur → « n image(s) need(s) cropping for … » + **Fix** ; ratio conseillé →
  « … isn't in the recommended ratio for … » + Fix ; autres règles → titre prod verbatim, réseaux groupés
  (« Facebook, LinkedIn, X (Twitter): Mixed media aren't allowed »), « (+n more) ».
- Durée vidéo au format existant (`formatDuration` : « 1.9 s », « 3:00 »).
- **Pendant un upload**, une vignette ne s'ouvre pas (souris comme clavier) : supprimer un média à moitié envoyé puis
  l'annuler ramènerait un média bloqué en upload.
- **Coller du texte avec des fichiers** (copie depuis Excel ou Word, qui joint une image des cellules) : l'éditeur prend le
  texte, la bande n'ajoute rien. Un fichier ou une capture seuls s'ajoutent.
- **Aucun profil sélectionné** : le panneau s'ouvre, champ alt et ratios verrouillés (« Select a social profile first »),
  pas de compteur (aucune limite à afficher).
- **Tags Instagram** : ratios et « Adjust crop » désactivés, infobulle prod « You cannot crop an image while it has tags ».
- Le ratio actif est annoncé par son nom accessible (« 4:5, selected ») : `ap-button` ne transmet pas `aria-pressed` au
  bouton interne.

### Wording nouveau, à valider (pas de clé prod)

« +ALT », « Adjust crop », « Fix », « Done », « Ratio », « Generate with AI », « 1 image needs cropping for Instagram »,
« 1 image isn't in the recommended ratio for Instagram », « 3 of 4 for X (Twitter) », « (+n more) »,
« Customize media to add files to this profile », « Dismiss upload errors » (aria), « Image details » / « Video details »
(aria). Décision liée : la ligne de statut remplace l'infobox prod d'erreur d'upload.

### Écarts aux règles maison, à arbitrer

- `interaction-patterns` §9 (édition en ligne = Save explicite) : l'alt s'écrit à la frappe (Q-D) ; Échap restaure.
- `interaction-patterns` §1 / §2 (suppression = modale de confirmation ; undo « TO ARBITRATE ») : suppression immédiate +
  undo, décidé en v1 (Q1).
- Snackbar d'undo : le store envoie le type 0 (« info »), dont les tokens DS n'existent plus ; surface neutre ajoutée dans
  `styles.scss`. L'icône reste celle du DS pour « info » (`single-chat-bubble`). Passer `offerUndo` en type 1 (succès,
  vert) serait plus DS mais touche le store hors du bloc média : laissé à compose-audit.

### Suites (hors de ma zone)

- Blocage du CTA pendant l'upload : footer, compose-audit (inchangé).
- Dépôt de fichiers sur toute la carte d'un profil personnalisé (aujourd'hui sa bande seulement).
- Vrai traitement d'image (le recadrage reste non destructif), miniature vidéo, PDF LinkedIn : toujours hors périmètre.


## 9. v3 : carte « Media » et modale unique (2026-12-05)

Retour de Matthieu sur la v2 : bloc non délimité, vignettes trop petites, popover à revoir. Arbitrages :

| Question | Choix |
|---|---|
| Conteneur | **Carte « Media »** (`app-composer-card`, repliable) sur le post de base ; section plate avec la même ligne de tête dans un groupe personnalisé (une seule boîte). |
| Vignettes | **96 px**, tuile « Add media » de même taille. |
| Édition | **Une modale DS** « Edit media » : aperçu + recadrage + zoom + pellicule à gauche, alt text + ratios à droite, Cancel / Save à droite. Le popover ancré est supprimé. |

Vide : une vraie zone de dépôt (icône, « Drag & drop files anywhere », Browse files, limite). « +ALT » et Fix ouvrent la modale
sur le bon média (champ alt focalisé pour « +ALT »). Suppression sur la vignette, avec undo. Règles, héritage, réordonnancement
clavier, collage et dépôt inchangés.
