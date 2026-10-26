// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { ChatComposer } from './ChatComposer'
afterEach(cleanup)
const props = () => ({ draft: 'Draft', onChange: vi.fn(), onSend: vi.fn(), online: true, writable: true, busy: false })
it('sends with Enter or its visible button but keeps Shift+Enter and composition input', () => {
  const input = props(); render(<ChatComposer {...input} />)
  const field = screen.getByRole('textbox', { name: 'Message' })
  fireEvent.keyDown(field, { key: 'Enter', shiftKey: true })
  fireEvent.compositionStart(field)
  fireEvent.keyDown(field, { key: 'Enter', isComposing: true })
  fireEvent.compositionEnd(field)
  expect(input.onSend).not.toHaveBeenCalled()
  fireEvent.keyDown(field, { key: 'Enter' })
  fireEvent.click(screen.getByRole('button', { name: 'Send message' }))
  expect(input.onSend).toHaveBeenCalledTimes(2)
})
it('retains an offline draft but disables sending and labels it unsent', () => {
  const input = props(); render(<ChatComposer {...input} online={false} />)
  expect((screen.getByRole('textbox', { name: 'Message' }) as HTMLTextAreaElement).value).toBe('Draft')
  expect((screen.getByRole('button', { name: 'Send message' }) as HTMLButtonElement).disabled).toBe(true)
  expect(screen.getByText(/offline.*unsent/i)).toBeTruthy()
  fireEvent.keyDown(screen.getByRole('textbox', { name: 'Message' }), { key: 'Enter' })
  expect(input.onSend).not.toHaveBeenCalled()
})
it('counts Unicode code points and rejects whitespace-only or oversized messages', () => {
  const input = props(); const { rerender } = render(<ChatComposer {...input} draft={'😀'.repeat(4000)} />)
  expect((screen.getByRole('button', { name: 'Send message' }) as HTMLButtonElement).disabled).toBe(false)
  rerender(<ChatComposer {...input} draft={'😀'.repeat(4001)} />)
  expect((screen.getByRole('button', { name: 'Send message' }) as HTMLButtonElement).disabled).toBe(true)
  rerender(<ChatComposer {...input} draft={'\u00a0'} />)
  expect((screen.getByRole('button', { name: 'Send message' }) as HTMLButtonElement).disabled).toBe(true)
})
it('keeps the draft editable while an unavailable reply blocks sending', () => {
  const input = props(); render(<ChatComposer {...input} blocked />)
  expect((screen.getByRole('button', { name: 'Send message' }) as HTMLButtonElement).disabled).toBe(true)
  expect((screen.getByRole('textbox', { name: 'Message' }) as HTMLTextAreaElement).readOnly).toBe(false)
})
