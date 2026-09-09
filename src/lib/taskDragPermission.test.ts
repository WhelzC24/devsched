import { describe, expect, it } from 'vitest'
import { canDragTask } from './taskDragPermission'

describe('canDragTask', () => {
  const userId = 'user-1'

  it('permits task creators and assignees', () => {
    expect(canDragTask({ created_by: userId, assigned_to: null }, userId)).toBe(true)
    expect(canDragTask({ created_by: 'user-2', assigned_to: userId }, userId)).toBe(true)
  })

  it('rejects a task owned and assigned to someone else', () => {
    expect(canDragTask({ created_by: 'user-2', assigned_to: 'user-3' }, userId)).toBe(false)
  })
})
