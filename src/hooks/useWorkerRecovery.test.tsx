// @vitest-environment jsdom
import { act, cleanup, renderHook, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { recoverCdnAccess } from '../lib/pwa/cdnRecovery'
import useWorkerRecovery from './useWorkerRecovery'

vi.mock('../lib/pwa/cdnRecovery', () => ({ recoverCdnAccess: vi.fn() }))

function registration() {
  return Object.assign(new EventTarget(), {
    update: vi.fn().mockResolvedValue(undefined),
    waiting: null as ServiceWorker | null,
    installing: null as ServiceWorker | null,
  })
}

describe('worker recovery lifecycle', () => {
  beforeEach(() => {
    vi.mocked(recoverCdnAccess).mockReset().mockResolvedValue('restored')
    Object.defineProperty(navigator, 'onLine', { configurable: true, value: true })
    Object.defineProperty(document, 'visibilityState', { configurable: true, value: 'visible' })
    Object.defineProperty(navigator, 'serviceWorker', { configurable: true, value: {
      getRegistration: vi.fn(), register: vi.fn(),
    } })
  })
  afterEach(() => { cleanup(); vi.restoreAllMocks(); vi.useRealTimers() })

  it('recovers a failed registration, observes a waiting worker and activates only on acceptance', async () => {
    const reg = registration()
    const waiting = { scriptURL: '/sw.js', postMessage: vi.fn() } as unknown as ServiceWorker
    reg.waiting = waiting
    vi.mocked(navigator.serviceWorker.getRegistration).mockResolvedValue(reg as unknown as ServiceWorkerRegistration)
    const onWaiting = vi.fn(), onBlocked = vi.fn()
    const { result } = renderHook(() => useWorkerRecovery({ onWaiting, onBlocked }))
    act(() => result.current.onRegisterError())
    await waitFor(() => expect(onWaiting).toHaveBeenCalledWith(waiting))
    expect(reg.update).toHaveBeenCalledOnce()
    expect(waiting.postMessage).not.toHaveBeenCalled()
    expect(onBlocked).not.toHaveBeenCalled()
    expect(result.current.skipWaiting()).toBe(true)
    expect(waiting.postMessage).toHaveBeenCalledWith({ type: 'SKIP_WAITING' })
  })

  it('re-registers a worker after initial registration failed without an existing registration', async () => {
    const reg = registration()
    vi.mocked(navigator.serviceWorker.register).mockResolvedValue(reg as unknown as ServiceWorkerRegistration)
    const { result } = renderHook(() => useWorkerRecovery({ onWaiting: vi.fn(), onBlocked: vi.fn() }))
    act(() => result.current.onRegisterError())
    await waitFor(() => expect(navigator.serviceWorker.register).toHaveBeenCalledWith('/sw.js'))
  })

  it('catches periodic update failures and recovers once', async () => {
    vi.useFakeTimers()
    const reg = registration()
    reg.update.mockRejectedValueOnce(new Error('403'))
    vi.mocked(navigator.serviceWorker.getRegistration).mockResolvedValue(reg as unknown as ServiceWorkerRegistration)
    const { result } = renderHook(() => useWorkerRecovery({ onWaiting: vi.fn(), onBlocked: vi.fn() }))
    act(() => result.current.onRegistered(reg as unknown as ServiceWorkerRegistration))
    await act(async () => { await vi.advanceTimersByTimeAsync(60 * 60 * 1000) })
    expect(recoverCdnAccess).toHaveBeenCalledOnce()
    expect(reg.update).toHaveBeenCalledTimes(2)
  })

  it('offers bounded manual feedback after verification fails and ignores unrelated failures', async () => {
    vi.mocked(recoverCdnAccess).mockResolvedValue('failed')
    const onBlocked = vi.fn()
    const { result } = renderHook(() => useWorkerRecovery({ onWaiting: vi.fn(), onBlocked }))
    act(() => { result.current.onRegisterError(); result.current.onRegisterError() })
    await waitFor(() => expect(onBlocked).toHaveBeenCalledOnce())
    vi.mocked(recoverCdnAccess).mockResolvedValue('not-challenge')
    act(() => result.current.onRegisterError())
    await act(async () => {})
    expect(onBlocked).toHaveBeenCalledOnce()
  })

  it('does not recover offline/hidden or keep timers and recovery work alive after unmount', async () => {
    vi.useFakeTimers()
    const reg = registration()
    const onBlocked = vi.fn(), onWaiting = vi.fn()
    const { result, unmount } = renderHook(() => useWorkerRecovery({ onWaiting, onBlocked }))
    act(() => result.current.onRegistered(reg as unknown as ServiceWorkerRegistration))
    Object.defineProperty(navigator, 'onLine', { configurable: true, value: false })
    act(() => result.current.onRegisterError())
    expect(recoverCdnAccess).not.toHaveBeenCalled()
    Object.defineProperty(navigator, 'onLine', { configurable: true, value: true })
    Object.defineProperty(document, 'visibilityState', { configurable: true, value: 'hidden' })
    act(() => result.current.onRegisterError())
    expect(recoverCdnAccess).not.toHaveBeenCalled()
    unmount()
    await act(async () => { await vi.advanceTimersByTimeAsync(2 * 60 * 60 * 1000) })
    expect(reg.update).not.toHaveBeenCalled()
    expect(onWaiting).not.toHaveBeenCalled()
    expect(onBlocked).not.toHaveBeenCalled()
  })

  it('aborts pending verification on unmount without late registration or feedback', async () => {
    let finish: ((value: 'restored') => void) | undefined
    vi.mocked(recoverCdnAccess).mockImplementation(() => new Promise(resolve => { finish = resolve }))
    const onWaiting = vi.fn(), onBlocked = vi.fn()
    const { result, unmount } = renderHook(() => useWorkerRecovery({ onWaiting, onBlocked }))
    act(() => result.current.onRegisterError())
    const signal = vi.mocked(recoverCdnAccess).mock.calls[0][0]?.signal
    unmount()
    await act(async () => { finish?.('restored') })
    expect(signal?.aborted).toBe(true)
    expect(navigator.serviceWorker.register).not.toHaveBeenCalled()
    expect(onWaiting).not.toHaveBeenCalled()
    expect(onBlocked).not.toHaveBeenCalled()
  })

  it('retries immediately when returning from manual verification, including a failed first install', async () => {
    vi.mocked(recoverCdnAccess).mockResolvedValue('failed')
    const reg = registration()
    reg.waiting = { scriptURL: '/sw.js', postMessage: vi.fn() } as unknown as ServiceWorker
    vi.mocked(navigator.serviceWorker.register).mockResolvedValue(reg as unknown as ServiceWorkerRegistration)
    const onBlocked = vi.fn(), onWaiting = vi.fn()
    const { result } = renderHook(() => useWorkerRecovery({ onWaiting, onBlocked }))
    act(() => result.current.onRegisterError())
    await waitFor(() => expect(onBlocked).toHaveBeenCalledOnce())
    act(() => { result.current.prepareManualVerification(); window.dispatchEvent(new Event('focus')) })
    await waitFor(() => expect(navigator.serviceWorker.register).toHaveBeenCalledWith('/sw.js'))
    expect(onWaiting).toHaveBeenCalledWith(reg.waiting)
  })

  it('throttles routine focus checks but handles reconnect immediately', async () => {
    vi.useFakeTimers()
    const reg = registration()
    const { result } = renderHook(() => useWorkerRecovery({ onWaiting: vi.fn(), onBlocked: vi.fn() }))
    act(() => result.current.onRegistered(reg as unknown as ServiceWorkerRegistration))
    await act(async () => { window.dispatchEvent(new Event('focus')) })
    expect(reg.update).not.toHaveBeenCalled()
    await act(async () => { await vi.advanceTimersByTimeAsync(5 * 60 * 1000); window.dispatchEvent(new Event('focus')) })
    expect(reg.update).toHaveBeenCalledOnce()
    await act(async () => { window.dispatchEvent(new Event('online')) })
    expect(reg.update).toHaveBeenCalledTimes(2)
  })

  it('clears persistent verification feedback once the worker check succeeds', async () => {
    const reg = registration()
    const onHealthy = vi.fn()
    const { result } = renderHook(() => useWorkerRecovery({ onWaiting: vi.fn(), onBlocked: vi.fn(), onHealthy }))
    act(() => result.current.onRegistered(reg as unknown as ServiceWorkerRegistration))
    await act(async () => { window.dispatchEvent(new Event('online')) })
    expect(onHealthy).toHaveBeenCalled()
  })

  it('offers one manual fallback when the CDN permits a probe but rejects the actual worker', async () => {
    vi.mocked(recoverCdnAccess).mockResolvedValue('not-challenge')
    const onBlocked = vi.fn()
    const { result } = renderHook(() => useWorkerRecovery({ onWaiting: vi.fn(), onBlocked }))
    act(() => result.current.onRegisterError(new TypeError('A bad HTTP response code (403) was received when fetching the script.')))
    await waitFor(() => expect(onBlocked).toHaveBeenCalledOnce())
    act(() => result.current.onRegisterError(new TypeError('A bad HTTP response code (403) was received when fetching the script.')))
    await act(async () => {})
    expect(onBlocked).toHaveBeenCalledOnce()
  })
})
