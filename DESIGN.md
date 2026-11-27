# DevSched design contract

Approved direction: Forest + Cream, locally owned shadcn/ui components with a
Radix foundation. The redesign specification and implementation plan dated
2026-10-28 describe the complete migration; this file records its shared rules.
The role pages and shared recovery surfaces use these components. Acceptance
evidence and remaining rollout limits live in the final QA report.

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
- Purposeful `base/` APIs adapt domain callers to the shared controls. Preserve route
  links, input events, loading guards, focus fallback, and mounted drafts.
  One global Sonner host remains responsible for toasts.
- Keep the calendar plus four connected task nodes as the brand mark. The
  approved vector is under `docs/superpowers/specs/assets/`; platform exports
  must derive from one canonical source and preserve PWA install identity.

Use the shared `PageHeading` or `PageTitle` for one page-level heading.
The shell owns ordinary route titles; list/workspace routes that need actions
or a data-derived name own their title. Use the shadcn `EmptyState` composition
for confirmed empty or filtered lists, not loading, error, or offline states.
Keep the action and focus destination useful when clearing a filter.

## Cascade isolation

Entry imports are `layers.css` then `ui.css`; the legacy Bootstrap stylesheet
and JavaScript bundle have been removed. Cascade order is `theme, base,
components, utilities`. Tailwind theme and utilities are imported separately
without global Preflight. New roots use `.ds-ui` or `data-ds-ui`; portalled
overlays must also be marked. Scoped base rules preserve native control sizing,
typography and reduced motion. Domain CSS belongs to its feature.

Inspect generated registry CSS before accepting CLI updates. Keep the `tw:`
prefix and one theme authority; `data-bs-theme` is a persisted application
selector and does not require Bootstrap.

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

Bootstrap, Popper, Sass and the old font packages were retired after consumer
audits. Do not regenerate the application, add demo dashboard data to production,
or apply hosted backend changes as part of styling.

Platform graphics derive from `src/assets/devsched-mark.svg`. Run `npm run icons`
to regenerate icons, the favicon and the existing iOS launch sizes. The shared
Python helper reads that geometry; Playwright renders it with bundled Inter.
Use installed Helium, set `CHROME_PATH`, or install Playwright Chromium when no
browser is available. Pillow packages the favicon and validates PNG/alpha/safe
areas. `npm run verify:pwa` includes the invalid-asset regression fixtures before
checking the built files. Install identity (`id` and `start_url`) stays `/`.

Persistent status surfaces reserve their measured height in the app viewport.
Sync conflicts take priority over install/push invitations; the stack scrolls
within the available viewport. Dialog and drawer portals sit above app chrome.
Keep keyboard, bottom navigation and safe-area reachability in route checks.

The contrast audit renders actual shared button normal/hover/focus states in
both themes with all compiled CSS. The design proof checks desktop/mobile
controls, touch targets, layout and selected-state visibility. These checks
supplement authenticated workflow and native installed-PWA checks.
