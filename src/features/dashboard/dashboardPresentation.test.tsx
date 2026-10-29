// @vitest-environment jsdom
import { act, cleanup, render, screen, waitFor } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { useDashboardMetric } from './useDashboardMetric'
import { DashboardResourceStatus } from './DashboardResourceStatus'
import { DashboardAttention } from './DashboardAttention'
import { MemoryRouter } from 'react-router-dom'

const storage = vi.hoisted(() => ({ loadResource: vi.fn(), saveResource: vi.fn() }))
vi.mock('../../lib/offline/offlineStore', () => ({ offlineStore: storage }))
vi.mock('../../hooks/useRealtimeRefresh', () => ({ useRealtimeRefresh: () => undefined }))

function Snapshot({ accountId, load }: { accountId: string; load: () => Promise<number> }) {
  const resource = useDashboardMetric(accountId, 'presentation-count', load, [])
  return <>
    <DashboardResourceStatus label="Dashboard metrics" resource={resource} />
    <output aria-label="Current count">{resource.data ?? 'Unavailable'}</output>
    <button onClick={() => void resource.refresh()}>Refresh</button>
  </>
}

afterEach(() => { cleanup(); vi.clearAllMocks() })

it('does not describe a failed empty workload as caught up', () => {
  render(<MemoryRouter><DashboardAttention items={[]} loading={false} unavailable search="" /></MemoryRouter>)
  expect(screen.queryByText('You’re all caught up.')).toBeNull()
  expect(screen.getByRole('status').textContent).toContain('unavailable')
})

it('dashboard_retains_cached_data_and_marks_failed_refresh_unavailable', async () => {
  storage.loadResource.mockResolvedValue({ value: 7 })
  const load = vi.fn(async () => { throw Error('Service unavailable') })
  render(<Snapshot accountId="student-a" load={load} />)
  await waitFor(() => expect(screen.getByRole('alert').textContent).toContain('unavailable'))
  expect(screen.getByLabelText('Current count').textContent).toBe('7')
  expect(screen.getByRole('alert').textContent).toContain('Showing last saved values')
  expect(screen.queryByText(/synced|up to date/i)).toBeNull()
})

it('dashboard_clears_previous_account_work_before_new_account_render', async () => {
  storage.loadResource.mockImplementation(async (account: string) => account === 'student-a' ? { value: 7 } : undefined)
  const load = vi.fn(async () => 7)
  const view = render(<Snapshot accountId="student-a" load={load} />)
  await waitFor(() => expect(screen.getByLabelText('Current count').textContent).toBe('7'))
  let finish: ((value: number) => void) | undefined
  const next = () => new Promise<number>(resolve => { finish = resolve })
  view.rerender(<Snapshot accountId="student-b" load={next} />)
  expect(screen.getByLabelText('Current count').textContent).toBe('Unavailable')
  await waitFor(() => expect(finish).toBeTypeOf('function'))
  await act(async () => { finish?.(0) })
  expect(screen.getByLabelText('Current count').textContent).toBe('0')
  expect(screen.queryByRole('alert')).toBeNull()
})

it('keeps a successful literal zero and retries a failed initial load without inventing a count', async () => {
  storage.loadResource.mockResolvedValue(undefined)
  const load = vi.fn().mockRejectedValueOnce(Error('Offline')).mockResolvedValue(0)
  render(<Snapshot accountId="student-zero" load={load} />)
  await screen.findByRole('alert')
  expect(screen.getByLabelText('Current count').textContent).toBe('Unavailable')
  await act(async () => { screen.getByRole('button', { name: 'Retry' }).click() })
  await waitFor(() => expect(screen.getByLabelText('Current count').textContent).toBe('0'))
})

it('refreshes profile-dependent values on focus and local profile edits without subscribing to private rows', async () => {
  storage.loadResource.mockResolvedValue(undefined)
  const load = vi.fn().mockResolvedValueOnce(7).mockResolvedValueOnce(0).mockResolvedValue(2)
  render(<Snapshot accountId="admin-focus" load={load} />)
  await waitFor(() => expect(screen.getByLabelText('Current count').textContent).toBe('7'))
  act(() => window.dispatchEvent(new Event('focus')))
  await waitFor(() => expect(screen.getByLabelText('Current count').textContent).toBe('0'))
  act(() => window.dispatchEvent(new Event('devsched-profile-updated')))
  await waitFor(() => expect(screen.getByLabelText('Current count').textContent).toBe('2'))
})
