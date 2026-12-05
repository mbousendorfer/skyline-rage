# Planification : refonte UX/UI (direction D, livrée)

Les directions A (date commune + exceptions), B (créneaux) et C (tableau) ont été jugées trop compliquées ; elles restent
lisibles dans le commit `02d2f89`. D repart de ce que font les autres outils. Matthieu a choisi de garder les dates par
profil dans la modale : D remplace donc l'ancienne modale dans le composer, et la barre de démo des scénarios est
retirée.

## Ce que font les autres outils

| Outil | Modèle |
|---|---|
| Sprout Social | Une ligne `Date | Heure | Use Optimal Times ▾ | 🗑`, puis « Add more scheduled times ». Les heures optimales sont un menu derrière un lien. |
| Semrush Social | `Date | Time`, puis « + Add time ». |
| Hootsuite | Un popover : date, heure, lien « See recommended times ». |
| Buffer | Un popover : calendrier, « Posting slots » (3 heures), heure, fuseau en clair. |
| Later, X, Threads, Reddit, Podia | Une seule date + heure, rien d'autre. |

Constat : **personne ne montre de matrice profils × dates.** C'est une liste de dates, une ligne par date, et les
heures recommandées sont cachées derrière un lien. Aucun écran vu ne règle des dates différentes par profil. Ça existe pourtant :
Buffer règle l'heure par canal et Emplifi des dates par plateforme, mais dans la personnalisation du post, pas dans le
sélecteur de date (d'après leurs pages d'aide ; celle de Buffer n'a pas pu être lue, erreur 429).

## Direction D : une liste de dates

```
┌ Select date & time ──────────────────────────────────────────────────────────┐
│ Choose when to publish this content on each of the selected profiles          │
│                                                                               │
│ [📅 Dec 6, 2026] [🕒 11:00 AM ▾] [All profiles ▾]  Recommended times ▾    🗑 │
│ [📅 Dec 7, 2026] [🕒 3:00 PM  ▾] [10 profiles  ▾]  Recommended times ▾    🗑 │
│ ⛔ This post cannot be published because its publication date has passed      │
│                                                                               │
│ 📅+ Add another date                                         🗑 Clear all dates│
├───────────────────────────────────────────────────────────────────────────────┤
│                                                           Cancel   [Apply]    │
└───────────────────────────────────────────────────────────────────────────────┘
```

- **Une ligne = une date** : jour, heure, profils, heures recommandées, corbeille. Les erreurs prod s'affichent sous la
  ligne concernée.
- **Profils** : par défaut « All profiles ». Le bouton ouvre le sélecteur multiple du DS (`ap-selection-dropdown`) :
  recherche, la ville du fuseau en badge sur chaque profil, X grisé avec l'infobulle ToS quand il a déjà sa date. Avec
  un seul profil, le bouton laisse place au libellé de fuseau complet (« (GMT+01:00) Paris »). Une ligne décochée
  entièrement affiche « 0 profiles » et ne publie nulle part : elle disparaît à l'Apply.
- **Ajouter une date** va à tous les profils, sauf un X déjà daté. Si le X est le seul profil possible, le bouton est
  désactivé avec l'infobulle ToS.
- **Heures recommandées** : un menu DS (`ap-action-dropdown`), 3 heures par réseau présent sur la ligne, la première
  badgée « Most active hour », les heures passées désactivées avec « This time is in the past ».
- **Profil sans date** : il n'a pas de ligne pour porter l'erreur, donc une seule alerte sous la liste, wording prod
  suivi des noms (« You need to select at least one date for each account: Events Instagram »).
- **Retiré** par rapport à A/B/C : la vue d'ensemble des erreurs, la phrase « Times are each profile's local time », la
  barre d'outils, les grilles de cases, les sections, les accordéons.

## Captures (phase 1, avant les derniers correctifs ; Chrome headless, 1440×900)

| Scénario | Current | D |
|---|---|---|
| 1 profil, 1 date | ![](docs/scheduling/current-one.jpg) | ![](docs/scheduling/d-one.jpg) |
| 4 profils, même date | ![](docs/scheduling/current-four.jpg) | ![](docs/scheduling/d-four.jpg) |
| 14 profils, plusieurs dates | ![](docs/scheduling/current-many.jpg) | ![](docs/scheduling/d-many.jpg) |
| X déjà daté | ![](docs/scheduling/current-x.jpg) | ![](docs/scheduling/d-x.jpg) |
| Date passée + doublon | ![](docs/scheduling/current-errors.jpg) | ![](docs/scheduling/d-errors.jpg) |
| Zéro date | ![](docs/scheduling/current-zero.jpg) | ![](docs/scheduling/d-zero.jpg) |

## Décision

Les dates par profil restent dans cette modale (choix de Matthieu). Les sortir vers la personnalisation du post reste
une option, non construite.

## DS

Tout est en composants DS : `ap-selection-dropdown`, `ap-action-dropdown`, `ap-button`, `ap-infobox`, le select DS pour
l'heure, `ap-neo-date-picker` pour le jour. Seule exception : le déclencheur du jour est un bouton fait main à l'allure
de champ (le DS n'a pas de champ date fermé).

Libellés inventés (le reste est prod) : « All profiles », « n profiles », « Recommended times ». Le badge de fuseau
ne montre que la ville (« Paris ») : avec l'offset, il passe sur deux lignes (« New York » aussi).

Limites constatées : les jours de `ap-neo-date-picker` ne sont pas atteignables au clavier ; `ap-modal` ne se ferme pas
sur Escape (déjà vrai dans l'ancienne modale). Le sélecteur DS n'a pas de raccourci « un seul profil » (celui vu dans le DOM
appartient au panneau de profils du composer) : donner une date à un seul profil sur 14 demande de décocher les 13
autres. C'est le coût principal de garder les dates par profil dans la modale. Au
clavier, le menu des heures recommandées passe aussi par les heures désactivées (Entrée n'y fait rien). Les colonnes ne s'alignent pas d'une ligne à l'autre, le bouton profils
ayant la largeur de son texte.

## Vérifié

Dans le navigateur (localhost:4230), avec les scénarios avant le retrait de la démo, puis depuis le bouton Date & time :
- 14 profils en 3 lignes ; heure recommandée choisie à la souris et au clavier ; « This time is in the past » au survol
  d'une heure passée.
- Sélecteur de profils : ouverture au clavier (Entrée, focus dans la recherche), recherche « insta » puis Espace sur le
  résultat (libellé « 2 profiles »), décocher à la souris (« 3 profiles », alerte prod), ligne réduite à un profil qui
  affiche son nom ; infobulle ToS au survol du X grisé.
- Escape ferme le sélecteur ou le menu des heures sans fermer la modale, et rend le focus au bouton.
- Jour changé qui fait passer la ligne en dernier : le focus suit la ligne (« Dec 8, 2026 », 2ᵉ position).
- Aller-retour : deux dates, la seconde sur Facebook seul, Apply, réouverture identique ; depuis le composer, Add date
  puis Apply affiche « Dec 5, 2026 at 1:00 PM » dans le footer.
- Depuis le composer : un seul profil affiche « (GMT+01:00) Paris » sur la ligne ; X seul et daté, « Add another date »
  désactivé avec l'infobulle ToS ; heure changée au clavier dans le select (1:15 PM) ; corbeille puis Apply à zéro date,
  le footer revient à « Date & time | Publish now » ; Clear all dates vide la liste ; tous les profils décochés sur la
  seule ligne, « 0 profiles », pas d'alerte, Apply actif ; Cancel ne change rien.
- Console : aucune nouvelle erreur (lecture non filtrée). `ng build` propre, `tools/scheduling-rules.check.ts` ok.

## Checklist de parité

- [x] 0 à n dates par profil, triées ; date par défaut à maintenant + 2 h, à l'heure pile.
- [x] Ajouter une date à tous (X daté sauté), à un profil (sélecteur de la ligne), ajouter une autre date.
- [x] X : une seule date, tooltip ToS.
- [x] Modifier le jour (pas de jour passé), l'heure, supprimer une date, Clear all dates, Cancel.
- [x] 3 heures recommandées par réseau, la première « Most active hour », les passées désactivées avec tooltip.
- [x] Libellé de fuseau par profil (mocké, sans conversion) : ville en badge dans le sélecteur, libellé complet avec un
  seul profil.
- [x] Erreurs par date (date passée, doublon), wording prod.
- [x] Blockers d'Apply dans l'ordre prod ; Apply possible avec zéro date ; horloge relue à l'Apply.
- [ ] Escape ferme seulement la couche interne ; focus rendu au déclencheur ; tout au clavier. Escape et focus : oui.
  Tout au clavier : non, les jours de `ap-neo-date-picker` ne sont pas atteignables au clavier (limite DS).

## Sources

- Mobbin : [Sprout Social, brouillon](https://mobbin.com/screens/bb542f9c-1071-4ee5-b124-1858727de5b8), [Sprout Social, optimal times](https://mobbin.com/screens/1e48009b-1b52-4527-be10-f7452f2ee8cc), [Semrush](https://mobbin.com/screens/24408927-c8a8-4e7a-b16b-28750b3d5ee7), [Hootsuite](https://mobbin.com/screens/8ae23d32-73ec-4d96-bdc7-d8df6bf70e68), [Buffer](https://mobbin.com/screens/63299fa6-69cd-429e-9ad8-6295d05f888b), [Later](https://mobbin.com/screens/de954daa-41b7-41db-ad09-e4f629f3d241), [X](https://mobbin.com/screens/1300a253-62d2-48a2-a85e-32ee470a4c7d)
- [Sprout : message scheduler enhancements](https://sproutsocial.com/insights/message-scheduler-enhancements)
- [Emplifi : schedule posts across multiple profiles](https://docs.emplifi.io/platform/latest/home/publish-and-schedule-content-multiple-profiles)
- [Buffer : multiple channels at the same time](https://support.buffer.com/en-us/articles/how-do-i-schedule-posts-for-multiple-social-channels-at-the-same-time-XNPoSegb1W) (non lue : 429)
