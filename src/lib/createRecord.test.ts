import { beforeEach, expect, it, vi } from 'vitest'
const mock = vi.hoisted(() => ({ records: new Map<string, Record<string, unknown>>(), failure: null as null | { code: string; message: string }, commitOnError: false, writes: 0, reads: 0 }))
vi.mock('./supabase', () => ({ supabase: { from: () => ({
  insert: async (value: Record<string, unknown> | Record<string, unknown>[]) => {
    mock.writes++
    const rows = Array.isArray(value) ? value : [value]
    if (rows.some(row => mock.records.has(String(row.id)))) return { error: { code: '23505', message: 'Duplicate id' } }
    if (!mock.failure || mock.commitOnError) rows.forEach(row => mock.records.set(String(row.id), { ...row }))
    return { error: mock.failure }
  },
  select: () => ({ in: async (_column: string, ids: string[]) => {
    mock.reads++
    if (ids.join(',').length > 8000) return { data: null, error: { message: 'URI too long' } }
    return { data: ids.filter(id => mock.records.has(id)).slice(0, 1000).map(id => ({ id })), error: null }
  } }),
}) } }))
import { insertCreatedRecord } from './createRecord'
beforeEach(() => { mock.records.clear(); mock.failure = null; mock.commitOnError = false; mock.writes = 0; mock.reads = 0 })

it('confirms an accepted insert after its response is lost without sending another write', async () => {
  mock.failure = { code: '', message: 'TypeError: Failed to fetch' }
  mock.commitOnError = true
  await expect(insertCreatedRecord('course_posts', { id: 'saved-id', title: 'Saved post' })).resolves.toBeUndefined()
  expect(mock.records.get('saved-id')?.title).toBe('Saved post')
  expect(mock.writes).toBe(1)
})

it('treats a stable-id retry as confirmation and never overwrites newer remote fields', async () => {
  mock.records.set('saved-id', { id: 'saved-id', title: 'Newer remote title' })
  await expect(insertCreatedRecord('course_posts', { id: 'saved-id', title: 'Original title' })).resolves.toBeUndefined()
  expect(mock.records.get('saved-id')?.title).toBe('Newer remote title')
})

it('does not claim success when an ambiguous insert has no confirmed record', async () => {
  mock.failure = { code: '', message: 'Network unavailable' }
  await expect(insertCreatedRecord('course_posts', { id: 'not-saved' })).rejects.toMatchObject({ code: '' })
  expect(mock.records.size).toBe(0)
})

it('does not mask an authorization denial even when the id is readable', async () => {
  mock.records.set('readable-id', { id: 'readable-id' })
  mock.failure = { code: '42501', message: 'Permission denied' }
  await expect(insertCreatedRecord('course_posts', { id: 'different-id' })).rejects.toMatchObject({ code: '42501' })
  expect(mock.reads).toBe(0)
})

it('confirms every saved bulk row without exceeding query length or row limits', async () => {
  mock.failure = { code: '', message: 'Failed to fetch' }
  mock.commitOnError = true
  const rows = Array.from({ length: 1200 }, (_, index) => ({ id: `00000000-0000-4000-8000-${String(index).padStart(12, '0')}` }))
  await expect(insertCreatedRecord('institutional_events', rows)).resolves.toBeUndefined()
  expect(mock.records.size).toBe(1200)
  expect(mock.writes).toBe(1)
})
