# Design

Two visual worlds share this prototype. **Main** is the Agorapulse DS as shipped (flags off). **UI 2026** is an
opt-in restyle behind the `ui-2026` flag (dev panel › Interface, or `?flags=ui-2026`), described here.

## UI 2026 — "editorial proof"

The post reads like a manuscript on one white sheet; everything around it recedes in tone. Built from the research
on Linear's 2026 refresh (structure felt, not seen), Vercel Geist (grey roles, radius tied to elevation) and
Typefully (one primary, quiet tools).

- **Kept:** DS base tokens `--ref-*` only (palette, spacing, type scale, Averta Std, radius 4/8).
- **Separation:** tone and space, never a rule. Canvas `grey-05` for header, footer, profiles and preview; the
  editor is the single `white` sheet. Hairlines (`grey-10`) only between sections or list rows.
- **Type:** titles 20 bold, -0.02em; section titles 16 bold; body 14 (post text 16, 1.6); metadata 12 in `grey-80`.
- **Colour:** blue = interactive, orange = the one primary per zone, red/orange/blue only for state icons. No
  coloured bands (issue panel, network cards), no accent bars, no gradients, no glass.
- **Selection:** neutral fill (`grey-10`) + weight; segmented controls are a tinted track with a lifted segment.
- **Buttons:** stroked buttons become ghosts (hover `grey-05`, active `grey-10`); primary radius 8.
- **Fields:** `grey-05` fill with a `grey-60` underline (≥3:1, WCAG 1.4.11), 2px blue underline on focus.
- **Elevation:** anchored panels flat; preview cards, issue panel, day posts 12px radius + card shadow; menus,
  popovers, snackbars and modals the layered float shadow (1/2/4/8/16px, ink-tinted, 4–6% alpha); modals 16px radius.

### Implementation

`src/styles/ui-2026/*` — every rule under `:root[data-ui='2026']` (set by `App` from the flag), out-ranking the
rule it replaces by specificity, never `!important`. DS components that read `--comp-*` are re-mapped in
`_tokens.scss`; button, nav-selector and modal read `--ref-*` or nothing, so they are overridden by class. Inline
styles expose CSS variables with main's value as fallback (`--card-tint`, `--ui26-pane-bg`, `--ui26-pane-edge`).
