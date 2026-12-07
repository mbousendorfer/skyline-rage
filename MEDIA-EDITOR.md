# Éditeur de média : refonte

Refonte de la modale « Edit media » : recadrage d'image et miniature vidéo dans la même modale.
La phase 1 a joué deux directions ; Matthieu a choisi **A · cadre fixe, rail à droite**. La phase 2 retire B et le
sélecteur, refait le choix du ratio et passe le tout en polish et en audit. Rien n'est fusionné ni déployé sans son
accord.

Pour l'essayer : `npx ng serve --port 4260`, puis `http://localhost:4260/?demo=<scénario>`.
Scénarios : `one`, `five`, `portrait`, `locked`, `noprofile`, `ai`, `ai2`, `ai3`, `video`, `unreadable`, `story`,
`storyall`, `igcarousel`, `alt`.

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
| Presets filtrés par réseau sélectionné ? | **Non** : le cropper liste tous les services ; seul GMB est conditionné. Le proto, lui, n'affiche que les réseaux du post (gardé, décision §7). |
| Cadre redimensionnable ? | **Oui**, par les 4 coins seulement. Le ratio reste verrouillé par le preset ; le cadre démarre en 1:1 ; il n'y a pas d'« Original ». |
| Glisser | `dragMode: 'move'` : glisser **déplace l'image**, alors que les coins redimensionnent la boîte. La prod est donc hybride. |
| Taille affichée | « hauteur x largeur px » (inversion, bug prod). Le proto affiche « largeur × hauteur px ». |
| Zoom | Prod : de l'ajustement initial jusqu'à 4× les **pixels naturels**. Proto : ×1 = plus grand cadre qui tient, jusqu'à ×4 **de cet ajustement**. C'est plus lisible et identique pour une image ≤ 4× le cadre. |
| Notice IA | Derrière le flag `content-publishing-ai-act-second-part` ; 3 variantes, libellés repris tels quels. |
| Miniature vidéo | Jusqu'à 20 images (une par seconde sous 20 s), première image présélectionnée. Upload 8 Mo max, jpg/jpeg/png/bmp. |
| Où la miniature n'est pas disponible | FB et IG **Story** (`isThumbnailPickAvailable`) ; X et LI sont disponibles. Upload perso sur un post IG seul : Reel uniquement (`checkCustomThumbnailPickingEnabled`). |

## 4. La direction retenue : cadre fixe, rail à droite

- **Modèle.** Le cadre reste centré au ratio publié ; l'image glisse et zoome dessous. Ce que le recadrage coupe
  reste visible, assombri autour du cadre. La grille des tiers apparaît pendant le geste.
