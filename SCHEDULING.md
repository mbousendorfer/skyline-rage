# Planification : refonte UX/UI (phase 1, directions)

Brief : repenser l'UX/UI de « Select date & time » sans toucher au feature-set (checklist de parité en bas).
Le contrat ne change pas : la modale reçoit `{ profiles, dates }` et rend `ScheduleDates` (`Record<profileId, epoch ms[]>`, trié).
Aucune direction ne stocke de « mode ». Chaque vue est **dérivée** des dates à l'ouverture et **aplatie** à l'Apply,
ce qui a été vérifié par un aller-retour (Apply puis réouverture).

**Jouer les maquettes** : `npx ng serve --port 4230`, puis la barre « Scheduling demo » en bas à gauche (direction,
scénario, Open). L'URL garde les deux : `?sched=a&scenario=many` ouvre directement la modale. « Current » est la modale
d'aujourd'hui, gardée pour les captures avant / après. « Composer data » utilise les profils et les dates du composer.
Un scénario mocké ne réécrit pas le composer.

## Ce qui est commun aux trois directions

Ces briques n'existent qu'une fois (`compose-panel/scheduling/`), paramétrées :

| Brique | Rôle |
|---|---|
| `scheduling-rules.ts` | Logique pure : créneau par défaut, ajout avec saut du X daté, doublons, blockers dans l'ordre prod, dérivations A et B. Vérifiée par `node --experimental-strip-types tools/scheduling-rules.check.ts`. |
| `app-schedule-profile` | Avatar, nom, libellé de fuseau. |
| `app-schedule-day` | Le jour : un champ qui ouvre `ap-neo-date-picker` (aucun jour passé). |
| `app-schedule-time` | L'heure : **le select DS** (`ng-select[apSelect][apSelectSingle]`) sur des pas de 15 min. Sa recherche accepte n'importe quelle heure (« Use "9:07 pm" »), donc aucune minute n'est perdue par rapport à l'`<input type="time">` natif. |
| `app-schedule-best-times` | Les 3 heures recommandées d'un réseau, la première badgée « Most active hour », les heures passées désactivées avec « This time is in the past ». |
| `app-schedule-date` | Une date : jour, heure, corbeille, et les deux erreurs prod en ligne. |
| `app-schedule-issues` | La vue d'ensemble de ce qui bloque Apply : une ligne par blocker (wording et ordre prod), avec les avatars des profils concernés. Un clic sur un avatar amène à l'erreur. |
| `app-schedule-header` | Titre et sous-titre prod (« Select date & time », « Choose when to publish this content on each of the selected profiles »). |
| `app-schedule-recommended` | « Recommended times » et une ligne `app-schedule-best-times` par réseau présent. |
| `app-schedule-toolbar` | « Times are each profile's local time » et « Clear all dates ». |
| `app-schedule-footer` | Cancel, puis Apply (désactivé, avec le premier blocker en tooltip). Il n'y a plus qu'**un primaire**. |

Réponses communes aux problèmes du brief :
- **Deux primaires** : les « Add date » deviennent secondaires ou ghost, Apply reste le seul primaire orange.
- **Clear all à gauche du footer** : il passe dans la barre d'outils du corps. Le footer est groupé à droite, sans exception.
- **Timepicker natif** : remplacé par le select DS. Ce n'est pas une exception, mais c'est la **première utilisation de
  `ng-select` dans ce repo** (le thème DS le style déjà).
- **Erreurs découvertes ligne par ligne** : la vue d'ensemble en tête de modale s'ajoute aux messages en ligne prod, qui
  restent. interaction-patterns §6 interdit un résumé *à la place* des erreurs sous leur champ, pas en plus : **c'est
  à arbitrer** côté design.
- **Heures recommandées cachées** : elles s'affichent sans lien, sous la date active (une seule date à la fois, pour ne
  pas répéter le bloc).
