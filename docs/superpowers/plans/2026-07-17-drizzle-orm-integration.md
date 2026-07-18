# Drizzle ORM Integration Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Integrate Drizzle ORM alongside Supabase for type-safe database queries, starting with the Tasks service.

**Architecture:** Hybrid approach — Drizzle for typed DB queries (new `repositories/` layer), Supabase client kept for auth, realtime, storage. Incremental migration starting with Tasks service.

**Tech Stack:** Drizzle ORM, postgres.js driver, Zod validation, Vitest testing

## Global Constraints

- Supabase client (`src/lib/supabase.ts`) must NOT be modified — auth, realtime, storage stay as-is
- RLS policies remain in Supabase — Drizzle queries inherit them via same PostgreSQL connection
- Environment variable `VITE_SUPABASE_DB_URL` must be added to `.env` (already in `.gitignore`)
- All code must pass `npm run lint` and TypeScript strict mode checks

---

## File Structure

| File | Action | Responsibility |
|------|--------|----------------|
| `drizzle.config.ts` | Create | Drizzle Kit configuration |
| `src/lib/drizzle.ts` | Create | Drizzle client initialization |
| `src/lib/db/schema.ts` | Create (introspect) | Database schema (auto-generated, then manually owned) |
| `src/lib/db/index.ts` | Create | Re-exports db client |
| `src/lib/repositories/tasks.ts` | Create | Type-safe task CRUD operations |
| `src/hooks/useTasks.ts` | Modify | Switch from `tasksService` to `tasksRepository` |
| `src/lib/repositories/__tests__/tasks.test.ts` | Create | Repository unit tests |

---

## Task 1: Install Dependencies & Configure Drizzle

**Files:**
- Create: `drizzle.config.ts`
- Modify: `package.json` (via npm install)

**Interfaces:**
- Consumes: Existing `.env` with `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`
- Produces: Drizzle config ready for introspection

- [ ] **Step 1: Install Drizzle packages**

```bash
npm i drizzle-orm postgres
npm i -D drizzle-kit
```

- [ ] **Step 2: Create drizzle.config.ts**

```typescript
import { defineConfig } from 'drizzle-kit'

export default defineConfig({
  schema: './src/lib/db/schema.ts',
  out: './supabase/drizzle',
  dialect: 'postgresql',
  dbCredentials: {
    url: process.env.VITE_SUPABASE_DB_URL!,
  },
})
```

- [ ] **Step 3: Verify installation**

Run: `npx drizzle-kit --help`
Expected: Drizzle Kit help output (no errors)

- [ ] **Step 4: Commit**

```bash
git add package.json package-lock.json drizzle.config.ts
git commit -m "chore: add drizzle-orm and drizzle-kit dependencies"
```

---

## Task 2: Introspect Existing Database

**Files:**
- Create: `src/lib/db/schema.ts` (auto-generated)
- Create: `src/lib/db/index.ts`

**Interfaces:**
- Consumes: Existing Supabase PostgreSQL database with 17 migrations
- Produces: Typed schema matching all existing tables

- [ ] **Step 1: Add VITE_SUPABASE_DB_URL to .env**

Add to `.env`:
```
VITE_SUPABASE_DB_URL=postgresql://postgres:[YOUR-PASSWORD]@db.[PROJECT-REF].supabase.co:5432/postgres
```

**Note:** Get the direct connection URL from Supabase Dashboard → Settings → Database → Connection string → URI (use the direct connection, not pooler).

- [ ] **Step 2: Run introspect**

Run: `npx drizzle-kit introspect`
Expected: `src/lib/db/schema.ts` generated with all tables (tasks, projects, profiles, notifications, etc.)

- [ ] **Step 3: Create src/lib/db/index.ts**

```typescript
export { db } from '../drizzle'
export * from './schema'
```

- [ ] **Step 4: Verify schema compiles**

Run: `npx tsc --noEmit`
Expected: No TypeScript errors

- [ ] **Step 5: Commit**

```bash
git add src/lib/db/
git commit -m "feat: introspect existing database schema"
```

---

## Task 3: Create Drizzle Client

**Files:**
- Create: `src/lib/drizzle.ts`

**Interfaces:**
- Consumes: `VITE_SUPABASE_DB_URL` env var, introspected schema
- Produces: `db` export for use in repositories

- [ ] **Step 1: Create src/lib/drizzle.ts**

```typescript
import { drizzle } from 'drizzle-orm/postgres-js'
import postgres from 'postgres'
import * as schema from './db/schema'

const client = postgres(import.meta.env.VITE_SUPABASE_DB_URL, {
  prepare: false,  // Required for Supabase Transaction pooler
})

export const db = drizzle(client, { schema })
```

- [ ] **Step 2: Verify client compiles**

Run: `npx tsc --noEmit`
Expected: No TypeScript errors

- [ ] **Step 3: Commit**

```bash
git add src/lib/drizzle.ts
git commit -m "feat: add Drizzle client initialization"
```

---

## Task 4: Create Tasks Repository

**Files:**
- Create: `src/lib/repositories/tasks.ts`

**Interfaces:**
- Consumes: `db` from `src/lib/drizzle.ts`, `tasks` schema from `src/lib/db/schema.ts`, `supabase` for auth
- Produces: `tasksRepository` object with `createTask`, `getTasks`, `updateTask`, `deleteTask`

