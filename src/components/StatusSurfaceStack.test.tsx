// @vitest-environment jsdom
import { act, cleanup, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import StatusSurfaceStack from './StatusSurfaceStack'

vi.mock('./NotificationPermissionPrompt', () => ({
  default: ({ suppressed }: { suppressed?: boolean }) => suppressed ? null : <div>Enable Notifications</div>,
}))
vi.mock('./OfflineSyncPanel', () => ({
  default: ({ suppressed }: { suppressed?: boolean }) => suppressed ? null : <div>Offline changes</div>,
}))
vi.mock('./OfflineIndicator', () => ({
  default: ({ suppressed }: { suppressed?: boolean }) => suppressed ? null : <div>Offline connection</div>,
}))

const localValues = new Map<string, string>()

function dispatchBeforeInstallPrompt() {
  const event = new Event('beforeinstallprompt', { cancelable: true }) as Event & {
    prompt: () => Promise<void>
    userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
  }
  event.prompt = vi.fn().mockResolvedValue(undefined)
  event.userChoice = Promise.resolve({ outcome: 'dismissed' })
  act(() => window.dispatchEvent(event))
}

describe('StatusSurfaceStack', () => {
  beforeEach(() => {
    localValues.clear()
    vi.stubGlobal('localStorage', {
      getItem: (key: string) => localValues.get(key) ?? null,
      setItem: (key: string, value: string) => { localValues.set(key, value) },
      removeItem: (key: string) => { localValues.delete(key) },
    })
    vi.stubGlobal('matchMedia', vi.fn().mockReturnValue({ matches: false }))
  })

  afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  })

  it('keeps visible status surfaces together in a stable stack', async () => {
    render(<StatusSurfaceStack suppressed={false} />)
    dispatchBeforeInstallPrompt()

    await screen.findByText('Install DevSched')
    const stack = screen.getByTestId('status-surface-stack').textContent ?? ''
    expect(stack.indexOf('Install DevSched')).toBeLessThan(stack.indexOf('Enable Notifications'))
    expect(stack.indexOf('Enable Notifications')).toBeLessThan(stack.indexOf('Offline changes'))
    expect(stack.indexOf('Offline changes')).toBeLessThan(stack.indexOf('Offline connection'))
  })

  it('defers status surfaces while retaining the native install listener', async () => {
    const addEventListener = vi.spyOn(window, 'addEventListener')
    render(<StatusSurfaceStack suppressed />)

    expect(addEventListener).toHaveBeenCalledWith('beforeinstallprompt', expect.any(Function))
    dispatchBeforeInstallPrompt()

    await waitFor(() => expect(screen.queryByText('Install DevSched')).toBeNull())
    expect(screen.queryByText('Enable Notifications')).toBeNull()
    expect(screen.queryByText('Offline changes')).toBeNull()
    expect(screen.queryByText('Offline connection')).toBeNull()
    expect(screen.getByTestId('status-surface-stack').childElementCount).toBe(0)
  })
  it('reserves the actual visible status height and releases it when suppressed', () => {
    let resized: (() => void) | undefined
    vi.stubGlobal('ResizeObserver', class { constructor(callback: () => void) { resized = callback } observe() {} disconnect() {} })
    const view = render(<StatusSurfaceStack suppressed={false} />)
    const stack = screen.getByTestId('status-surface-stack')
    stack.style.bottom = '16px'
    stack.getBoundingClientRect = () => ({ height: 120 } as DOMRect)
    act(() => resized?.())
    expect(document.documentElement.style.getPropertyValue('--ds-status-clearance')).toBe('152px')
    view.rerender(<StatusSurfaceStack suppressed />)
    expect(document.documentElement.style.getPropertyValue('--ds-status-clearance')).toBe('0px')
    view.unmount()
    expect(document.documentElement.style.getPropertyValue('--ds-status-clearance')).toBe('')
  })

})
