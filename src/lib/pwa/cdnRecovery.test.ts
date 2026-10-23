// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { CDN_RECOVERY_COOLDOWN, CDN_RECOVERY_KEY, CDN_RECOVERY_PATH, recoverCdnAccess } from './cdnRecovery'

const challenge = () => new Response('Checking your browser before accessing', {
  status: 403, headers: { server: 'hcdn', 'content-type': 'text/html' },
})

function finish(frame: HTMLIFrameElement, overrides: Partial<MessageEventInit> = {}) {
  const token = new URL(frame.src).hash.slice(1)
  window.dispatchEvent(new MessageEvent('message', {
    origin: window.location.origin, source: frame.contentWindow,
    data: { type: 'devsched-cdn-ready', token }, ...overrides,
  }))
}

async function insertedFrame() {
  await vi.waitFor(() => expect(document.querySelector('iframe')).not.toBeNull())
  return document.querySelector('iframe')!
}

describe('CDN recovery', () => {
  beforeEach(() => {
    const values = new Map<string, string>()
    Object.defineProperty(window, 'localStorage', { configurable: true, value: {
      getItem: (key: string) => values.get(key) ?? null,
      setItem: (key: string, value: string) => { values.set(key, value) },
      removeItem: (key: string) => { values.delete(key) },
    } })
    Object.defineProperty(navigator, 'onLine', { configurable: true, value: true })
  })
  afterEach(() => { document.body.replaceChildren(); vi.restoreAllMocks(); vi.unstubAllGlobals() })

  it('verifies a confirmed hosting challenge without navigating or replacing entered work', async () => {
    document.body.innerHTML = '<textarea>Unsaved project comment</textarea>'
    const fetcher = vi.fn().mockResolvedValue(challenge())
    const result = recoverCdnAccess({ fetcher })
    const frame = await insertedFrame()
    expect(new URL(frame.src).pathname).toBe(CDN_RECOVERY_PATH)
    expect(new URL(frame.src).hash.length).toBeGreaterThan(20)
    finish(frame)
    expect(await result).toBe('restored')
    expect(document.querySelector('iframe')).toBeNull()
    expect(document.querySelector('textarea')?.value).toBe('Unsaved project comment')
    expect(fetcher).toHaveBeenCalledWith(CDN_RECOVERY_PATH, expect.objectContaining({ cache: 'no-store', credentials: 'same-origin' }))
  })

  it.each([
    new Response('Forbidden', { status: 403, headers: { server: 'hcdn', 'content-type': 'text/html' } }),
    new Response('Checking your browser before accessing', { status: 503, headers: { server: 'hcdn', 'content-type': 'text/html' } }),
    new Response('Checking your browser before accessing', { status: 403, headers: { server: 'other', 'content-type': 'text/html' } }),
    new Response('Page missing', { status: 404 }),
  ])('does not recover ordinary permission, network or routing failures', async response => {
    expect(await recoverCdnAccess({ fetcher: vi.fn().mockResolvedValue(response) })).toBe('not-challenge')
    expect(document.querySelector('iframe')).toBeNull()
    expect(window.localStorage.getItem(CDN_RECOVERY_KEY)).toBeNull()
  })

  it('ignores forged origins, other windows and wrong attempt tokens', async () => {
    const controller = new AbortController()
    let settled = false
    const result = recoverCdnAccess({ fetcher: vi.fn().mockResolvedValue(challenge()), signal: controller.signal }).then(value => { settled = true; return value })
    const frame = await insertedFrame()
    finish(frame, { origin: 'https://example.test' })
    finish(frame, { source: window })
    finish(frame, { data: { type: 'devsched-cdn-ready', token: 'wrong' } })
    await Promise.resolve()
    expect(settled).toBe(false)
    finish(frame)
    expect(await result).toBe('restored')
  })

  it('joins concurrent requests and backs off after a completed attempt', async () => {
    const fetcher = vi.fn().mockResolvedValue(challenge())
    const first = recoverCdnAccess({ fetcher })
    const second = recoverCdnAccess({ fetcher })
    const frame = await insertedFrame()
    expect(document.querySelectorAll('iframe')).toHaveLength(1)
    finish(frame)
    expect(await first).toBe('restored')
    expect(await second).toBe('restored')
    expect(await recoverCdnAccess({ fetcher })).toBe('cooldown')
    expect(fetcher).toHaveBeenCalledOnce()
  })

  it('cleans up after timeout without redirecting or retrying indefinitely', async () => {
    expect(await recoverCdnAccess({ fetcher: vi.fn().mockResolvedValue(challenge()), timeoutMs: 20 })).toBe('failed')
    expect(document.querySelector('iframe')).toBeNull()
  })

  it('cleans up on unmount/abort and ignores a later ready message', async () => {
    const controller = new AbortController()
    const result = recoverCdnAccess({ fetcher: vi.fn().mockResolvedValue(challenge()), signal: controller.signal })
    const frame = await insertedFrame()
    controller.abort()
    expect(await result).toBe('aborted')
    expect(document.querySelector('iframe')).toBeNull()
    finish(frame)
  })

  it('does not start a recovery offline or when cooldown storage is unavailable', async () => {
    const fetcher = vi.fn().mockResolvedValue(challenge())
    Object.defineProperty(navigator, 'onLine', { configurable: true, value: false })
    expect(await recoverCdnAccess({ fetcher })).toBe('offline')
    Object.defineProperty(navigator, 'onLine', { configurable: true, value: true })
    vi.spyOn(window.localStorage, 'setItem').mockImplementation(() => { throw new Error('Storage unavailable') })
    expect(await recoverCdnAccess({ fetcher })).toBe('unavailable')
    expect(document.querySelector('iframe')).toBeNull()
  })

  it('permits a later attempt after the cooldown', async () => {
    window.localStorage.setItem(CDN_RECOVERY_KEY, String(Date.now() - CDN_RECOVERY_COOLDOWN - 1))
    const result = recoverCdnAccess({ fetcher: vi.fn().mockResolvedValue(challenge()) })
    finish(await insertedFrame())
    expect(await result).toBe('restored')
  })

  it('does not mistake a failed network probe for confirmed CDN verification', async () => {
    expect(await recoverCdnAccess({ fetcher: vi.fn().mockRejectedValue(new TypeError('Failed to fetch')) })).toBe('not-challenge')
    expect(document.querySelector('iframe')).toBeNull()
  })
})
