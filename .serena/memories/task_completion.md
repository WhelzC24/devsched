# Task completion

- Run the smallest relevant check while iterating. For UI changes, capture rendered visual evidence in the affected roles and responsive states.
- For configuration, skills, installers, or repository layout changes, run `bash scripts/validate.sh`.
- For application behavior changes, run the affected tests; run `npm test` and `npm run test:db` when task or database authority behavior changes.
- For non-trivial completed work, run `npm run gate`, then `codex review --uncommitted`. Verify every review finding against the current diff and fix actionable defects before reporting completion.
- Read `mem:workflow/verification-and-deployment` for deployment-specific verification.