// @vitest-environment jsdom
import { act, renderHook } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import useDesktopDrawer from './useDesktopDrawer'

afterEach(() => {
  vi.useRealTimers()
})

describe('useDesktopDrawer', () => {
  it('opens on pointer entry and closes after the 120 ms leave grace period', () => {
    vi.useFakeTimers()
    const { result } = renderHook(() => useDesktopDrawer())

    act(() => result.current.onPointerEnter())
    expect(result.current.isOpen).toBe(true)

    act(() => result.current.onPointerLeave())
    act(() => vi.advanceTimersByTime(119))
    expect(result.current.isOpen).toBe(true)

    act(() => vi.advanceTimersByTime(1))
    expect(result.current.isOpen).toBe(false)
  })

  it('keeps the drawer open when the pointer returns before the grace period ends', () => {
    vi.useFakeTimers()
    const { result } = renderHook(() => useDesktopDrawer())

    act(() => result.current.onPointerEnter())
    act(() => result.current.onPointerLeave())
    act(() => vi.advanceTimersByTime(100))
    act(() => result.current.onPointerEnter())
    act(() => vi.advanceTimersByTime(20))

    expect(result.current.isOpen).toBe(true)
  })

  it('stays open when a click moves focus away while the pointer is still inside', () => {
    vi.useFakeTimers()
    const { result } = renderHook(() => useDesktopDrawer())
    const drawer = document.createElement('aside')
    const outside = document.createElement('button')

    act(() => result.current.onPointerEnter())
    act(() => result.current.onFocusCapture())
    act(() => result.current.onBlurCapture({ currentTarget: drawer, relatedTarget: outside } as unknown as React.FocusEvent<HTMLElement>))
    act(() => vi.advanceTimersByTime(120))

    expect(result.current.isOpen).toBe(true)

    act(() => result.current.onPointerLeave())
    act(() => vi.advanceTimersByTime(120))
    expect(result.current.isOpen).toBe(false)
  })

  it('opens for focus, keeps focus moves inside, and closes with Escape', () => {
    const { result } = renderHook(() => useDesktopDrawer())
    const drawer = document.createElement('aside')
    const firstLink = document.createElement('a')
    const secondLink = document.createElement('a')
    drawer.append(firstLink, secondLink)

    act(() => result.current.onFocusCapture())
    expect(result.current.isOpen).toBe(true)

    act(() => result.current.onBlurCapture({ currentTarget: drawer, relatedTarget: secondLink } as unknown as React.FocusEvent<HTMLElement>))
    expect(result.current.isOpen).toBe(true)

    const preventDefault = vi.fn()
    act(() => result.current.onKeyDown({ key: 'Escape', preventDefault } as unknown as React.KeyboardEvent<HTMLElement>))
    expect(result.current.isOpen).toBe(false)
    expect(preventDefault).toHaveBeenCalledOnce()
  })

  it('cleans up its pending close timer when unmounted', () => {
    vi.useFakeTimers()
    const { result, unmount } = renderHook(() => useDesktopDrawer())

    act(() => result.current.onPointerEnter())
    act(() => result.current.onPointerLeave())
    unmount()
    act(() => vi.advanceTimersByTime(120))

    expect(vi.getTimerCount()).toBe(0)
  })
})