- **Fuseaux ambigus** : le libellé reste, sans conversion. Chaque direction dit en clair ce que veut dire l'heure : la
  même heure murale dans le fuseau de chaque profil. **Attention, à trancher** : « Times are each profile's local time »
  est une phrase inventée, et elle ne colle qu'à moitié à la prod. La prod convertit chaque date dans le fuseau du
  compte (`dayjs(...).tz(zoneOf(accountUid))`), alors que le proto compare « passé » à l'horloge du navigateur. Soit on
  garde la phrase et la phase 2 aligne le contrôle du passé sur le fuseau de chaque profil, soit on la retire.

## A. Une date commune, des exceptions

Le calque du composer base / customize : on règle une fois pour tous, et un profil ne s'écarte que si on le demande.

```
┌ ⚠ You need to select at least one date for each account          (av) ┐
│ Times are each profile's local time                  🗑 Clear all dates │
├────────────────────────────────────────────────────────────────────────┤
│ Other profiles (11)                               (av)(av)(av)(av) +7  │
│ Paris (9), London (1) and New York (1)                                 │
│  [📅 Dec 6, 2026] [🕒 11:00 AM ▾]                                  🗑   │
│  Recommended times  Facebook  [1:00 PM Most active hour] [9:00] [6:00] │
│                     X / Instagram / LinkedIn …                         │
│  [📅 Dec 7, 2026] [🕒 3:00 PM ▾]                                   🗑   │
│  Agorapulse X publishes on the first date only ⓘ (ToS)                 │
│  + Add another date                                                    │
├────────────────────────────────────────────────────────────────────────┤
│ Customized profiles (3)                                                │
│  (av) Corp LinkedIn · (GMT-05:00) New York        Use the same dates   │
│       [📅 Dec 8] [🕒 9:00 AM ▾] 🗑   + Add another date                 │
│  [Set different dates for a profile ▾]                                 │
└────────────────────────────────────────────────────────────────────────┘
                                                        Cancel  [Apply]
```

- **Objet manipulé** : la règle commune, puis des écarts.
- **Dérivation** : la liste de dates portée par le plus de profils devient la date commune, et les autres profils
  deviennent des exceptions. Un X qui n'a que la première date commune suit la règle (une seule date pour X).
  Ajouter ou supprimer une date commune **épingle** le X qui suivait : il devient une exception et garde sa date.
  Modifier la date commune, elle, déplace aussi le X. Un X qui suit n'affiche son fuseau que dans le tooltip de
  l'avatar (pas en ligne).
- **Geste audacieux** : la date commune est *le* contrôle de la modale. Les profils qui la suivent ne sont plus qu'un
  groupe d'avatars et une ligne de fuseaux comptés, quel que soit leur nombre.
- **Revue contre le brief** : 12 profils à la même date tiennent sur un écran. Le cas courant est le chemin par défaut,
  les exceptions sont l'écart, comme dans le composer. Une seule zone de fuseaux, comptée, remplace 12 libellés.
  Point faible : sans date commune (tout le monde diffère), A redevient une liste de profils.

## B. Créneaux

On ne pense plus « profil → dates » mais « date → profils ».

```
┌ ⚠ … blockers (av)                                                      ┐
│ Dates (3)  Times are each profile's local time       🗑 Clear all dates │
│ ┌ Dec 6, 2026 at 11:00 AM ───────────── 11 of 14 profiles (av)(av)… ▴ ┐ │
│ │ [📅 Dec 6, 2026] [🕒 11:00 AM ▾]                                🗑  │ │
│ │ Recommended times (networks of this slot)                          │ │
│ │ [■] All profiles                                                   │ │
│ │ [✓] (av) Agorapulse Facebook    [✓] (av) Agorapulse X              │ │
│ │     (GMT+01:00) Paris               (GMT+00:00) London             │ │
│ │ [ ] (av) Corp LinkedIn …                                           │ │
│ └────────────────────────────────────────────────────────────────────┘ │
│ ┌ Dec 7, 2026 at 3:00 PM ─────────────── 10 of 14 profiles (av)…   ▾ ┐ │
│ + Add another date                                                     │
└────────────────────────────────────────────────────────────────────────┘
```

