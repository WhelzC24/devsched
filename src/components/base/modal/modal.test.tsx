// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { Modal } from './modal'

beforeEach(() => {
  vi.useFakeTimers()
  // jsdom does not implement the browser top layer or inertness. Test those in DevTools.
  HTMLDialogElement.prototype.showModal = function () { this.open = true; this.querySelector<HTMLElement>('button')?.focus() }
  HTMLDialogElement.prototype.close = function () { this.open = false }
})
afterEach(() => { cleanup(); vi.useRealTimers() })

it('uses a native modal, keeps it open through exit, and restores focus', () => {
  const trigger = document.createElement('button')
  document.body.append(trigger); trigger.focus()
  const onClose = vi.fn()
  const { rerender } = render(<Modal isOpen onClose={onClose} ariaLabel="Editor"><button>Save</button></Modal>)
  const dialog = screen.getByRole('dialog') as HTMLDialogElement
  expect(dialog.tagName).toBe('DIALOG')
  expect(dialog.open).toBe(true)
  expect(dialog.contains(document.activeElement)).toBe(true)
  fireEvent(dialog, new Event('cancel', { cancelable: true }))
  expect(onClose).toHaveBeenCalledOnce()
  rerender(<Modal isOpen={false} onClose={onClose} ariaLabel="Editor"><button>Save</button></Modal>)
  expect(dialog.open).toBe(true)
  act(() => vi.advanceTimersByTime(200))
  expect(dialog.open).toBe(false)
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
  expect((screen.getByRole('dialog') as HTMLDialogElement).open).toBe(true)
})
