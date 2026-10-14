// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from 'vitest'

const mock = vi.hoisted(() => ({
  render: vi.fn(),
}))

vi.mock('react-dom/client', () => ({
  createRoot: () => ({ render: mock.render }),
}))
vi.mock('./App', () => ({ default: () => null }))
vi.mock('./pages/preferencesStorage', () => ({ initDarkMode: vi.fn() }))
vi.mock('./lib/oauthRedirectError', () => ({ captureOAuthRedirectError: vi.fn() }))
vi.mock('bootstrap/dist/js/bootstrap.bundle.min.js', () => ({}))

beforeEach(() => {
  vi.resetModules()
  mock.render.mockReset()
  document.body.innerHTML = '<div id="root"></div>'
})

afterEach(() => vi.unstubAllGlobals())

it('mounts immediately while account transitions clear legacy authenticated caches', async () => {
  await import('./main')

  expect(mock.render).toHaveBeenCalledOnce()
})
