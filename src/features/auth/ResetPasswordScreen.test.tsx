// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'

const mock = vi.hoisted(() => ({
  recoveryAccountId: 'student-a' as string | null,
  getUser: vi.fn(), updateUser: vi.fn(), signOut: vi.fn(),
}))
vi.mock('../../hooks/useAuth', () => ({ default: () => ({ recoveryAccountId: mock.recoveryAccountId }) }))
vi.mock('../../lib/supabase', () => ({ supabase: { auth: { getUser: mock.getUser, updateUser: mock.updateUser, signOut: mock.signOut } } }))
import ResetPasswordScreen from './ResetPasswordScreen'

function show() {
  return render(<MemoryRouter initialEntries={['/auth/reset-password']}><Routes><Route path="/auth/reset-password" element={<ResetPasswordScreen />} /><Route path="/auth" element={<p>Sign-in screen</p>} /></Routes></MemoryRouter>)
}
beforeEach(() => {
  mock.recoveryAccountId = 'student-a'
  mock.getUser.mockResolvedValue({ data: { user: { id: 'student-a' } }, error: null })
  mock.updateUser.mockResolvedValue({ error: null })
  mock.signOut.mockResolvedValue({ error: null })
})
afterEach(() => { cleanup(); vi.clearAllMocks() })

it('rejects absent or mismatched recovery identity without offering an update', async () => {
  mock.getUser.mockResolvedValue({ data: { user: { id: 'someone-else' } }, error: null })
  show()
  await screen.findByText(/reset link is unavailable/i)
  expect(screen.queryByLabelText('New password')).toBeNull()
  expect(mock.updateUser).not.toHaveBeenCalled()
})

it('checks matching passwords, updates once, signs out and returns to sign-in', async () => {
  show()
  fireEvent.change(await screen.findByLabelText('New password'), { target: { value: 'a-new-password' } })
  fireEvent.change(screen.getByLabelText('Confirm new password'), { target: { value: 'different' } })
  fireEvent.click(screen.getByRole('button', { name: 'Update password' }))
  expect((await screen.findByRole('alert')).textContent).toContain('match')
  expect(mock.updateUser).not.toHaveBeenCalled()
  fireEvent.change(screen.getByLabelText('Confirm new password'), { target: { value: 'a-new-password' } })
  fireEvent.click(screen.getByRole('button', { name: 'Update password' }))
  await screen.findByText('Sign-in screen')
  expect(mock.updateUser).toHaveBeenCalledTimes(1)
  expect(mock.signOut).toHaveBeenCalledWith({ scope: 'local' })
})

it('reports sign-out failure separately and retries only sign-out', async () => {
  mock.signOut.mockResolvedValueOnce({ error: new Error('network') })
  show()
  fireEvent.change(await screen.findByLabelText('New password'), { target: { value: 'a-new-password' } })
  fireEvent.change(screen.getByLabelText('Confirm new password'), { target: { value: 'a-new-password' } })
  fireEvent.click(screen.getByRole('button', { name: 'Update password' }))
  await screen.findByRole('status')
  fireEvent.click(screen.getByRole('button', { name: 'Retry sign out' }))
  await screen.findByText('Sign-in screen')
  expect(mock.updateUser).toHaveBeenCalledTimes(1)
  await waitFor(() => expect(mock.signOut).toHaveBeenCalledTimes(2))
})

it('does not update after the account changes while identity verification is pending', async () => {
  show()
  fireEvent.change(await screen.findByLabelText('New password'), { target: { value: 'a-new-password' } })
  fireEvent.change(screen.getByLabelText('Confirm new password'), { target: { value: 'a-new-password' } })
  let release: (() => void) | undefined
  mock.getUser.mockImplementationOnce(() => new Promise(resolve => { release = () => resolve({ data: { user: { id: 'someone-else' } }, error: null }) }))
  fireEvent.click(screen.getByRole('button', { name: 'Update password' }))
  release?.()
  await screen.findByText(/reset link is unavailable/i)
  expect(mock.updateUser).not.toHaveBeenCalled()
})
