// @vitest-environment jsdom
import { cleanup, render } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { assignmentIdFromHash, useLinkedElementFocus } from './taskNavigation'

function FocusHarness({ ready, revision = 0 }: { ready: boolean; revision?: number }) {
  useLinkedElementFocus('location:task-1', 'target-task-1', ready)
  return <div key={revision} id="target-task-1" tabIndex={-1}>Task</div>
}

beforeEach(() => {
  HTMLElement.prototype.scrollIntoView = vi.fn()
})

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

it('decodes a course assignment fragment and rejects malformed fragments', () => {
  expect(assignmentIdFromHash('#assignment-task%201')).toBe('task 1')
  expect(assignmentIdFromHash('#other-task')).toBeNull()
  expect(assignmentIdFromHash('#assignment-%E0%A4%A')).toBeNull()
})

it('waits for linked content and focuses a location only once', () => {
  const { rerender } = render(<FocusHarness ready={false} />)
  expect(document.activeElement).toBe(document.body)

  rerender(<FocusHarness ready />)
  expect(document.activeElement?.id).toBe('target-task-1')
  expect(HTMLElement.prototype.scrollIntoView).toHaveBeenCalledTimes(1)

  rerender(<FocusHarness ready revision={1} />)
  expect(HTMLElement.prototype.scrollIntoView).toHaveBeenCalledTimes(1)
})

it('scrolls a tall linked assignment from its beginning so its heading stays visible', () => {
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, 320, 1400))
  render(<FocusHarness ready />)
  expect(document.activeElement?.id).toBe('target-task-1')
  expect(HTMLElement.prototype.scrollIntoView).toHaveBeenCalledWith(expect.objectContaining({ block: 'start', inline: 'nearest' }))
})
