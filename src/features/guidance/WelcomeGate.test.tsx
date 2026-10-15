// @vitest-environment jsdom
import { render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter, useLocation } from 'react-router-dom'
import { describe, expect, it, vi } from 'vitest'
import WelcomeGate from './WelcomeGate'
import { markWelcomeCompleteForSession } from './welcomeSession'

const auth = vi.hoisted(() => ({
  loading: false,
  user: { id: 'student-1', role: 'student' as const },
}))

vi.mock('../../hooks/useAuth', () => ({ default: () => auth }))

function createStorage(initial: Record<string, string> = {}): Storage {
  const values = new Map(Object.entries(initial))
  return {
    get length() { return values.size },
    clear: () => values.clear(),
    getItem: key => values.get(key) ?? null,
    key: index => Array.from(values.keys())[index] ?? null,
    removeItem: key => { values.delete(key) },
    setItem: (key, value) => { values.set(key, value) },
  }
}

const blockedStorage: Storage = {
  get length(): number { throw new Error('Storage blocked') },
  clear: (): void => { throw new Error('Storage blocked') },
  getItem: (): string | null => { throw new Error('Storage blocked') },
  key: (): string | null => { throw new Error('Storage blocked') },
  removeItem: (): void => { throw new Error('Storage blocked') },
  setItem: (): void => { throw new Error('Storage blocked') },
}

function LocationDisplay() {
  const location = useLocation()
  return <output data-testid="location">{location.pathname}{location.search}</output>
}

function GateFixture({ storage, path = '/tasks?new=1' }: { storage: Storage; path?: string }) {
  return (
    <MemoryRouter initialEntries={[path]}>
      <WelcomeGate storage={storage}><p>Workspace</p></WelcomeGate>
      <LocationDisplay />
    </MemoryRouter>
  )
}

describe('WelcomeGate', () => {
  it('redirects an unseen account to welcome with a safe return route', async () => {
    auth.user = { id: 'student-1', role: 'student' }
    render(<GateFixture storage={createStorage()} />)

    await waitFor(() => expect(screen.getByTestId('location').textContent).toBe('/welcome?returnTo=%2Ftasks'))
    expect(screen.queryByText('Workspace')).toBeNull()
  })

  it('keeps a seen account in its requested workspace', () => {
    auth.user = { id: 'student-1', role: 'student' }
    render(<GateFixture storage={createStorage({ 'devsched.welcome.v1.student-1': 'seen' })} />)

    expect(screen.getByText('Workspace')).not.toBeNull()
    expect(screen.getByTestId('location').textContent).toBe('/tasks?new=1')
  })

  it('uses account-scoped storage and suppresses a blocked-storage welcome only for this session', async () => {
    auth.user = { id: 'student-2', role: 'student' }
    const firstRender = render(<GateFixture storage={blockedStorage} />)

    await waitFor(() => expect(screen.getByTestId('location').textContent).toBe('/welcome?returnTo=%2Ftasks'))

    markWelcomeCompleteForSession('student-2', blockedStorage)
    firstRender.unmount()
    render(<GateFixture storage={blockedStorage} path="/tasks" />)

    expect(screen.getByText('Workspace')).not.toBeNull()
  })
})
