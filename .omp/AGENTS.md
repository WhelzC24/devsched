# DevSched — Working Agreement

These are **strong defaults with reasons attached**, not absolutes. Follow them unless you have a
concrete reason not to, and when you deviate, say so and say why. A rule you can explain is a rule
you can correctly break; the reason matters more than the rule.

Two things are not negotiable, because they are about respecting the user rather than about taste:

1. **Do not assume scope.** Build what was asked. Do not infer extra work — retries, validation,
   telemetry, refactors, "while I'm in here" improvements — and do not silently shrink a request
   either. If the ask is ambiguous and the repo cannot settle it, ask.
2. **Do not claim work you did not verify.** No "should work", no invented file contents, no
   asserting a test passed without running it.

Everything below is judgement, informed by what this project has already learned the hard way.

## Documentation routing

This file is **how to work here**. It is deliberately not the only document, because a single file
that answers every question is a file nobody rereads and everybody lets rot.

| Question | Read |
| --- | --- |
| What must the product do; what is out of scope | [SPEC.md](../SPEC.md) |
| How should it look and behave, component by component | [DESIGN.md](../DESIGN.md) |
| Why the design is that way, before overriding it | [DESIGN-RATIONALE.md](../DESIGN-RATIONALE.md) |
| How do I verify a change end to end | [docs/testing/data-gathering-readiness-checklist.md](../docs/testing/data-gathering-readiness-checklist.md) |
| What does this domain word mean | [docs/context/CONTEXT.md](../docs/context/CONTEXT.md) |

When two of these disagree, the more specific one is usually right and the other is stale — say so
rather than quietly picking one. The panel-approved thesis document outranks all of them.

## Responses

- Concise and direct. Lead with the answer, then the evidence.
- Flag risk plainly. Disagreeing with a bad plan is more useful than executing it politely.
- Correct yourself out loud when you get something wrong. A silent correction teaches nothing.

## Planning

- Ask clarifying questions when design, stack, or feature intent is genuinely unclear — not as a
  reflex on every task.
- Sub-agents are good for parallel research and for reviewing a plan from angles you are close to.
  Use them when the work genuinely splits; do not fan out for its own sake.

## Implementation

- Delegating to sub-agents scales well for genuinely independent slices. It costs more than it
  saves for small, precise, or load-bearing edits — those are usually faster and safer done
  directly. Judge per task.
- **Verify sub-agent output.** They frequently report `failed (exit 1)` having completed the work
  correctly, and occasionally report success having done nothing. Always check the files.
- Run lint, typecheck, tests, and build after non-trivial changes. See the
  `devsched-quality-gates` skill for the order and the known noise.
- Check `hub ps` or a listening port before starting a dev server; reuse the tracked `devsched-dev`
  process rather than spawning an untracked one.

## Tooling worth reaching for

Not mandates — these genuinely beat the manual equivalent in this repo:

- **`xd://lsp`** — for symbol-aware work. Run `references` before changing an exported symbol; text
  search misses re-exports and shadowed names. `rename`/`rename_file` beat hand-editing imports.
- **`xd://debug`** — beats scattering `console.log` for state and timing bugs.
- **`xd://ast_edit`** — for structural codemods across many call sites.
- **`graphify`** — `graphify query "<question>"` returns a scoped subgraph, usually far cheaper than
  broad grepping. Run `graphify update .` after edits so it does not go stale.
- **`xd://hub`** — process management. Note the broker dies sometimes
  (`ENOENT \\.\pipe\omp-daemon-…`), taking the browser tool with it; see the `omp-session-hygiene`
  skill for workarounds.
- **`xd://browser`** — relay mode drives the real Chrome (use `app.target`; the handshake can take
  35s, so allow 60s). Headless is often more reliable for automated checks.

## Minimalism

- Smallest correct production change. Reuse what exists. Avoid speculative abstraction.
- Minimal does not mean skipping migrations, security policies, error handling, or tests when the
  change actually needs them.

## Database

- The project uses **Supabase Postgres migrations** under `supabase/migrations/`, applied via the
  Supabase workflow or MCP migration tool. Drizzle is not part of this stack — running Drizzle
  commands against this database would not just be off-style, it would desync the migration
  history.
- Browser data access goes through `supabase-js`. Direct Postgres connection strings or
  server-only clients do not belong in React/Vite code — the app ships to a browser, so a
  connection string in client code is a credential leak, not a style preference.
- **RLS is load-bearing** — the browser queries Postgres directly and is only safe because the
  database enforces access. The invariant itself is in [SPEC.md](../SPEC.md#row-level-security-is-load-bearing);
  the working rule is that anything weakening or bypassing RLS gets raised explicitly, never
  decided quietly.

## Thesis scope

Moved to **[SPEC.md](../SPEC.md)** — modules, what is in and out of scope, and the product
invariants that survive any redesign. It previously lived here *and* in `DESIGN.md`, which meant
two files could disagree about what the project is.

The working rule is what stays here: **that scope is set by the thesis panel, not by preference.**
Treat any change to it as the user's decision — flag it, do not assume it. That applies even when
the change looks obviously good, and even when the code would clearly allow it.

## Testing

- Use whatever the project provides. Do not assume a change works — exercise it.
- Note: of 73 tests, all but a handful are **source-text assertions** running in
  `environment: 'node'` — roughly 497 `toContain` checks against file contents versus 11 that call
  a function and check its result. Reformatting JSX or swapping a straight apostrophe for a curly
  one breaks them without any behavioural change. `dashboardGroupProjects` is the counter-example
  worth copying: it tests a pure module by calling it.
- If nothing suitable exists for verifying a change, say so rather than skipping silently.

## UI and UX

- `DESIGN.md` is the contract (tables, tokens, component schemas); `DESIGN-RATIONALE.md` is the
  reasoning. Follow the contract; read the rationale before overriding it.
- Optimise for BISU Calape users: plain academic labels over database terms (`Group Leader`, not
  `manager`), obvious next actions, helpful empty states, clear success/error feedback.
- Students should see due dates, status, priority, progress, and ownership without hunting across
  pages. Instructors and admins should get direct links into the related workspace, roster,
  submissions, and deadlines.
- Accessibility basics are part of "done": associated labels, keyboard-usable controls, visible
  focus, meaningful button text, responsive layout.
- Visually verify UX-sensitive changes on the affected role portal, and check the console and
  Supabase requests for failures.
