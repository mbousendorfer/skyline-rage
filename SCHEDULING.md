# Planification : les lignes sont les profils (phase 1, deux variantes)

D (une liste de dates, chaque date portant ses profils) est abandonnée. On revient au modèle de prod : **une ligne par
profil**, chaque profil porte ses propres dates. La modale a deux volets : à gauche le calendrier et les posts déjà
programmés du jour choisi, à droite « Selected Profiles (n) », « Add date to all profiles » et les lignes de profils.

Deux variantes jouables, qui ne diffèrent que par **la façon d'éditer une date**. La barre « Scheduling demo » en bas à
gauche du composer permet de choisir la variante (A, B, ou D pour mémoire) et un scénario ; l'URL garde les deux
(`?sched=b&scenario=many` ouvre la modale au chargement).

**Choix attendu de Matthieu : A ou B.** Rien n'est mergé ni déployé.

## Ce que font les autres outils

| Outil | Où vit l'édition d'une date |
|---|---|
| Semrush Social | Calendrier latéral fixe, la liste des créneaux à côté : le jour choisi pilote le formulaire. |
| Front | Volet latéral qui remplace le contenu le temps d'éditer, puis revient. |
| Eventbrite, Circle, 7shifts | Champs date + heure directement dans la ligne, une ligne par occurrence. |
| Threads, Circle, Wix, YouTube | Popover ancré au champ : calendrier puis heure. |
| Buffer, Reddit, Adobe Express | Une date unique dans un popover, pas de multi-profils. |
| Partiful, Luma, Meetup, Navan | Dates d'événement : un champ par date, ajout en bas de liste. |

Constat : deux familles. **Éditer à côté** (calendrier ou volet qui sert d'éditeur, Semrush, Front) garde la liste
compacte ; **éditer dans la ligne** (champs inline, Eventbrite, 7shifts) rend tout visible et direct, mais la ligne
grossit à chaque date. A et B prennent chacune une famille.

## Variante A : chips + éditeur à gauche

- Chaque date est une **chip** (« Dec 6, 11:00 AM » + ×) dans la ligne du profil. Les lignes restent sur une ligne
  jusqu'à 3 chips environ.
- Cliquer une chip remplace le volet gauche par l'**éditeur** : avatar et nom du profil, jour complet, calendrier (le
  jour en cours y est sélectionné), « Time » avec la case « Apply to all », heures recommandées en radios, « Clear
  date » et « Done ». Escape ou Done referme l'éditeur et rend le focus à la chip.
- « Add date to all profiles » remplace aussi le volet gauche : calendrier, heure, Cancel / Apply.
- Erreurs : la chip passe en rouge, le message prod s'affiche sous la ligne, précédé de la date.

| Scénario | 1440×900 | 1280×720 |
|---|---|---|
| 1 profil, 1 date | ![](docs/scheduling/a-one.jpg) | |
| 4 profils, même date | ![](docs/scheduling/a-four.jpg) | |
| 14 profils, plusieurs dates | ![](docs/scheduling/a-many.jpg) | ![](docs/scheduling/a-many-720.jpg) |
| X déjà daté | ![](docs/scheduling/a-x.jpg) | |
| Date passée + doublon | ![](docs/scheduling/a-errors.jpg) | ![](docs/scheduling/a-errors-720.jpg) |
| Profil sans date | ![](docs/scheduling/a-missing.jpg) | |
| Zéro date | ![](docs/scheduling/a-zero.jpg) | |
| Éditeur ouvert | ![](docs/scheduling/a-edit.jpg) | ![](docs/scheduling/a-edit-720.jpg) |
| Add date to all profiles | ![](docs/scheduling/a-add-all.jpg) | |
| Clavier : chip, Entrée, →, Entrée | ![](docs/scheduling/a-kbd.jpg) | |
| Clavier : Escape rend le focus à la chip | ![](docs/scheduling/a-kbd-escape.jpg) | |

