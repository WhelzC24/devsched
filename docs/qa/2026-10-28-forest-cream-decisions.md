# Forest + Cream implementation decisions

Recorded during the approved implementation, in execution order. These are
decisions and tradeoffs, not additional feature requests.

- Use the official shadcn cn 0.5.0 re-export instead of separate clsx/tailwind-merge packages - CLI 4.23 generates this helper and prefixed override behavior is verified - upstream merger differences would require adapter changes if uncovered.

- Add path aliases to the root tsconfig as well as app config - registry workspace resolution does not follow this project's references - costs duplicate alias maintenance if renamed.

- Add Playwright 1.64.1 as a dev dependency - the existing proof command required it without declaring it - modest lockfile/install growth, no application runtime dependency.

- Split generated button variants into a plain TS module rather than disabling Fast Refresh lint - preserves the repository gate - future registry overwrites need to retain this local ownership change.

- Keep legacy checkbox/switch/native-select change events and refs native while migrating their appearance - existing callers expect real input events, not Radix checked callbacks - temporarily maintains a small native styling layer until callers deliberately adopt new APIs.

- Update calendar tests to query the accessible dialog role rather than native dialog[open] - Radix has a different element contract, and literal selectors made close assertions vacuous - preserves user-visible open/close, deletion and focus assertions while dropping only the native-element implementation detail.

- Render code-native canonical SVG through the already-installed browser/Playwright instead of adding CairoSVG native DLL dependencies - PhotoCraft cannot access this worktree and CairoSVG is absent locally - generation needs an installed Chromium/Helium/CHROME_PATH or Playwright browser. Public output generation is deterministic from one source and self-hosted Inter.

- Run the actual installed-client upgrade/launcher-cache acceptance once at Task 12 rather than during this intermediate icon-only checkpoint - it must test the integrated shell/update/offline behavior - no interim installation-readiness claim or publication is allowed before that evidence.

- dashboard mixed channels included profiles, but local publication intentionally excludes private profiles; a single invalid table rejected the channel and blocked valid task/notification changes. Removed profiles subscriptions, kept authorized profile API reads and focus/local-profile invalidation. Actual all-role live changes then passed with zero channel errors; no backend permissions/publication changed. New focus invalidation test failed then passed.

- add owner-only personal status field as the non-drag alternative required by Task7; do not offer cancelled because the four-column workload has no cancelled-management surface. Patch status only when changed. Project list's privacy/error failures are fixed inside this task's owning component; no new backend authority or queues.

- hide tiny month quick-add below480px to preserve bounded accessible date circles; date opens day agenda with task creation still available. Outside-month dates retain muted ink without35% opacity to preserve contrast. calendarEventModel color constants changed only, no data/date model behavior.

- corrected the shared button anchor underline discovered in the course screenshot at the owning variant, retaining hover underline for link variants. Stable deletion focus is passed from course list to management modal; no backend authority changes.

- generic migration briefly replaced code identifiers during local checks; restored only clean task-owned source from HEAD and restricted transformation to class expressions, then reran typecheck/tests. No user edits were restored or overwritten. Fixed compound vertical buttons to natural height at their owning pages.

- retain existing account-isolation and update lifecycle regressions rather than duplicate their assertions; new failing geometry regression covers the observed redesigned prompt overlap. Existing tests cover account changes, pending/conflict controls, remounts, revision identity and reload activation. Runtime integration acceptance is still required.

- initial student login paused on account status then manual portal entry worked; admission/auth source unchanged from baseline — record separate preexisting routing investigation rather than broaden the approved visual migration — cost is that first-login routing remains an explicitly reported limitation. Final reviewer set aside physical/iOS/exhaustive translated keyboard checks and independent gate reruns; retain actual bounded emulator/browser evidence and disclose gaps.

No minor findings were deferred by the final whole-branch reviewer. Physical
device/iOS, exhaustive translation/zoom/keyboard and previous production icon
cache coverage remain bounded as described in the QA report.
