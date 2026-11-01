// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, expect, it } from 'vitest'
import { Modal } from '@/components/base/modal/modal'

const originalViewport = Object.getOwnPropertyDescriptor(window, 'visualViewport')
afterEach(() => {
  cleanup()
  if (originalViewport) Object.defineProperty(window, 'visualViewport', originalViewport)
  else Reflect.deleteProperty(window, 'visualViewport')
})

it('keeps the editor within keyboard-reduced space while preserving its focused draft', () => {
  const viewport = Object.assign(new EventTarget(), { height: 700, offsetTop: 0 })
  Object.defineProperty(window, 'visualViewport', { value: viewport, configurable: true })
  render(<Modal isOpen onClose={() => {}} ariaLabel="Editor"><input aria-label="Draft" defaultValue="" /><button>Save</button></Modal>)
  const input = screen.getByRole('textbox', { name: 'Draft' }) as HTMLInputElement
  input.focus()
  fireEvent.change(input, { target: { value: 'Keep this draft' } })
  act(() => { viewport.height = 320; viewport.offsetTop = 12; viewport.dispatchEvent(new Event('resize')) })
  const dialog = screen.getByRole('dialog', { name: 'Editor' })
  expect(Number.parseFloat(dialog.style.maxHeight)).toBeGreaterThan(0)
  expect(Number.parseFloat(dialog.style.maxHeight)).toBeLessThanOrEqual(viewport.height)
  expect(Number.parseFloat(dialog.style.top)).toBeGreaterThanOrEqual(viewport.offsetTop)
  expect(Number.parseFloat(dialog.style.top)).toBeLessThan(viewport.offsetTop + viewport.height)
  expect(input.value).toBe('Keep this draft')
  expect(document.activeElement).toBe(input)
})
