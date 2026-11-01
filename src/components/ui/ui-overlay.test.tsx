// @vitest-environment jsdom
import { createRef, useState } from 'react'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { Modal } from '@/components/base/modal/modal'

afterEach(cleanup)

it('closes only the topmost dialog on Escape and returns to its parent', async () => {
  function Example() {
    const [parent, setParent] = useState(true)
    const [child, setChild] = useState(false)
    return <Modal isOpen={parent} onClose={() => setParent(false)} ariaLabel="Parent"><button onClick={() => setChild(true)}>Open child</button><Modal isOpen={child} onClose={() => setChild(false)} ariaLabel="Child"><button>Child action</button></Modal></Modal>
  }
  render(<Example />)
  fireEvent.click(screen.getByRole('button', { name: 'Open child' }))
  expect(screen.getByRole('dialog', { name: 'Child' })).toBeTruthy()
  fireEvent.keyDown(document.activeElement!, { key: 'Escape' })
  await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Child' })).toBeNull())
  expect(screen.getByRole('dialog', { name: 'Parent' })).toBeTruthy()
  await waitFor(() => expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Open child' })))
})

it('uses the supplied focus fallback when a delete removes its trigger', async () => {
  const trigger = document.createElement('button')
  const fallback = document.createElement('button')
  document.body.append(trigger, fallback)
  const fallbackRef = createRef<HTMLButtonElement>()
  fallbackRef.current = fallback
  trigger.focus()
  const { rerender, unmount } = render(<Modal isOpen onClose={() => {}} ariaLabel="Delete task" focusFallbackRef={fallbackRef}><button>Confirm</button></Modal>)
  trigger.remove()
  rerender(<Modal isOpen={false} onClose={() => {}} ariaLabel="Delete task" focusFallbackRef={fallbackRef}><button>Confirm</button></Modal>)
  await waitFor(() => expect(document.activeElement).toBe(fallback))
  unmount()
  fallback.remove()
})

it('keeps a guarded editor open with its draft when close is refused', () => {
  const close = vi.fn()
  render(<Modal isOpen onClose={close} ariaLabelledBy="draft-title"><h2 id="draft-title">Edit draft</h2><input aria-label="Title" defaultValue="Unsaved task" /></Modal>)
  fireEvent.keyDown(document.activeElement!, { key: 'Escape' })
  expect(close).toHaveBeenCalledOnce()
  expect(screen.getByRole('dialog', { name: 'Edit draft' })).toBeTruthy()
  expect(screen.queryByRole('heading', { name: 'Dialog' })).toBeNull()
  expect((screen.getByRole('textbox', { name: 'Title' }) as HTMLInputElement).value).toBe('Unsaved task')
})

it('keeps a default accessible name when no legacy label is supplied', () => {
  render(<Modal isOpen onClose={() => {}}><button>Close editor</button></Modal>)
  expect(screen.getByRole('dialog', { name: 'Dialog' })).toBeTruthy()
})