- [ ] **Step 1: Create src/lib/repositories/tasks.ts**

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
      description: parsed.description,
      priority: parsed.priority,
      dueDate: parsed.dueDate ? new Date(parsed.dueDate) : null,
      projectId: parsed.projectId,
      assignedTo: parsed.assignedTo,
      course: parsed.course,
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
  },
}
```

- [ ] **Step 2: Verify repository compiles**

Run: `npx tsc --noEmit`
Expected: No TypeScript errors

- [ ] **Step 3: Commit**

```bash
git add src/lib/repositories/tasks.ts
git commit -m "feat: add TasksRepository with Drizzle ORM"
```

---

## Task 5: Update useTasks Hook

**Files:**
- Modify: `src/hooks/useTasks.ts`

**Interfaces:**
- Consumes: `tasksRepository` from `src/lib/repositories/tasks.ts`
- Produces: Same hook API (`useTasks`, `useCreateTask`, `useUpdateTask`, `useDeleteTask`)

- [ ] **Step 1: Update useTasks.ts**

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
    mutationFn: ({ title, options }: { title: string; options?: Parameters<typeof tasksRepository.createTask>[1] }) =>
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

- [ ] **Step 2: Verify hook compiles**

Run: `npx tsc --noEmit`
Expected: No TypeScript errors

- [ ] **Step 3: Run linter**

Run: `npm run lint`
Expected: No lint errors

- [ ] **Step 4: Commit**

```bash
git add src/hooks/useTasks.ts
git commit -m "feat: switch useTasks to use TasksRepository"
```

---

## Task 6: Write Repository Tests

**Files:**
- Create: `src/lib/repositories/__tests__/tasks.test.ts`

**Interfaces:**
- Consumes: `tasksRepository` from `src/lib/repositories/tasks.ts`
- Produces: Passing tests for CRUD operations

- [ ] **Step 1: Create test file**

```typescript
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { tasksRepository } from '../tasks'

// Mock Supabase auth
vi.mock('../../../supabase', () => ({
  supabase: {
    auth: {
      getUser: vi.fn().mockResolvedValue({
        data: { user: { id: 'test-user-id' } },
        error: null,
      }),
    },
  },
}))

// Mock Drizzle db
vi.mock('../../drizzle', () => ({
  db: {
    insert: vi.fn().mockReturnThis(),
    select: vi.fn().mockReturnThis(),
    update: vi.fn().mockReturnThis(),
    delete: vi.fn().mockReturnThis(),
    from: vi.fn().mockReturnThis(),
    where: vi.fn().mockReturnThis(),
    orderBy: vi.fn().mockReturnThis(),
    set: vi.fn().mockReturnThis(),
    returning: vi.fn().mockResolvedValue([{
      id: 'test-id',
      title: 'Test Task',
      status: 'todo',
      priority: 'medium',
      createdBy: 'test-user-id',
      createdAt: new Date(),
    }]),
  },
}))

describe('tasksRepository', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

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
      tasksRepository.createTask('Test', { priority: 'invalid' as any })
    ).rejects.toThrow()
  })

  it('gets tasks with filters', async () => {
    const tasks = await tasksRepository.getTasks({ status: 'todo' })
    expect(Array.isArray(tasks)).toBe(true)
  })

  it('updates a task', async () => {
    const task = await tasksRepository.updateTask('test-id', { status: 'done' })
    expect(task.id).toBe('test-id')
  })

  it('deletes a task', async () => {
    await expect(tasksRepository.deleteTask('test-id')).resolves.not.toThrow()
  })
})
```

- [ ] **Step 2: Run tests**

Run: `npx vitest run src/lib/repositories/__tests__/tasks.test.ts`
Expected: All 5 tests pass

- [ ] **Step 3: Commit**

```bash
git add src/lib/repositories/__tests__/tasks.test.ts
git commit -m "test: add TasksRepository unit tests"
```

---

## Task 7: Verify Integration & Cleanup

**Files:**
- Modify: `src/lib/services.ts` (add deprecation comment)

**Interfaces:**
- Consumes: All previous tasks completed
- Produces: Working integration, deprecation notice on old service

- [ ] **Step 1: Run full type check**

Run: `npx tsc --noEmit`
Expected: No TypeScript errors

- [ ] **Step 2: Run linter**

Run: `npm run lint`
Expected: No lint errors

- [ ] **Step 3: Run all tests**

Run: `npx vitest run`
Expected: All tests pass

- [ ] **Step 4: Build project**

Run: `npm run build`
Expected: Build succeeds without errors

- [ ] **Step 5: Add deprecation comment to services.ts**

Add at top of `src/lib/services.ts`:
```typescript
/**
 * @deprecated Use repositories/ instead. This file will be removed in Phase 3.
 * See: docs/superpowers/specs/2026-07-17-drizzle-orm-integration-design.md
 */
```

- [ ] **Step 6: Final commit**

```bash
git add -A
git commit -m "chore: add deprecation notice to services.ts"
```

---

## Verification Checklist

After completing all tasks:

- [ ] `npm run build` passes
- [ ] `npm run lint` passes
- [ ] `npx tsc --noEmit` passes
- [ ] `npx vitest run` passes
- [ ] `VITE_SUPABASE_DB_URL` is in `.env` (not committed)
- [ ] `drizzle.config.ts` exists at project root
- [ ] `src/lib/db/schema.ts` contains all tables
- [ ] `src/lib/drizzle.ts` exports `db`
- [ ] `src/lib/repositories/tasks.ts` exports `tasksRepository`
- [ ] `src/hooks/useTasks.ts` uses `tasksRepository`
- [ ] Tests pass for repository layer
