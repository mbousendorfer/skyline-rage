# Labels dans le header du Composer (sujet n°5 du pitch)

**Constat** : 6 sociétés en parlent. Des labels sont oubliés, et une 2e règle obligatoire passe inaperçue sous la
1re (Forest River). TVO revérifie chaque post, et 1 070 orgs taguent des posts. Aujourd'hui, tout passe par un
seul icon-button `tag` placé à côté de « Your Post ».

**Phase 1** : deux variantes jouables, derrière des flags du panneau Shift+D. **Tout éteint = main.**

| Flag | Variante |
| --- | --- |
| `labels-header-dropdowns` | **A** : un dropdown par règle obligatoire, plus « Labels (n) » pour les autres labels |
| `labels-header-chips` | **B** : les labels en chips retirables, un dropdown par règle non remplie, et « Add label » |

- Les deux flags sont exclusifs : si les deux sont allumés, A l'emporte.
- Dès qu'un flag est allumé, l'icon-button de « Your Post » disparaît.
- Lien direct : `?flags=labels-header-dropdowns&demo=labels-empty`.
- Mocks `?demo=` disponibles :
  - `labels-none` : aucune règle ;
  - `labels-empty` : 2 règles vides ;
  - `labels-partial` : une règle remplie, une vide ;
  - `labels-full` : tout rempli, 6 labels ;
  - `labels-draft` : mode brouillon ;
  - `labels-many` : 10 labels ;
  - `labels-long` : 5 règles, dont une avec un label très long.

## Ce qui est commun aux deux

- **Un seul composant** : chaque déclencheur, qu'il porte sur une règle, sur les autres labels ou sur l'ajout,
  est le même `app-labels-select` (`ap-selection-dropdown` DS). On le paramètre par règle ou par périmètre.
  Choisir dans une règle ne retire pas les labels hors de cette règle.
- **Règle vide** :
  - **rouge + le mot « Required »**, pour ne pas dépendre de la seule couleur ;
  - tooltip « Apply at least one Campaign label » ;
  - aria-label « Campaign, required label rule: no label applied ».
- **Brouillon, ou aucun profil sélectionné** : la règle ne bloque pas, comme en prod. Le déclencheur passe en
  gris avec « None » (bandeau gris « Create draft » en brouillon). Main garde l'icône rouge en brouillon ; j'ai choisi autrement. **À valider.**
- **Clic sur la ligne de l'aperçu** (« Add the required mandatory labels ») : il ouvre le dropdown de la
  **1re règle vide**, et non une liste de tous les labels.
- **Pas de « Create label » dans une règle.** Un label créé là n'appartiendrait à aucune règle, donc il ne
  pourrait pas la remplir. La création reste possible dans « Labels (n) » (A) et dans « Add label » (B).
- **Prod (lecture seule)** :
  - une règle est remplie dès qu'au moins un de ses labels est posé, et on peut en poser plusieurs ;
  - le groupe prod s'appelle « REQUIRED - {rule} », ici écrit en casse phrase ;
  - le verrou du dernier label d'une règle (`lockPolicySupports`) n'existe que dans le bulk modal, pas dans le
    composer, donc on ne le reproduit pas.

## A : un dropdown par règle

| Scénario | Capture |
| --- | --- |
| Aucune règle | ![](docs/labels-header/a-none-1280.jpg) |
| 2 règles vides | ![](docs/labels-header/a-empty-1280.jpg) |
| 1 remplie, 1 vide | ![](docs/labels-header/a-partial-1280.jpg) |
| Tout rempli, 6 labels | ![](docs/labels-header/a-full-1280.jpg) |
| 10 labels | ![](docs/labels-header/a-many-1280.jpg) |
| 5 règles, label long | ![](docs/labels-header/a-long-1280.jpg) |
| Brouillon | ![](docs/labels-header/a-draft-1280.jpg) |
| Clic sur la ligne de l'aperçu | ![](docs/labels-header/a-issue-click-1280.jpg) |
| Clavier seul (Entrée, ↓, Entrée) | ![](docs/labels-header/a-keyboard-1280.jpg) |
| 1440×900 | ![](docs/labels-header/a-empty-1440.jpg) ![](docs/labels-header/a-full-1440.jpg) |

**Points forts**
- Chaque règle est nommée en permanence, même une fois remplie. La 2e règle ne peut plus se cacher sous la 1re :
  c'est le cas Forest River.
- La largeur du header reste stable, quel que soit le nombre de labels (« Campaign: Black Friday 2026 +2 »,
  « Labels (6) »).
- La relecture (TVO) se lit d'un coup d'œil : une règle = une valeur.

