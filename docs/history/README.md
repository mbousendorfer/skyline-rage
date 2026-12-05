# Post history

Reprend la refonte prod (`publishing-activity-history`, sc-213982 / sc-215122 / sc-214947) puis va plus loin.

| Avant (main) | Après |
| --- | --- |
| ![](before.jpg) | ![](after.jpg) |

| Changements dépliés | En-tête de jour collant |
| --- | --- |
| ![](after-changes.jpg) | ![](after-scrolled.jpg) |

## Repris de la prod

- Les 17 types d'événements (sans DUPLICATE), leur icône et leur ton (`BADGE_BY_TYPE`), leurs verbes (`en.json`).
- Événements système sans acteur (publication, échec, boost, retrait de la file).
- Groupes Today / Yesterday / date, heure seule sur chaque ligne, tri Latest / Oldest first, état vide.
- Citation (commentaire, motif de rejet, message d'échec en rouge), étapes du workflow d'approbation, « restored from previous version ».

## Écarts à la prod

- Tag Internal gris (bleu en prod) et citation en boîte grise (barre à gauche en prod) : règles maison.
- Noms d'icônes npm (`thumb-up-fill`, `user-arrow-right`…), le monorepo écrit `thumb-up_fill`, `user--arrow-right`.

## Ajouts proto (retirables)

- **Show changes** sous chaque modification, replié par défaut : les parties nommées avant d'ouvrir (« Show changes:
  Media, Schedule »), puis le texte avec retraits barrés et ajouts surlignés. La prod n'a aucun diff. `history-changes.ts`.
- **En-têtes de jour collants** : le jour reste nommé pendant qu'on fait défiler sa carte.

## Options, non construites

- Restaurer une version depuis une ligne de modification.
- Fusionner les modifications successives d'une même personne, ou masquer les événements système.

## À savoir

- L'état vide est inatteignable : un post neuf n'a pas d'onglets.
- Au merge de la PR DS 22 : `ap-select-label-single` passe de `[label]` à `[text]` dans `history-list.ts`.
