# Éditeur de média : refonte (phase 1, deux directions)

Phase 1 de la refonte de la modale « Edit media » : recadrage d'image et miniature vidéo dans la même modale.
Deux directions sont jouables derrière un sélecteur de démo dans l'en-tête de la modale (« A · Fixed frame » /
« B · Movable frame »). **Rien n'est fusionné tant que Matthieu n'a pas choisi.**

Pour les essayer : `npx ng serve --port 4260`, puis `http://localhost:4260/?demo=<scénario>&editor=a|b`.
Scénarios : `one`, `five`, `portrait`, `locked`, `noprofile`, `ai`, `ai2`, `ai3`, `video`, `unreadable`, `story`,
`storyall`, `igcarousel`, `alt`.
Sans `?editor=`, le dernier choix du sélecteur est gardé (localStorage).

## 1. Cadrage (impeccable shape)

- **Tâche.** Avant de publier, l'utilisateur ajuste chaque média du post : il recadre l'image au format d'un réseau,
  la tourne ou la retourne, écrit l'alt text, choisit la miniature d'une vidéo. Il passe d'un média à l'autre sans
  fermer la modale.
- **Scène d'usage.** Community manager sur un portable 13 à 15 pouces, souvent 1280×720 utiles. Post multi-réseaux
  (FB, IG, LI, X) avec 1 à 10 médias. Il revient dans la modale pour corriger ce qu'une règle réseau signale.
- **Mode.** Operate : précision et retenue. Les repères connus (cadre, poignées, curseur de zoom) gagnent leur place.
  Le monde visuel est le DS Agorapulse ; la modale reste une `ap-modal`.
- **Contraintes.**
  - Parité prod : cropper et sélecteur de miniature.
  - Garder ce que le proto apporte déjà : alt text, navigation entre médias, verrous, `focusAlt`.
  - Tout au clavier.
  - Un bloc = un composant.

## 2. Benchmark

**Références déjà relevées dans [MEDIA.md](MEDIA.md)**

- Hootsuite : presets groupés par réseau, rotation, flip.
- Buffer : ratios en pastilles sous l'image.
- X : onglets Crop / ALT dans une seule modale.
- Later : pellicule des médias pour enchaîner les alt texts.

**Mobbin (cette session, captures relues)**

