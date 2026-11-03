// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom'
import { afterEach, expect, it, vi } from 'vitest'

const mock = vi.hoisted(() => ({
  user: null as { id: string } | null,
  ready: true,
  signInWithPassword: vi.fn(async () => ({
    data: { user: { id: 'student-a' } },
    error: null,
  })),
}))

vi.mock('../../lib/supabase', () => ({
  supabase: { auth: { signInWithPassword: mock.signInWithPassword } },
}))
vi.mock('../../hooks/useAuth', () => ({ default: () => ({ user: mock.user, loading: !mock.ready, admissionLoading: !mock.ready, profileLoading: !mock.ready }) }))
vi.mock('../../lib/oauthRedirectError', () => ({ consumeOAuthRedirectError: () => null }))

import { useAuthFlow } from './useAuthFlow'
import { saveCourseJoinIntent } from './courseJoinIntent'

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
        <output data-testid="loading">{String(flow.loading)}</output>
        {flow.error && <div role="alert">{flow.error}</div>}
      </form>
    </>
  )
}

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
  mock.user = null
  mock.ready = true
  mock.signInWithPassword.mockReset()
  mock.signInWithPassword.mockResolvedValue({ data: { user: { id: 'student-a' } }, error: null })
})

it('releases loading after a rejected request and explains offline failures', async () => {
  vi.stubGlobal('navigator', { onLine: false })
  mock.signInWithPassword.mockRejectedValueOnce(new TypeError('Failed to fetch'))
  render(<MemoryRouter><SignInHarness /></MemoryRouter>)
  await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Sign In' })) })
  expect((await screen.findByRole('alert')).textContent).toBe('You are offline. Connect to the internet and try again.')
  expect(screen.getByTestId('loading').textContent).toBe('false')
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
  expect(screen.getByTestId('loading').textContent).toBe('true')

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

function restoredSignIn(entry = '/auth?view=signin') {
  return <MemoryRouter initialEntries={[entry]}><Routes>
    <Route path="/auth" element={<SignInHarness />} />
    <Route path="/" element={<output data-testid="workspace">Workspace</output>} />
  </Routes></MemoryRouter>
}

it('resumes a restored session after a document reload without a second password submission', async () => {
  mock.user = { id: 'student-a' }
  mock.ready = false
  const view = render(restoredSignIn())
  expect(screen.queryByTestId('workspace')).toBeNull()
  mock.ready = true
  view.rerender(restoredSignIn())
  await waitFor(() => expect(screen.getByTestId('workspace')).toBeTruthy())
  expect(mock.signInWithPassword).not.toHaveBeenCalled()
})
it('returns a signed-in student to the remembered course entry rather than losing it at the dashboard', async () => {
  const store = new Map<string, string>()
  vi.stubGlobal('localStorage', { getItem: (key: string) => store.get(key) ?? null, setItem: (key: string, value: string) => store.set(key, value), removeItem: (key: string) => store.delete(key) })
  saveCourseJoinIntent({ courseId: '10000000-0000-4000-8000-000000000001', name: 'Capstone', instructorName: 'Teacher', code: 'ABC123' })
  mock.user = { id: 'student-a' }
  render(<MemoryRouter initialEntries={['/auth?view=signin']}><Routes><Route path="/auth" element={<SignInHarness />} /><Route path="/auth/join-course" element={<p>Remembered course entry</p>} /></Routes></MemoryRouter>)
  await screen.findByText('Remembered course entry')
})

it.each(['intro', 'signup', 'confirm-email'])('preserves explicit %s intent with a restored session', view => {
  mock.user = { id: 'student-a' }
  render(restoredSignIn(`/auth?view=${view}`))
  expect(screen.queryByTestId('workspace')).toBeNull()
})

it.each(['notice=password-updated', 'code=confirmation-code'])('preserves auth message/callback %s with a restored session', query => {
  mock.user = { id: 'student-a' }
  render(restoredSignIn(`/auth?view=signin&${query}`))
  expect(screen.queryByTestId('workspace')).toBeNull()
})