## Variante B : champs dans la ligne

- Chaque date est une ligne de champs DS : jour (popover calendrier), heure (select DS avec « Apply to all » en pied),
  étoile pour les heures recommandées (popover), corbeille. C'est le plus proche de la prod.
- Le volet gauche reste un calendrier de consultation : le focus dans une date y affiche son jour et ses posts.
- « Add date to all profiles » ouvre un popover ancré au bouton : calendrier, heure, Cancel / Apply.
- Erreurs : le message prod s'affiche sous la date concernée, dans la ligne.

| Scénario | 1440×900 | 1280×720 |
|---|---|---|
| 1 profil, 1 date | ![](docs/scheduling/b-one.jpg) | |
| 4 profils, même date | ![](docs/scheduling/b-four.jpg) | |
| 14 profils, plusieurs dates | ![](docs/scheduling/b-many.jpg) | ![](docs/scheduling/b-many-720.jpg) |
| X déjà daté | ![](docs/scheduling/b-x.jpg) | |
| Date passée + doublon | ![](docs/scheduling/b-errors.jpg) | ![](docs/scheduling/b-errors-720.jpg) |
| Profil sans date | ![](docs/scheduling/b-missing.jpg) | |
| Zéro date | ![](docs/scheduling/b-zero.jpg) | |
| Heures recommandées | ![](docs/scheduling/b-recommended.jpg) | |
| Add date to all profiles | ![](docs/scheduling/b-add-all.jpg) | |
| Clavier : Add date to all, Entrée, →, Entrée | ![](docs/scheduling/b-kbd.jpg) | |

Les captures « avant » (modale actuelle et D) restent dans `docs/scheduling/current-*.jpg` et `d-*.jpg`.

## Compromis

| | A · chips + éditeur à gauche | B · champs dans la ligne |
|---|---|---|
| Lecture de 14 profils | Une ligne par profil, quel que soit le nombre de dates | La ligne grossit d'un cran par date |
| Éditer une date | Un clic de plus (chip puis éditeur), mais tout est réuni : jour, heure, heures recommandées | Direct, champ par champ, comme en prod |
| Heures recommandées | Visibles d'office dans l'éditeur, en radios | Derrière l'étoile (popover) |
| Le volet gauche | Change de rôle (posts du jour / éditeur / ajout à tous) | Reste un calendrier de consultation |
| Stabilité | La hauteur de la modale saute quand l'éditeur s'ouvre | Stable |
| Proximité avec la prod | Nouvelle interaction à apprendre | Même interaction que la prod |

Choix assumés, à valider :
- Les lignes ont été aérées après le retour « trop dense » : 16 px de padding, 24 px entre le profil et ses dates. La
  liste défile, c'est voulu.
- « 1 posts already scheduled » est le wording prod, gardé tel quel.
- L'étoile pour les heures recommandées (B) est un choix à moi ; la prod a un lien texte « Show recommended times ».
- A simplifie la prod : pas de paire « Manually set time / Use recommended times », les radios suffisent.

## Écarts avec la prod

- Le calendrier est **à gauche** (demande du brief) ; en prod, l'aside est à droite.
- Les erreurs sont un `ap-form-message` compact sous la date ; la prod utilise une infobox.
- « Clear all dates » est à gauche du footer : exception assumée à la règle « actions à droite » (action destructive,
  position prod).

## Exceptions DS

- **Chip de date (A)** : faite main. Le DS n'a pas de chip à deux actions (éditer + supprimer) avec état d'erreur.
- **Jours du calendrier** : `ap-neo-date-picker` est utilisé pour la grille, mais ses jours sont redessinés via
  `dayTemplate` (boutons, navigation aux flèches, pastilles « posts déjà programmés »), parce que ses propres jours ne
  sont pas atteignables au clavier et que les styles d'un `dayTemplate` restent scopés au composant DS.
