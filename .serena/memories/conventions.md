# Conventions

- `DESIGN.md` front matter is the normative design-token contract; tokens in `src/index.scss` must match it in both themes.
- DevSched is a dense institutional interface: maroon is identity; semantic status colors keep their defined meanings; use hairline borders for persistent surfaces and reserve shadows for temporary floating UI.
- Preserve the responsive shell behavior: fixed desktop sidebar becomes offcanvas navigation below `lg`; layouts support 390px and wider.
- Keep role and task-scope boundaries explicit in labels, filtering, navigation, and database authorization. Do not merge personal work, course assignments, and project work into one ambiguous authority model.
- Browser-side data access goes through `src/lib/supabase.ts` and repository helpers; do not add a direct Postgres client to React/Vite code.
- Read `mem:domain/task-authority` before altering task, project, workspace, announcement, comment, activity, or notification behavior.
- Use Serena for essential IDE-style semantic code retrieval, editing, refactoring, and debugging: work at the symbol level and use reference relationships whenever those tools fit the task.