- **Recadrage**
  - [Air](https://mobbin.com/screens/5e553caa-9572-4c56-a9c8-fe6ee43a15bf) : boîte à poignées posée sur l'image. Le
    panneau de droite porte les presets (liste « Original »), la taille W × H avec un verrou, les ratios en segmenté
    (Custom, 1:1, 4:3, 16:9), « Show guides » et « Apply crop ». « Flip and rotate » est dans une section à part ;
    le zoom est en bas à gauche.
  - [Klook](https://mobbin.com/screens/7245b2f1-030c-4855-b84d-6bb38b30d521) : modale « Edit Image », cadre au
    ratio imposé, extérieur assombri, grille des tiers. Un aperçu à côté affiche le ratio et les pixels.
  - [Canva](https://mobbin.com/screens/cb55cacc-1ec9-4b97-917b-d61c0849236c) : image au centre, curseur de zoom
    en % dessous, outils (dont Crop) dans un panneau latéral.
  - Deux familles se dégagent :
    - **cadre fixe, image qui bouge** (Klook, Instagram) ;
    - **boîte mobile à poignées** (Air, cropperjs, notre prod).
- **Miniature vidéo**
  - [Air](https://mobbin.com/screens/ae645f4a-4e9a-41a6-9de3-6298c6dd2cfd) : « Select a cover image » choisit la
    couverture dans la bibliothèque (recherche, favoris) ; on n'extrait pas d'image de la vidéo.
  - [Instagram](https://mobbin.com/screens/fbdea489-9a1d-4564-831a-2e5ddbf8c1cd) : « Edit cover » est posé
    directement sur la vignette du Reel, dans l'écran de publication.
  - À retenir :
    - la couverture se règle depuis la vignette, sans détour ;
    - choisir une image de la vidéo **et** importer une image sont deux voies distinctes ;
    - la prod a les deux, et le proto les garde visibles côte à côte.
- **Non vérifié** (de mémoire, pas de capture) : le recadrage de Figma et de Photos macOS (boîte à poignées et
  redressement). À ne pas citer comme source.

## 3. Réponses de la prod (lue en lecture seule, `origin/master`)

| Question du brief | Prod |
|---|---|
| Presets filtrés par réseau sélectionné ? | **Non** : le cropper liste tous les services ; seul GMB est conditionné. Le proto, lui, n'affiche que les réseaux du post (question ouverte §7). |
| Cadre redimensionnable ? | **Oui**, par les 4 coins seulement. Le ratio reste verrouillé par le preset ; le cadre démarre en 1:1 ; il n'y a pas d'« Original ». |
| Glisser | `dragMode: 'move'` : glisser **déplace l'image**, alors que les coins redimensionnent la boîte. La prod est donc hybride. |
| Taille affichée | « hauteur x largeur px » (inversion, bug prod). Le proto affiche « largeur × hauteur px ». |
| Zoom | Prod : de l'ajustement initial jusqu'à 4× les **pixels naturels**. Proto : ×1 = plus grand cadre qui tient, jusqu'à ×4 **de cet ajustement**. C'est plus lisible et identique pour une image ≤ 4× le cadre. |
| Notice IA | Derrière le flag `content-publishing-ai-act-second-part` ; 3 variantes, libellés repris tels quels. |
| Miniature vidéo | Jusqu'à 20 images (une par seconde sous 20 s), première image présélectionnée. Upload 8 Mo max, jpg/jpeg/png/bmp. |
| Où la miniature n'est pas disponible | FB et IG **Story** (`isThumbnailPickAvailable`) ; X et LI sont disponibles. Upload perso sur un post IG seul : Reel uniquement (`checkCustomThumbnailPickingEnabled`). |

## 4. Les deux directions

Les deux directions partagent tout, sauf le **modèle de recadrage** et la **mise en page**. Les composants partagés :

- le moteur de géométrie (`media-rules`) ;
- la barre d'outils ;
- la pellicule ;
- l'alt text ;
- le sélecteur de miniature ;
- les presets, en deux dispositions d'un même composant.

### A · Cadre fixe, rail à droite

- **Modèle.** Le cadre reste centré au ratio publié ; l'image glisse et zoome dessous. Ce que le recadrage coupe
  reste visible, assombri autour du cadre. La grille des tiers apparaît pendant le geste.
- **Mise en page.**
  - À gauche : la scène, la barre d'outils, puis la pellicule.
  - À droite, un rail de 320 px avec, dans l'ordre :
    - les notices ;
    - « Crop ratio » groupé par réseau, avec les libellés prod ;
    - la règle réseau en direct ;
    - l'alt text.
  - Recadrage et alt text sont visibles ensemble.
- **Vidéo.** Lecteur à gauche ; à droite la miniature actuelle, « Upload your own » et les images prédéfinies.

| Image (5 médias) | Portrait en 1.91:1 | Vidéo |
|---|---|---|
| ![](docs/media-editor/five-a-1440x900.jpg) | ![](docs/media-editor/portrait-a-1440x900.jpg) | ![](docs/media-editor/video-a-1440x900.jpg) |

### B · Cadre mobile, onglets

- **Modèle.** Le modèle prod (cropperjs) : l'image entière reste en place, le cadre est une boîte. On la déplace en
  la glissant et on la redimensionne par ses 4 coins (zone de 28 px, ratio verrouillé, coin opposé fixe).
- **Mise en page.**
  - Pellicule verticale à gauche.
  - Onglets DS « Crop » et « Alternative text ».
  - Sous l'image : une rangée de ratios distincts, chacun suivi de l'icône des réseaux qui l'utilisent. Le libellé
    complet est dans l'infobulle et le nom accessible.
- **Vidéo.** Un seul onglet « Thumbnail » : lecteur en haut, miniature et images prédéfinies dessous.

| Image (5 médias) | Alt text | Vidéo |
|---|---|---|
| ![](docs/media-editor/five-b-1440x900.jpg) | ![](docs/media-editor/alt-b-1440x900.jpg) | ![](docs/media-editor/video-b-1440x900.jpg) |

### Toutes les captures

Les scénarios × 2 directions × 2 tailles (1440×900 et 1280×720) sont dans
[`docs/media-editor/`](docs/media-editor/), nommés `<scénario>-<a|b>-<taille>.jpg` :

- `locked` : `cropLock`, tags IG, seul le recadrage est verrouillé ;
- `ai`, `ai2`, `ai3` : les 3 notices IA ;
- `unreadable` : vidéo illisible ;
- `story` : miniature indisponible sur une partie des réseaux (FB et IG Story, LI et X restent) ;
- `storyall` : indisponible partout (« Video thumbnails are not available for … », sélecteur verrouillé) ;
- `igcarousel` : Instagram seul, hors Reel, donc pas d'upload perso ;
- `noprofile` : `editLock`, aucun profil sélectionné, tout est verrouillé.

Les deux textes prod coexistent :

- `publishing-composer-video-thumbnail-menu-disabled` (« Video thumbnails are not available for {{service}} ») quand
  aucun réseau ne l'accepte ;
- `…thubmnail-picking-disabled.label` (« Thumbnail customization not available on these networks: {{services}} »)
  quand une partie seulement ne l'accepte pas.

Les captures `ai-*` et `video-*` sont prises à l'ouverture : les 16 images prédéfinies sont encore en génération
(compteur « 1/5 »…). La génération complète, la capture d'une image et l'erreur d'upload au-delà de 8 Mo sont
vérifiées dans le navigateur :

- [`video-b-frames-done.jpg`](docs/media-editor/video-b-frames-done.jpg) ;
- [`video-a-picked-toolarge.jpg`](docs/media-editor/video-a-picked-toolarge.jpg) : image prise à 00:00:07 et fichier
  de 9 Mo refusé.

Après Save, la miniature, la rotation et le flip apparaissent dans la vignette du composer et dans les aperçus.

Clavier, captures du navigateur intégré (réduites à 800 px) :

- A : [`keyboard-a-presets.jpg`](docs/media-editor/keyboard-a-presets.jpg), un ratio appliqué par Entrée ;
- B : [`keyboard-b-cropbox.jpg`](docs/media-editor/keyboard-b-cropbox.jpg), boîte de recadrage déplacée et
  réduite au clavier, après un changement de média par flèche dans la pellicule verticale.

À l'ouverture, le focus va sur la zone de recadrage, ou sur l'alt text avec `focusAlt`.

## 5. Compromis

| | A · Cadre fixe | B · Cadre mobile |
|---|---|---|
| Ce qu'on voit | Le résultat exact, en grand, au centre. Le contexte est assombri autour. | L'image entière ; le cadre est un objet posé dessus. |
| Geste | Un seul geste (glisser l'image), plus le zoom. Rien à attraper. | Deux gestes (glisser la boîte, tirer un coin). C'est familier aux habitués de la prod. |
| Zoom | Le zoom agrandit l'image sous le cadre : intuitif. | Le zoom rétrécit la boîte : correct, mais moins parlant. |
| Petites images / gros recadrage | Le cadre reste grand ; l'image peut sembler floue à ×4. | Le cadre devient petit, mais l'image reste nette. |
| Presets | Groupés par réseau avec les libellés prod (« Instagram Story »). On sait pour qui on recadre. Plus long : le rail défile à 720 px de haut. | Ratios uniques + icônes : compact, une seule rangée. Les libellés prod ne sont que dans l'infobulle. |
| Alt text | Visible en même temps que le recadrage (rail). En dessous de la ligne de flottaison à 1280×720 ou avec une seule image. | Onglet dédié, grande image à côté du champ : meilleur pour écrire. Un clic de plus. |
| Navigation entre médias | Pellicule horizontale sous la scène. | Pellicule verticale : tient 10 médias sans défiler à 900 px. |
| Écart avec la prod | Nouveau modèle à apprendre (rupture). | Même modèle que la prod : migration sans surprise. |

Communs aux deux :

- **Clavier**
  - Flèches pour déplacer le recadrage (Maj = pas de 10 %), `+` et `−` pour zoomer.
  - Presets et pellicule en roving tabindex (flèches, Origine, Fin).
  - PageUp / PageDown changent de média depuis n'importe où.
  - Échap annule et rend le focus à la vignette d'origine.
- **États** : chargement, erreur d'image et vidéo illisible (lecteur remplacé par un état, prise d'image désactivée
  avec l'infobulle prod, upload conservé).
- **Mouvement** : transitions de 240 ms sous `prefers-reduced-motion: no-preference` seulement.
- **Brouillons** : rien n'est écrit avant Save. La règle réseau et la pellicule se recalculent sur le brouillon.

## 6. Exceptions au DS

Le DS ne livre ni cropper, ni curseur à une poignée, ni frise vidéo. Chaque pièce faite main n'utilise que des tokens.

| Pièce | Pourquoi | Construction |
|---|---|---|
| Curseur de zoom | `ap-range-slider` est un min/max à deux poignées. | `input type="range"` natif stylé : piste grey-20, remplissage et pouce electric-blue-100. Nom accessible « Zoom », valeur « ×1.4 ». |
| Pastilles de ratio | Pas de composant « choix visuel avec forme ». Les chips DS sont des filtres ou des tags, et le segmented control ne tient pas 10 options. | `button aria-pressed` : bordure grey-20, survol bordure bleue (règle maison des cartes), état actif bleu-05. La forme du ratio est pleine, pas un trait. |
| Scènes de recadrage A et B, poignées | Pas de cropper DS. | Fond grey-150, cadre blanc, voile grey-150 à 72 %, poignées blanches de 12 px (zone de 28 px). |
| Images prédéfinies (vidéo) | Pas de frise DS. | Listbox de boutons-vignettes, sélection par bordure bleue. |
| Pellicule | Pas de composant pellicule. | Tablist de vignettes, `app-media-view` partagé avec le composer et les aperçus. |

Icônes vérifiées dans `completeIconSet` :

- recadrage : `rotate-left`, `rotate-right`, `symmetry-horizontal`, `symmetry-vertical`, `cropper`, `reset` ;
- médias : `image`, `video`, `alt-text`, `upload` ;
- interface : `chevron-left`, `chevron-right`, `sparkles` ;
- réseaux : `facebook-official`, `instagram-official`, `linkedin-official`, `x-official`.

Le flip horizontal utilise `symmetry-vertical` : c'est l'axe de symétrie qui est vertical.

Pas d'élévation imbriquée : la modale DS est la seule surface élevée. Le rail, les onglets et la pellicule sont à plat.

## 7. Questions ouvertes pour Matthieu

1. **Confirmation « Discard changes »** à la fermeture d'une modale modifiée (interaction-patterns §7). Elle n'est pas
   faite : Cancel et Échap jettent les brouillons sans demander. On l'ajoute ?
2. **Filtrage des presets.** La prod montre tous les réseaux ; le proto ne montre que ceux du post. On garde le
   filtrage ?
3. **Zoom ×4** relatif à l'ajustement plutôt qu'aux pixels naturels (§3) : OK ?

## 8. Recommandation

**A · Cadre fixe**, avec deux emprunts à B.

- **Pourquoi A.**
  - Le geste est unique et on voit le résultat publié en grand : c'est ce que veut un CM qui recadre 4 images pour
    4 réseaux.
  - Les presets groupés par réseau, avec les libellés prod, disent *pour qui* on recadre. B perd cette lecture
    derrière des icônes.
  - Recadrage et alt text visibles ensemble évitent d'oublier l'alt text, ce que la règle réseau signale déjà.
- **Emprunts à B pour la phase 2.**
  1. Une pellicule qui tient 10 médias sans défiler.
  2. Une vue alt text plus généreuse quand le rail manque de hauteur (≤ 720 px) : le rail passe en onglets
     « Crop ratio » / « Alternative text » plutôt que de défiler.
- **Risque.** A rompt avec le geste prod (boîte à coins). Si la continuité avec la prod prime, B est prête et
  conforme.

**J'attends ton choix (A, B, ou A avec les emprunts) avant la phase 2.**