- **Mois affiché** : `ap-neo-date-picker` s'ouvre toujours sur le mois courant ; on pilote ses champs publics
  (`currentYear`, `currentMonth`…) pour l'ouvrir sur le mois de la date éditée. Fragile si le DS change.
- Le reste est DS : `ap-modal` (volet latéral), `ap-radio`, `ap-checkbox`, `ap-badge`, `ap-form-message`, `ap-avatar`,
  `ap-button`, `ap-icon-button`, `ap-tooltip`, le select DS pour l'heure.

## Options non construites (états limites de la prod)

À trancher pour la phase 2 ou plus tard : passage en plan inférieur (downgrade), freemium, « Define timezone », boost et
Advocacy, dates de story en échec, heures recommandées verrouillées par le plan.

## Vérifié

- Navigateur intégré, 1440×900 et 1280×720 ; chaque scénario en A et en B. Console sans erreur.
- A : chip → éditeur, une date de janvier ouvre le calendrier sur janvier avec le focus sur le jour ; Escape ferme
  l'éditeur sans fermer la modale et rend le focus à la chip.
- B : Add date to all profiles saute le X déjà daté ; « Apply to all » passe toutes les dates à 10:30 PM en gardant
  leur jour ; popover des heures recommandées.
- Clavier : flèches dans le calendrier, Entrée pour choisir, Escape pour revenir (captures ci-dessus).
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

## Recommandation

**A.** Avec plusieurs profils et plusieurs dates, c'est la seule qui garde une ligne par profil, donc une liste
régulière où chaque profil se lit de la même façon ; l'éditeur à gauche réunit jour, heure et heures recommandées au même endroit, à côté des posts déjà
programmés ce jour-là, ce qui est l'intérêt du calendrier. Le coût : un clic de plus pour éditer et une interaction
nouvelle. B est le choix sûr si l'on veut rester au plus près de la prod, au prix de lignes de hauteur inégale dès 2
dates par profil.

## Sources

Mobbin : [Semrush](https://mobbin.com/screens/24408927-c8a8-4e7a-b16b-28750b3d5ee7),
[Front](https://mobbin.com/screens/c5c7b122-ceeb-4ce6-8da9-c305bd1f301d),
[Eventbrite](https://mobbin.com/screens/98453d05-a567-4c42-8a42-53ec825e37f6),
[Circle (ligne)](https://mobbin.com/screens/b360aa69-e3f5-4404-af95-8021ce320f4b),
[7shifts](https://mobbin.com/screens/df5c7aa6-4f7b-4685-aaa5-168e0cb4856f),
[Threads](https://mobbin.com/screens/a213e175-dcb8-4d1b-94dd-475af771a9f0),
[Circle (popover)](https://mobbin.com/screens/aea4d9f4-f3ea-46df-a304-e46b9f80d222),
[Wix](https://mobbin.com/screens/9f6f53a1-e062-4279-9023-6f1ebb76f2e6),
[YouTube](https://mobbin.com/screens/c70ebd68-62cc-4373-b2ff-188cf3e8b49f),
[Buffer](https://mobbin.com/screens/341df246-2a58-4706-9cbd-624534a8916e),
[Reddit](https://mobbin.com/screens/330d46a0-e193-4da0-a6c8-c0b2f244232c),
[Adobe Express](https://mobbin.com/screens/0fec1880-d7ef-4369-a603-fa15b1b1346a),
[Partiful](https://mobbin.com/screens/5cbb87fd-fb6e-425c-a23a-ade7083e4b12),
[Luma](https://mobbin.com/screens/54e81ab5-0970-48c3-8995-a51679c41574),
[Meetup](https://mobbin.com/screens/402ce425-2497-48ca-ac9a-61aae89f2297),
[Navan](https://mobbin.com/screens/c1d59242-12df-4f54-8b3e-d77dc53ca10b).

Prod : `~/code/platform` (origin/master), modale de planification du composer.
