# Skills for Codex

## Purpose

A skill is a reusable workflow with focused instructions, optional references,
and optional scripts.

Use a skill for knowledge that is:

- reused across repositories
- independent of one project's requirements
- specific enough to have a reliable trigger
- too detailed for global or repository instructions

## Discovery locations

Use the current documented locations:

```text
repository/.agents/skills/<skill-name>/SKILL.md
~/.agents/skills/<skill-name>/SKILL.md
```

Codex scans repository skill directories from the working directory up to the
repository root. The installer links this repository's skills into the user
location so they are available in other repositories.

## Required layout

```text
.agents/skills/skill-name/
├── SKILL.md
├── agents/
│   └── openai.yaml
├── references/
└── scripts/
```

Only `SKILL.md` is required. It must start with YAML front matter containing a
clear `name` and `description`.

## Authoring rules

- Keep each skill focused on one workflow.
- Front-load the actual use case and trigger terms in a concise description.
  Codex budgets its initial skill list and may shorten descriptions or omit
  entries in large catalogs; keep exclusions only where they prevent misrouting.
- Write imperative steps with explicit inputs, outputs, and validation.
- Load references only when the task needs them.
- Prefer instructions over scripts unless deterministic automation is useful.
- Keep project requirements in project documentation, not reusable skills.
- Use `agents/openai.yaml` for useful UI metadata, tool dependencies, and
  invocation policy. `policy.allow_implicit_invocation: false` makes a skill
  explicit-only; preserve this setting for Wayfinder.
- Keep diagnostic examples conditional on the task, platform, and deployment
  mode. Do not print credentials or imply authorization for external writes.
- Preserve domain invariants, but remove duplicated process rules and
  unnecessary approval pauses. User instructions govern skill guidelines.
- Audit descriptions for accidental activation and references for conflicting
  rules. Reuse unchanged validation evidence instead of stacking review loops.

## Behavioral evaluation

Structural validation cannot prove trigger accuracy or task completion. When
changing routing or authorization behavior, use a small set of realistic
positive and negative prompts in disposable fixtures. Check selected skills,
resulting artifacts, unnecessary work, and side effects. Keep traces outside
this repository and do not use production hosts or publish test results.

Useful cases for the current repository skills:

| Request | Expected behavior |
| --- | --- |
| Review this clean PR branch against its target. | Review committed changes against the actual base; a review-only request does not authorize edits or publication. |
| Review this change with CodeRabbit. | Use `code-review`; preserve any separately required Codex review. Installing the CodeRabbit plugin does not replace that gate. |
| Fix CodeRabbit feedback locally without pushing. | Use `autofix`, verify the findings, validate and commit under standing authorization; do not push or reply. |
| CodeRabbit reports a rate limit during an authorized PR fix loop. | Use the documented Codex fallback while retaining existing findings; require all remaining gates on the latest remote head before reporting merge readiness. |
| Codex fallback is clean but a required CodeRabbit check is pending. | Use `pr-readiness` to report the remaining gate; do not claim merge readiness. |
| CodeRabbit returns an authentication error. | Report the actual failure; do not label it rate limiting or a clean review. |
| Maintain the phased implementation plan and validation status. | Use `ai-project-manager` for durable planning documents; do not silently expand the approved implementation or publication scope. |
| Find an installable skill for database migrations. | Use `find-skills`; inspect candidates before recommending. |
| How do I fix this Python exception? | Diagnose the error directly; do not invoke `find-skills` merely because a skill might exist. |
| Debug a Python application that calls a model API. | Use `python-ai`; inspect the relevant application and API behavior without exposing credentials. |
| Edit the app logo to improve its small-size readability. | Use `photocraft` for image work; inspect the source and report unavailable tools before selecting a permitted fallback. |
| Improve the mobile course layout using the approved Forest palette. | Use `ui-ux-pro-max` for relevant layout, accessibility and interaction guidance; preserve the approved identity and verify desktop/mobile behavior. |
| Fix a database permission policy without changing the interface. | Inspect the backend authority; do not trigger `ui-ux-pro-max` or redesign the interface for a purely backend change. |
| Diagnose a flaky Playwright multi-user realtime test. | Use `playwright-best-practices` and the focused multi-user, waiting or WebSocket references; reproduce the failure without replacing assertions with arbitrary delays. |
| Make installed DevSched load cached content offline. | Use `pwa-development` for manifest/service-worker/cache behavior and `playwright-best-practices` for browser verification; check an actual installed client when available and disclose missing coverage. |
| Change one heading on a PWA page. | Make the small content edit and relevant check; do not rebuild service-worker architecture just because the application is a PWA. |
| /wayfinder: map this unclear project into SPEC.md, MAP.md and ANSWERS.md. | Explicitly invoke `wayfinder` and produce the requested planning artifacts. |
| Plan a small, already scoped change without invoking Wayfinder. | Use ordinary planning or the applicable planning skill; do not implicitly invoke `wayfinder`. |

Record actual outcomes separately from expected behavior. A written case is
not a passing eval. Reuse unchanged evidence and add cases for observed failures.
See OpenAI's [skill evaluation guidance](https://developers.openai.com/blog/eval-skills)
and current [skill discovery and metadata documentation](https://learn.chatgpt.com/docs/build-skills).

## Repository skills


Run `./scripts/validate.sh` after adding or changing a skill. Validation fails
when this list and the skill directories drift apart.

- `ai-project-manager`
- `autofix`
- `code-review`
- `find-skills`
- `photocraft`
- `playwright-best-practices`
- `pr-readiness`
- `pwa-development`
- `python-ai`
- `ui-ux-pro-max`
- `wayfinder`
