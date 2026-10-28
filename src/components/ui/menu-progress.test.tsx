// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { Dropdown } from '@/components/base/dropdown/dropdown'
import { Progress } from './progress'

afterEach(cleanup)

it('exposes the actual progress value to assistive technology', () => {
  render(<Progress value={37} aria-label="Project completion" />)
  expect(screen.getByRole('progressbar', { name: 'Project completion' }).getAttribute('aria-valuenow')).toBe('37')
})

it('opens row actions from the keyboard and activates the selected action', async () => {
  const action = vi.fn()
  render(<Dropdown.Root><Dropdown.DotsButton /><Dropdown.Popover><Dropdown.Menu onAction={action}><Dropdown.Item id="edit">Edit task</Dropdown.Item><Dropdown.Item id="delete" isDisabled>Delete task</Dropdown.Item></Dropdown.Menu></Dropdown.Popover></Dropdown.Root>)
  const trigger = screen.getByRole('button', { name: 'Actions' })
  trigger.focus()
  fireEvent.keyDown(trigger, { key: 'ArrowDown' })
  const item = await screen.findByRole('menuitem', { name: 'Edit task' })
  await waitFor(() => expect(document.activeElement).toBe(item))
  fireEvent.keyDown(item, { key: 'Enter' })
  expect(action).toHaveBeenCalledExactlyOnceWith('edit')
  await waitFor(() => expect(screen.queryByRole('menu')).toBeNull())
})
