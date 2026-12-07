# Design

Two visual worlds share this prototype. **Main** is the Agorapulse DS as shipped (flags off). **UI 2026** is an
opt-in restyle behind the `ui-2026` flag (dev panel › Interface, or `?flags=ui-2026`), described here.

## UI 2026 — "editorial proof"

The post reads like a manuscript on one white sheet; everything around it recedes in tone. Built from the research
on Linear's 2026 refresh (structure felt, not seen), Vercel Geist (grey roles, radius tied to elevation) and
Typefully (one primary, quiet tools).

- **Kept:** DS base tokens `--ref-*` only (palette, spacing, type scale, Averta Std, radius 4/8).
- **Separation:** tone and space, never a rule. Canvas `grey-05` for header, footer, profiles and preview; the
  editor is the single `white` sheet, rounded on all four corners. Hairlines (`grey-20`, the house rule) only between
  sections or list rows.
- **Ink:** text stops at `grey-100` (house rule); `grey-150` only tints shadows and the scrim (`--ui26-tint`).
- **Edges:** content scrolls out under a 16px fade (a mask, not a fill) instead of being cut by a fixed bar; sticky
  day headers are their list's top edge.
- **One measure per column:** tab labels start on their column's title edge (composer 640 centred, activity 510
  centred, the preview's measure shared by Conversation, History and Recommendations).
- **Tabs:** ink label + 2px ink bar under the label only, inactive `grey-80`, hover darkens the label, no tint.
- **Type:** titles 20 bold, -0.02em; section titles 16 bold; body 14 (post text 16, 1.6); metadata 12 in `grey-80`.
- **Colour:** blue = interactive, orange = the one primary per zone, red/orange/blue only for state icons. No
  coloured bands (issue panel, network cards), no accent bars, no gradients, no glass.
- **Selection:** neutral fill (`grey-10`) + weight; segmented controls are a tinted track with a white segment ringed
  by a hairline.
- **Buttons:** stroked buttons and grey stroked icon buttons become ghosts (hover `grey-05`, active `grey-10`); a
  ghost ending a row pulls back by its padding so its label ends on the content edge; primary radius 8.
- **Fields:** white with a `grey-60` hairline (3.26:1 on white, measured; WCAG 1.4.11), `grey-80` on hover, blue on
  focus. The one frame the world keeps, because it carries affordance. Not on `grey-05`, where it drops to 2.99:1.
- **Elevation:** anchored panels flat; preview cards, issue panel, day posts 12px radius + card shadow; menus,
  popovers, the comment composer, snackbars and modals the layered float shadow (1/2/4/8/16px, ink-tinted, 4–6% alpha); modals 16px radius.
  Nothing inside something that floats carries a shadow (house rule: no nested elevation).
- **Modals:** one title style (20 bold) whatever the header template; bodies flush with the title.

### Implementation

`src/styles/ui-2026/*` — every rule under `:root[data-ui='2026']` (set by `App` from the flag), out-ranking the
rule it replaces by specificity, never `!important`. DS components that read `--comp-*` are re-mapped in
`_tokens.scss`; button, nav-selector and modal read `--ref-*` or nothing, so they are overridden by class. Inline
styles expose CSS variables with main's value as fallback (`--card-tint`, `--ui26-pane-bg`, `--ui26-pane-edge`).

## The prompt (as shipped)

*Superseded in three points by the 2026-12-07 polish (see above): hairlines are `grey-20` and text ink `grey-100`
(house rules), and a gradient is allowed as a scroll-fade mask, never as a fill.*

> Restyle the Create post composer and its modals behind a `ui-2026` flag. Flag off renders exactly as main. Flag on is
> a calm, unboxed world at the level of Linear's 2026 refresh, Vercel Geist and Typefully.
>
> Keep the `--ref-*` tokens, behaviour, copy, functions, native affordances and accessibility. Drop column borders,
> cards in cards, ruled header/footer bands, framed accordions, coloured bands and stroked buttons everywhere.
>
> 1. Separate by tone and space, never a rule: canvas `grey-05` around one white editor sheet; no vertical borders.
> 2. Few type sizes, all from `--ref-font-size-*`: titles 20 bold (-0.02em), section titles 16 bold, body 14, post
>    text 16/1.6, metadata 12 in `grey-80` (≥4.5:1). No letter-spaced capitals.
> 3. Sections are a heading on the sheet with a `grey-10` hairline above and 32px between them; no accordion cards,
>    no tinted network bands.
> 4. The post text is a frameless writing surface. Other fields: white + `grey-60` hairline (≥3:1, measured).
> 5. Selection is a neutral fill + weight. Blue only for what you can click; no accent bars.
> 6. One filled primary per zone (orange Publish/Schedule, radius 8); every stroked button becomes a ghost with a
>    tinted hover and a visible `:focus-visible` ring.
> 7. Radius follows elevation: 4 controls, 12 cards and menus, 16 modals.
> 8. Shadows only on what floats (preview cards, issue panel, menus, popovers, comment composer, snackbar, modals):
>    layered, ink-tinted, 4–6% alpha. Anchored panels are flat.
> 9. Modals: no header/footer rules, 32px padding, 20px title, side panes on the canvas without a rule.
> 10. Banned: gradient fills, glass, accent bars, secondary text under 4.5:1, values outside `--ref-*` (except shadow
>     alpha and `calc`/`color-mix` compositions), `!important`.
