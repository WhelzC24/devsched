// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import InstallPrompt from '../components/InstallPrompt'
import Help from './Help'

vi.mock('../features/guidance/useGuidance', () => ({ useGuidance: () => ({ startTour: vi.fn() }) }))

const localValues = new Map<string, string>()

describe('Help PWA installation', () => {
  beforeEach(() => {
    localValues.clear()
    vi.stubGlobal('localStorage', {
      getItem: (key: string) => localValues.get(key) ?? null,
      setItem: (key: string, value: string) => { localValues.set(key, value) },
      removeItem: (key: string) => { localValues.delete(key) },
    })
    vi.stubGlobal('matchMedia', () => ({ matches: false }))
  })

  afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
  })

  it('reopens a dismissed install prompt from Help', async () => {
    render(<><InstallPrompt /><Help /></>)

    const event = new Event('beforeinstallprompt', { cancelable: true }) as Event & {
      prompt: () => Promise<void>
      userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
    }
    event.prompt = vi.fn().mockResolvedValue(undefined)
    event.userChoice = Promise.resolve({ outcome: 'dismissed' })
    act(() => window.dispatchEvent(event))

    await screen.findByRole('status')
    fireEvent.click(screen.getByRole('button', { name: 'Dismiss install prompt' }))
    await waitFor(() => expect(screen.queryByRole('status')).toBeNull())

    fireEvent.click(screen.getByRole('button', { name: 'Install DevSched' }))

    await screen.findByRole('status')
    expect(localValues.get('devsched-install-dismissed')).toBeUndefined()
  })

  it('shows manual install guidance when the browser offers no install event', async () => {
    render(<><InstallPrompt /><Help /></>)

    fireEvent.click(screen.getByRole('button', { name: 'Install DevSched' }))

    expect((await screen.findByRole('status')).textContent).toMatch(/browser menu/i)
  })
})
