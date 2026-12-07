# Labels dans le header du Composer (sujet n°5 du pitch)

**Constat** : 6 sociétés en parlent. Des labels sont oubliés, et une 2e règle obligatoire passe inaperçue sous la
1re (Forest River). TVO revérifie chaque post. 1 070 orgs taguent des posts. Aujourd'hui, tout passe par un seul
icon-button `tag` à côté de « Your Post ».

**Décision (Matthieu, 7 déc. 2026)** : on garde la variante **B**, les chips. La variante A, un dropdown par
règle, est retirée. Ses captures restent dans l'historique de la PR.

**Décision (Matthieu, 7 déc. 2026, suite)** : plus de dropdown par règle obligatoire. Le header indique seulement les
catégories qui manquent (« Missing: Campaign, Content type »), et on les remplit par « Add label ». Choisie parmi 3
aperçus : texte inline (retenu), tags pointillés par catégorie, ligne de statut avant les chips.

## Activer

- **Le flag** `labels-in-header` s'active par Shift+D → groupe « Labels », ou par l'URL
  `?flags=labels-in-header&demo=labels-partial`. Éteint, le rendu est celui de main.
- **Les mocks** `?demo=` marchent aussi flag éteint :
  - `labels-none` : aucune règle ;
  - `labels-empty` : 2 règles vides ;
  - `labels-partial` : une remplie, une vide ;
  - `labels-full` : 6 labels ;
  - `labels-draft` : brouillon ;
  - `labels-many` : 10 labels ;
  - `labels-long` : 5 règles vides ;
  - `labels-mixed` : 5 règles vides et 6 labels libres.
- **Les anciens flags** `labels-header-dropdowns` et `labels-header-chips` n'existent plus. S'ils étaient
  allumés chez toi, rallume `labels-in-header`.

## Comportement

L'ordre de gauche à droite : titre, labels, puis ×.

- **Labels appliqués** : ce sont des chips DS `ap-label`, retirables par leur ×. Quand elles ne tiennent pas,
  `ap-overflow-list` les replie derrière « +N », avec un tooltip qui liste les labels cachés.
- **Règles obligatoires non remplies** : après les chips, un `ap-button` ghost rouge, icône `error`, affiche
  « Missing: Campaign, Content type ».
  - Au-delà de 3 règles, deux noms puis « +N » (« Missing: Campaign, Content type +3 ») ; 3 noms tiennent en entier.
  - Le tooltip et le nom accessible listent toutes les règles.
  - Un clic ouvre le picker « Add label », où les groupes « Required - … » viennent en premier.
  - Dès que toutes les règles sont remplies, l'indication disparaît.
- **« Add label »** est un icon-button `tag--plus` (tooltip « Add label »), comme ailleurs dans Agorapulse. Il ouvre le picker complet de main (groupes « Required - … »
  puis « Labels », avec « Create label »).
- **Brouillon, ou aucun profil sélectionné** : la règle ne bloque pas, comme en prod. L'indication passe en gris
  (ghost grey). Choix validé par Matthieu le 7 déc. 2026 : gris, pas rouge comme l'icône de main.
- **Clic sur la ligne de l'aperçu** « Add the required mandatory labels » : il ouvre le picker « Add label ».
- **Clavier** :
  - Échap rend le focus à « Add label », où le picker est ancré, même s'il a été ouvert par « Missing » ;
  - quand l'indication ou une chip disparaît, « Add label » prend le focus ;
  - un clic extérieur, dans l'éditeur par exemple, ferme le dropdown sans atteindre la cible (testé avec un vrai
    clic). Le focus va alors à « Add label », comme avec l'icône de main.

## Avant / après

Avant = flag éteint, comme main. Après = `labels-in-header`. Les deux utilisent le même mock.

