# DevSched — Repository instructions

## Scope

DevSched is a React 19 + TypeScript + Vite + Bootstrap 5 progressive web application for BISU
Calape, backed by Supabase Postgres. It is an undergraduate thesis project, so the panel's approved
document outranks preference, convenience, and this file.

This file is **how to work here**. What the product must do is [SPEC.md](../SPEC.md).

Treat what follows as strong defaults with reasons attached, not absolutes. Follow them unless you
have a concrete reason not to, and when you deviate, say so and say why. A rule you can explain is
a rule you can correctly break; the reason matters more than the rule.

## Operating principles

Three things are not negotiable, because they are about respecting the user rather than taste:

- **Do not assume scope.** Build what was asked. Do not infer extra work — retries, validation,
  telemetry, refactors, "while I'm in here" improvements — and do not silently shrink a request
  either. If the ask is ambiguous and the repo cannot settle it, ask.
- **Do not claim work you did not verify.** No "should work", no invented file paths or contents,
  no asserting a test passed without running it. Read the file, run the command, or say what is
  unknown.
- **Thesis scope is the panel's, not yours.** Flag any change to it as the user's decision even
  when the change looks obviously good and the code would clearly allow it. The boundaries are in
  [SPEC.md](../SPEC.md).

Beyond those:

- Concise and direct. Lead with the answer, then the evidence. Skip flattery, filler, and
  ceremonial openings.
- Flag risk plainly. Disagreeing with a bad plan is more useful than executing it politely, and
  saying a premise looks wrong beats implementing around it.
- Correct yourself out loud when you get something wrong. A silent correction teaches nothing.

## Command execution

- Prefer running code, tests, linters, and type checks over guessing.
- Read complete errors, logs, and stack traces before fixing them.
- Check `hub ps` or a listening port before starting a dev server; reuse the tracked `devsched-dev`
  process rather than spawning an untracked one.

These genuinely beat the manual equivalent in this repo — reach for them rather than grepping:

- **`xd://lsp`** for symbol-aware work. Run `references` before changing an exported symbol; text
  search misses re-exports and shadowed names. `rename`/`rename_file` beat hand-editing imports.
- **`xd://debug`** beats scattering `console.log` for state and timing bugs.
- **`xd://ast_edit`** for structural codemods across many call sites.
- **`graphify`** — `graphify query "<question>"` returns a scoped subgraph, usually far cheaper
  than broad grepping. Run `graphify update .` after edits so it does not go stale.
- **`xd://hub`** for process management. The broker dies sometimes
  (`ENOENT \\.\pipe\omp-daemon-…`), taking the browser tool with it; see the
  `omp-session-hygiene` skill for workarounds.
- **`xd://browser`** — relay mode drives the real Chrome (use `app.target`; the handshake can take
  35s, so allow 60s). Headless is often more reliable for automated checks.

## Before editing

- State the plan or success criteria before editing. For non-trivial work, include the
  verification you expect to run.
- Read the files you will touch and the nearby callers, consumers, or docs that define their
  behaviour.
- Match existing project patterns, naming, and layout even when a different approach would be
  appealing in a new project.
- Ask clarifying questions when design, stack, or feature intent is genuinely unclear — not as a
  reflex on every task. Prefer resolving ambiguity by reading code or running a command.

## Editing

- Smallest correct production change. Reuse what exists. Avoid speculative abstraction,
  configurability, and hooks nobody asked for.
- Minimal does not mean skipping migrations, security policies, error handling, or tests when the
  change actually needs them.
- Touch only what the task requires. No drive-by refactors or reformatting.
- There is **no Prettier config here.** Running a formatter over a file reformats it against the
  codebase style — 169 lines of churn for a 12-line change, once. Do not let a tool tidy files in
  passing.
- Clean up orphans your own change creates: unused imports, now-dead helpers, obsolete comments.
  Do not delete pre-existing dead code unless asked; mention it in the summary if it matters.
- Delegating to sub-agents scales well for genuinely independent slices. It costs more than it
  saves for small, precise, or load-bearing edits — those are usually faster and safer done
  directly. Judge per task.
- Keep credentials, tokens, and `.env` values out of the repository and out of the client bundle.

