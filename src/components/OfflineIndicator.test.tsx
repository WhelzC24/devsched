// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'

const mock = vi.hoisted(() => ({ online: true, success: vi.fn(), error: vi.fn() }))
vi.mock('@/hooks/useOnlineStatus', () => ({ default: () => mock.online }))
vi.mock('sonner', () => ({ toast: { success: mock.success, error: mock.error } }))
import OfflineIndicator from './OfflineIndicator'

afterEach(() => { cleanup(); vi.clearAllMocks(); mock.online = true })

it('describes supported local changes offline and clears the indicator after reconnect', () => {
  const { rerender } = render(<OfflineIndicator />)
  expect(screen.queryByRole('status')).toBeNull()
  mock.online = false
  rerender(<OfflineIndicator />)
  expect(screen.getByRole('status').textContent).toMatch(/supported changes save on this device/)
  expect(mock.error).toHaveBeenCalledWith('You are offline', expect.objectContaining({ description: expect.stringContaining('Other actions require a connection') }))
  mock.online = true
  rerender(<OfflineIndicator />)
  expect(screen.queryByRole('status')).toBeNull()
  expect(mock.success).toHaveBeenCalledOnce()
})

it('keeps a suppressed invitation out of the status surfaces', () => {
  mock.online = false
  render(<OfflineIndicator suppressed />)
  expect(screen.queryByRole('status')).toBeNull()
  expect(mock.error).not.toHaveBeenCalled()
})
