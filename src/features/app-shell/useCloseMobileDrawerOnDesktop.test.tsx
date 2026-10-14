// @vitest-environment jsdom
import { act, renderHook } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import useCloseMobileDrawerOnDesktop from './useCloseMobileDrawerOnDesktop'

type MediaChangeListener = (event: MediaQueryListEvent) => void

function desktopQuery(matches = false) {
  const listeners = new Set<MediaChangeListener>()
  return {
    media: '(min-width: 768px)',
    get matches() { return matches },
    addEventListener: (_: 'change', listener: MediaChangeListener) => listeners.add(listener),
    removeEventListener: (_: 'change', listener: MediaChangeListener) => listeners.delete(listener),
    setMatches: (next: boolean) => {
      matches = next
      listeners.forEach(listener => listener({ matches: next } as MediaQueryListEvent))
    },
  }
}

afterEach(() => vi.unstubAllGlobals())

it('closes an open mobile drawer when the viewport reaches the desktop breakpoint', () => {
  const query = desktopQuery()
  vi.stubGlobal('matchMedia', vi.fn(() => query))
  const closeDrawer = vi.fn()

  renderHook(() => useCloseMobileDrawerOnDesktop(true, closeDrawer))
  act(() => query.setMatches(true))

  expect(closeDrawer).toHaveBeenCalledOnce()
})
