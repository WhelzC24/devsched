import { readFileSync } from 'node:fs'
import { runInNewContext } from 'node:vm'
import { describe, expect, it, vi } from 'vitest'

const source = readFileSync(new URL('../../../public/api/pwa-recovery.js', import.meta.url), 'utf8')
const token = '08664540-60c7-4029-ac55-219b2a46d260'

describe('standalone verification page', () => {
  it('signals only its own origin after the real page script loads', () => {
    const status = { textContent: '' }, postMessage = vi.fn()
    const window = { parent: { postMessage }, location: { hash: `#${token}`, origin: 'https://devsched.dcsbisu.com' } }
    runInNewContext(source, { window, document: { getElementById: () => status } })
    expect(postMessage).toHaveBeenCalledWith({ type: 'devsched-cdn-ready', token }, window.location.origin)
    expect(status.textContent).toMatch(/verified/i)
    expect(window.location).not.toHaveProperty('href')
  })

  it('does not signal a missing/malformed nonce', () => {
    const postMessage = vi.fn()
    runInNewContext(source, { window: { parent: { postMessage }, location: { hash: '#bad', origin: 'https://devsched.dcsbisu.com' } }, document: { getElementById: () => null } })
    expect(postMessage).not.toHaveBeenCalled()
  })

  it('stays on the page when opened manually instead of redirecting the editing tab', () => {
    const postMessage = vi.fn()
    const window: { location: { hash: string }; postMessage: typeof postMessage; parent?: unknown } = { location: { hash: `#${token}` }, postMessage }
    window.parent = window
    runInNewContext(source, { window, document: { getElementById: () => null } })
    expect(postMessage).not.toHaveBeenCalled()
    expect(window.location).not.toHaveProperty('href')
  })
})
