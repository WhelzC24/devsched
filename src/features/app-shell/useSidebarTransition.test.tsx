// @vitest-environment jsdom
import { act, renderHook } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { useSidebarTransition } from './useSidebarTransition'

afterEach(() => vi.unstubAllGlobals())

it('paints the mobile drawer offscreen before sliding it into view', async () => {
  const frames = new Map<number, FrameRequestCallback>()
  let frameId = 0
  vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => {
    frames.set(++frameId, callback)
    return frameId
  })
  vi.stubGlobal('cancelAnimationFrame', (id: number) => frames.delete(id))
  const paintFrame = () => {
    const pending = [...frames.values()]
    frames.clear()
    act(() => pending.forEach(callback => callback(performance.now())))
  }

  const { result, rerender } = renderHook(({ open }) => useSidebarTransition(open), {
    initialProps: { open: false },
  })

  rerender({ open: true })
  await act(async () => { await Promise.resolve() })
  expect(result.current).toEqual({ isRendered: true, isVisible: false })

  paintFrame()
  expect(result.current.isVisible).toBe(false)
  paintFrame()
  expect(result.current.isVisible).toBe(true)
})
