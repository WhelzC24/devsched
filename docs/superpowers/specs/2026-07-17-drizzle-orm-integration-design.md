# Drizzle ORM Integration Design

**Date:** 2026-07-17
**Author:** DevSched Team
**Status:** Draft

## Summary

Integrate Drizzle ORM alongside Supabase to gain type-safe queries and a schema-first development pattern, while preserving Supabase's auth, realtime, and storage capabilities.

## Motivation

- Type-safe database queries with autocompletion
- Expressive query builder (joins, aggregations, subqueries)
- Schema-first development with `drizzle-kit` for migrations
- Explore Drizzle as a thesis learning objective

## Approach: Hybrid (Drizzle + Supabase Client)

- **Drizzle** for typed DB queries (new `repositories/` layer)
- **Supabase client** kept for auth, realtime, storage (existing `supabase.ts`)
- Incremental migration starting with Tasks service

## Architecture

```
src/
├── lib/
│   ├── supabase.ts          # KEEP — auth, realtime, storage
│   ├── drizzle.ts           # NEW — Drizzle client (PostgreSQL connection)
│   ├── db/
│   │   ├── schema.ts        # NEW — Drizzle schema (introspected, then manually owned)
│   │   └── index.ts         # NEW — re-exports db client
│   └── repositories/        # NEW — replaces services.ts for DB queries
│       └── tasks.ts         # Phase 1 — TasksRepository (Drizzle)
├── hooks/
│   └── useTasks.ts          # MODIFIED — calls TasksRepository instead of tasksService
└── lib/services.ts          # DEPRECATED —逐步 replaced by repositories/
```

**Kept as-is:**
- `src/lib/supabase.ts` — Auth, realtime, storage
- All auth hooks (`useAuth`)
- Notification subscriptions (Supabase Realtime)

## Schema Setup

### Phase 1: Introspect

```bash
npm i drizzle-orm postgres
npm i -D drizzle-kit

npx drizzle-kit introspect
# → Generates src/lib/db/schema.ts from existing 17 migrations
```

### Phase 2: Own Manually

- Define schema in `src/lib/db/schema.ts`
- Use `drizzle-kit generate` for new migrations
- Single source of truth

### Phase 3: Deprecate

- Remove raw SQL migrations from `supabase/migrations/`
- All schema changes go through Drizzle Kit

### drizzle.config.ts

```typescript
export default {
  schema: './src/lib/db/schema.ts',
  out: './supabase/drizzle',
  dialect: 'postgresql',
  dbCredentials: {
    url: import.meta.env.VITE_SUPABASE_DB_URL
  }
}
```

### src/lib/drizzle.ts

```typescript
import { drizzle } from 'drizzle-orm/postgres-js'
import postgres from 'postgres'
import * as schema from './db/schema'

const client = postgres(import.meta.env.VITE_SUPABASE_DB_URL)
export const db = drizzle(client, { schema })
```

## Tasks Repository (Phase 1)

### src/lib/repositories/tasks.ts

```typescript
import { db } from '../drizzle'
import { tasks } from '../db/schema'
import { eq, and, desc } from 'drizzle-orm'
import { supabase } from '../supabase'
import { z } from 'zod'

async function getCurrentUserId() {
  const { data: { user }, error } = await supabase.auth.getUser()
  if (error || !user) throw new Error('Not authenticated')
  return user.id
}

const createTaskSchema = z.object({
  title: z.string().min(1, 'Title is required'),
  description: z.string().optional(),
  priority: z.enum(['low', 'medium', 'high', 'urgent']).default('medium'),
  dueDate: z.string().optional(),
  projectId: z.string().uuid().optional(),
  assignedTo: z.string().uuid().optional(),
  course: z.string().optional(),
})

export const tasksRepository = {
  async createTask(title: string, options: z.infer<typeof createTaskSchema> = {}) {
    const parsed = createTaskSchema.parse(options)
    const createdBy = await getCurrentUserId()
    const [task] = await db.insert(tasks).values({
      title,
      ...parsed,
      dueDate: parsed.dueDate ? new Date(parsed.dueDate) : null,
      createdBy,
      status: 'todo',
    }).returning()
    return task
  },

  async getTasks(filters?: { projectId?: string; status?: string }) {
    const conditions = []
    if (filters?.projectId) conditions.push(eq(tasks.projectId, filters.projectId))
    if (filters?.status) conditions.push(eq(tasks.status, filters.status))

    return db.select().from(tasks)
      .where(conditions.length ? and(...conditions) : undefined)
      .orderBy(desc(tasks.createdAt))
  },

  async updateTask(id: string, updates: Partial<typeof tasks.$inferInsert>) {
    const [updated] = await db.update(tasks)
      .set(updates)
      .where(eq(tasks.id, id))
      .returning()
    return updated
  },

  async deleteTask(id: string) {
    await db.delete(tasks).where(eq(tasks.id, id))
  }
}
```