- **Objet manipulé** : le créneau (jour + heure) et la liste de qui publie dedans.
- **Dérivation** : un créneau par horodatage distinct. Un profil qui a deux fois la même heure (doublon) tombe dans un
  second créneau à cette heure, pour que le doublon reste visible.
- **Geste audacieux** : la grille de cases « qui publie quand », avec un seul créneau ouvert à la fois. Les autres
  se replient sur leur titre, leur compte et leurs avatars.
- **X** : dans un autre créneau que le sien, sa case est désactivée avec le tooltip ToS. « Add another date » crée un
  créneau pour tous, sans le X déjà daté.
- **Revue contre le brief** : c'est la meilleure lecture d'une campagne à plusieurs dates (on voit d'un coup qui publie
  quand). Le cas courant reste simple : un créneau, tout coché. Points faibles : une case par profil et par créneau
  ouvert, soit 14 cases à parcourir pour un seul écart. « Ajouter une date à un seul profil » devient « créer un créneau
  puis décocher les autres », ce qui est moins direct qu'aujourd'hui.

## C. Tableau et sélection

Le modèle profil d'aujourd'hui, mais dense, groupé par fuseau, et piloté par une sélection.

```
┌ [✓] 14 selected  [📅 Dec 5, 2026] [🕒 12:00 PM ▾] [+ Add date to 13 profiles] ┐
│ Recommended times (networks of the selection)                                │
│ Agorapulse X already has its date and is skipped                             │
├──────────────────────────────────────────────────────────────────────────────┤
│ ⚠ … blockers (av)                                                            │
│ Times are each profile's local time                         🗑 Clear all dates │
├──────────────────────────────────────────────────────────────────────────────┤
│ [✓] (GMT+01:00) Paris  10 profiles                                           │
│ [✓] (av) Agorapulse Facebook    [Dec 6, 11:00 AM ×] [Dec 7, 3:00 PM ×]       │
│ [✓] (av) Agorapulse Instagram   [Dec 6, 11:00 AM ×] [Dec 7, 3:00 PM ×]       │
│ [✓] (GMT+00:00) London  1 profile                                            │
│ [✓] (av) Agorapulse X           [Dec 6, 11:00 AM ×]                          │
└──────────────────────────────────────────────────────────────────────────────┘
```

- **Objet manipulé** : une sélection de profils.
- Tout le monde est sélectionné à l'ouverture, donc ajouter la même date à tous se fait en un clic. Une date se modifie
  en cliquant sa puce, qui s'ouvre en ligne (jour, heure, 3 heures recommandées du réseau). Une date en erreur reste
  ouverte avec son message prod.
- **Geste audacieux** : les en-têtes de fuseau, qui lèvent l'ambiguïté « 11:00 partout » sans conversion, et qui
  servent aussi de sélection par groupe.
- **Revue contre le brief** : c'est la plus dense et la plus outillée pour 12 profils ou plus, avec des écarts fins.
  Points faibles : le bloc d'ajout (date + heures recommandées) occupe le haut de la modale, et le cas « une seule date
  pour tous » demande de comprendre la sélection. Ce modèle parle aux power users plus qu'au cas courant.

## Captures par scénario

Chrome headless, 1440 × 900 (pleine échelle) ; le scénario 14 profils existe aussi en 1440 × 1700 (`*-many-tall.jpg`).
Scénarios mockés dans `scheduling-demo.ts`, relatifs à maintenant.

