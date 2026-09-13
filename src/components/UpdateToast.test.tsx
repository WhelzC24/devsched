// @vitest-environment jsdom
import { render, cleanup } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import UpdateToast from './UpdateToast'

const { useRegisterSW, toast } = vi.hoisted(() => ({ useRegisterSW: vi.fn(), toast: vi.fn() }))

vi.mock('virtual:pwa-register/react', () => ({ useRegisterSW }))
vi.mock('sonner', () => ({ toast }))
vi.mock('lucide-react', () => ({ RefreshCw: () => null }))

describe('UpdateToast', () => {
  beforeEach(() => {
    Object.defineProperty(navigator, 'serviceWorker', { configurable: true, value: { addEventListener: vi.fn() } })
    useRegisterSW.mockReturnValue({
      offlineReady: [false, vi.fn()],
      needRefresh: [true, vi.fn()],
      updateServiceWorker: vi.fn().mockResolvedValue(undefined),
    })
  })

  afterEach(() => {
    cleanup()
    vi.clearAllMocks()
  })

  it('uses the service worker controlling callback for reloads after an OAuth redirect', async () => {
    render(<UpdateToast />)

    const options = useRegisterSW.mock.calls[0][0]
    expect(options.onNeedReload).toEqual(expect.any(Function))

    const update = useRegisterSW.mock.results[0].value.updateServiceWorker
    const setNeedRefresh = useRegisterSW.mock.results[0].value.needRefresh[1]
    const notification = toast.mock.calls[0][1]

    notification.action.onClick()
    expect(setNeedRefresh).toHaveBeenCalledWith(false)
    expect(update).toHaveBeenCalledOnce()

    // The callback is owned by vite-plugin-pwa's controlling event, so an
    // OAuth navigation cannot race a second navigator.serviceWorker listener.
    expect(navigator.serviceWorker.addEventListener).not.toHaveBeenCalled()
  })
})
