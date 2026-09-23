# System map

- DevSched is a React/Vite TypeScript single-page app. `src/main.tsx` mounts the router; `src/App.tsx` owns lazy routes, protected routes, and route error boundaries.
- `src/pages/` contains route-level screens. `src/features/` owns domain modules: tasks, projects, courses, auth, dashboard, app shell, and academic calendar. Keep domain UI and behavior with its feature; keep shared primitives in `src/components/`.
- `src/hooks/` contains shared session, task, notification, realtime-refresh, drag, push, and online-state hooks. `src/lib/supabase.ts` is the browser Supabase client; browser code uses that client and RPC helpers, never a direct Postgres client.
- `supabase/migrations/` is the database schema and authorization source; role and data access rules are enforced with Supabase Auth and RLS.
- `DESIGN.md` and `src/index.scss` define the visual contract. Agent configuration lives in `AGENTS.md`, `.codex/`, and `.serena/`, separate from application runtime.
- Read `mem:domain/task-authority` for role and task-scope rules; read `mem:workflow/verification-and-deployment` for validation and deployment.