// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { Button } from './button'
import { cn } from '@/lib/utils'

afterEach(cleanup)

it('does not submit a parent form unless submit type is explicit', () => {
  const submit = vi.fn((event: React.FormEvent) => event.preventDefault())
  render(<form onSubmit={submit}><Button>Open details</Button><Button type="submit">Save task</Button></form>)
  fireEvent.click(screen.getByRole('button', { name: 'Open details' }))
  expect(submit).not.toHaveBeenCalled()
  fireEvent.click(screen.getByRole('button', { name: 'Save task' }))
  expect(submit).toHaveBeenCalledTimes(1)
})

it('keeps a disabled action from triggering its handler', () => {
  const activate = vi.fn()
  render(<Button disabled onClick={activate}>Save changes</Button>)
  fireEvent.click(screen.getByRole('button', { name: 'Save changes' }))
  expect(activate).not.toHaveBeenCalled()
})

it('allows a caller to override prefixed component utility classes', () => {
  expect(cn('tw:px-2 tw:text-sm', false, 'tw:px-4')).toBe('tw:text-sm tw:px-4')
})
