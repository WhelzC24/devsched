import { readFileSync } from 'node:fs'
import { runInNewContext } from 'node:vm'
import { describe, expect, it, vi } from 'vitest'

const source = readFileSync(new URL('../../../public/push-sw.js', import.meta.url), 'utf8')
const origin = 'https://devsched.example'

type AppWindow = {
  url: string
  focus: ReturnType<typeof vi.fn>
  navigate: ReturnType<typeof vi.fn>
}

function appWindow(path: string): AppWindow {
  const client: AppWindow = {
    url: new URL(path, origin).href,
    focus: vi.fn(async () => client),
    navigate: vi.fn(async (url: string) => { client.url = url; return client }),
  }
  return client
}

function worker(windows: AppWindow[] = []) {
  const listeners: Record<string, (event: unknown) => void> = {}
  const clients = {
    matchAll: vi.fn(async () => windows),
    openWindow: vi.fn(async () => null),
  }
  const showNotification = vi.fn(async () => undefined)
  runInNewContext(source, {
    URL,
    self: {
      location: { origin, href: `${origin}/sw.js` },
      registration: { showNotification },
      clients,
      addEventListener: (name: string, callback: (event: unknown) => void) => { listeners[name] = callback },
    },
  })
  async function click(url?: string) {
    let pending: Promise<unknown> | undefined
    const close = vi.fn()
    listeners.notificationclick({ notification: { close, data: { url } }, waitUntil: (value: Promise<unknown>) => { pending = value } })
    await pending
    expect(close).toHaveBeenCalledOnce()
  }
  return { clients, click, listeners, showNotification }
}

describe('push notification window routing', () => {
  it('navigates an existing tasks window to the query and fragment destination', async () => {
    const client = appWindow('/tasks')
    const { click, clients } = worker([client])
    await click('/tasks?task=42#comments')
    expect(client.url).toBe('https://devsched.example/tasks?task=42#comments')
    expect(client.focus).toHaveBeenCalledOnce()
    expect(clients.openWindow).not.toHaveBeenCalled()
  })

  it('reuses an exact target before navigating another app window', async () => {
    const other = appWindow('/dashboard')
    const exact = appWindow('/tasks?task=42#comments')
    const { click, clients } = worker([other, exact])
    await click('https://devsched.example/tasks?task=42#comments')
    expect(exact.focus).toHaveBeenCalledOnce()
    expect(exact.navigate).not.toHaveBeenCalled()
    expect(other.navigate).not.toHaveBeenCalled()
    expect(clients.openWindow).not.toHaveBeenCalled()
  })

  it('navigates an existing app window on a different path', async () => {
    const client = appWindow('/dashboard')
    const { click, clients } = worker([client])
    await click('/calendar?event=7')
    expect(client.url).toBe('https://devsched.example/calendar?event=7')
    expect(client.focus).toHaveBeenCalledOnce()
    expect(clients.openWindow).not.toHaveBeenCalled()
  })

  it('never focuses or navigates a cross-origin window', async () => {
    const foreign = appWindow('https://other.example/tasks')
    const { click, clients } = worker([foreign])
    await click('/tasks')
    expect(foreign.focus).not.toHaveBeenCalled()
    expect(foreign.navigate).not.toHaveBeenCalled()
    expect(clients.openWindow).toHaveBeenCalledWith('https://devsched.example/tasks')
  })

  it.each(['https://other.example/tasks', '//other.example/tasks', 'javascript:alert(1)', 'http://[invalid'])('falls back to the app root for an untrusted target: %s', async (url) => {
    const { click, clients } = worker()
    await click(url)
    expect(clients.openWindow).toHaveBeenCalledWith('https://devsched.example/')
  })

  it.each(['reject', 'unavailable'])('opens the destination if navigation is %s', async (failure) => {
    const client = appWindow('/dashboard')
    if (failure === 'reject') client.navigate.mockRejectedValue(new Error('window closed'))
    else client.navigate.mockResolvedValue(null)
    const { click, clients } = worker([client])
    await click('/tasks?task=42')
    expect(clients.openWindow).toHaveBeenCalledWith('https://devsched.example/tasks?task=42')
  })

  it('opens the destination when window enumeration fails', async () => {
    const { click, clients } = worker()
    clients.matchAll.mockRejectedValue(new Error('unavailable'))
    await click('/tasks')
    expect(clients.openWindow).toHaveBeenCalledWith('https://devsched.example/tasks')
  })

  it('opens the destination when the exact window closes before focus', async () => {
    const client = appWindow('/tasks?task=42')
    client.focus.mockRejectedValue(new Error('window closed'))
    const { click, clients } = worker([client])
    await click('/tasks?task=42')
    expect(clients.openWindow).toHaveBeenCalledWith('https://devsched.example/tasks?task=42')
  })
})


describe('push notification assets', () => {
  it('uses PNG files that can actually be served for notification icon and badge', async () => {
    const { listeners, showNotification } = worker()
    let pending: Promise<unknown> | undefined
    listeners.push({ data: { json: () => ({ title: 'Due today', url: '/tasks?task=42' }) }, waitUntil: (value: Promise<unknown>) => { pending = value } })
    await pending
    const [, options] = showNotification.mock.calls[0] as unknown as [string, { icon: string; badge: string }]
    for (const reference of [options.icon, options.badge]) {
      const pathname = new URL(reference, origin).pathname
      const asset = readFileSync(new URL(`../../../public${pathname}`, import.meta.url))
      expect(asset.subarray(0, 8).toString('hex')).toBe('89504e470d0a1a0a')
    }
  })
})
