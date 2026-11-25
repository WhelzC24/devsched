// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter, useLocation, useNavigate } from 'react-router-dom'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
const mock = vi.hoisted(() => ({
  signup: vi.fn(), resend: vi.fn(), session: vi.fn(), update: vi.fn(), profile: vi.fn(),
}))
vi.mock('../../hooks/useAuth', () => ({ default: () => ({ user: null, needsOnboarding: true, loading: false }) }))
vi.mock('../../lib/profilePii', () => ({ getCurrentProfile: mock.profile }))
vi.mock('../../lib/supabase', () => ({ supabase: {
  auth: { signUp: mock.signup, resend: mock.resend, getSession: mock.session },
  from: () => ({ update: () => ({ eq: mock.update }) }),
} }))
vi.mock('../../components/AuthLoading', () => ({ default: () => null }))
vi.mock('framer-motion', () => ({
  useReducedMotion: () => true,
  AnimatePresence: ({ children }: { children: React.ReactNode }) => children,
  motion: { div: ({ children }: { children: React.ReactNode }) => <div>{children}</div> },
}))
import AuthScreen from './AuthScreen'
import { savePendingSignup } from './authView'
function Location() { const navigate = useNavigate(); return <><output data-testid="auth-location">{useLocation().search}</output><button onClick={() => navigate(-1)}>Browser back</button><button onClick={() => navigate(1)}>Browser forward</button></> }
function show(path = '/auth?view=signin') { return render(<MemoryRouter initialEntries={[path]}><AuthScreen /><Location /></MemoryRouter>) }
beforeEach(() => {
  vi.stubEnv('DEV', false)
  vi.stubEnv('VITE_SHOW_DEMO_CREDENTIALS', 'false')
  window.history.replaceState({}, '', '/auth?view=signin')
  vi.stubGlobal('localStorage', { getItem: () => null, setItem: vi.fn(), removeItem: vi.fn() })
  savePendingSignup(null)
  mock.signup.mockResolvedValue({ data: { user: { id: 'new-student' }, session: null }, error: null })
  mock.resend.mockResolvedValue({ error: null })
  mock.session.mockResolvedValue({ data: { session: null } })
  mock.update.mockResolvedValue({ error: null })
  mock.profile.mockResolvedValue({ id: 'new-student', onboarding_completed: true })
})
afterEach(() => { cleanup(); vi.unstubAllGlobals(); vi.unstubAllEnvs(); vi.clearAllMocks() })

it('introduces registration with the same instructor approval boundary as the form', async () => {
  show('/auth?view=intro')
  expect(screen.getByText('Students can register. Instructors can request access for school approval.')).toBeTruthy()
  fireEvent.click(screen.getByRole('button', { name: 'Create an account' }))
  expect(await screen.findByRole('heading', { name: 'Create an account' })).toBeTruthy()
  expect(screen.getByRole('radio', { name: 'Instructor' })).toBeTruthy()
  expect(screen.queryByRole('heading', { name: 'Welcome back' })).toBeNull()
  expect(document.activeElement?.textContent).toBe('Create an account')
})

it('opens registration from its URL and supplies password-manager field semantics', () => {
  show('/auth?view=signup')
  expect(screen.getByLabelText('Full Name').getAttribute('autocomplete')).toBe('name')
  expect(screen.getByLabelText('Email').getAttribute('autocomplete')).toBe('username')
  expect(screen.getByLabelText('Password').getAttribute('autocomplete')).toBe('new-password')
})

it('honors an explicit introduction link for a returning visitor', () => {
  vi.stubGlobal('localStorage', { getItem: (key: string) => key === 'devsched-auth-intro-seen' ? '1' : null, setItem: vi.fn(), removeItem: vi.fn() })
  show('/auth?view=intro')
  expect(screen.getByRole('heading', { name: 'Make room for the work that matters.' })).toBeTruthy()
  expect(screen.queryByLabelText('Password')).toBeNull()
})

it('explains an unusable callback instead of silently returning to the introduction', () => {
  show('/auth?code=unusable-callback')
  expect(screen.getByRole('alert').textContent).toContain('same browser')
  expect(screen.getByRole('button', { name: 'Forgot password?' })).toBeTruthy()
})

it('conceals and clears the password on a mode change, preserves email, and restores focus', async () => {
  show()
  fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'student@example.invalid' } })
  fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'do-not-carry' } })
  fireEvent.click(screen.getByRole('button', { name: 'Show password' }))
  fireEvent.click(screen.getByRole('button', { name: 'Create an account' }))
  await screen.findByLabelText('Full Name')
  expect((screen.getByLabelText('Password') as HTMLInputElement).value).toBe('')
  expect(screen.getByLabelText('Password').getAttribute('type')).toBe('password')
  expect((screen.getByLabelText('Email') as HTMLInputElement).value).toBe('student@example.invalid')
  expect(document.activeElement?.textContent).toBe('Create an account')
})