**Points faibles**
- On ne voit pas les labels hors règle sans ouvrir « Labels (n) ».
- Avec 5 règles à 1280 px, la ligne tient, mais seules les règles **remplies** rétrécissent : leur valeur se
  tronque (« Campai… »), le tooltip la donne en entier. « Required » et « Labels (n) » restent entiers. Il n'y a
  pas de « +n » de règles.
- Le libellé « Campaign: Black Friday 2026 +2 » masque une partie des labels (le « +n » reste toujours visible,
  hors de la troncature).

## B : chips et dropdowns

| Scénario | Capture |
| --- | --- |
| Aucune règle | ![](docs/labels-header/b-none-1280.jpg) |
| 2 règles vides | ![](docs/labels-header/b-empty-1280.jpg) |
| 1 remplie, 1 vide | ![](docs/labels-header/b-partial-1280.jpg) |
| Tout rempli, 6 labels | ![](docs/labels-header/b-full-1280.jpg) |
| 10 labels (« +4 » DS) | ![](docs/labels-header/b-many-1280.jpg) |
| 5 règles, label long | ![](docs/labels-header/b-long-1280.jpg) |
| Brouillon | ![](docs/labels-header/b-draft-1280.jpg) |
| Clic sur la ligne de l'aperçu | ![](docs/labels-header/b-issue-click-1280.jpg) |
| Clavier seul | ![](docs/labels-header/b-keyboard-1280.jpg) |
| 1440×900 | ![](docs/labels-header/b-empty-1440.jpg) ![](docs/labels-header/b-full-1440.jpg) |

**Points forts**
- Tous les labels sont visibles et retirables en un clic.
- Le rouge ne montre **que ce qui manque** : le header se vide de ses alertes à mesure que le post se remplit.
- Le débordement est géré par `ap-overflow-list` (« +N » avec tooltip) et ne casse jamais la ligne.

**Points faibles**
- Une fois remplie, une règle disparaît : on ne sait plus quel label la satisfait, puisque les chips ne disent pas
  à quelle règle elles appartiennent.
- Le header est plus chargé et sa largeur bouge au fil des choix.
- Retirer le dernier label d'une règle fait réapparaître la règle en rouge. C'est juste, mais ça saute.

**Clavier** :
- le déclencheur d'une règle reste affiché tant que son dropdown est ouvert, même après un choix qui la remplit ;
- à la fermeture, le focus passe sur « Add label » ;
- même chose après le retrait d'une chip.

## Proposition de mix

**Un déclencheur par règle, toujours visible (A), et des chips pour les labels hors règle (B).**

- Chaque règle garde son bouton nommé : rouge avec « Required » si elle est vide, gris avec sa valeur si elle est
  remplie. Elle reste lisible après coup, ce qui est le point fort de A pour Forest River et TVO.
- Les labels libres deviennent des chips retirables en `ap-overflow-list` « +N », suivies d'un « Add label »
  limité aux labels hors règle (petit ajout : le libellé « Add label » pour le périmètre `others`, qui affiche
  aujourd'hui « Labels (n) »). C'est le point fort de B : on voit et on retire en un clic.
- Il n'y a plus de « Labels (n) » opaque, et aucune règle ne disparaît.
- Le code existe déjà : c'est le déclencheur de règle de A, plus les chips et le « Add label » de B (périmètre
  `others`).

## Ma recommandation

**Le mix.** Le problème du pitch, c'est la règle oubliée, pas le label libre. A le règle mieux que B, parce qu'une
règle reste nommée en permanence. B montre mieux le reste. Si l'on ne garde qu'une variante, je prendrais **A**.

## Exceptions et limites DS

- Le × des chips (DS `ap-label`) a pour nom accessible « close », sans le nom du label : c'est un manque du DS, à
  remonter.
- `ap-selection-dropdown` affiche toujours la recherche en multi-sélection, même pour 3 labels : c'est le DS.
- Le texte d'un bouton de règle est tronqué à 320 px : le texte est dans un `<span>` projeté, et un `::ng-deep`
  laisse le `<button>` interne rétrécir. La ligne de
  l'overflow-list est alignée à droite par un `::ng-deep` sur `.overflow-row`.

## Questions pour Matthieu

1. Laquelle : A, B ou le mix ?
2. En brouillon, la règle vide doit-elle être grise (mon choix) ou rouge (main) ?
3. Dans A, faut-il replier les règles au-delà de 4 (« +n »), ou est-ce un cas rare ?

## Notes de vérification

- Tout éteint : comparé à main (`c6f584e`) à 1280, 1440 et dropdown de l'icône ouvert, rendu identique.
- `ng build` sans erreur ; aucune erreur console (éteint, A, B).
- Clavier : Échap rend le focus au déclencheur (A). Dans B, si le déclencheur a disparu, « Add label » prend le
  focus — y compris après un clic extérieur, que le dropdown DS consomme pour se fermer (même comportement que
  l'icône de main, qui reprend le focus).