## Hook Integration

### src/hooks/useTasks.ts (modified)

```typescript
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { tasksRepository } from '../lib/repositories/tasks'

export function useTasks(filters?: { projectId?: string; status?: string }) {
  return useQuery({
    queryKey: ['tasks', filters],
    queryFn: () => tasksRepository.getTasks(filters),
  })
}

export function useCreateTask() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ title, options }: Parameters<typeof tasksRepository.createTask>) =>
      tasksRepository.createTask(title, options),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['tasks'] }),
  })
}

export function useUpdateTask() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, updates }: { id: string; updates: Parameters<typeof tasksRepository.updateTask>[1] }) =>
      tasksRepository.updateTask(id, updates),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['tasks'] }),
  })
}

export function useDeleteTask() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => tasksRepository.deleteTask(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['tasks'] }),
  })
}
```

**No changes to consumers** — `Tasks.tsx`, `Dashboard.tsx`, etc. keep calling `useTasks()`, `useCreateTask()` as before.

**Note:** The `getCurrentUserId()` helper is duplicated between `services.ts` and the new `repositories/tasks.ts`. In Phase 2, extract it to a shared `src/lib/auth.ts` utility.

## Testing

### src/lib/repositories/__tests__/tasks.test.ts

```typescript
import { describe, it, expect } from 'vitest'
import { tasksRepository } from '../tasks'

describe('tasksRepository', () => {
  it('creates a task with valid data', async () => {
    const task = await tasksRepository.createTask('Test Task', {
      priority: 'high',
      course: 'DCIT 26',
    })
    expect(task.title).toBe('Test Task')
    expect(task.priority).toBe('high')
  })

  it('rejects invalid priority', async () => {
    await expect(
      tasksRepository.createTask('Test', { priority: 'invalid' })
    ).rejects.toThrow()
  })

  it('filters tasks by status', async () => {
    const tasks = await tasksRepository.getTasks({ status: 'todo' })
    expect(tasks.every(t => t.status === 'todo')).toBe(true)
  })
})
```

**Testing approach:**
- Vitest + Testing Library (already installed)
- Test repository layer directly (not hooks)
- Mock `supabase.auth.getUser()` for auth
- Use test database or mock Drizzle client

## Environment Variables

Add to `.env`:

```
VITE_SUPABASE_DB_URL=postgresql://postgres:[YOUR-PASSWORD]@db.[PROJECT-REF].supabase.co:5432/postgres
```

This is the **direct connection** (not pooler) for Drizzle queries.

**Security:** The `.env` file is already in `.gitignore` — the DB URL contains your PostgreSQL password and must never be committed. For production, use environment variables injected by your hosting platform (Vercel, Netlify, etc.).

## Migration Phases

| Phase | What | When |
|-------|------|------|
| Phase 1 | Introspect DB, create `tasksRepository`, update `useTasks` | Now |
| Phase 2 | Own schema manually, migrate `projectsService` | After Phase 1 validates |
| Phase 3 | Migrate `notifications`, `projectMembers`, deprecate `services.ts` | After Phase 2 |

## Risks

| Risk | Mitigation |
|------|------------|
| Two DB clients in codebase | Keep Supabase for auth/realtime only; Drizzle for queries |
| Schema drift between Supabase and Drizzle | Phase 2 owns schema in Drizzle; Phase 3 removes raw SQL |
| RLS policies might not apply to Drizzle queries | Both clients connect to same DB — RLS is DB-level, not client-level |
| Bundle size increase | `postgres` driver is ~15KB; acceptable for type safety gains |
