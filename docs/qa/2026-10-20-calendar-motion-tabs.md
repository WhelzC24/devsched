# Calendar motion selector verification

## Scope

Adapt the segmented sliding-indicator pattern from
[beUI Tabs](https://beui.dev/components/motion/tabs) for Calendar Day, Week and
Month. Reuse Framer Motion and native radios; no new dependencies. The animated
appearance is opt-in. Existing outline filters and authentication controls retain
their behavior.

The shared AcademicCalendar supplies the student calendar and the instructor and
admin calendar tabs. Selected date, view query parameters and browser history
remain owned by the existing calendar logic. Pointer selection slides the
highlight; keyboard and reduced-motion selection use an immediate transition.
Home and End select and focus the first and last enabled option.

## Automated evidence

- Before implementation: four new acceptance tests failed because the named
  calendar radio group did not exist; 28 existing tests passed.
- After implementation: all 32 selector/calendar tests passed.
- Complete `npm run gate`: exit 0, 73 files and 424 tests passed, plus TypeScript,
  ESLint, six database suites, production build, design lint/tokens, PWA and
  contrast verification.
- New selected/inactive contrast probes pass in both themes. Text ratios:
  light 18.11:1 / 11.12:1; dark 16.21:1 / 11.86:1.

## Playwright MCP evidence

Target: local production preview, `http://127.0.0.1:4177`.

- Signed in with each existing student, instructor and admin demo account.
  Visited the calendar in each role's own portal.
- Switched Day, Week and Month. The selected view and date persisted in the URL.
- Verified native ArrowLeft navigation and Home/End selection and retained focus.
- Checked desktop widths 1440, 1024 and 768, and phone widths 390 and 320.
  Document width matched viewport width. At 320 px, instructor/admin create
  buttons wrap below the selector without intersecting it.
- Selector labels provide 44 px minimum height. Inspected desktop/light and
  mobile/dark screenshots for all three roles.
- Reduced-motion context: selection used one aligned indicator with no transform.
  Pointer context: sampled transformed indicator frames followed by a settled
  indicator with no transform.
- No application records were created or edited. Demo sign-ins retain their
  normal login audit records.

## Lighthouse MCP evidence and limitations

Requested the calendar URL above in desktop and mobile modes with throttling.
Lighthouse's separate unauthenticated browser redirected to `/auth`; these scores
describe sign-in, not the authenticated calendar.

| Mode | Performance | Accessibility | Best practices | SEO |
| --- | ---: | ---: | ---: | ---: |
| Desktop | 63 | 100 | 100 | 82 |
| Mobile | 83 | 100 | 100 | 82 |

The audited sign-in page had LCP of approximately 3.8 seconds and negligible layout
shift. The MCP returns summary scores and metrics, not individual failed audit
items. Authenticated calendar Lighthouse coverage remains unavailable through
this server's URL-only audit API. Manual authenticated Playwright checks above
provide calendar interaction and visual evidence; they do not replace a full
accessibility audit.

## Follow-up: mobile date geometry

User screenshots exposed a pre-existing mobile rule setting every date button to
100% width and a rounded rectangle. In a Week row's intrinsically sized flex group,
button widths varied with weekday text (approximately 66 to 96 px at 720 px).
The same button background stretched the Today highlight in Month view.

- Separate the circular date-number highlight from the existing button tap area.
- Give mobile Week date buttons a fixed 40 px width so weekday labels align.
- Retain the 40 px mobile button height and existing calendar keyboard behavior.
- Keep selector labels above the moving indicator so it cannot cover adjacent text.
- Playwright measurements at 320, 390, 720, 768, 991, 992 and 1440 px passed for
  both Month and Week: circular Today marker, no page overflow, and identical
  weekday-label starting positions below the desktop breakpoint.
- Marker dimensions are 24 x 24 px, shrinking to 23 x 23 px in the narrowest
  Month cells at 320 px. Mobile tap-area heights remain 40 px.
- The 32 selector/calendar tests, ESLint and production build passed.
- The final full `npm run gate` passed again: 424 tests, six database suites,
  TypeScript, ESLint, build, design, PWA and contrast checks.
- Taps outside the small date-number circle still selected the Week date and
  opened the Month date's Day view. Light/dark screenshots were inspected.
- Follow-up independent Codex review found no actionable defects. Its automated
  checks passed; the primary session supplied the rendered visual evidence.
- Follow-up Lighthouse MCP requested the local Week calendar URL in mobile mode;
  it redirected to `/auth`: performance 83, accessibility 100, best practices 100,
  SEO 82. Authenticated calendar audit coverage remains unavailable as described
  above.

## Publication

The initial `codex review --uncommitted` reported no actionable regressions; its
additional 37 targeted tests, build, ESLint and contrast checks passed. Its browser
profile was occupied, so calendar visual evidence is supplied by the primary
session's completed role checks above.

Local implementation only. No push, pull request, deployment or production
verification is included in this task.
