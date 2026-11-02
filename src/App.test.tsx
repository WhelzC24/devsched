// @vitest-environment jsdom
import { render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { afterEach, describe, expect, it, vi } from 'vitest'

const statusFailure = vi.hoisted(() => ({ broken: false }))
vi.mock('./components/StatusSurfaceStack', () => ({
  default: ({ suppressed }: { suppressed: boolean }) => {
    if (statusFailure.broken) throw new TypeError('Failed to fetch dynamically imported module: /assets/StatusSurfaceStack.js')
    return <output data-testid="status-stack">{String(suppressed)}</output>
  },
}))
vi.mock('./components/UpdateToast', () => ({
  default: ({ suppressed }: { suppressed: boolean }) => <output data-testid="update-registrar">{String(suppressed)}</output>,
}))
vi.mock('./features/guidance/useGuidance', () => ({
  useGuidance: () => ({ isGuidanceVisible: false }),
}))
const auth = vi.hoisted(() => ({
  user: null as { id: string; role: 'student' | 'instructor' | 'admin' } | null,
  loading: false,
  recoveryAccountId: null as string | null,
  admission: { state: 'active', request: null, requiresPassword: false },
}))

vi.mock('./hooks/useAuth', () => ({
  default: () => auth,
  AuthProvider: ({ children }: { children: React.ReactNode }) => children,
}))
const welcome = vi.hoisted(() => ({ seen: true, completedInSession: false }))

vi.mock('./features/guidance/guidance', () => ({
  readWelcomeState: () => ({ seen: welcome.seen, persistent: true }),
}))
vi.mock('./features/guidance/welcomeSession', () => ({
  hasWelcomeCompletionInSession: () => welcome.completedInSession,
}))
vi.mock('./features/app-shell/AppShell', () => ({ default: () => null }))

import * as AppModule from './App'
import { toastOffset } from './components/toastOffset'

const { ChromeOverlays } = AppModule

describe('ChromeOverlays', async () => {
  afterEach(() => {
    auth.user = null
    auth.recoveryAccountId = null
    welcome.seen = true
    welcome.completedInSession = false
  })

  it('reserves header clearance for desktop toasts', async () => {
    expect(toastOffset).toEqual({
      top: 'calc(3.5rem + env(safe-area-inset-top))',
      right: '1rem',
    })
  })

  it('keeps the service-worker registrar mounted while auth feedback is suppressed', async () => {
    auth.user = null
    render(<MemoryRouter initialEntries={['/auth']}><ChromeOverlays /></MemoryRouter>)

    expect(screen.getByTestId('update-registrar').textContent).toBe('true')
    expect(screen.queryByTestId('status-stack')).toBeNull()
  })

  it('suppresses PWA prompts on a protected route until authentication resolves', async () => {
    auth.user = null
    render(<MemoryRouter initialEntries={['/tasks']}><ChromeOverlays /></MemoryRouter>)

    expect(screen.getByTestId('update-registrar').textContent).toBe('true')
    expect((await screen.findByTestId('status-stack')).textContent).toBe('true')
  })

  it('suppresses PWA prompts while a first-time account is redirected to Welcome', async () => {
    auth.user = { id: 'student-1', role: 'student' }
    welcome.seen = false
    render(<MemoryRouter initialEntries={['/tasks']}><ChromeOverlays /></MemoryRouter>)

    expect(screen.getByTestId('update-registrar').textContent).toBe('true')
    expect((await screen.findByTestId('status-stack')).textContent).toBe('true')
  })

  it('shows PWA prompts after authentication', async () => {
    auth.user = { id: 'student-1', role: 'student' }
    render(<MemoryRouter initialEntries={['/tasks']}><ChromeOverlays /></MemoryRouter>)

    expect(screen.getByTestId('update-registrar').textContent).toBe('false')
    expect((await screen.findByTestId('status-stack')).textContent).toBe('false')
  })
})

it('hands legacy auth callbacks to recovery before welcome or dashboard routing', async () => {
  auth.recoveryAccountId = 'student-a'
  const { AppContent } = AppModule
  render(<MemoryRouter initialEntries={['/auth']}><Routes><Route path="/auth" element={<AppContent />} /><Route path="/auth/reset-password" element={<p>Recovery form</p>} /></Routes></MemoryRouter>)
  expect(await screen.findByText('Recovery form')).toBeTruthy()
})

it('holds an invited account at activation even if its role and admission are already active', async () => {
  auth.user = { id: 'invited', role: 'student' }; auth.recoveryAccountId = null; auth.admission.requiresPassword = true
  try {
    const { AppContent } = AppModule
    render(<MemoryRouter initialEntries={['/tasks']}><Routes><Route path="/tasks" element={<AppContent />} /><Route path="/auth/activate" element={<p>Activation required</p>} /></Routes></MemoryRouter>)
    expect(await screen.findByText('Activation required')).toBeTruthy()
  } finally { auth.admission.requiresPassword = false; auth.user = null }
})

it('keeps the workspace and worker registrar mounted when the lazy status subtree fails', async () => {
  statusFailure.broken = true
  const error = vi.spyOn(console, 'error').mockImplementation(() => {})
  try {
    render(<MemoryRouter initialEntries={['/tasks']}><p>Workspace remains available</p><ChromeOverlays /></MemoryRouter>)
    expect((await screen.findByRole('alert')).textContent).toContain('Something went wrong loading app status')
    expect(screen.getByRole('button', { name: 'Reload page' })).toBeTruthy()
    expect(screen.getByText('Workspace remains available')).toBeTruthy()
    expect(screen.getByTestId('update-registrar')).toBeTruthy()
  } finally { statusFailure.broken = false; error.mockRestore() }
})