| | Avant | Après |
| --- | --- | --- |
| 1 règle remplie, 1 vide, 1280 | ![](docs/labels-header/off-partial-1280.jpg) | ![](docs/labels-header/on-partial-1280.jpg) |
| 1 règle remplie, 1 vide, 1440 | ![](docs/labels-header/off-partial-1440.jpg) | ![](docs/labels-header/on-partial-1440.jpg) |
| 2 règles vides, 1280 | ![](docs/labels-header/off-empty-1280.jpg) | ![](docs/labels-header/on-empty-1280.jpg) |
| 2 règles vides, 1440 | ![](docs/labels-header/off-empty-1440.jpg) | ![](docs/labels-header/on-empty-1440.jpg) |
| Brouillon | ![](docs/labels-header/off-draft-1280.jpg) | ![](docs/labels-header/on-draft-1280.jpg) |
| Picker | ![](docs/labels-header/off-icon-open-1280.jpg) | ![](docs/labels-header/on-issue-click-1280.jpg) |

## Autres scénarios

| Scénario | Capture |
| --- | --- |
| Aucune règle | ![](docs/labels-header/on-none-1280.jpg) |
| Tout rempli, 6 labels | ![](docs/labels-header/on-full-1280.jpg) · ![](docs/labels-header/on-full-1440.jpg) |
| 10 labels (« +4 » DS) | ![](docs/labels-header/on-many-1280.jpg) |
| 5 règles vides | ![](docs/labels-header/on-long-1280.jpg) |
| Clic sur « Missing » | ![](docs/labels-header/on-missing-click-1280.jpg) |
| 5 règles vides et 6 labels libres | ![](docs/labels-header/on-mixed-1280.jpg) |
| Clavier seul (focus sur « Missing », Entrée) | ![](docs/labels-header/on-keyboard-1280.jpg) |

## Polish et audit (impeccable, avant l'indication « Missing »)

- **Polish** : rien à corriger.
  - le header reste à 60 px dans tous les états, et chaque contrôle est centré ;
  - le focus est visible et l'ordre de tabulation est logique ;
  - le détecteur ne trouve rien sur les deux fichiers.
- **Audit** : 18/20, aucun P0 ni P1.
  - P2 : le × des chips a pour nom accessible « close », sans le nom du label. Le composant DS `ap-label` ne
    permet pas de le nommer : c'est un suivi DS.
  - P3 : dans le picker, la case d'en-tête de groupe du DS applique tous les labels d'une règle en un clic.
  - P3 : rien n'est annoncé à l'écran quand une règle se remplit ; seuls le panneau d'aperçu et le CTA se mettent
    à jour.
- **Remarques du détecteur hors périmètre** (UI de main) : contraste du placeholder, du segmented control et
  d'une légende ; interligne de l'éditeur. Elles sont listées en suivi, pas corrigées ici.

## Exceptions DS

- Un `::ng-deep` laisse le `<button>` interne d'`ap-button` rétrécir, pour que « Missing: … » se tronque par une
  ellipse si un nom de règle est très long.
- Un `::ng-deep` aligne à droite la ligne d'`ap-overflow-list`, pour que les chips restent collées aux
  l'indication.
- `ap-selection-dropdown` affiche toujours la recherche en multi-sélection, même pour 2 ou 3 labels. C'est le
  comportement du DS.

## Questions ouvertes (non bloquantes)

1. Le nom « close » du × des chips : à remonter à l'équipe DS.

## Vérification

- Indication « Missing » (7 déc. 2026) : `ng build` sans erreur, console vide flag éteint comme allumé ; testés le clic
  sur « Missing » et sur la ligne de l'aperçu, la disparition de l'indication et le focus, l'ellipse, le brouillon
  en gris ; flag éteint, l'icône `tag` de main ouvre son picker et passe en bleu. Les mesures PSNR ci-dessous datent
  de la version précédente.

- Flag éteint, comparé à main (`c6f584e`) à 1280, à 1440 et avec le dropdown de l'icône ouvert : PSNR de 58 à
  65 dB, donc un rendu identique au bruit JPEG près.
- `ng build` sans erreur. Aucune erreur console, flag éteint comme allumé.
