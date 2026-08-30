---
version: alpha
name: DevSched Registrar
description: >-
  Institutional academic scheduling for BISU Calape. A registrar's counter rather than a
  consumer app: maroon identity taken from the mark, reserved status hues, hairline rules
  instead of shadows.
colors:
  primary: "#7f1d1d"
  primary-light: "#a83b36"
  primary-dark: "#5e1414"
  on-primary: "#ffffff"
  neutral: "#f1f2f4"
  surface: "#ffffff"
  surface-raised: "#e9ebef"
  ink: "#171216"
  on-ink: "#f7f8fa"
  body: "#14161a"
  body-secondary: "#464c57"
  muted: "#5c626f"
  border: "#dfe2e8"
  border-strong: "#c8cdd6"
  emerald: "#1b6b4f"
  amber: "#c67f0a"
  rose: "#d6402f"
  cyan: "#2f5d9e"
  purple: "#5b4a8a"
  gold: "#b0842a"
typography:
  h1:
    fontFamily: Archivo
    fontSize: 1.625rem
    fontWeight: 650
    lineHeight: 1.2
    letterSpacing: -0.015em
  h2:
    fontFamily: Archivo
    fontSize: 1.25rem
    fontWeight: 650
    lineHeight: 1.2
  h3:
    fontFamily: Archivo
    fontSize: 1.0625rem
    fontWeight: 650
    lineHeight: 1.2
  body-md:
    fontFamily: IBM Plex Sans
    fontSize: 0.9375rem
    fontWeight: 400
    lineHeight: 1.5
  body-sm:
    fontFamily: IBM Plex Sans
    fontSize: 0.8125rem
    fontWeight: 400
  label-caps:
    fontFamily: IBM Plex Sans
    fontSize: 0.6875rem
    fontWeight: 600
    letterSpacing: 0.08em
  mono:
    fontFamily: IBM Plex Mono
    fontSize: 0.8125rem
    fontWeight: 500
rounded:
  sm: 4px
  md: 6px
  lg: 10px
  xl: 14px
spacing:
  sm: 8px
  md: 16px
  lg: 24px
components:
  button-primary:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.on-primary}"
    rounded: "{rounded.md}"
    typography: "{typography.body-sm}"
  button-primary-hover:
    backgroundColor: "{colors.primary-dark}"
    textColor: "{colors.on-primary}"
  button-secondary:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.body}"
    rounded: "{rounded.md}"
  navbar:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.on-ink}"
  sidebar:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.on-ink}"
  card:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.body}"
    rounded: "{rounded.lg}"
    padding: 16px
  card-muted:
    backgroundColor: "{colors.neutral}"
    textColor: "{colors.muted}"
    rounded: "{rounded.lg}"
  input:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.body}"
  chip-complete:
    backgroundColor: "{colors.emerald}"
    textColor: "{colors.on-primary}"
    rounded: "{rounded.sm}"
    typography: "{typography.label-caps}"
  chip-due-soon:
    backgroundColor: "{colors.amber}"
    textColor: "{colors.ink}"
    rounded: "{rounded.sm}"
  chip-overdue:
    backgroundColor: "{colors.rose}"
    textColor: "{colors.on-primary}"
    rounded: "{rounded.sm}"
  chip-institutional:
    backgroundColor: "{colors.cyan}"
    textColor: "{colors.on-primary}"
    rounded: "{rounded.sm}"
  chip-role-instructor:
    backgroundColor: "{colors.purple}"
    textColor: "{colors.on-primary}"
    rounded: "{rounded.sm}"
  chip-role-admin:
    backgroundColor: "{colors.gold}"
    textColor: "{colors.ink}"
    rounded: "{rounded.sm}"
  card-bordered:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.body-secondary}"
    rounded: "{rounded.lg}"
  table-header:
    backgroundColor: "{colors.surface-raised}"
    textColor: "{colors.body-secondary}"
    typography: "{typography.label-caps}"
---

## Overview

DevSched is a registrar's counter, not a consumer app. The interface should read as
institutional record-keeping: dense, quiet, and legible before it is attractive.

