# Task 1: Install Dependencies & Configure Drizzle

## Status: DONE_WITH_CONCERNS

## What Was Implemented

1. **Installed Drizzle packages:**
   - `drizzle-orm` (v0.45.2) — runtime ORM for type-safe queries
   - `postgres` (v3.4.9) — PostgreSQL client driver
   - `drizzle-kit` (v0.31.10) — dev CLI for migrations, introspection, studio

2. **Created `drizzle.config.ts`** at project root with:
   - Schema path: `./src/lib/db/schema.ts`
   - Output dir: `./supabase/drizzle`
   - Dialect: `postgresql`
   - Credentials from `VITE_SUPABASE_DB_URL` env var

3. **Verified installation:** `npx drizzle-kit --help` — output shows all available commands (generate, migrate, introspect, push, studio, etc.) with no errors.

## Files Changed

- `package.json` — added drizzle-orm, postgres (deps), drizzle-kit (devDeps)
- `package-lock.json` — updated lockfile
- `drizzle.config.ts` — **new file**, Drizzle Kit configuration

## Commit

- `f1be10d` — `chore: add drizzle-orm and drizzle-kit dependencies`

## Concern

**The `.env` file does NOT contain `VITE_SUPABASE_DB_URL`.** The drizzle config references this variable for the PostgreSQL connection string. Without it, `drizzle-kit introspect`, `drizzle-kit generate`, and runtime queries will fail. The Supabase DB URL should be in the format:
```
VITE_SUPABASE_DB_URL=postgresql://postgres.[PROJECT_REF]:[PASSWORD]@aws-0-[REGION].pooler.supabase.com:6543/postgres
```

This must be provided before any Drizzle operations that connect to the database can work. The user should obtain this from the Supabase dashboard → Settings → Database → Connection string → URI.
