// @vitest-environment jsdom
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom'
import { afterEach, expect, it, vi } from 'vitest'

const mock = vi.hoisted(() => ({
  user: null as { id: string } | null,
  signInWithPassword: vi.fn(async () => ({
    data: { user: { id: 'student-a' } },
    error: null,
  })),
}))

vi.mock('../../lib/supabase', () => ({
  supabase: { auth: { signInWithPassword: mock.signInWithPassword } },
}))
vi.mock('../../hooks/useAuth', () => ({ default: () => ({ user: mock.user }) }))
vi.mock('../../lib/oauthRedirectError', () => ({ consumeOAuthRedirectError: () => null }))

import { useAuthFlow } from './useAuthFlow'

function SignInHarness() {
  const flow = useAuthFlow()
  const location = useLocation()

  return (
    <>
      <output data-testid="path">{location.pathname}</output>
      <form onSubmit={flow.handleSignIn}>
        <input aria-label="Email" value={flow.email} onChange={event => flow.setEmail(event.target.value)} />
        <input aria-label="Password" value={flow.password} onChange={event => flow.setPassword(event.target.value)} />
        <button type="submit">Sign In</button>
      </form>
    </>
  )
}

afterEach(() => {
  mock.user = null
  mock.signInWithPassword.mockClear()
})

it('waits for the signed-in account to reach app auth state before leaving the form', async () => {
  const view = render(
    <MemoryRouter initialEntries={['/auth']}>
      <Routes>
        <Route path="/auth" element={<SignInHarness />} />
        <Route path="/" element={<output data-testid="workspace">Workspace</output>} />
      </Routes>
    </MemoryRouter>,
  )

  fireEvent.change(screen.getByRole('textbox', { name: 'Email' }), { target: { value: 'student@example.com' } })
  fireEvent.change(screen.getByRole('textbox', { name: 'Password' }), { target: { value: 'password' } })
  await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Sign In' })) })

  expect(mock.signInWithPassword).toHaveBeenCalledOnce()
  expect(screen.getByTestId('path').textContent).toBe('/auth')
  expect(screen.queryByTestId('workspace')).toBeNull()

  mock.user = { id: 'student-a' }
  view.rerender(
    <MemoryRouter initialEntries={['/auth']}>
      <Routes>
        <Route path="/auth" element={<SignInHarness />} />
        <Route path="/" element={<output data-testid="workspace">Workspace</output>} />
      </Routes>
    </MemoryRouter>,
  )
  await waitFor(() => expect(screen.getByTestId('workspace').textContent).toBe('Workspace'))
})