| Scénario | Current | A. Commune + exceptions | B. Créneaux | C. Tableau |
|---|---|---|---|---|
| 1 profil, 1 date | ![](docs/scheduling/current-one.jpg) | ![](docs/scheduling/a-one.jpg) | ![](docs/scheduling/b-one.jpg) | ![](docs/scheduling/c-one.jpg) |
| 4 profils, même date | ![](docs/scheduling/current-four.jpg) | ![](docs/scheduling/a-four.jpg) | ![](docs/scheduling/b-four.jpg) | ![](docs/scheduling/c-four.jpg) |
| 14 profils, plusieurs dates | ![](docs/scheduling/current-many.jpg) | ![](docs/scheduling/a-many.jpg) | ![](docs/scheduling/b-many.jpg) | ![](docs/scheduling/c-many.jpg) |
| 14 profils (haut) | ![](docs/scheduling/current-many-tall.jpg) | ![](docs/scheduling/a-many-tall.jpg) | ![](docs/scheduling/b-many-tall.jpg) | ![](docs/scheduling/c-many-tall.jpg) |
| X déjà daté | ![](docs/scheduling/current-x.jpg) | ![](docs/scheduling/a-x.jpg) | ![](docs/scheduling/b-x.jpg) | ![](docs/scheduling/c-x.jpg) |
| Date passée et doublon | ![](docs/scheduling/current-errors.jpg) | ![](docs/scheduling/a-errors.jpg) | ![](docs/scheduling/b-errors.jpg) | ![](docs/scheduling/c-errors.jpg) |
| Zéro date | ![](docs/scheduling/current-zero.jpg) | ![](docs/scheduling/a-zero.jpg) | ![](docs/scheduling/b-zero.jpg) | ![](docs/scheduling/c-zero.jpg) |

## Compromis

| | A. Commune + exceptions | B. Créneaux | C. Tableau |
|---|---|---|---|
| Cas courant (même date pour tous) | ★★★ un seul bloc | ★★ un créneau tout coché | ★★ un clic, mais il faut lire la sélection |
| 12 profils ou plus | ★★★ un groupe d'avatars | ★★ une grille par créneau ouvert | ★★★ dense, groupé |
| Plusieurs dates | ★★ listes communes, ou exceptions | ★★★ sa raison d'être | ★★ puces par ligne |
| Un écart sur un profil | ★★ « Set different dates » | ★ créer, puis décocher | ★★★ cliquer la puce |
| Fuseaux | ★★ comptés sous la règle | ★ par profil, dans la grille | ★★★ en-têtes de groupe |
| Proximité du composer | ★★★ base / customize | ★ nouveau modèle mental | ★★ le modèle d'aujourd'hui, densifié |

## Recommandation

**A.** Elle traite le cas courant comme le chemin naturel, reprend un modèle que les utilisateurs connaissent déjà
dans le même composer (base / customize), et reste courte à 14 profils. B est la meilleure pour lire une campagne
multi-dates mais alourdit l'écart sur un profil. C est la plus puissante, mais elle demande de comprendre la sélection
avant de poser une date. Si la phase 2 part sur A, deux emprunts sont possibles sans nouvelle feature : les en-têtes de
fuseau de C dans la section des exceptions, et le titre replié de B (« Dec 6 at 11:00 AM, 11 profiles ») pour les
dates communes.

## Exceptions au DS par direction

| | A | B | C |
|---|---|---|---|
| Heure | aucune : select DS (première utilisation de `ng-select` ici) | idem | idem |
| Jour | `ap-neo-date-picker` dans un overlay qui a l'ombre d'un dropdown. C'est la même élévation que le select, pas une carte posée dans la modale, mais **à valider** comme non imbriquée. | idem | idem (deux champs jour) |
| Vue d'ensemble des erreurs | additive, à arbitrer (§6) | idem | idem |
| Heures recommandées | boutons faits main (bordure grey-20, badge « Most active hour ») : le DS n'a pas de puce d'heure | idem | idem |
| Champs | déclencheur du jour fait main (bouton à l'allure de champ, le DS n'a pas de champ date fermé) | idem | idem, plus les puces de date (voir ligne suivante) |
| Spécifique | aucune | cartes de créneau faites main (bordure grey-20, survol bleu de la carte repliée), pas d'`ap-card` | `ap-tag` clearable dont le texte est un bouton (éditer la date) : le tag n'est pas prévu pour être cliquable |

Toutes les bordures que j'ai écrites sont en `grey-20` (règle maison), plus foncées que le grey-10 de certains
composants DS voisins. C'est voulu.