The identity comes from the DevSched mark itself — maroon on cool bond paper, with near-black
chrome. Earlier versions ran a coral interface against a maroon logo, so the icon on a
student's home screen and the app it opened were visually two different products.

**Front matter is normative.** The values above are the contract. Prose explains how to apply
them. Where the two disagree, the tokens win and the prose is what needs fixing.

**Tokens are declared here in light theme.** Dark theme is a separate value set on the same
token *names* under `[data-bs-theme="dark"]`, listed in the Colors section below. Token names
never change between themes; only their values do. `npm run design:tokens` proves both sets
match `src/index.scss`.

## Colors

Two rules govern the palette, and they are the reason it holds together.

**1. Identity is maroon, and identity only.** Chrome, active navigation, primary actions, and
links. Roles are distinguished *within* the identity family — maroon, plum, ink — never by
borrowing a status hue.

**2. Status hues are reserved.** Each means exactly one thing, everywhere:

| Token | Light | Dark | Means |
| --- | --- | --- | --- |
| `emerald` | `#1b6b4f` | `#3fa87f` | complete |
| `amber` | `#c67f0a` | `#dfa53c` | due soon |
| `rose` | `#d6402f` | `#ef6a5a` | overdue |
| `cyan` | `#2f5d9e` | `#6f9ee0` | institutional notice |

Nothing else may use them. The failure this prevents is real: an earlier palette used amber for
"instructor" in the tab bar and for "due soon" on a task chip, on the same screen.

Dark theme values for the rest of the palette:

| Token | Light | Dark |
| --- | --- | --- |
| `primary` | `#7f1d1d` | `#d9635c` |
| `neutral` (canvas) | `#f1f2f4` | `#0f1013` |
| `surface` | `#ffffff` | `#191b20` |
| `surface-raised` | `#e9ebef` | `#212429` |
| `body` | `#14161a` | `#f7f8fa` |
| `body-secondary` | `#464c57` | `#bfc5cf` |
| `muted` | `#5c626f` | `#98a0ad` |
| `border` | `#dfe2e8` | `#292d34` |
| `border-strong` | `#c8cdd6` | `#383d46` |

`ink` (`#171216`) is deliberately **theme-invariant** — it is the chrome colour in both themes,
which is why the sidebar stays dark in light mode. It is never a text colour; body text is
`body`. Theme-pinned tokens have shipped as bugs four times in this project, so when adding a
token, decide explicitly which kind it is.

## Typography

Archivo for headings, IBM Plex Sans for body and data, IBM Plex Mono for codes and identifiers.
All three are self-hosted, latin subset only, so there is no third-party request at load and
offline rendering is unaffected.

The heading scale is deliberately shallow — `h1` is 1.625rem, `h6` is 0.8125rem. This is a dense
information product; a 3rem hero would be dishonest about what these screens contain.

`label-caps` is the uppercase utility label: 0.6875rem at 0.08em tracking. Sub-`small` sizes come
from `--text-2xs` / `--text-xs` / `--text-sm`, never from arbitrary `font-size` values.

## Layout

Spacing is an 8px base: `sm` 8px, `md` 16px, `lg` 24px. Card padding is 16px.

The shell is a fixed ink sidebar with a top bar on desktop. Below `lg` the sidebar becomes an
offcanvas overlay, content goes single-column, and a bottom nav pins to the viewport. Layouts are
responsive from 390px upward, and drag interactions work by touch as well as pointer.

## Elevation & Depth

**Hairline rules, not shadows.** Depth is expressed by a 1px border in `border`, stepping to
`border-strong` for a stronger edge. Shadow is reserved for genuinely temporary surfaces —
modals, dropdowns, drag overlays — where the element must read as floating above the page.

Borders must remain visible in **both** themes. On light surfaces a border steps darker than its
surface; on dark surfaces it steps lighter. A border token that blends into its own surface is a
bug, not a subtlety: `border` and `surface-raised` were once byte-identical and every hairline in
the app silently vanished.

The background is a static ruled grid echoing the mark. It does not animate.

## Shapes

Tight radii: `sm` 4px for chips and inputs, `md` 6px for buttons, `lg` 10px for cards, `xl` 14px
for modals. Nothing is fully rounded except avatars.

