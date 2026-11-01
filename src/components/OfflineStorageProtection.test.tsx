// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import OfflineStorageProtection from './OfflineStorageProtection'

afterEach(() => { cleanup(); vi.unstubAllGlobals() })
function storage(granted = false) {
  const api = { persisted: vi.fn().mockResolvedValue(granted), persist: vi.fn().mockResolvedValue(true) }
  vi.stubGlobal('navigator', { storage: api })
  return api
}
it('checks protection for saved work but never requests permission automatically', async () => {
  const api = storage()
  render(<OfflineStorageProtection />)
  expect(await screen.findByRole('button', { name: 'Protect saved changes' })).toBeTruthy()
  expect(api.persist).not.toHaveBeenCalled()
  fireEvent.click(screen.getByRole('button', { name: 'Protect saved changes' }))
  expect(await screen.findByText(/Storage protection enabled/)).toBeTruthy()
  expect(api.persist).toHaveBeenCalledTimes(1)
  expect(screen.getByText(/Clearing site data/)).toBeTruthy()
})
it('does not ask again when storage is already protected', async () => {
  const api = storage(true)
  render(<OfflineStorageProtection />)
  expect(await screen.findByText(/Storage protection enabled/)).toBeTruthy()
  expect(screen.queryByRole('button')).toBeNull()
  expect(api.persist).not.toHaveBeenCalled()
})
it('handles denial without interrupting saved work or repeatedly prompting', async () => {
  const api = storage(); api.persist.mockResolvedValue(false)
  const view = render(<OfflineStorageProtection />)
  fireEvent.click(await screen.findByRole('button', { name: 'Protect saved changes' }))
  expect(await screen.findByText(/Your browser did not enable storage protection/)).toBeTruthy()
  view.rerender(<OfflineStorageProtection />)
  expect(api.persist).toHaveBeenCalledTimes(1)
  expect(screen.queryByRole('button')).toBeNull()
})
it('handles missing storage APIs and failures without blocking synchronization', async () => {
  vi.stubGlobal('navigator', {})
  const view = render(<OfflineStorageProtection />)
  expect(await screen.findByText(/Storage protection is unavailable/)).toBeTruthy()
  view.unmount()
  const api = storage(); api.persisted.mockRejectedValue(new Error('Not allowed'))
  render(<OfflineStorageProtection />)
  expect(await screen.findByRole('button', { name: 'Protect saved changes' })).toBeTruthy()
  api.persist.mockRejectedValue(new Error('Not allowed'))
  fireEvent.click(screen.getByRole('button', { name: 'Protect saved changes' }))
  await waitFor(() => expect(screen.getByText(/could not enable storage protection/)).toBeTruthy())
})
