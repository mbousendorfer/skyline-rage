# Planification : les lignes sont les profils (variante B, livrée)

D (une liste de dates, chaque date portant ses profils) est abandonnée. On revient au modèle de prod : **une ligne par
profil**, chaque profil porte ses propres dates. Deux variantes ont été jouées en phase 1 (A : chips + éditeur dans le
volet gauche ; B : champs dans la ligne). **Matthieu a choisi B.** A, D et la barre de démo sont retirés ; la phase 1
reste lisible dans le commit `f56035d`.

## La modale

- **Volet gauche** : un calendrier où les jours qui ont déjà des posts portent une pastille, puis les posts du jour
  affiché (« Today », « n posts already scheduled », « No scheduled posts yet », « View your already scheduled posts by
  selecting a date above »). Le jour affiché suit la date qu'on édite.
- **Volet droit** : « Selected Profiles (n) », « Add date to all profiles », puis une ligne par profil : avatar, nom,
  fuseau, ses dates, « Add date ». Un profil sans date affiche « No scheduled dates ».
- **Une date** = une ligne de champs DS : jour (popover calendrier), heure (select DS, « Apply to all » en pied),
  étoile pour les heures recommandées (popover), corbeille. Les erreurs prod s'affichent sous la date.
- **Add date to all profiles** ouvre un popover ancré au bouton : calendrier, heure, Cancel / Apply. Un X déjà daté
  est sauté.
- Footer : « Clear all dates » à gauche, Cancel et Apply à droite.

La barre de démo est retirée. Pour les captures, `?scenario=<nom>` ouvre encore la modale sur un jeu de données
(`scheduling-scenarios.ts`), sans interface et sans écrire dans le composer, comme `?demo=` pour l'éditeur de médias.

## Avant (D) / après

| Scénario | Avant (D) | Après |
|---|---|---|
| 1 profil, 1 date | ![](docs/scheduling/d-one.jpg) | ![](docs/scheduling/after-one.jpg) |
| 4 profils, même date | ![](docs/scheduling/d-four.jpg) | ![](docs/scheduling/after-four.jpg) |
| 14 profils, plusieurs dates | ![](docs/scheduling/d-many.jpg) | ![](docs/scheduling/after-many.jpg) |
| X déjà daté | ![](docs/scheduling/d-x.jpg) | ![](docs/scheduling/after-x.jpg) |
| Date passée + doublon | ![](docs/scheduling/d-errors.jpg) | ![](docs/scheduling/after-errors.jpg) |
| Zéro date | ![](docs/scheduling/d-zero.jpg) | ![](docs/scheduling/after-zero.jpg) |

| Autres états | |
|---|---|
| Profil sans date | ![](docs/scheduling/after-missing.jpg) |
| 14 profils, 1280×720 | ![](docs/scheduling/after-many-720.jpg) |
| Erreurs, 1280×720 | ![](docs/scheduling/after-errors-720.jpg) |
| Add date to all profiles | ![](docs/scheduling/after-add-all.jpg) |
| Heures recommandées | ![](docs/scheduling/after-recommended.jpg) |
| Clavier : Add date to all, Entrée, →, Entrée | ![](docs/scheduling/after-kbd.jpg) |
| Depuis le bouton Date & time du composer | ![](docs/scheduling/after-composer.jpg) |

La modale actuelle de prod reste en `docs/scheduling/current-*.jpg`.

## Ce que font les autres outils

| Outil | Où vit l'édition d'une date |
|---|---|
| Semrush Social | Un calendrier fixe sur le côté de la liste. |
| Eventbrite, Circle, 7shifts | Des champs date + heure directement dans la ligne. |
| Threads, Circle, Wix, YouTube | Un popover ancré au champ. |

B prend les champs dans la ligne (comme la prod), avec des popovers pour le jour et les heures recommandées, et le
calendrier latéral façon Semrush pour consulter ce qui est déjà programmé.

## Choix assumés

- Les lignes sont aérées (16 px de padding, 24 px entre le profil et ses dates) ; la liste défile.
- « 1 posts already scheduled » est le wording prod, gardé tel quel.
- L'étoile des heures recommandées est un choix à moi ; la prod a un lien texte « Show recommended times ».
- Ajouter une date met le focus sur le jour de la nouvelle date ; supprimer une date le met sur la suivante, sinon sur
  « Add date ».

## Écarts avec la prod

- Le calendrier est **à gauche** (demande du brief) ; en prod, l'aside est à droite.
- Les erreurs sont un `ap-form-message` compact sous la date ; la prod utilise une infobox.
- « Clear all dates » est à gauche du footer : exception assumée à la règle « actions à droite » (action destructive,
  position prod).

## Exceptions DS

- **Déclencheur du jour** : bouton fait main à l'allure de champ (le DS n'a pas de champ date fermé).
- **Jours du calendrier** : `ap-neo-date-picker` donne la grille, mais ses jours sont redessinés via `dayTemplate`
  (boutons, flèches, pastilles), parce que ses propres jours ne sont pas atteignables au clavier et que les styles d'un
  `dayTemplate` restent scopés au composant DS.
