// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
const mock = vi.hoisted(() => ({ verify: vi.fn() }))
vi.mock('../../lib/supabase', () => ({ supabase: { auth: { verifyOtp: mock.verify } } }))
vi.mock('../../hooks/useAuth', () => ({ default: () => ({ loading: false }) }))
import ConfirmRecoveryScreen from './ConfirmRecoveryScreen'
function Location() { const l=useLocation(); return <output aria-label="Location">{l.pathname+l.search+l.hash}</output> }
function show(query='#token_hash=single-use-email-token&type=recovery') {
  return render(<MemoryRouter initialEntries={['/auth/confirm-recovery'+query]}><Location /><Routes><Route path="/auth/confirm-recovery" element={<ConfirmRecoveryScreen />} /><Route path="/auth/reset-password" element={<p>Verified password form</p>} /></Routes></MemoryRouter>)
}
beforeEach(() => mock.verify.mockReset().mockResolvedValue({ data: { session: { user: { id: 'recipient' } } }, error: null }))
afterEach(cleanup)
it('removes the email token from the route and verifies recovery without a requester browser verifier', async () => {
  show()
  expect((await screen.findByLabelText('Location')).textContent).toBe('/auth/confirm-recovery')
  expect(mock.verify).not.toHaveBeenCalled()
  fireEvent.click(screen.getByRole('button', { name: 'Continue to reset password' }))
  await screen.findByText('Verified password form')
  expect(mock.verify).toHaveBeenCalledWith({ token_hash: 'single-use-email-token', type: 'recovery' })
})
it.each(['#token_hash=token&type=signup', '#type=recovery'])('does not exchange an invalid recovery link: %s', async query => {
  show(query)
  await screen.findByRole('alert')
  expect(screen.queryByRole('button', { name: 'Continue to reset password' })).toBeNull()
  expect(mock.verify).not.toHaveBeenCalled()
})
it('rejects an expired or reused token instead of opening the password form', async () => {
  mock.verify.mockResolvedValue({ data: { session: null }, error: new Error('Token has expired or is invalid') })
  show()
  fireEvent.click(await screen.findByRole('button', { name: 'Continue to reset password' }))
  await screen.findByRole('alert')
  expect(screen.queryByText('Verified password form')).toBeNull()
})