Limites du DS constatées (vraies aussi dans la modale actuelle) :
- Les jours de `ap-neo-date-picker` sont des `div` sans `tabindex` : le choix du jour **n'est pas faisable au clavier**.
  Escape ferme bien le seul picker et rend le focus au champ.
- `ap-modal` ne se ferme pas sur Escape (comportement existant, pas introduit ici).

Écarts connus du proto, à corriger en phase 2 (ils touchent la checklist de parité) :
- Après un re-tri (jour changé qui passe avant une autre date), le focus revient à la date qui occupe la même position,
  pas à celle qu'on vient de modifier.
- Dans C, le tooltip ToS du X n'apparaît que quand la sélection se réduit au X déjà daté ; sinon la barre dit seulement
  « Agorapulse X already has its date and is skipped ».

## Libellés inventés (à valider)

Tout le reste reprend le wording prod. Ces chaînes n'existent pas en prod : « Times are each profile's local time »,
« All profiles » / « Other profiles », « Customized profiles », « Use the same dates », « Set different dates for a
profile », « {X} publishes on the first date only », « No date yet », « Dates (n) », « n of N profiles », « n
selected », « Add date to N profiles », « {X} already has its date and is skipped », « No date », « Done », « Type a
time, like 9:07 PM », « Use ».

## Hors périmètre (options, non construites)

- Vraie conversion de fuseaux (afficher 11:00 Paris = 05:00 New York).
- Calendrier des posts déjà planifiés à côté des dates (prod : « View your already scheduled posts by selecting a date above »).
- « Use recommended times » pour tous les profils (la prod a la clé `use-recommended-for-all-sentence`).
- « Apply to all » : appliquer une heure à toutes les dates d'un groupe de posts (clé prod `apply-to-all`).
- Conteneur intégré au composer (panneau latéral) : non retenu en phase 1, faute de panneau DS, et il changerait le
  bouton Date & time du footer.

## Checklist de parité (à cocher en phase 2)

- [ ] 0 à n dates par profil, triées ; date par défaut à maintenant + 2 h, à l'heure pile.
- [ ] Ajouter une date à tous (X daté sauté), à un profil, ajouter une autre date.
- [ ] X : une seule date, tooltip ToS.
- [ ] Modifier le jour (pas de jour passé), l'heure, supprimer une date, Clear all dates, Cancel.
- [ ] 3 heures recommandées par réseau, la première « Most active hour », les passées désactivées avec tooltip.
- [ ] Libellé de fuseau par profil (mocké, sans conversion).
- [ ] Erreurs par date (date passée, doublon), wording prod.
- [ ] Blockers d'Apply dans l'ordre prod ; Apply possible avec zéro date ; horloge relue à l'Apply.
- [ ] Escape ferme seulement la couche interne ; focus rendu au déclencheur ; tout au clavier.

Vérifié en phase 1 dans le navigateur (localhost:4230) :
- A : sur « 4 profils », « Add another date » garde le X au 6 déc. comme exception ; aller-retour Apply puis réouverture
  sur les données du composer ; sur « X déjà daté », « Add another date » du X désactivé et Add date lève le blocker.
- B : sur « X déjà daté », le nouveau créneau exclut et verrouille le X ; aller-retour ; Clear all puis Apply à zéro
  date, le footer revient à « Date & time | Publish now ».
- C : sur « X déjà daté », « Add date to 3 profiles » saute le X ; aller-retour ; Apply à zéro date.
- Jour : jours passés désactivés, Escape ferme le seul picker et rend le focus. Heure : « 4:22 pm » + Entrée et
  « 9:07 pm » + Use s'appliquent ; Escape ferme la liste sans fermer la modale, focus rendu au champ.
- Console sans nouvelle erreur sur A (errors, four avec ajout de date et select d'heure, many), B et C ; `ng build` propre (avertissements CommonJS préexistants) ; règles vérifiées par le
  script d'assertions. Les captures viennent de Chrome headless (1440×900), pas du navigateur intégré.
