// @vitest-environment jsdom

import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, expect, it } from 'vitest'
import ProjectBoard from './ProjectBoard'

afterEach(cleanup)

const tasks = [
  { id: 'movable', title: 'Movable task', status: 'todo', assigned_to: 'student', created_by: 'leader' },
  { id: 'view-only', title: 'View-only task', status: 'todo', assigned_to: 'other', created_by: 'leader' },
]

it('keeps movable cards in the keyboard tab order while allowing programmatic deep-link focus', () => {
  render(
    <ProjectBoard
      tasks={tasks}
      columns={[{ id: 'todo', label: 'To do' }]}
      canDragTask={task => task.id === 'movable'}
      onStatusChange={() => {}}
      renderTaskDetails={task => <span>{task.title}</span>}
    />,
  )

  expect(screen.getByText('Movable task').closest('[id="project-task-movable"]')?.getAttribute('tabindex')).toBe('0')
  expect(screen.getByText('View-only task').closest('[id="project-task-view-only"]')?.getAttribute('tabindex')).toBe('-1')
})