- **Mois affiché** : `ap-neo-date-picker` s'ouvre toujours sur le mois courant ; on pilote ses champs publics
  (`currentYear`, `currentMonth`…). Fragile si le DS change ; un input `month` côté DS le remplacerait.
- Le reste est DS : `ap-modal` (volet latéral), `ap-radio`, `ap-checkbox`, `ap-badge`, `ap-form-message`, `ap-avatar`,
  `ap-button`, `ap-icon-button`, `ap-tooltip`, le select DS pour l'heure.

## Polish et audit (/impeccable)

Polish :
- anneaux de focus sur le champ jour et le lien d'aide, bordure bleue sur le champ jour quand son calendrier est ouvert ;
- même padding pour les trois popovers ;
- code mort retiré (le libellé réseau, les entrées réservées à A ou à D).

Audit :

| # | Dimension | Score | Constat |
|---|---|---|---|
| 1 | Accessibilité | 3 | Tout se fait au clavier (calendrier aux flèches, Escape ferme la couche interne et rend le focus), libellés et rôles en place. Le bleu DS (#178dfe) en texte ne fait que 3,3:1 sur blanc : c'est le token du DS, à remonter à l'équipe DS. |
| 2 | Performance | 4 | Signaux et OnPush, pas d'animation coûteuse. |
| 3 | Theming | 4 | Tokens DS partout ; quelques tailles fixes de mise en page (colonne profil 208 px, heure 152 px). |
| 4 | Responsive | 2 | Propre à 1280×720 et 1440×900. **En dessous d'environ 1100 px de large, le volet gauche est rogné** (300 + 780 px dépassent la largeur max de `ap-modal`). Non corrigé : hors des tailles demandées, et le composer lui-même est pensé desktop. |
| 5 | Intégrité | 4 | Détecteur : aucun constat dans le code de la modale ; les constats sur la page rendue viennent du DS (bleu, initiales d'avatar, états désactivés). |

## Options non construites (états limites de la prod)

Passage en plan inférieur (downgrade), freemium, « Define timezone », boost et Advocacy, dates de story en échec,
heures recommandées verrouillées par le plan.

## Vérifié

- Navigateur intégré à 1440×900 et 1280×720, console sans erreur ; captures Chrome headless ci-dessus.
- Clavier : Tab jusqu'au jour, Entrée ouvre le calendrier sur le jour sélectionné, → puis Entrée change le jour
  (« Dec 7 » → « Dec 8 »), le focus revient au champ ; la modale reste ouverte.
- Add date to all profiles saute le X déjà daté ; « Apply to all » passe toutes les dates à la même heure en gardant
  leur jour ; heures recommandées depuis l'étoile.
- `ng build` propre ; `tools/scheduling-rules.check.ts` : « scheduling rules: ok ».

## Checklist de parité (cœur)

- [x] 0 à n dates par profil, triées ; date par défaut à maintenant + 2 h, à l'heure pile ; nouvelle date au lendemain si
  le créneau est pris.
- [x] « Add date to all profiles » en une fois, X déjà daté sauté ; « Add date » par profil.
- [x] X : une seule date, bouton désactivé avec l'infobulle ToS.
- [x] Modifier le jour (pas de jour passé), l'heure, supprimer une date (« Clear date »), Clear all dates, Cancel.
- [x] « Apply to all » : l'heure s'applique à toutes les dates de tous les profils, chacune garde son jour.
- [x] 3 heures recommandées par réseau, « Most active hour », les passées désactivées avec « This time is in the past »,
  lien « How are recommended times calculated? ».
- [x] Calendrier avec les jours qui ont des posts, les posts du jour choisi et les états vides prod.
- [x] Libellé de fuseau par profil (mocké, sans conversion).
- [x] Erreurs par date (passée, doublon) et profil sans date, wording prod ; blockers d'Apply dans l'ordre prod ;
  Apply possible à zéro date ; horloge relue à l'Apply.
- [x] Escape ferme la couche interne seulement ; focus rendu au déclencheur ; tout au clavier.

## Sources

Mobbin : [Semrush](https://mobbin.com/screens/24408927-c8a8-4e7a-b16b-28750b3d5ee7),
[Eventbrite](https://mobbin.com/screens/98453d05-a567-4c42-8a42-53ec825e37f6),
[Circle (ligne)](https://mobbin.com/screens/b360aa69-e3f5-4404-af95-8021ce320f4b),
[7shifts](https://mobbin.com/screens/df5c7aa6-4f7b-4685-aaa5-168e0cb4856f),
[Threads](https://mobbin.com/screens/a213e175-dcb8-4d1b-94dd-475af771a9f0),
[Circle (popover)](https://mobbin.com/screens/aea4d9f4-f3ea-46df-a304-e46b9f80d222),
[Wix](https://mobbin.com/screens/9f6f53a1-e062-4279-9023-6f1ebb76f2e6),
[YouTube](https://mobbin.com/screens/c70ebd68-62cc-4373-b2ff-188cf3e8b49f).

Prod : `~/code/platform` (origin/master), modale de planification du composer.