it('does not restore password drafts or visibility through browser history', async () => {
  show()
  fireEvent.click(screen.getByRole('button', { name: 'Create an account' }))
  fireEvent.change(await screen.findByLabelText('Password'), { target: { value: 'do-not-restore' } })
  fireEvent.click(screen.getByRole('button', { name: 'Show password' }))
  fireEvent.click(screen.getByRole('button', { name: 'Browser back' }))
  expect((screen.getByLabelText('Password') as HTMLInputElement).value).toBe('')
  fireEvent.click(screen.getByRole('button', { name: 'Browser forward' }))
  expect((screen.getByLabelText('Password') as HTMLInputElement).value).toBe('')
  expect(screen.getByLabelText('Password').getAttribute('type')).toBe('password')
})

it('clears a password when history leaves the form for the introduction', () => {
  show('/auth?view=intro')
  fireEvent.click(screen.getByRole('button', { name: 'Sign in to DevSched' }))
  fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'discard-this-draft' } })
  fireEvent.click(screen.getByRole('button', { name: 'Browser back' }))
  fireEvent.click(screen.getByRole('button', { name: 'Browser forward' }))
  expect((screen.getByLabelText('Password') as HTMLInputElement).value).toBe('')
})

it('validates signup before sending, then shows explicit confirmation even when storage writes fail', async () => {
  vi.stubGlobal('localStorage', { getItem: () => null, setItem() { throw new DOMException('Blocked', 'SecurityError') }, removeItem() {} })
  show('/auth?view=signup')
  fireEvent.change(screen.getByLabelText('Full Name'), { target: { value: 'Student Example' } })
  fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'student@example.invalid' } })
  fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'short' } })
  fireEvent.click(screen.getByRole('button', { name: 'Create Account' }))
  expect(mock.signup).not.toHaveBeenCalled()
  expect((await screen.findByRole('alert')).textContent).toContain('6')
  fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'a-new-password' } })
  fireEvent.click(screen.getByRole('button', { name: 'Create Account' }))
  await screen.findByRole('heading', { name: 'Check your email' })
  expect(screen.getByTestId('auth-location').textContent).toContain('view=confirm-email')
  fireEvent.click(screen.getByRole('button', { name: 'Resend email' }))
  await waitFor(() => expect(mock.resend).toHaveBeenCalledTimes(1))
  expect((screen.getByRole('button', { name: /resend/i }) as HTMLButtonElement).disabled).toBe(true)
})

it('resumes Student ID setup from authenticated onboarding URL without creating another account', async () => {
  mock.session.mockResolvedValue({ data: { session: { user: { id: 'new-student' } } } })
  show('/auth?onboarding=true')
  const id = await screen.findByLabelText('Student ID Number')
  fireEvent.change(id, { target: { value: '123' } })
  fireEvent.click(screen.getByRole('button', { name: 'Complete Setup' }))
  expect((await screen.findByRole('alert')).textContent).toContain('6 digits')
  expect(mock.update).not.toHaveBeenCalled()
  expect(mock.signup).not.toHaveBeenCalled()
})

it('honors a longer server resend cooldown and requires an explicit retry', async () => {
  savePendingSignup({ email: 'student@example.invalid', resendAt: 0 })
  mock.resend.mockResolvedValue({ error: { status: 429, message: 'For security purposes, you can only request this after 120 seconds.' } })
  show('/auth?view=confirm-email')
  // A reload can recover the address hint; it must never send automatically.
  expect(mock.resend).not.toHaveBeenCalled()
  fireEvent.click(screen.getByRole('button', { name: 'Resend email' }))
  await waitFor(() => expect(screen.getByRole('button', { name: 'Resend email (120s)' })).toBeTruthy())
  expect(screen.getByRole('alert').textContent).toContain('wait')
})

it('does not claim onboarding completion when the saved profile cannot be confirmed', async () => {
  mock.session.mockResolvedValue({ data: { session: { user: { id: 'new-student' } } } })
  mock.profile.mockResolvedValue({ id: 'new-student', onboarding_completed: false })
  show('/auth?onboarding=true')
  await waitFor(() => expect((screen.getByRole('button', { name: 'Complete Setup' }) as HTMLButtonElement).disabled).toBe(false))
  fireEvent.change(screen.getByLabelText('Student ID Number'), { target: { value: '123456' } })
  fireEvent.click(screen.getByRole('button', { name: 'Complete Setup' }))
  await screen.findByRole('alert')
  expect(screen.queryByText(/Student ID saved/)).toBeNull()
  expect(screen.getByTestId('auth-location').textContent).toContain('onboarding=true')
})
