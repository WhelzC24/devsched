# DevSched design contract

Approved direction: Forest + Cream, locally owned shadcn/ui components with a
Radix foundation. The redesign specification and implementation plan dated
2026-10-28 describe the complete migration; this file records its shared rules.
Do not interpret a foundation component as evidence that every page has migrated.

## Theme and typography

| Semantic role | Light | Dark |
| --- | --- | --- |
| Canvas | `#FAF9F5` | `#111B15` |
| Card / popover | `#FFFFFF` | `#19251D` |
| Primary / on primary | `#166534` / `#FFFFFF` | `#86EFAC` / `#0E2617` |
| Text | `#192A20` | `#EDF4EA` |
| Muted text | `#637064` | `#A9B7A9` |
| Decorative border | `#E4E7DD` | `#304034` |
| Selection | `#EDF4E9` | `#253C2B` |
| Link / focus | `#2563EB` | `#93C5FD` |
| Input boundary | `#819083` | `#728777` |

All semantic pairs, including destructive/success/warning/info, are defined in
`src/styles/forest-theme.css`. Use pairs rather than combining unrelated status
foregrounds and surfaces. Text requires 4.5:1 contrast; essential input boundaries
and focus indicators require 3:1. Decorative card separators are not controls.

New UI uses self-hosted Inter, normally 14 px with 1.5 line height. Preserve
readable metadata and text zoom. Cards have a 14 px radius and standard controls
an 8 px radius. Standard desktop buttons are 40 px tall; coarse-pointer targets
are at least 44 px. Icon-only actions need an accessible label and a visible
focus indicator. Do not rely on color or hover alone to communicate a state.

## Component ownership and migration

- Components under `src/components/ui/` are source owned by this application.
  Their registry configuration is `components.json` (Radix Nova, Tailwind v4).
- New components use the `tw:` utility prefix. Preserve native props, refs,
  accessible names and disabled semantics. Action buttons default to `button`;
  form submission requires an explicit `submit` type.
- `src/lib/utils.ts` re-exports the official shadcn `cn` utility. The regression
  test verifies prefixed utility overrides; avoid introducing another merger.
- `initDarkMode()` and root `data-bs-theme` remain the sole persisted theme
  authority. Portals inherit that root theme; do not add a second theme store.
- Existing `base/` APIs may temporarily adapt to new controls. Preserve route
  links, input events, loading guards, focus fallback, and mounted drafts.
  One global Sonner host remains responsible for toasts.
- Keep the calendar plus four connected task nodes as the brand mark. The
  approved vector is under `docs/superpowers/specs/assets/`; platform exports
  must derive from one canonical source and preserve PWA install identity.

## Cascade isolation

Entry imports are `layers.css`, `legacy.scss`, then `ui.css`. Cascade order is
`legacy, theme, base, components, utilities`. Complete legacy SCSS lives in the
legacy layer. Tailwind theme and utilities are imported separately with no
global Preflight while legacy pages remain.

New roots use `.ds-ui` or `data-ds-ui`; portalled overlays must also be marked.
Base sizing, border resets, typography and reduced-motion rules are scoped to
these boundaries. Do not globally reset old pages or rename their `--color-*`
tokens before their consumers migrate. Prefixes alone do not isolate cascade
precedence. Inspect generated registry CSS before accepting CLI changes.

## Responsive interaction

Desktop uses a stable global hover/focus drawer and in-flow page navigation.
Mobile uses a controlled drawer and reachable role-appropriate bottom navigation.
Respect safe areas, keyboard access, reduced motion, long content and touch.
Avoid page-wide overflow at 320-1440 px, overlapping prompts and route-click
drawer flicker. Retain URLs, selected workspace sections and post-create reveal.

Domain authority, realtime ownership and offline conflict behavior are unchanged.
Show actual pending/error/cached data; never invent a count or a synced state.

## Verification and maintenance

Run `npm run build`, `npm test`, `npm run lint`, `npm run verify:contrast` and
`npm run verify:design` as applicable. The proof sheet renders actual shared
React controls with all built CSS in application order; it is supplementary to
real route testing. Screenshots are written to ignored `tmp/design-proof/`.
Use Lighthouse MCP, Playwright responsive checks and available Mobile MCP devices
for affected workflows. Record roles, viewport/theme, source revision and missing
coverage in `docs/qa/2026-10-28-redesign-inventory.md`.

Remove legacy dependencies only after zero active consumers and passing workflow
checks. Do not regenerate the application, add demo dashboard data to production,
or apply hosted backend changes as part of styling.

Platform graphics derive from `src/assets/devsched-mark.svg`. Run `npm run icons`
to regenerate icons, the favicon and the existing iOS launch sizes. The shared
Python helper reads that geometry; Playwright renders it with bundled Inter.
Use installed Helium, set `CHROME_PATH`, or install Playwright Chromium when no
browser is available. Pillow packages the favicon and validates PNG/alpha/safe
areas. `npm run verify:pwa` includes the invalid-asset regression fixtures before
checking the built files. Install identity (`id` and `start_url`) stays `/`.
