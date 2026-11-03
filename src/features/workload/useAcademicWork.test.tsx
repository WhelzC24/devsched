// @vitest-environment jsdom
import { act, cleanup, renderHook, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { AcademicActor, AcademicWorkSnapshot } from './academicWorkTypes'
const mock = vi.hoisted(() => ({ load: vi.fn(), online: true, saved: new Map<string, unknown>(), realtime: null as null | (() => void) }))
vi.mock('./academicWorkService', () => ({ loadAcademicWorkSnapshot: mock.load }))
vi.mock('../../hooks/useOnlineStatus', () => ({ default: () => mock.online }))
vi.mock('../../hooks/useRealtimeRefresh', () => ({ useRealtimeRefresh: (options: { onRefresh: () => void }) => { mock.realtime = options.onRefresh } }))
vi.mock('../../lib/offline/offlineStore', () => ({ offlineStore: {
  loadResource: async (id: string, key: string) => ({ value: mock.saved.get(`${id}:${key}`) }),
  saveResource: async (id: string, key: string, value: unknown) => { mock.saved.set(`${id}:${key}`, value) },
} }))
import { useAcademicWork } from './useAcademicWork'
const actor: AcademicActor = { id: 'student', role: 'student' }
const snapshot = (owner = actor): AcademicWorkSnapshot => ({ actor: owner, courses: [{ id: 'course', name: 'Course', instructorId: 'teacher', archivedAt: null }], enrollments: [{ courseId: 'course', studentId: owner.id }], assignments: [{ id: 'a', courseId: 'course', title: 'Assignment', priority: 'high', dueAt: null, cancelled: false }], submissions: [], projects: [] })
beforeEach(() => { vi.clearAllMocks(); mock.online = true; mock.saved.clear(); mock.load.mockImplementation(async (owner: AcademicActor) => snapshot(owner)) })
afterEach(cleanup)
it('replaces a failed live read with labelled saved coursework and retries', async () => {
  mock.saved.set('student:academic-work:v1:student', snapshot())
  mock.load.mockRejectedValueOnce(new Error('Source unavailable'))
  const { result } = renderHook(() => useAcademicWork(actor))
  await waitFor(() => expect(result.current.error?.message).toBe('Source unavailable'))
  expect(result.current.cached).toBe(true)
  expect(result.current.cards).toHaveLength(1)
  await act(async () => { await result.current.retry() })
  expect(result.current.cached).toBe(false)
})
it('loads saved coursework offline without making remote reads', async () => {
  mock.online = false; mock.saved.set('student:academic-work:v1:student', snapshot())
  const { result } = renderHook(() => useAcademicWork(actor))
  await waitFor(() => expect(result.current.cards).toHaveLength(1))
  expect(result.current.offline).toBe(true)
  expect(mock.load).not.toHaveBeenCalled()
})
it('ignores an old account response and scopes the cache by role', async () => {
  let resolve!: (value: AcademicWorkSnapshot) => void
  mock.load.mockImplementationOnce(() => new Promise<AcademicWorkSnapshot>(done => { resolve = done }))
  const { result, rerender } = renderHook(({ owner }) => useAcademicWork(owner), { initialProps: { owner: actor } })
  await waitFor(() => expect(mock.load).toHaveBeenCalledOnce())
  rerender({ owner: { id: 'other', role: 'instructor' } })
  await waitFor(() => expect(mock.load).toHaveBeenCalledTimes(2))
  await act(async () => { resolve(snapshot()) })
  expect(result.current.cards.every(card => card.role === 'instructor')).toBe(true)
  expect(mock.saved.has('student:academic-work:v1:student')).toBe(false)
  expect(mock.saved.has('other:academic-work:v1:instructor')).toBe(true)
})
it('replaces withdrawn work on realtime invalidation without duplicating cards', async () => {
  const { result } = renderHook(() => useAcademicWork(actor))
  await waitFor(() => expect(result.current.cards).toHaveLength(1))
  await act(async () => { await mock.realtime?.(); await mock.realtime?.() })
  expect(result.current.cards).toHaveLength(1)
  mock.load.mockResolvedValue({ ...snapshot(), courses: [], enrollments: [], assignments: [] })
  await act(async () => { await mock.realtime?.() })
  expect(result.current.cards).toEqual([])
})
