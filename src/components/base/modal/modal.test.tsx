// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { Modal } from './modal'
import { createRef } from 'react'

beforeEach(() => {
  vi.useFakeTimers()
})
afterEach(() => { cleanup(); vi.useRealTimers() })

it('uses a controlled modal and restores focus on close', () => {
  const trigger = document.createElement('button')
  document.body.append(trigger); trigger.focus()
  const onClose = vi.fn()
  const { rerender } = render(<Modal isOpen onClose={onClose} ariaLabel="Editor"><button>Save</button></Modal>)
  const dialog = screen.getByRole('dialog')
  expect(dialog.getAttribute('aria-modal')).toBe('true')
  expect(dialog.contains(document.activeElement)).toBe(true)
  fireEvent.keyDown(dialog, { key: 'Escape' })
  expect(onClose).toHaveBeenCalledOnce()
  rerender(<Modal isOpen={false} onClose={onClose} ariaLabel="Editor"><button>Save</button></Modal>)
  act(() => vi.advanceTimersByTime(200))
  expect(screen.queryByRole('dialog')).toBeNull()
  expect(document.activeElement).toBe(trigger)
  trigger.remove()
})

it('cancels a pending close when reopened and tolerates a removed trigger', () => {
  const trigger = document.createElement('button'); document.body.append(trigger); trigger.focus()
  const { rerender } = render(<Modal isOpen onClose={() => {}} ariaLabel="Empty">Empty</Modal>)
  trigger.remove()
  rerender(<Modal isOpen={false} onClose={() => {}} ariaLabel="Empty">Empty</Modal>)
  rerender(<Modal isOpen onClose={() => {}} ariaLabel="Empty">Empty</Modal>)
  act(() => vi.advanceTimersByTime(250))
  expect(screen.getByRole('dialog', { name: 'Empty' })).toBeTruthy()
})

it('focuses a stable fallback when a deleted trigger leaves the document', () => {
  const trigger = document.createElement('button')
  const fallback = document.createElement('button')
  document.body.append(trigger, fallback)
  const fallbackRef = createRef<HTMLButtonElement>()
  fallbackRef.current = fallback
  trigger.focus()
  const { rerender } = render(<Modal isOpen onClose={() => {}} ariaLabel="Details" focusFallbackRef={fallbackRef}>Details</Modal>)
  trigger.remove()
  rerender(<Modal isOpen={false} onClose={() => {}} ariaLabel="Details" focusFallbackRef={fallbackRef}>Details</Modal>)
  act(() => vi.advanceTimersByTime(200))
  expect(document.activeElement).toBe(fallback)
  fallback.remove()
})

it('does not move focus for a dialog that has never opened', () => {
  const trigger = document.createElement('button')
  const fallback = document.createElement('button')
  document.body.append(trigger, fallback)
  const fallbackRef = createRef<HTMLButtonElement>()
  fallbackRef.current = fallback
  trigger.focus()
  const { unmount } = render(<Modal isOpen={false} onClose={() => {}} ariaLabel="Details" focusFallbackRef={fallbackRef}>Details</Modal>)
  act(() => vi.advanceTimersByTime(250))
  expect(document.activeElement).toBe(trigger)
  unmount()
  expect(document.activeElement).toBe(trigger)
  trigger.remove()
  fallback.remove()
})
it('can return focus to the created item instead of the still-connected trigger', () => {
  const trigger = document.createElement('button')
  const created = document.createElement('button')
  document.body.append(trigger, created)
  trigger.focus()
  const target = createRef<HTMLButtonElement>()
  target.current = created
  const { rerender } = render(<Modal isOpen onClose={() => {}} ariaLabel="Create" focusReturnRef={target}>Create</Modal>)
  rerender(<Modal isOpen={false} onClose={() => {}} ariaLabel="Create" focusReturnRef={target}>Create</Modal>)
  act(() => vi.advanceTimersByTime(200))
  expect(document.activeElement).toBe(created)
  trigger.remove(); created.remove()
})
