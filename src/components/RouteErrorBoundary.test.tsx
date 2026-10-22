// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { MemoryRouter } from 'react-router-dom'
import RouteErrorBoundary from './RouteErrorBoundary'

function MissingChunk({ message = 'Failed to fetch dynamically imported module: /assets/course.js' }: { message?: string }): never { throw new TypeError(message) }
function BrokenView({ broken }: { broken: boolean }) { if (broken) throw new Error('Render failed'); return <p>Recovered view</p> }
function mockReload() {
  const reload = vi.fn()
  const originalWindow = window
  vi.stubGlobal('window', new Proxy(originalWindow, { get(target, property) {
    return property === 'location' ? { reload } : Reflect.get(target, property)
  } }))
  return reload
}
beforeEach(() => vi.spyOn(console, 'error').mockImplementation(() => {}))
afterEach(() => { cleanup(); vi.restoreAllMocks(); vi.unstubAllGlobals() })

it('explains an unavailable offline page chunk and reloads once when connectivity returns', () => {
  const online = vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false)
  const reload = mockReload()
  render(<RouteErrorBoundary surface="this course"><MissingChunk /></RouteErrorBoundary>, { wrapper: MemoryRouter })
  expect(screen.getByRole('alert').textContent).toMatch(/unavailable.*offline/i)
  expect((screen.getByRole('button', { name: 'Reload page' }) as HTMLButtonElement).disabled).toBe(true)
  online.mockReturnValue(true)
  fireEvent(window, new Event('online'))
  fireEvent(window, new Event('online'))
  expect(reload).toHaveBeenCalledOnce()
})

it.each([
  'Failed to fetch dynamically imported module: /assets/course.js',
  'Importing a module script failed.',
  'error loading dynamically imported module: /assets/course.js',
])('reloads a rejected lazy import instead of retrying React cached rejection: %s', message => {
  vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(true)
  const reload = mockReload()
  render(<RouteErrorBoundary surface="this course"><MissingChunk message={message} /></RouteErrorBoundary>, { wrapper: MemoryRouter })
  fireEvent.click(screen.getByRole('button', { name: 'Reload page' }))
  expect(reload).toHaveBeenCalledOnce()
})

it('keeps the existing in-page retry for ordinary render failures', () => {
  const reload = mockReload()
  const view = render(<RouteErrorBoundary surface="this course"><BrokenView broken /></RouteErrorBoundary>, { wrapper: MemoryRouter })
  view.rerender(<RouteErrorBoundary surface="this course"><BrokenView broken={false} /></RouteErrorBoundary>)
  fireEvent.click(screen.getByRole('button', { name: 'Try again' }))
  expect(screen.getByText('Recovered view')).toBeTruthy()
  expect(reload).not.toHaveBeenCalled()
})
