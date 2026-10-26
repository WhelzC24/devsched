import { expect, it, vi } from 'vitest'
const mock = vi.hoisted(() => ({ eq: vi.fn(), order: vi.fn(), or: vi.fn(), limit: vi.fn().mockResolvedValue({ data: [], error: null }) }))
vi.mock('../../lib/supabase', () => ({ supabase: { from: () => { const b = { select: () => b, eq: (...a: unknown[]) => { mock.eq(...a); return b }, order: (...a: unknown[]) => { mock.order(...a); return b }, or: (...a: unknown[]) => { mock.or(...a); return b }, limit: mock.limit }; return b } } }))
import { loadOwnChatReports } from './chatService'
it('reads only the caller reports in the authorized room with stable keyset paging', async () => {
  await loadOwnChatReports('room', 'student', { beforeCreatedAt: '2026-10-25T08:00:00Z', beforeId: 'last' })
  expect(mock.eq.mock.calls).toEqual([['room_id', 'room'], ['reporter_id', 'student']])
  expect(mock.order.mock.calls).toEqual([['created_at', { ascending: false }], ['id', { ascending: false }]])
  expect(mock.or).toHaveBeenCalledWith('created_at.lt.2026-10-25T08:00:00Z,and(created_at.eq.2026-10-25T08:00:00Z,id.lt.last)')
  expect(mock.limit).toHaveBeenCalledWith(50)
})