- **Mise en page.**
  - À gauche : la scène, la barre d'outils, puis la pellicule.
  - À droite, un rail de 320 px avec les notices puis « Crop ratio » (l'alt text a sa propre modale, voir plus bas).
  - Pas d'erreur de règle réseau dans l'éditeur (ni ligne dans le rail, ni pastille sur la pellicule) : elles vivent
    dans les vérifications de la colonne d'aperçu (décision §7).
- **Vidéo.** Lecteur à gauche ; à droite la miniature actuelle, « Upload your own » et les images prédéfinies.
- **Une tâche par modale** (§7.6). Le même composant s'ouvre en deux modes :
  - « Crop image » au clic sur une vignette : scène, outils, pellicule, et un rail réduit aux notices et au
    « Crop ratio ». Sur une vidéo, la même modale s'intitule « Video thumbnail ».
  - « Alternative text » via « +ALT » ou la marque ALT (devenue un bouton) : l'image telle qu'elle sera publiée,
    le champ, et une pellicule limitée aux images.

### Le choix du ratio

Une liste compacte en deux colonnes, réseau par réseau, avec les libellés prod.

- Chaque pastille dessine la forme du ratio (18 px de grand côté), puis le libellé et le ratio sur une seule ligne,
  sans troncature dans le rail de 320 px.
- « Original » vient en tête, en pleine largeur. Il suit un quart de tour : un 4:5 tourné devient 5:4.
- Un réseau à un seul preset (LinkedIn, X) se range à côté du suivant : la liste tient en 332 px de haut.
- Un ratio partagé est une seule valeur : choisir « Facebook Post » sélectionne aussi « Instagram Landscape » et
  « LinkedIn Post » (1.91:1).
- Verrouillé (tags, aucun profil) : pastilles grises, sans bleu. Le ratio en cours garde une forme plus foncée.
- Clavier : un seul arrêt de tabulation, flèches, Origine, Fin, Entrée ou Espace pour appliquer.

### Avant / après

| | Avant (proto, avant la refonte) | Après |
|---|---|---|
| Recadrage | ![](docs/media/m4-editor-crop.jpg) | ![](docs/media-editor/five-1440x900.jpg) |
| Alt text | ![](docs/media/m4-editor-alt.jpg) | ![](docs/media-editor/alt-1440x900.jpg) |

| Portrait en 1.91:1 (ratio partagé) | Verrouillé (tags) | Vidéo |
|---|---|---|
| ![](docs/media-editor/portrait-1440x900.jpg) | ![](docs/media-editor/locked-1440x900.jpg) | ![](docs/media-editor/video-1440x900.jpg) |

### Toutes les captures

Dans [`docs/media-editor/`](docs/media-editor/), nommées `<scénario>-<taille>.jpg` (1440×900 ; `five`, `alt` et
`video` aussi en 1280×720) :

- `locked` : `cropLock`, tags IG, seul le recadrage est verrouillé ;
- `noprofile` : `editLock`, aucun profil sélectionné, tout est verrouillé ;
- `unreadable` : vidéo illisible ;
- `storyall` : miniature indisponible partout (« Video thumbnails are not available for … ») ;
- `igcarousel` : Instagram seul, hors Reel, donc pas d'upload perso.

Les captures vidéo sont prises à l'ouverture : les images prédéfinies sont encore en génération. La génération
complète, la prise d'une image et l'erreur d'upload au-delà de 8 Mo sont vérifiées dans le navigateur. Après Save,
la miniature, la rotation et le flip apparaissent dans la vignette du composer et dans les aperçus.

### Communs

- **Clavier**
  - Flèches pour déplacer le recadrage (Maj = pas de 10 %), `+` et `−` pour zoomer.
  - Presets et pellicule en roving tabindex (flèches, Origine, Fin).
  - PageUp / PageDown changent de média depuis n'importe où.
  - Échap, × et Cancel ferment et rendent le focus à la vignette d'origine. Si quelque chose a changé, une
    confirmation demande d'abord « Discard your changes? » (« Discard changes », même texte que le composer).
  - À l'ouverture, le focus va sur la zone de recadrage, ou sur l'alt text avec `focusAlt`.
- **États** : chargement, erreur d'image et vidéo illisible (lecteur remplacé par un état, prise d'image désactivée
  avec l'infobulle prod, upload conservé).
- **Mouvement** : transitions sous `prefers-reduced-motion: no-preference` seulement.
- **Brouillons** : rien n'est écrit avant Save. « Changé » se mesure sur ce que Save écrirait : choisir un ratio puis
  revenir à Original ne demande rien. La pellicule se recalcule sur le brouillon.

## 5. Polish et audit

- `impeccable detect` sur le serveur de dev (`?demo=five`) :
  - les alertes tracées viennent du DS (bleu des liens et du bouton primaire, interligne du token body à 18/14), de
    l'aperçu Instagram derrière la modale et des images de démo ;
  - deux gris en contraste faible (`#d7dae0`, `#b0b0b0`) n'ont pas été localisés dans le DOM : probablement des
    icônes désactivées et les contrôles natifs de la vidéo.
- Corrigé pendant la passe :
  - pastilles verrouillées qui restaient bleues ;
  - ratio d'« Original » tourné affiché « 1.25:1 » au lieu de « 5:4 » ;
  - focus perdu dans la pellicule au clavier, anneau de focus du cadre coupé, Échap sans effet (DS `disableClose`).
- Ajouté après les décisions :
  - confirmation « Discard changes » à la fermeture d'une modale modifiée ;
  - barre d'outils du recadrage qui passe à la ligne dans une modale étroite (moins de 1000 px environ) au lieu de
    glisser sous le rail.
- `tools/media-rules.check.ts` reste vert.

## 6. Exceptions au DS

Le DS ne livre ni cropper, ni curseur à une poignée, ni frise vidéo. Chaque pièce faite main n'utilise que des tokens.

| Pièce | Pourquoi | Construction |
|---|---|---|
| Curseur de zoom | `ap-range-slider` est un min/max à deux poignées. | `input type="range"` natif stylé : piste grey-20, remplissage et pouce electric-blue-100. Nom accessible « Zoom », valeur « ×1.4 ». |
| Pastilles de ratio | Pas de composant « choix visuel avec forme ». Les chips DS sont des filtres ou des tags, et le segmented control ne tient pas 10 options. | `button aria-pressed` de 32 px : bordure grey-20, survol bordure bleue (règle maison des cartes), sélection bleu-05 et forme bleue. Forme pleine grey-40 au repos. |
| Scène de recadrage | Pas de cropper DS. | Fond grey-150, cadre blanc, voile grey-150 à 72 %. |
| Images prédéfinies (vidéo) | Pas de frise DS. | Listbox de boutons-vignettes, sélection par bordure bleue. |
| Pellicule | Pas de composant pellicule. | Tablist de vignettes, `app-media-view` partagé avec le composer et les aperçus. |

Icônes vérifiées dans `completeIconSet` :

- recadrage : `rotate-left`, `rotate-right`, `symmetry-horizontal`, `symmetry-vertical`, `cropper`, `reset` ;
- médias : `image`, `video`, `alt-text`, `upload` ;
- interface : `chevron-left`, `chevron-right`, `sparkles` ;
- réseaux : `facebook-official`, `instagram-official`, `linkedin-official`, `x-official`.

Le flip horizontal utilise `symmetry-vertical` : c'est l'axe de symétrie qui est vertical.

Pas d'élévation imbriquée : la modale DS est la seule surface élevée. Le rail et la pellicule sont à plat.

## 7. Décisions de Matthieu

1. **Confirmation « Discard changes »** : oui. Fermer une modale modifiée (×, Cancel, Échap) demande d'abord
   (interaction-patterns §7) ; une modale intacte se ferme directement.
2. **Filtrage des presets** : on garde seulement les réseaux du post.
3. **Zoom ×4** relatif à l'ajustement : OK.
4. **Alt text sous la ligne de flottaison** : on garde le défilement du rail, pas d'onglets.
5. **Les erreurs de règles réseau n'ont pas leur place dans le bloc Media ni dans l'éditeur** (2026-12-05). Retirés :
   bordures et pastilles rouges des vignettes, ligne de résumé et son bouton Fix, « An image or a video is required » de l'état vide, ligne d'erreur de la rangée
   héritée, ligne de règle du rail, pastilles de la pellicule. Le bloc garde une ligne neutre (« 4 images, 1 video »)
   et les erreurs d'upload. Les règles restent dans les vérifications de la colonne d'aperçu.
   Effet de bord : avec moins de contenu, l'alt text tient maintenant dans le rail à 1440×900.
6. **Découpage par intention** (2026-12-07), remplace §7.4 : « Crop image » / « Video thumbnail » et
   « Alternative text » sont deux modales distinctes, ouvertes depuis leur point d'entrée. Les presets gardent la
   parité prod (groupés par réseau).
