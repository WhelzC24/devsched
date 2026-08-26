# DevSched Design Rationale

Companion to [DESIGN.md](DESIGN.md). `DESIGN.md` is the contract — tokens, class strings, prop signatures, states, and short normative statements. This file holds the reasoning behind those rules: the CSS specificity traps, the failure modes each rule was written against, and the history that explains why a value is what it is.

Headings mirror `DESIGN.md`'s sections. Every section here links back to the contract it explains.

## Migration status

Contract: [DESIGN.md#devsched-design-system](DESIGN.md#devsched-design-system)

The move off Tailwind CSS v4 + react-aria-components + a vendored Untitled UI component library onto plain Bootstrap 5 was a deliberate, author-requested simplification: the BSCS thesis curriculum never covered Tailwind or react-aria, and every technology used in the implementation must be defensible in the thesis defense.

## Visual Identity

Contract: [DESIGN.md#visual-identity](DESIGN.md#visual-identity)

The Learnify adaptation exists to make a warm, playful, high-energy system for an approachable academic scheduling product rather than a formal institutional portal. That is the whole reason the off-white canvas, near-black sidebar, and coral/purple/yellow trio replaced the previous maroon-and-gold CampusKit identity, and why heavily rounded cards, pills, and avatar clusters replaced CampusKit's crisp bordered panels.

### Component sourcing

Contract: [DESIGN.md#component-sourcing](DESIGN.md#component-sourcing)

The hand-coded wrapper layer (`src/components/{base,application}`) exists so call sites get a typed, consistent API — variant/size props, label/hint wiring, generated ids — instead of hand-assembling raw Bootstrap class strings everywhere. It is not a swappable design-system package, just this app's own component layer. It is kept honest by deletion: a wrapper, sub-component, or prop that reaches zero call sites is removed rather than left as speculative surface area.

There is no visual-library "reskinning" step anymore, because Bootstrap's own theme variables are overridden directly instead.

Purple and gold get small hand-written utility classes (`.text-gold`/`.bg-gold`/`.text-purple`/`.bg-purple`) rather than a full auto-generated `.btn-gold`/`.text-bg-gold` family because they have no slot in Bootstrap's 8 default theme colors, and the app only ever needs the text/background pair.

## Token Index

Contract: [DESIGN.md#token-index](DESIGN.md#token-index)

**Why `--color-ink` is not a text colour.** It is an always-dark *surface* token, identical in both themes because it is already the darkest tone. Using it for type inverts in dark mode: near-black text on a dark card. Body text is `--color-deep-50` (which does flip).

**Why the focus ring is its own token.** `--color-accent-dark` is pinned identically across both themes, and at 2.97:1 on the dark card surface and 2.69:1 on dark surface-warm it fell below WCAG 2.2 SC 1.4.11's 3:1 floor for non-text contrast — the same theme-pinned-token failure as `--color-ink` and `--color-border-cream`. Splitting `--color-focus-ring` out lets dark mode lighten the ring without disturbing `accent-dark`'s use as a text colour.

**Why sub-`small` sizes are tokens.** Bootstrap ships no micro-size utility, so without `--text-2xs`/`--text-xs`/`--text-sm` every component invents its own rem value, which is the main reason small labels drift between screens.

**Why tracking is tokenised.** Large rounded display type optically over-spaces at size, so `--tracking-display` pulls it in; uppercase micro-labels optically crowd, so `--tracking-label` opens them up.

**Why `--font-display` and `--font-body` resolve to the same stack.** The brand uses one face for display and body. `--font-display` was previously referenced by 18 headings across 5 pages but never defined, so every one silently inherited the body stack. Declaring both tiers separately keeps the intent legible and gives a single lever if a display face is ever introduced.

**Why `$border-radius-xxl` equals `$border-radius-xl`.** The app never needed a 5th tier; keeping them equal stops `.rounded-5` from becoming an accidental new size.

## Typography

Contract: [DESIGN.md#typography](DESIGN.md#typography)

Typography is compact and functional — this is a dense productivity app, not an editorial page, so the scale is deliberately tight and every step is a real, distinguishable size.

Kodchasan runs optically small and slightly wide, so the stock Bootstrap scale reads both too large at the top end and too loose in body copy for a dense academic dashboard. Headings therefore get tighter leading (`1.25`; Bootstrap's `1.2` is too tight for a rounded face at small sizes, while `1.25` holds descenders) so a heading reads as one block, and the h1–h3 tiers are pulled down so a page title never dwarfs its content. `$line-height-base: 1.55` is marginally looser than the stock `1.5` — measurably better for long labels, and it keeps body copy readable at small sizes. `$small-font-size: 0.8125rem` is one deliberate step below body rather than Bootstrap's `0.875em`.

Kodchasan is self-hosted rather than loaded from the Google Fonts CDN because a live external font request breaks the app-shell-first / offline-first PWA guarantee.

The three stacks are exposed as `--font-display`/`--font-body`/`--font-mono` so components can reference them without repeating the stack.

## Layout

Contract: [DESIGN.md#layout](DESIGN.md#layout)

**Why the sidebar has no collapsed state.** The old hover-to-expand rail — 48px collapsed → 208px on hover, with a 250ms leave-grace-period and a "bookmark"-style left accent tab for the active route — was deleted entirely in the Bootstrap rebuild. The stated rationale was that a fixed always-expanded sidebar is simpler to build and defend than a hover-driven animated rail, "per the ground-up Bootstrap rebuild."

Because no collapsed state exists to animate, there is no width transition, no clipped-label leak-guard, and no per-row layout-thrash concern to manage — the entire animation-performance mechanic documented for the old hover-rail no longer applies.

**Why the bell and profile menu render exactly once.** Putting them solely in the full-width top navbar eliminates the old duplicate-rendering concern entirely, rather than gating a second mobile-only instance with responsive classes.

**Why the bottom nav has no notifications tab.** The navbar's notification bell is a permanent, always-visible fixture at every breakpoint, so a duplicate `/notifications` destination in the dock would be redundant.

## Foundations

### Focus ring

Contract: [DESIGN.md#focus-ring](DESIGN.md#focus-ring)

**Why the ring has its own token.** It originally reused `--color-accent-dark`, which is pinned to `#c23417` in *both* themes. Measured against WCAG 2.2 SC 1.4.11 (non-text contrast, 3:1) that passed on every light surface but failed on the dark card (`2.97:1`) and dark surface-warm (`2.69:1`). Splitting `--color-focus-ring` out lets dark mode lighten the ring to `#ff7a5c` without disturbing `--color-accent-dark`, which is still wanted as a *text* colour where a dark red is correct.

This is the third instance of one failure mode: **a token pinned to a single value across both themes, used somewhere that must adapt.** The other two were `--color-ink` (`#151313` in both, used as calendar text — invisible on dark) and `--color-border-cream` (byte-identical to `--color-surface-warm` in dark, so every hairline vanished). When adding a token, decide explicitly whether it is theme-invariant; if it is used against a surface that flips, it is not.

**Why `outline-offset` matters as much as the colour.** The ring is painted outside the border box, so its contrast is judged against the surface *behind* the control, not the control's own fill. Without the offset, focusing a coral `.btn-primary` would put a dark-red ring directly on coral at `1.76:1`. With it, the ring lands on the card or canvas and the measured table applies uniformly — which is why there is no per-variant focus special-casing anywhere in the codebase.

### Grid track sizing

**Why calendar grids use `minmax(0, 1fr)` and never bare `1fr`.** A bare `1fr` is shorthand for `minmax(auto, 1fr)`, and that `auto` floor resolves to the track's *max-content* width. A single long event title therefore stretches its own column. Measured on a 390px viewport, the month grid computed `55px / 170px / 142px / 55px / 55px / 55px / 55px` — a 588px scrollWidth inside a 356px box, pushing Thu–Sat off-screen. The header row, whose content is three-letter day labels, was unaffected and stayed evenly divided, so the two rows visibly disagreed. `minmax(0, 1fr)` lets tracks shrink below their content.

### Spacing utilities and row gutters

**Why a padded element must never be a direct `.row` child.** `$enable-important-utilities` defaults to `true` and is not overridden, so `p-4` compiles to `padding: 1.5rem !important`. Bootstrap implements row gutters as padding on the *column*, so a `<Card>` (which always emits `p-4`) placed directly in a `.row` overrides the gutter and collapses the horizontal gap to zero. The fix is always a `<div className="col">` wrapper, never removing the padding utility.

### Elevation

Contract: [DESIGN.md#elevation](DESIGN.md#elevation)

**Why `.card-surface` uses a CSS-variable fallback instead of an inline shadow.** The `var(--card-elevation, …)` fallback is load-bearing. It supplies the resting elevation *without* any inline declaration, which is precisely what lets the `:hover` rule escalate by swapping the variable. Setting either the shadow **or** the variable inline would lose to the hover rule and silently kill the lift — an inline custom property beats a class-rule custom property by the same specificity mechanism as the property itself. Every shadow value therefore lives in CSS; components only opt in with a class.

**Why `--edge-highlight` weakens in dark mode.** On a light surface a crisp 1px inset top highlight reads as a machined edge catching light — considered rather than flat. A bright white inset line on a dark surface reads as a *seam* instead, so the same cue is kept at a fraction of the strength.

**Why shadows are warm-tinted and layered.** Every tier is built on `rgba(21, 19, 19, …)` — the app's ink — never pure black. On a warm off-white canvas (`#f7f7f5`) a neutral-black shadow reads cold and slightly muddy because it desaturates the warm surface it falls on, which makes the whole surface look cheap; tinting toward the ink keeps the palette coherent. Each tier is also layered — a tight contact shadow for the edge plus a wider, much softer ambient shadow for depth — because multiple low-opacity layers read as real depth where a single large blur reads as a smudge.

**Why the hover lift is gated on `(hover: hover) and (pointer: fine)`.** Touchscreens have no real hover state, so without the gate a tap leaves the card visually "stuck" lifted. The press half (`scale(0.99)`) stays unconditional because touch presses should still feel responsive.

**Why instructor chrome uses `.text-gold`/`.bg-gold` rather than `ROLE_ACCENT`.** The two are visually close but not literally the same colour token: Bootstrap's `$warning` was tuned to the app's Amber semantic colour, not its Gold brand colour.

### Borders

Contract: [DESIGN.md#borders](DESIGN.md#borders)

Dark mode previously set `--color-border-cream` to `#2a2724` — byte-identical to `--color-surface-warm` and only ~8/255 away from `--color-surface` (`#221f1a`) — so every hairline silently vanished and nested cards dissolved into their parent. Because a nested panel and its parent card legitimately share the same background token, that hairline is the *only* thing separating them; it has to carry real contrast. That is why the rule is directional: borders step darker than the surface on light, and must step *lighter* on dark.

### Radius usage

Contract: [DESIGN.md#radius-usage](DESIGN.md#radius-usage)

**Why concentricity.** A 20px chip inside a 20px card makes the corner read as a mistake — the inner curve fights the outer one. `.rounded-pill` is the one exception because it is scale-free and reads correctly at any nesting depth.

**Why radius drift matters across roles.** The instructor surface previously used `.rounded-1` for elements the student and admin surfaces rendered as `.rounded-3`, so the same component role looked like a different product depending on who logged in.

## Shared Components

Contract: [DESIGN.md#shared-components](DESIGN.md#shared-components)

### Card

Contract: [DESIGN.md#card](DESIGN.md#card)

`Card` sets background and border with inline style because none of these have a matching Bootstrap class: the `deep-N`, surface, and border tokens are CSS custom properties only, and the coral/purple/gold tints are fixed rgba mixes. Elevation is the deliberate exception — see [Elevation](#elevation) for why it cannot be inline.

A card only becomes a real keyboard/focus target when it is both marked `interactive` and actually wired to a click handler. Otherwise it stays a plain, non-focusable container, which is the common case: `interactive` alone is just the hover-lift affordance, and promoting every tinted panel to `role="button"` would fill the tab order with non-actions.

### Button

Contract: [DESIGN.md#button](DESIGN.md#button)

The `color`/`size` prop names deliberately mirror the pre-migration Untitled-UI naming so call sites did not need renaming during the rebuild, even though every value now maps straight onto a Bootstrap class. `size` keeps five tiers for the same reason; Bootstrap only ships `sm`/default/`lg`, so `xs` collapses onto `btn-sm` and `xl` onto `btn-lg`.

While loading, the label and icons go `.invisible` rather than being removed so the button keeps its footprint instead of collapsing around the spinner.

### Select

Contract: [DESIGN.md#select](DESIGN.md#select)

`SelectItem`'s `icon`/`supportingText` props are accepted only for compatibility with the pre-migration API — nothing is renderable inside a native `<option>`, so they are referenced and discarded rather than spread onto the DOM node.

### Checkbox and Toggle

Contract: [DESIGN.md#checkbox](DESIGN.md#checkbox)

Expand/collapse and on/off state is tracked with plain `useState` rather than Bootstrap's own JS plugins because that is simpler to reason about for a handful of independent rows than coordinating `data-bs-*` attributes across a React tree.

There is deliberately no `RadioButton` wrapper: the app has no radio-group UI, so an unused wrapper was removed rather than maintained speculatively.

### Pill

Contract: [DESIGN.md#pill](DESIGN.md#pill)

Both size tiers stay on Bootstrap's `.badge` font-size (`.75em`) and differ only in horizontal breathing room. An explicit `fs-*` here overrides the badge baseline and inverts the scale — the old `md: … fs-6` made the default pill *larger* than a stock badge.

`neutral` falls back to `text-bg-light`, and Bootstrap generates `.text-bg-light` from `$theme-colors` while shipping no dark variant (`_variables-dark.scss` has no `$light-dark`). Without the app's own `[data-bs-theme="dark"] .text-bg-light` override, the default `Pill color="neutral"` and every `Pill dot` would render as a near-white chip on a dark card.

The `dot` variant keeps the pill body neutral so a colored dot can still communicate the category/status without a second saturated block of colour in a dense row.

### Modal

Contract: [DESIGN.md#modal](DESIGN.md#modal)

`Modal` replaced 6 previously-duplicated hand-rolled backdrop+panel implementations (`AcademicCalendar.tsx` ×2, `Projects.tsx`, `Tasks.tsx`, `AnnouncementsTab.tsx`, and `DashboardTab.tsx`'s reschedule dialog). It owns only the backdrop/panel/dismissal machinery so callers keep control of their own header and body markup.

Mount/unmount and opacity are separate phases so the entrance and exit transitions each get a start frame: opening needs the panel in the tree at `scale(0.96)` *before* the frame that flips it to `scale(1)`. That is why the panel stays mounted for the close-animation duration after `isOpen` flips false.

Backdrop dismissal requires that *both* halves of the pointer gesture belong to the backdrop. `event.target` alone is satisfied by a text-selection drag that begins inside the panel and releases outside it, since the click then fires on their common ancestor — the backdrop — which would discard a half-filled form.

`role="dialog"`/`aria-modal` are a promise that focus lives inside the dialog, so focus moves in on open and is handed back to the trigger on close; otherwise keyboard and AT users are left behind on the now inert-looking page underneath. There is deliberately no focus trap: Escape and the caller's own close button already give keyboard users a way out, and a partial trap is worse than none. The panel is only ever focused programmatically, so a focus ring around the whole dialog would be noise — matching Bootstrap's own `.modal { outline: 0 }`.

Modals are the one exception to trigger-anchored transform origin because a centered dialog has no meaningful trigger position to scale from.

### Table

Contract: [DESIGN.md#table](DESIGN.md#table)

**Why `Table.Head` owns column-header typography.** Letting each page define its own header treatment is exactly what let the instructor and admin tables drift apart previously.

**Why the `thead th .btn { font: inherit; … }` rule exists.** Bootstrap's `.btn` hard-sets `text-transform: none` and its own font-size, so a sortable header rendered as a real `<button>` fights the header treatment. Without the rule, sortable columns rendered title-case at 13px directly beside plain SMALL-CAPS columns at 11px *in the same table head*. With it, sort buttons style only their own concern: the active/inactive colour shift.

Sort state lives on the consuming page rather than in a shared `SortDescriptor` API because the component only renders the markup it is handed.

### ProfilePictureField

Contract: [DESIGN.md#profilepicturefield](DESIGN.md#profilepicturefield)

**Why Google's picture is copied into our bucket instead of hotlinked.** Google hands us a `lh3.googleusercontent.com` URL in `raw_user_meta_data`, and pointing an `<img>` straight at it is the cheaper implementation. It was rejected for three reasons. The picture would break if the Google account changed or was deleted, leaving a dead avatar we cannot repair. Every page view containing an avatar would emit a request to Google, which is a privacy leak the user never agreed to. And the image would not be same-origin, so the service worker could not treat it like any other cached asset — avatars would silently vanish offline, in a PWA whose offline behaviour is a thesis requirement. Copying once at sign-in costs one fetch and one upload, and afterwards there is a single rendering path: every avatar, uploaded or imported, is a public URL in the `avatars` bucket.

**Why the size hint is rewritten.** Google's stored URL ends in `=s96-c`, a 96px image. The profile page renders at `2xl`, so the stored copy is upscaled and soft. `importProviderAvatar` rewrites the suffix to `=s256-c` — same picture, requested at a size that survives a retina profile header (measured: 5.8 KB at s96 versus 29 KB at s256).

**Why the import is fire-and-forget and never throws.** It runs inside the `SIGNED_IN` handler. Awaiting it would hold sign-in behind two network round-trips for something purely cosmetic, and letting it throw would turn a slow CDN into a failed login. It returns `null` on any failure; the user simply keeps their initials and can upload a picture themselves.

**Why it only imports when the profile has no avatar.** Re-importing on every sign-in would silently overwrite a picture the user deliberately uploaded — or restore one they deliberately removed. The absence of an avatar is the signal that the provider's copy is still welcome. A side effect worth noting: users who signed up before this feature existed get their Google picture on their next sign-in automatically, so no backfill migration was needed.

**Why uploads use a timestamped filename rather than a fixed path.** A stable path such as `<uid>/avatar.jpg` would keep serving the previous image from the CDN and the browser cache until those expired, so a user who changed their picture would keep seeing the old one. A fresh name sidesteps cache invalidation entirely; the previous object is deleted on upload so the folder never accumulates.

**Why the bucket is public.** Avatars are shown to other people by design — course rosters, project boards, comment authors. Signed URLs would mean minting and refreshing a URL per avatar per render, which defeats HTTP caching and breaks the offline story, in exchange for protecting something that is not secret. Writes remain owner-only through RLS on `storage.objects`, which is the half that matters.

## Navigation

Contract: [DESIGN.md#navigation](DESIGN.md#navigation)

`Dropdown` is a hand-built compound component rather than Bootstrap's own JS dropdown plugin because managing open state, outside-pointerdown, and Escape with plain `useState`/`useEffect` is simpler to reason about than coordinating `data-bs-*` attributes across a multi-piece React tree (per the component's own doc comment). React Aria's `MenuTrigger`/`Popover`/`Menu` were removed entirely in the rebuild.

Active nav rows use a solid `bg-primary` fill matching Bootstrap's own `.nav-link.active` convention rather than the old soft-tint "bookmark" edge-tab treatment.

Inactive sidebar rows carry `text-white-50`, which Bootstrap emits with `!important`, so Bootstrap's own `.nav-link:hover` colour rule is dead and inactive rows had literally no hover feedback. A translucent white wash plus a full-opacity label is the affordance, and both need `!important` to beat `.text-white-50`.

Desktop and mobile nav rows are rendered from one shared `navSections()` closure so the two can never drift.

## Motion & Ambient Background

Contract: [DESIGN.md#motion--ambient-background](DESIGN.md#motion--ambient-background)

**Why the ambient background is pure CSS.** Three blurred gradient blobs on independent keyframe loops are cheap as CSS animation and need no JS frame budget; mounting them once at the app root (outside `<Routes>`) keeps them from restarting on every navigation.

**Why there are no route transitions.** Pages swap immediately with no animated resize, matching the reference (Supabase's dashboard) this app's nav chrome was originally benchmarked against. `framer-motion` remains in use for in-page tab switches because it is a JS animation library orthogonal to the CSS-framework swap, so `TabTransition.tsx` was untouched by the Bootstrap migration.

**Why the global `.btn` transition must re-declare its colour legs.** `transition` is a shorthand, and the app's rule sits *after* the Bootstrap import at equal specificity, so a bare `transition: transform …` silently replaces Bootstrap's own `$btn-transition` and makes every button in the app hard-snap its hover colour. Declaring `color`, `background-color`, `border-color`, and `box-shadow` at `0.15s ease-in-out` alongside the transform leg restores it. Under `prefers-reduced-motion` the colour easing is kept — it aids comprehension — and only the press scale is dropped.

**Why interaction states are global, not per component.** One rule is felt everywhere and cannot drift. The warm cream `.btn-link` hover fill painted behind white-on-ink chrome controls made the hamburger, bell, and profile chip invisible on hover, which is why `.navbar`/`.offcanvas` `.btn-link` get an `rgba(255,255,255,.12)` wash instead. The `:not(.p-0)` scope keeps the `link-color`/`link-gray`/`link-destructive` variants chromeless as intended.

**Why hover-revealed affordances need a second route.** `.calendar-add-btn` was referenced by `AcademicCalendar.tsx` but defined nowhere, so it rendered permanently in all 35–42 month cells and filled the grid with noise. Hiding it until hover fixes the clutter but would make it permanently invisible to touch and keyboard users, so it is unconditionally visible under `@media (hover: none)` and on `:focus-visible`.

**Why `Tooltip` delays.** A ~350ms show-delay stops rapid cursor pass-throughs across a row of icon buttons from strobing. `Dropdown` derives `transform-origin` from its `placement` so the popover scales from its trigger rather than from centre.

## PWA & Offline Support

Contract: [DESIGN.md#pwa--offline-support](DESIGN.md#pwa--offline-support)

This infrastructure layer is CSS-framework-independent and was not materially affected by the Bootstrap rebuild; surfaces that render UI (banners, toasts) were re-skinned onto the `Card`/`Button` wrappers but keep the same behavior.

`onRegisteredSW` polls hourly so long-lived tabs still learn about new deploys instead of sitting on a stale bundle until a hard reload.

The install and push banners are never mounted on `/auth*` or `/offline` because both are unauthenticated/no-chrome routes where a PWA-install or push-opt-in prompt would be premature, and on `/auth` the stack could otherwise cover the sign-in form's own controls at short viewport heights.

`beforeinstallprompt` is intercepted and replayed from the in-brand Install button so the OS mini-infobar never appears unprompted. iOS Safari never fires that event, hence the UA sniff and the static "Tap Share, then Add to Home Screen" instruction.

`navigateFallbackDenylist: [/^\/api/]` exists so Supabase calls are never swallowed by the SPA-shell fallback.

`woff,woff2` are in `globPatterns` so text stays in-brand even on the first offline load rather than swapping to a fallback system font.

## Push Notifications

Contract: [DESIGN.md#push-notifications](DESIGN.md#push-notifications)

This is a Supabase / Edge Function / Postgres feature area and is unaffected by the frontend CSS-framework migration.

`notification_settings` is its own owner-only-RLS table rather than columns on `profiles` because `profiles`' SELECT policy is readable by every signed-in user, which would leak each user's notification preferences to the whole institution.

Due-date reminders are deterministic (a time window, not a prediction) so a thesis defense can state exactly when a notification fires.

`public/push-sw.js` is spliced in via Workbox's `importScripts` rather than switching to the `injectManifest` strategy, which would require hand-reimplementing `navigateFallback`, `runtimeCaching`, and `globPatterns` and risk regressing already-working offline behavior.

## Route Designs

Contract: [DESIGN.md#route-designs](DESIGN.md#route-designs)

`/auth`'s desktop hero uses no photograph — the ambient blobs are the sole background motion, which keeps the surface cheap and on-brand at every viewport.

`/resources` has no task-linking area and no curated tools/documentation library because both are out of scope for the current data model.

`/profile`'s Danger Zone keeps its own rose-tinted panel (`border-danger-subtle bg-danger-subtle`) rather than a `Card` variant because no destructive tint exists in the shared variant set.

`/courses/:courseId` and `/projects/:projectId` are native modules, not external API integrations — a thesis-scope constraint, restated in the Course Workspace footer card so the distinction is visible in the product itself.

The instructor dashboard has no separate `assignments` or `projects` tab: both query values render one `CourseScopedWorkNotice` explaining that coursework and group projects live inside each course's native Workspace.

The desktop sidebar carries no persistent role badge next to the logo (unlike the pre-Bootstrap rail); role identity surfaces via the navbar's `ProfileMenu` and, on mobile, the offcanvas header badge and footer profile button.
