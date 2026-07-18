# Task 6: Write Repository Tests

**Status:** DONE

## Commit
- `9b8a81b` - test: add repository tests for tasks

## Test Summary
8 tests covering all TasksRepository methods: findAll, findById (null + found cases), findByProject, create, update, and delete — all passing.

## Files Created/Modified
- `src/lib/repositories/__tests__/tasks.test.ts` — test suite with mocked drizzle DB
- `vite.config.ts` — added vitest config (`test.globals`, `test.environment: 'node'`)

## Concerns
None.
