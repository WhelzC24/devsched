// @vitest-environment jsdom
import { act, cleanup, render, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import UpdateToast from './UpdateToast'
import { updateNoticeKey } from './updateNotice'
import { recoverCdnAccess } from '../lib/pwa/cdnRecovery'

const { useRegisterSW, toast } = vi.hoisted(() => {
  type UpdateNotice = { action: { onClick: (event?: { preventDefault: () => void }) => void } }
  const toast = Object.assign(vi.fn<(title: string, notice: UpdateNotice) => string>(() => 'update-toast'), { dismiss: vi.fn() })
  return { useRegisterSW: vi.fn(), toast }
})
const fetchWorker = vi.hoisted(() => vi.fn())

vi.mock('virtual:pwa-register/react', () => ({ useRegisterSW }))
vi.mock('sonner', () => ({ toast }))
vi.mock('lucide-react', () => ({ RefreshCw: () => null }))
vi.mock('../lib/pwa/cdnRecovery', () => ({ CDN_RECOVERY_PATH: '/api/pwa-recovery.html', recoverCdnAccess: vi.fn() }))

type Registration = { waiting?: { scriptURL: string }; update: ReturnType<typeof vi.fn> }

const state = {
  needRefresh: false,
  setNeedRefresh: vi.fn(),
  updateServiceWorker: vi.fn().mockResolvedValue(undefined),
}

function registration(scriptURL: string): Registration {
  return { waiting: { scriptURL }, update: vi.fn() }
}

function workerSource(source: string) {
  return { ok: true, text: vi.fn().mockResolvedValue(source) }
}

function renderWithWaitingWorker(scriptURL: string, suppressed = false) {
  state.needRefresh = false
  const view = render(<UpdateToast suppressed={suppressed} />)
  const options = useRegisterSW.mock.calls.at(-1)?.[0]
  if (!options) throw new Error('Expected service worker registration options')
  act(() => {
    options.onRegisteredSW('/sw.js', registration(scriptURL))
    state.needRefresh = true
    view.rerender(<UpdateToast suppressed={suppressed} />)
  })
  return { ...view, options }
}

describe('UpdateToast', () => {
  beforeEach(() => {
    sessionStorage.clear()
    state.needRefresh = false
    state.setNeedRefresh.mockReset()
    state.updateServiceWorker.mockReset().mockResolvedValue(undefined)
    toast.mockReset().mockReturnValue('update-toast')
    toast.dismiss.mockReset()
    fetchWorker.mockReset().mockResolvedValue(workerSource('worker revision A'))
    vi.mocked(recoverCdnAccess).mockReset().mockResolvedValue('restored')
    vi.stubGlobal('fetch', fetchWorker)
    useRegisterSW.mockImplementation(() => ({
      offlineReady: [false, vi.fn()],
      needRefresh: [state.needRefresh, state.setNeedRefresh],
      updateServiceWorker: state.updateServiceWorker,
    }))
    Object.defineProperty(navigator, 'serviceWorker', { configurable: true, value: { addEventListener: vi.fn(), removeEventListener: vi.fn() } })
  })

  afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
    vi.clearAllMocks()
  })

  it('shows a waiting worker only once per session', async () => {
    const workerUrl = 'https://devsched.dcsbisu.com/sw.js'
    expect(updateNoticeKey(workerUrl)).toBe(`devsched.update-notice.${workerUrl}`)

    const first = renderWithWaitingWorker(workerUrl)
    await waitFor(() => expect(toast).toHaveBeenCalledTimes(1))
    expect(sessionStorage.length).toBe(1)

    first.unmount()
    toast.mockClear()
    renderWithWaitingWorker(workerUrl)
    await waitFor(() => expect(toast).not.toHaveBeenCalled())
  })

  it('recovers initial registration errors and preserves user-controlled activation', async () => {
    const waiting = { scriptURL: '/sw.js', postMessage: vi.fn() }
    const reg = Object.assign(new EventTarget(), { waiting, update: vi.fn().mockResolvedValue(undefined) })
    Object.defineProperty(navigator, 'onLine', { configurable: true, value: true })
    Object.defineProperty(document, 'visibilityState', { configurable: true, value: 'visible' })
    Object.defineProperty(navigator, 'serviceWorker', { configurable: true, value: {
      getRegistration: vi.fn().mockResolvedValue(reg), addEventListener: vi.fn(), removeEventListener: vi.fn(),
    } })
    const view = render(<UpdateToast />)
    const options = useRegisterSW.mock.calls.at(-1)?.[0]
    act(() => options.onRegisterError(new Error('Service worker HTTP 403')))
    await waitFor(() => expect(state.setNeedRefresh).toHaveBeenCalledWith(true))
    expect(waiting.postMessage).not.toHaveBeenCalled()
    state.needRefresh = true
    view.rerender(<UpdateToast />)
    await waitFor(() => expect(toast).toHaveBeenCalled())
    act(() => toast.mock.calls.at(-1)![1].action.onClick())
    expect(waiting.postMessage).toHaveBeenCalledWith({ type: 'SKIP_WAITING' })
  })

  it('keeps manual verification available until the connection is restored', async () => {
    vi.mocked(recoverCdnAccess).mockResolvedValue('failed')
    const open = vi.spyOn(window, 'open').mockReturnValue(null)
    const preventDefault = vi.fn()
    render(<UpdateToast />)
    const options = useRegisterSW.mock.calls.at(-1)?.[0]
    act(() => options.onRegisterError(new Error('403')))
    await waitFor(() => expect(toast).toHaveBeenCalledWith('Secure updates need verification', expect.any(Object)))
    act(() => toast.mock.calls.at(-1)![1].action.onClick({ preventDefault }))
    expect(preventDefault).toHaveBeenCalled()
    expect(open).toHaveBeenCalledWith('/api/pwa-recovery.html', '_blank', 'noopener,noreferrer')
  })

  it('shows a later worker revision even when its script URL is unchanged', async () => {
    const workerUrl = 'https://devsched.dcsbisu.com/sw.js'
    fetchWorker.mockReset()
      .mockResolvedValueOnce(workerSource('worker revision A'))
      .mockResolvedValueOnce(workerSource('worker revision B'))

    const first = renderWithWaitingWorker(workerUrl)
    await waitFor(() => expect(toast).toHaveBeenCalledTimes(1))

    first.unmount()
    toast.mockClear()
    renderWithWaitingWorker(workerUrl)

    await waitFor(() => expect(toast).toHaveBeenCalledTimes(1))
  })

  it('waits for the actual waiting worker instead of seeding a prompt from the active worker', async () => {
    const activeWorkerUrl = 'https://devsched.dcsbisu.com/sw.js?v=active'
    const waitingWorkerUrl = 'https://devsched.dcsbisu.com/sw.js?v=waiting'
    let resolveActiveWorker: ((response: ReturnType<typeof workerSource>) => void) | undefined
    fetchWorker.mockImplementation((url: string) => {
      if (url === activeWorkerUrl) {
        return new Promise(resolve => { resolveActiveWorker = resolve })
      }
      return Promise.resolve(workerSource('waiting worker'))
    })
    Object.defineProperty(navigator, 'serviceWorker', {
      configurable: true,
      value: {
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
        getRegistration: vi.fn().mockResolvedValue(registration(waitingWorkerUrl)),
      },
    })

    const view = render(<UpdateToast />)
    const options = useRegisterSW.mock.calls.at(-1)?.[0]
    if (!options) throw new Error('Expected service worker registration options')
    act(() => {
      options.onRegisteredSW(activeWorkerUrl, { update: vi.fn() })
      state.needRefresh = true
      view.rerender(<UpdateToast />)
      options.onNeedRefresh()
    })

    await waitFor(() => expect(toast).toHaveBeenCalledTimes(1))
    await act(async () => { resolveActiveWorker?.(workerSource('active worker')) })

    expect(toast).toHaveBeenCalledTimes(1)
    expect(fetchWorker).toHaveBeenCalledTimes(1)
  })

  it('defers visual update feedback while suppressed and clears the marker when the worker controls the page', async () => {
    const workerUrl = 'https://devsched.dcsbisu.com/sw.js?v=43'
    const view = renderWithWaitingWorker(workerUrl, true)

    await waitFor(() => expect(toast).not.toHaveBeenCalled())
    expect(sessionStorage.length).toBe(0)

    view.rerender(<UpdateToast suppressed={false} />)
    await waitFor(() => expect(toast).toHaveBeenCalledTimes(1))

    const controllerChange = (navigator.serviceWorker.addEventListener as ReturnType<typeof vi.fn>).mock.calls
      .find(([event]) => event === 'controllerchange')?.[1] as (() => void)
    act(() => controllerChange())
    expect(sessionStorage.length).toBe(0)
  })

  it('dismisses an existing update notice while guidance is visible and restores it afterward', async () => {
    const view = renderWithWaitingWorker('https://devsched.dcsbisu.com/sw.js?v=45')
    await waitFor(() => expect(toast).toHaveBeenCalledTimes(1))

    view.rerender(<UpdateToast suppressed />)

    await waitFor(() => expect(toast.dismiss).toHaveBeenCalledWith('update-toast'))
    expect(state.setNeedRefresh).not.toHaveBeenCalledWith(false)

    view.rerender(<UpdateToast suppressed={false} />)
    await waitFor(() => expect(toast).toHaveBeenCalledTimes(2))
  })

  it('uses the service worker callback for reload after an accepted update action', async () => {
    const { options } = renderWithWaitingWorker('https://devsched.dcsbisu.com/sw.js?v=44')
    await waitFor(() => expect(toast).toHaveBeenCalledTimes(1))

    const notification = toast.mock.calls[0]?.[1]
    expect(notification).toBeDefined()
    act(() => notification?.action.onClick())

    expect(options.onNeedReload).toEqual(expect.any(Function))
    expect(state.setNeedRefresh).toHaveBeenCalledWith(false)
    expect(state.updateServiceWorker).toHaveBeenCalledOnce()
  })

  it('reloads an accepted update when another tab activates the worker without a Workbox reload callback', async () => {
    const reload = vi.fn()
    const originalWindow = window
    vi.stubGlobal('window', new Proxy(originalWindow, { get(target, property) {
      return property === 'location' ? { reload } : Reflect.get(target, property)
    } }))
    renderWithWaitingWorker('https://devsched.dcsbisu.com/sw.js?v=external')
    await waitFor(() => expect(toast).toHaveBeenCalledTimes(1))
    act(() => toast.mock.calls[0][1].action.onClick())
    const controllerChange = (navigator.serviceWorker.addEventListener as ReturnType<typeof vi.fn>).mock.calls
      .find(([event]) => event === 'controllerchange')?.[1] as (() => void)
    act(() => controllerChange())
    expect(reload).toHaveBeenCalledOnce()
    act(() => controllerChange())
    expect(reload).toHaveBeenCalledOnce()
  })

  it('still honors Reload when another tab activates the worker before the user accepts the notice', async () => {
    const reload = vi.fn()
    const originalWindow = window
    vi.stubGlobal('window', new Proxy(originalWindow, { get(target, property) {
      return property === 'location' ? { reload } : Reflect.get(target, property)
    } }))
    renderWithWaitingWorker('https://devsched.dcsbisu.com/sw.js?v=already-active')
    await waitFor(() => expect(toast).toHaveBeenCalledTimes(1))
    const controllerChange = (navigator.serviceWorker.addEventListener as ReturnType<typeof vi.fn>).mock.calls
      .find(([event]) => event === 'controllerchange')?.[1] as (() => void)
    act(() => controllerChange())
    expect(reload).not.toHaveBeenCalled()
    act(() => toast.mock.calls[0][1].action.onClick())
    expect(reload).toHaveBeenCalledOnce()
  })
})
