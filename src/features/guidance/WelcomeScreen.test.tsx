// @vitest-environment jsdom
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter, useLocation } from 'react-router-dom'
import { afterEach, describe, expect, it, vi } from 'vitest'
import WelcomeScreen from './WelcomeScreen'

const auth = vi.hoisted(() => ({
  user: { id: 'student-1', role: 'student' } as { id: string; role: 'student' | 'instructor' | 'admin' } | null,
  loading: false,
}))
const guidance = vi.hoisted(() => ({ startTour: vi.fn(), role: 'student' }))

vi.mock('../../hooks/useAuth', () => ({ default: () => auth }))
vi.mock('./useGuidance', () => ({ useGuidance: () => guidance }))

function createStorage(): Storage {
  const values = new Map<string, string>()
  return {
    get length() { return values.size },
    clear: () => values.clear(),
    getItem: key => values.get(key) ?? null,
    key: index => Array.from(values.keys())[index] ?? null,
    removeItem: key => { values.delete(key) },
    setItem: (key, value) => { values.set(key, value) },
  }
}

function LocationDisplay() {
  const location = useLocation()
  return <output data-testid="location">{location.pathname}{location.search}</output>
}

function WelcomeFixture({ storage, path = '/welcome?returnTo=%2Ftasks%3Fnew%3D1' }: { storage: Storage; path?: string }) {
  return (
    <MemoryRouter initialEntries={[path]}>
      <WelcomeScreen storage={storage} />
      <LocationDisplay />
    </MemoryRouter>
  )
}

afterEach(() => {
  auth.user = { id: 'student-1', role: 'student' }
  auth.loading = false
  guidance.startTour.mockReset()
})

describe('WelcomeScreen', () => {
  it('waits for the authenticated role before exposing welcome actions', () => {
    auth.user = null
    auth.loading = true
    const view = render(<WelcomeFixture storage={createStorage()} />)

    expect(screen.queryByRole('button', { name: 'Open my workspace' })).toBeNull()
    expect(screen.queryByText('Keep coursework moving')).toBeNull()

    auth.user = { id: 'instructor-1', role: 'instructor' }
    auth.loading = false
    view.rerender(<WelcomeFixture storage={createStorage()} />)

    expect(screen.getByText('Guide course work')).not.toBeNull()
    expect(screen.getByRole('button', { name: 'Open my workspace' })).not.toBeNull()
  })

  it('moves keyboard focus into the welcome flow', async () => {
    render(<WelcomeFixture storage={createStorage()} />)

    await waitFor(() => expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Open my workspace' })))
  })

  it('marks welcome complete and returns to a safe workspace route', async () => {
    auth.user = { id: 'student-1', role: 'student' }
    const storage = createStorage()
    render(<WelcomeFixture storage={storage} />)

    expect(screen.getByRole('heading', { name: /welcome to devsched/i })).not.toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Open my workspace' }))

    await waitFor(() => expect(screen.getByTestId('location').textContent).toBe('/tasks'))
    expect(storage.getItem('devsched.welcome.v1.student-1')).toBe('seen')
  })

  it.each([
    ['student', 'Keep coursework moving'],
    ['instructor', 'Guide course work'],
    ['admin', 'Oversee academic operations'],
  ] as const)('uses the approved %s capability summary', (role, capability) => {
    auth.user = { id: `${role}-1`, role }
    render(<WelcomeFixture storage={createStorage()} />)

    expect(screen.getByText(capability)).not.toBeNull()
  })

  it('marks completion before starting the optional tour', () => {
    auth.user = { id: 'student-3', role: 'student' }
    const storage = createStorage()
    render(<WelcomeFixture storage={storage} path="/welcome?returnTo=%2Fprojects" />)

    fireEvent.click(screen.getByRole('button', { name: 'Take a quick tour' }))

    expect(storage.getItem('devsched.welcome.v1.student-3')).toBe('seen')
    expect(guidance.startTour).toHaveBeenCalledWith({ pathname: '/projects', search: '' })
  })

  it('lets a user skip without punitive copy', async () => {
    auth.user = { id: 'student-4', role: 'student' }
    render(<WelcomeFixture storage={createStorage()} />)

    fireEvent.click(screen.getByRole('button', { name: 'Skip for now' }))

    await waitFor(() => expect(screen.getByTestId('location').textContent).toBe('/tasks'))
  })
})
