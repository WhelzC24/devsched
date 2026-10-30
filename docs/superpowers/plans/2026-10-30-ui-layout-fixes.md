# Five visual UI defects implementation plan

Approved scope: restore the admin project action, readable staff sidebar summaries,
profile avatar contrast, mobile course statistics and readable long metadata.
Keep Forest + Cream, account permissions and workflows unchanged. No hosted changes.

Execution: native implementation in the existing redesign worktree. Pre-flight:
no shared data interfaces; tasks 1 and 5 share project-card markup and must retain
the same wrapping treatment. Preserve unrelated skill/configuration changes.

- [x] Reproduce all five findings using `scripts/verify-ui-layout.mjs` against
  disposable local Supabase fixtures. Record expected failures before source edits.
- [x] Fix admin action placement in ProjectsOversightTab: shrinkable metadata,
  wrapped course badge and stacked action on small cards.
- [x] Stack admin/instructor sidebar summary cards, avoiding mixed breakpoint
  units and guaranteeing readable labels/totals inside the actual narrow sidebar.
- [x] Inherit intended avatar foreground; retain a readable default for neutral
  avatars. Check both primary and neutral appearances.
- [x] Give course summary statistics a narrow-screen layout with readable labels.
- [x] Wrap course chips in Projects and ProjectWorkspace; wrap Profile identity
  text/email while retaining compact status pills and fixed avatar sizing.
- [x] Browser regression checks at 320, 390, 768, 1024 and 1440 in both themes,
  all roles. Button center hit-test, text containment, labels and avatar contrast
  >=4.5:1. Include keyboard focus, drawer expansion and 200% zoom spot checks.
- [x] Android emulator touch/keyboard verification if no physical device connects;
  Lighthouse MCP desktop/mobile public checks plus authenticated visual inspection.
- [x] Run unit suite, lint, build, PWA/contrast verification. Database source is
  unchanged; reuse prior passing database gate. Run repository-required final
  Codex review on the task-owned change range and address actionable findings.
- [x] Commit task files only, sync committed fixes into original local DevSched
  checkout without touching unrelated changes, remove owned fixtures, stop QA
  server/emulator. No push, PR, merge or deployment is authorized by this task.

Review focus: long unbroken strings; primary versus neutral avatar color; internal
card clipping without document overflow; sidebar sizing when drawer expands; course
counter labels with large values and narrow screens. Cover these in rendered checks.

Rulings: regression tests use the existing browser resolver so installed Helium
works without downloading a separate Playwright browser. CSS geometry is verified
in a browser rather than asserted using jsdom or duplicated class-name tests.

Evidence and completion ledger will be appended after actual checks.

## Completion evidence

- RED: 70 browser assertions passed; expected failures covered all five findings:
  avatar contrast 12, course labels 12, profile email 6, project action 2,
  project badge 12, sidebar summaries 4, workspace badge 6.
- GREEN: 124 assertions at 390/1440; 180 at 320/768/1024; another 72 at 320,
  including neutral avatars and long unbroken metadata. Both themes/all roles.
- Keyboard activation of the admin workspace action passed with the desktop
  drawer expanded and at a 720 CSS-pixel/2x device-scale zoom equivalent.
  This is zoom-equivalent rendering, not an OS browser zoom control test.
- Android 15 emulator/Chrome: profile/avatar/email and course summary inspected;
  native tap on admin Open Workspace opened the expected project; task dialog
  focus/keyboard viewport inspected. Installed-PWA and iOS were not tested.
- Unit suite: 805/805, 132 files. Lint, production build, PWA asset verification
  and contrast verification passed. Database gate reused from unchanged baseline.
- Lighthouse MCP local public intro: desktop/mobile accessibility 100,
  best practices 100, SEO 82. Authenticated geometry verified separately.
- Ruling: course summaries use available-container auto-fit columns, since the
  label failure also reproduced at desktop width; no phone-only override.
- Ruling: fresh Codex review uses the exact task commit, rather than including
  unrelated user-owned skill deletions in an uncommitted whole-worktree review.
- Harness correction: pin the metadata element before replacing its text so the
  original text locator does not time out. No application change was needed.

Manual browser runner: `node scripts/verify-ui-layout.mjs`. It requires a local
disposable fixture JSON (`LAYOUT_FIXTURE`, default `tmp/course-lifecycle-fixture.json`)
with `apiUrl`, `anonKey`, `courseId`, `projectId` and `users` containing email,
password and role. Provision active instructor/student/admin accounts and an
enrolled course group whose course title includes
`Human-Computer Interaction and Collaborative Software Engineering`.
The fixture is private, ignored, must never be committed, and must target
127.0.0.1:55421. The runner reads existing UI state and changes only temporary
browser-rendered text for stress checks; it does not create academic records.
`LAYOUT_WIDTHS` optionally restricts widths; output goes to ignored
`tmp/ui-layout-fixes`. Fixture provisioning and cleanup remain the caller's duty.

Final review: Codex review of task commit 5ccaa4a returned no actionable findings. Its syntax/lint checks passed; browser/device checks were not independently rerun after owned fixtures had been cleaned up. No deferred findings.

Cleanup: owned course/project/accounts removed and emulator origin storage cleared; emulator stopped. Local Supabase left running. Source and verification documentation synced by fast-forward to the original local checkout; unrelated skill edits and public icon preserved.
