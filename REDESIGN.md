# DevSched redesign — "Registrar"

A full visual redesign of the interface. **No functional change**: no route, query,
policy, permission, or module boundary was touched, and every constraint in
[SPEC.md](SPEC.md) still holds. This file records what changed and why, so the
decisions are defensible rather than merely different.

## Why the interface was repainted at all

Three problems drove this, none of them taste.

**1. The mark and the interface disagreed.** The DevSched logo is maroon
(`#7f1d1d`) and slate — in `src/components/DevSchedIcon.tsx` and in the installed
app icon. The interface ran on coral (`#ff5734`) over warm cream. The icon on a
student's home screen and the app it opened were, visually, two different
products. The interface now takes its identity from its own mark.

**2. The loudest colour carried no information.** Coral was simultaneously the
brand, the primary button, the active nav state, and the link colour. In an app
whose stated job is showing *which of thirty obligations matters next*, the most
attention-grabbing colour in the system meant nothing in particular.

**3. Role colour collided with status colour.** `ROLE_ACCENT` used
`bg-warning` for instructor and `bg-success` for admin. So amber meant "due soon"
on a task chip and "you are an instructor" in the tab bar — on the same screen.

## The two rules the palette now follows

1. **Identity is maroon**, and identity only: chrome, active nav, primary
   actions, links. Roles are told apart within the identity family (maroon /
   plum / ink), never by a status hue.
2. **Status hues are reserved.** Emerald means complete, amber means due soon,
   rose means overdue, cyan means institutional notice. Nothing else may use
   them.

## What changed

| Area | Before | After |
| --- | --- | --- |
| Canvas | warm cream `#f7f7f5` | cool bond paper `#f1f2f4` |
| Identity | coral `#ff5734` | maroon `#7f1d1d`, from the mark |
| Chrome | Bootstrap `$dark` charcoal | ink `#171216`, near-black with a maroon cast |
| Radius | 8 / 12 / 20 / 28px | 4 / 6 / 10 / 14px |
| Elevation | three layered warm blurs per tier | hairline rules; shadow only for temporary surfaces |
| Headings | Kodchasan | Archivo 600/700 |
| Body / data | Kodchasan | IBM Plex Sans 400/500/600 |
| Mono | named Source Code Pro, **never installed** | IBM Plex Mono 500, actually shipped |
| Background | three drifting blurred blobs | static ruled grid echoing the mark |
| Status chips | fully rounded pills | square-cornered cells |

### The signature: the status edge

Anything representing dated work carries a 3px leading rule in its deadline
colour, so a list can be triaged by shape before any text is read, and urgency
sits in one consistent position across the app. Absence of an edge is also
information: the task has no deadline.

It is implemented as a thickened left border rather than a positioned
pseudo-element — a pseudo-element would need `overflow: hidden` on the card to
respect the corner radius, which would clip any dropdown or tooltip the card
contains.

The thresholds live in one place, `src/components/statusEdge.ts`, and are
consumed by the dashboard attention list, the task board, and the project board.

**This is deterministic and reads only user-supplied inputs** — the due date the
user set and the status they moved the task to. It infers nothing and predicts
nothing, per the SPEC invariant on prioritisation.

### Why the repaint reached every screen without editing page code

The codebase reads ~30 CSS custom properties across roughly 870 call sites
against only 41 hard-coded hex values (21 of which are the logo). Token *names*
were held steady and their *values* repainted, so the redesign propagates
through `src/index.scss` and `src/styles/_bootstrap-overrides.scss` rather than
through 100 component files. The SPEC's ESLint data-access boundary is untouched
by construction.

The handful of files that had baked the old palette into literals — the academic
calendar's event colours, `Card`'s tinted variants, `Pill`'s foregrounds — were
moved onto tokens so they follow the theme (including dark mode) instead of
holding the light palette's values.

## PWA defects found and fixed

The app was already a working PWA. These were real faults in it:

- **`DevSchedIcon.png` was declared at three sizes but was one file.** The
  manifest listed it as 192×192, 512×512, *and* 2048×2048. `sizes` is a
  declaration browsers act on without verifying, so a launcher asking for a
  192px icon downloaded a 105 KB 2048px PNG.
- **The `any`-purpose icon was fully transparent**, so on a dark Android
  launcher it rendered a maroon mark on near-black.
- **The maskable icon's artwork spanned 42% of its canvas.** The maskable safe
  zone is the centre circle at 80% of the canvas; a square glyph inscribed in it
  spans ~56.6%. Launchers were cropping to a small mark floating in a white
  square. Now 55%.
- **`apple-touch-icon` pointed at the same 2048px file** for a 180×180 slot.
- **Splash screens painted the old warm canvas**, so launch flashed a different
  colour than the app it opened into.
- **Fonts loaded latin, latin-ext, Thai, and Vietnamese** for four weights — 16
  files precached for an English interface. Now latin-only.

- **The offline page loaded the 2048px icon** to draw a 48px mark — on the one
  page that exists for bad connections.

The single 2048px `public/DevSchedIcon.png` is superseded by `public/icons/` and
has been removed; regenerate any size with `npm run icons`.

Precache went from 97 entries / 2800 KiB to 89 / 2416 KiB.

## Accessibility corrections

`npm run verify:contrast` measures computed colours from the compiled stylesheet
in both themes. It caught five failures during this work, including one where a
comment claimed 5.14:1 for a value that measured 3.46:1:

- Secondary text measured 4.43:1 on board columns — it passed on white and on
  canvas, and failed on the third ground it actually lands on. Tokens are now
  measured against **all** their real backgrounds.
- `--color-accent` in dark mode: 3.46:1 → 4.83:1.
- `btn-outline-danger`: Bootstrap derives outline foregrounds from a colour tuned
  for use as a *fill*; `$danger` measured 4.05:1 light and 4.20:1 dark as text.
- `btn-primary` in dark mode: text on it was fine, but the button's own fill
  measured **1.72:1 against the surface behind it** — a readable label on an
  object you could not see (SC 1.4.11).
- The calendar "today" roundel hard-coded `#fff` on an accent that inverts
  between themes: 3.57:1 in dark. Now uses a token that inverts with it.

## Verification

```
npm run gate            # typecheck · lint · tests · build · PWA · contrast
npm run verify:pwa      # manifest sizes checked against real PNG headers
npm run verify:contrast # WCAG 1.4.3 / 1.4.11 across both themes
npm run verify:design   # renders proof sheets to /tmp
npm run icons           # regenerates icons + splash from the mark
```

`scripts/verify-pwa.py` exists because the original defect was invisible to
inspection: reading the manifest showed three plausible sizes. Only comparing
each declaration against the file's actual PNG header revealed they were one
file.

## Notes for a defence

- The redesign changes **presentation only**. Modules, roles, RLS, and the
  browser-to-Postgres architecture are untouched.
- Copy still uses academic language (Group Leader, Course Section) and contains
  no predictive or "smart" wording.
- Fonts are self-hosted, so there is no third-party request at load and offline
  rendering is unaffected.

## Known gaps

- The status edge is wired into the dashboard attention list, task board, and
  project board. Course workspace assignment lists and the priority matrix could
  carry it too and currently do not.
- On the sign-in screen the email submit is `color="secondary"`, so it renders as
  an outline while the active segmented-control tab is filled — the main action
  reads as weaker than a tab. Pre-existing, not introduced here, but more visible
  now that hierarchy is carried by fill.
- `scripts/` needs Python with `cairosvg` and `Pillow`, and Playwright's
  Chromium, for the icon and audit tooling. The app itself needs neither.
