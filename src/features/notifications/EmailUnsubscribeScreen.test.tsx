// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter, useLocation } from 'react-router-dom'
import { afterEach, expect, it, vi } from 'vitest'
import EmailUnsubscribeScreen from './EmailUnsubscribeScreen'

const rpc = vi.hoisted(() => vi.fn())
vi.mock('@/lib/supabase', () => ({ supabase: { rpc } }))
afterEach(() => { cleanup(); rpc.mockReset() })
const token = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'
function Location() { const location = useLocation(); return <span data-testid="location">{location.pathname}{location.hash}</span> }
function open(hash = `#token=${token}`) {
  render(<MemoryRouter initialEntries={[`/email-unsubscribe${hash}`]}><EmailUnsubscribeScreen /><Location /></MemoryRouter>)
}
it('confirms explicitly without login or an automatic write, and removes the capability from history', async () => {
  rpc.mockResolvedValue({ data: true, error: null })
  open()
  expect(rpc).not.toHaveBeenCalled()
  expect(screen.getByTestId('location').textContent).toBe('/email-unsubscribe')
  fireEvent.click(screen.getByRole('button', { name: 'Unsubscribe' }))
  await screen.findByRole('status')
  expect(rpc).toHaveBeenCalledWith('unsubscribe_notification_email', { p_token: token })
  expect(screen.queryByRole('button')).toBeNull()
})
it('keeps a failed request retryable and never claims success for a database error', async () => {
  rpc.mockResolvedValueOnce({ error: new Error('offline') }).mockResolvedValueOnce({ data: true, error: null })
  open()
  fireEvent.click(screen.getByRole('button', { name: 'Unsubscribe' }))
  await screen.findByRole('alert')
  expect(screen.queryByRole('status')).toBeNull()
  fireEvent.click(screen.getByRole('button', { name: 'Unsubscribe' }))
  await screen.findByRole('status')
})
it('rejects missing or malformed capabilities without a write', () => {
  open('#token=invalid')
  expect(screen.getByRole('alert').textContent).toContain('unavailable')
  expect(screen.queryByRole('button')).toBeNull()
  expect(rpc).not.toHaveBeenCalled()
})
