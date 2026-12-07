# Product

> Facts below are inferred from the repo and the user's brief (2026-12-07); Matthieu delegated the interview. Inferred items are marked *(inferred)*.

## Platform
web

## Stack
Angular 21 standalone components, signals, `@agorapulse/ui-components` + `@agorapulse/ui-theme` (public npm DS packages), SCSS. Dev flags (Shift+D, `?flags=a,b`) gate prototype variants.

## Users
Social media managers and agency teams who schedule posts across Facebook, Instagram, LinkedIn, X and more for several brands *(inferred)*. They work long sessions at a desktop, often juggling many profiles.

## Product Purpose
A prototype of Agorapulse's post composer: pick profiles, write one base post, customize per network, attach media, set options and dates, check a live preview with issues, then publish, schedule or save a draft.

## Positioning
Agorapulse publishing, the composer being the most used screen of the module *(inferred)*.

## Operating Context
Full-screen modal composer: header (title, labels, close), three columns (profiles, editor, preview with activity tabs), footer actions. Secondary modals: scheduling, expanded editor, media editor, media library, tag/collab, confirm.

## Capabilities and Constraints
- Flags off must render exactly like main.
- Behaviour, copy and validation logic mirror prod; the proto diverges only where a flag says so.
- No private DS packages (no `ap-split-button`).

## Brand Commitments
Agorapulse base tokens (`--ref-*`: palette, spacing, type scale, Averta Std, radius). Orange primary = the main action.

## Evidence on Hand
Seeded demo profiles, post text and media in `compose-state.ts`. No real customer data.

## Product Principles
- The post is the subject; chrome recedes.
- One clear primary action per zone.
- Errors name the problem and the fix.

## Accessibility & Inclusion
WCAG 2.2 AA: text ≥4.5:1, control boundaries ≥3:1, visible keyboard focus, reduced motion respected.
