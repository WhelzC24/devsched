// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, expect, it, vi } from 'vitest'
const mock = vi.hoisted(() => ({ refresh: vi.fn(), inserted: [] as unknown[][] }))
vi.mock('../hooks/useAuth', () => ({ default: () => ({ user: { id: 'qa-admin', role: 'admin' } }) }))
vi.mock('../hooks/useOnlineStatus', () => ({ default: () => true }))
vi.mock('../hooks/useAdminRecentEvents', () => ({ useAdminRecentEvents: () => ({ events: [], status: 'fresh', error: null, refresh: mock.refresh }) }))
vi.mock('../lib/supabase', () => ({ supabase: {
  auth: { getSession: async () => ({ data: { session: { user: { id: 'qa-admin' } } } }) },
  from: () => ({ insert: async (rows: unknown[]) => { mock.inserted.push(rows); return { error: null } } }),
} }))
vi.mock('sonner', () => ({ toast: { error: vi.fn(), success: vi.fn(), info: vi.fn() } }))
import AdminDashboard from './AdminDashboard'
afterEach(() => { cleanup(); mock.refresh.mockReset(); mock.inserted = [] })

it('keeps a successful schedule import and exact event link when the subsequent refresh fails', async () => {
  mock.refresh.mockRejectedValueOnce(new Error('Refresh unavailable'))
  const view = render(<MemoryRouter initialEntries={['/admin-dashboard?tab=schedule']}><AdminDashboard /></MemoryRouter>)
  const file = new File([''], 'schedule-qa.csv', { type: 'text/csv' })
  Object.defineProperty(file, 'text', { value: async () => 'Title,Type,Date,Start Time,End Time,Location,Description\nQA calendar entry,institutional,2027-02-12,09:00,10:00,Room QA,Local test' })
  fireEvent.change(view.container.querySelector('input[type="file"]')!, { target: { files: [file] } })
  expect((await screen.findByRole('alert')).textContent).toMatch(/imported.*could not refresh/i)
  expect(screen.getByText('schedule-qa.csv: 1 imported, 0 skipped')).toBeTruthy()
  expect(screen.getByRole('button', { name: /QA calendar entry/ })).toBeTruthy()
  expect(mock.inserted).toHaveLength(1)
  expect(mock.inserted[0]).toHaveLength(1)
})