A child element must never carry a radius greater than or equal to its parent's.

**The status edge.** Anything representing dated work carries a 3px leading rule in its deadline
colour, so a list can be triaged by shape before any text is read, and urgency always sits in the
same position. Absence of an edge is information too: the item has no deadline.

It is a thickened left border rather than a pseudo-element. A pseudo-element would need
`overflow: hidden` on the card to respect the corner radius, which would clip any dropdown the
card contains.

Thresholds live in `src/components/statusEdge.ts` and read **only user-supplied inputs** — the
due date the user set and the status they moved the item to. It infers nothing and predicts
nothing, per the prioritisation invariant in [SPEC.md](SPEC.md).

## Components

Component tokens above are the source of truth for colour pairings. Implementation notes that
the tokens cannot express:

- **Buttons** never wrap in `<a>` or `<Link>` — pass `href` and the component renders the router
  link itself.
- **Cards** set no inline `boxShadow` or `--card-elevation`; both kill the hover escalation.
- **Selects** are native `<select>`. No custom listbox, popover, or keyboard-navigation layer.
- **Checkbox and toggle** state is plain React `checked`/`onChange`, never Bootstrap's JS.
- **Pills** never set an explicit `fs-*`; it overrides the `.badge` baseline and inverts the size
  scale.
- **Modals** own only the backdrop, panel, and dismissal machinery. Callers never re-implement
  Escape or backdrop dismissal, and never render a header inside the modal.
- **Table headers** are the single source of column-header typography. A sortable header is a
  real `<button>`, restyled to inherit that treatment rather than Bootstrap's `.btn` defaults.

### Verifying this file

```bash
npm run design:lint     # @google/design.md — schema, token refs, WCAG contrast
npm run design:tokens   # front matter vs the custom properties in src/index.scss, both themes
npm run verify:design-md  # both
```

Both are in `npm run gate`. `@google/design.md` is a pinned devDependency rather than an `npx`
call — the format is `alpha` and says it will change, so resolving it fresh on every run would
let a breaking format change arrive unannounced, and a gate step should not need the network.

`design:tokens` is the one that matters most. The linter validates this document against
*itself*; it has no idea what the stylesheet contains, so a DESIGN.md can be perfectly valid and
still describe a product that no longer exists. `design:tokens` compares the 18 mapped colours
against `src/index.scss` in light and dark and exits non-zero on any drift, in either direction —
a changed value, or a token renamed on one side only.

Roughly half this file is machine-checked: 135 lines of front matter against 124 of prose. The
prose is not verified by anything. Prose rots slowly and visibly; a hex value rots instantly and
invisibly, which is why the pinned half is the one worth automating.

`design:lint` reports **three `orphaned-tokens` warnings, and they are expected**:
`primary-light`, `border`, and `border-strong`. The `components` schema accepts only
`backgroundColor`, `textColor`, `typography`, `rounded`, `padding`, `size`, `height`, and
`width` — there is no `borderColor`, and hairline borders are this system's entire depth model.
`primary-light` is a hover and emphasis value with no component slot of its own. Do not silence
these by deleting the tokens; all three are load-bearing in the stylesheet.

## Do's and Don'ts

**Do** add new colour through an existing token. The repaint reached every screen without editing
page code because ~30 custom properties are read at roughly 870 call sites; token *names* stayed
fixed while values changed.

**Do** decide, when adding a token, whether it is theme-invariant. Say so in this file.

**Do** measure contrast against every surface a token actually lands on. Secondary text once
passed on white and on canvas and failed on the third ground it was used against.

**Don't** hard-code a hex value in a component. The 41 remaining literals are the logo (21 of
them) and are the exception, not a precedent.

**Don't** use a status hue for anything but its reserved meaning, or an identity colour to convey
state.

**Don't** describe features as integrations in UI copy — "Course posts", never "Google Classroom
sync" — and never imply inference: no "suggested", "smart", or "recommended". Both are thesis
requirements, recorded in [SPEC.md](SPEC.md).

**Don't** let a formatter reflow this repository. There is no Prettier config; running one
rewrites whole files against the codebase style.