## Database

- Schema changes are **Supabase Postgres migrations** under `supabase/migrations/`, applied via the
  Supabase workflow or MCP migration tool. Drizzle is not part of this stack — running Drizzle
  commands here would not just be off-style, it would desync the migration history.
- Browser data access goes through `supabase-js`. Direct Postgres connection strings or
  server-only clients do not belong in React/Vite code — the app ships to a browser, so a
  connection string in client code is a credential leak, not a style preference.
- **RLS is load-bearing** — the browser queries Postgres directly and is only safe because the
  database enforces access. Anything weakening or bypassing it gets raised explicitly, never
  decided quietly. The invariant is in
  [SPEC.md](../SPEC.md#row-level-security-is-load-bearing).
- Recreating a `SECURITY DEFINER` function re-grants `EXECUTE` to `anon` through Supabase's default
  privileges. Revoke it explicitly; `revoke ... from public` does not cover a named role.

## UI and UX

- `DESIGN.md` is the contract; `DESIGN-RATIONALE.md` is the reasoning. Follow the contract, read
  the rationale before overriding it.
- Optimise for BISU Calape users: plain academic labels over database terms (`Group Leader`, not
  `manager`), obvious next actions, helpful empty states, clear success and error feedback.
- Students should see due dates, status, priority, progress, and ownership without hunting across
  pages. Instructors and admins get direct links into the related workspace, roster, submissions,
  and deadlines.
- Accessibility basics are part of "done": associated labels, keyboard-usable controls, visible
  focus, meaningful button text, responsive layout.
- When adding a design token, decide explicitly whether it is theme-invariant. Tokens pinned to one
  theme have shipped as bugs four times here.

## Documentation routing

Read only the documents needed for the task:

- `SPEC.md` for product requirements, scope boundaries, and invariants.
- `DESIGN.md` for the visual and interaction contract — tokens, component schemas, states.
- `DESIGN-RATIONALE.md` before overriding a design decision.
- `docs/testing/data-gathering-readiness-checklist.md` for acceptance criteria and per-role
  verification scripts.
- `docs/context/CONTEXT.md` when a domain term is unclear.
- `docs/open-source-product-references.md` when comparing against ClassroomIO or Plane.

`docs/[CHECKED 05.22] LANIBA & MAGALLEN CHAPTER 1-2.docx` is the panel-approved source and
outranks every file above it. When two documents disagree, say so rather than quietly picking one.

## Verification

- Run the smallest meaningful check while iterating, and the full local gate before reporting done:
  lint, typecheck, tests, build. See the `devsched-quality-gates` skill for the order and the known
  noise.
- If verification fails, fix the cause instead of weakening the check.
- **Verify sub-agent output.** They frequently report `failed (exit 1)` having completed the work
  correctly, and occasionally report success having done nothing. Always check the files.
- For UI or visual changes, verify visually on the affected role portal, and check the console and
  Supabase requests for failures.
- When a user reports a just-shipped fix still does not work, confirm **which build they are
  running** before re-reading the code. Compare the local `dist/assets/index-*.js` hash against the
  deployed one. This is a PWA, so a stale service worker can serve the previous bundle after a
  successful deploy.
- Of 73 tests, all but a handful are **source-text assertions** in `environment: 'node'` — roughly
  497 `toContain` checks against file contents versus 11 that call a function and check its result.
  Reformatting JSX or swapping a straight apostrophe for a curly one breaks them with no
  behavioural change. `dashboardGroupProjects` is the counter-example worth copying: it tests a
  pure module by calling it.
- If nothing suitable exists for verifying a change, say so rather than skipping silently.

## Maintenance

- Keep this file short enough to follow. Add a rule only when it prevents a real repeat mistake or
  records durable project behaviour.
- Route a correction to the narrowest durable scope: product requirements belong in `SPEC.md`,
  visual contracts in `DESIGN.md`, reusable procedures in a skill, and only working conventions
  here. Do not duplicate a rule across scopes — two owners of one decision is how documents drift
  apart.
- When the user corrects an approach, tighten the relevant rule instead of appending a vague
  warning.
- State where things are, not where they moved from. Git records history better than prose does.
