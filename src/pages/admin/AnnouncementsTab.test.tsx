// @vitest-environment jsdom
import { cleanup, render as renderUi, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import type { ReactNode } from 'react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
const mock = vi.hoisted(() => ({ history: vi.fn(), online: true }))
vi.mock('../../lib/services', () => ({ announcementsService: { getBroadcastHistory: mock.history } }))
vi.mock('../../hooks/useOnlineStatus', () => ({ default: () => mock.online }))
import AnnouncementsTab from './AnnouncementsTab'
const render = (ui: ReactNode) => renderUi(ui, { wrapper: MemoryRouter })
beforeEach(() => { mock.online = true; mock.history.mockReset() })
afterEach(cleanup)

it('does not report an empty broadcast history when loading fails', async () => {
  mock.history.mockRejectedValue(new TypeError('Failed to fetch'))
  render(<AnnouncementsTab />)
  expect((await screen.findByRole('alert')).textContent).toMatch(/history.*unavailable/i)
  expect(screen.queryByText(/No broadcasts sent yet/)).toBeNull()
})

it('reloads unavailable history after reconnecting and retains a genuine empty state online', async () => {
  mock.online = false
  mock.history.mockRejectedValue(new TypeError('Failed to fetch'))
  const view = render(<AnnouncementsTab />)
  await screen.findByRole('alert')
  mock.online = true
  mock.history.mockResolvedValue([])
  view.rerender(<AnnouncementsTab />)
  await screen.findByText(/No broadcasts sent yet/)
  await waitFor(() => expect(screen.queryByRole('alert')).toBeNull())
})
