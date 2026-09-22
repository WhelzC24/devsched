// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, expect, it } from 'vitest'
import { TaskAssigneeDetail } from './TaskAssigneeDetail'

afterEach(cleanup)

it('shows the assignee on a course-linked project task card', () => {
  render(
    <TaskAssigneeDetail
      projectId="project-1"
      projectSectionId="section-1"
      assigneeName="Alex Student"
    />,
  )

  expect(screen.getByText('Assigned to Alex Student')).toBeTruthy()
})

it('does not add assignee details to a personal project task card', () => {
  const { container } = render(
    <TaskAssigneeDetail
      projectId="project-1"
      projectSectionId={null}
      assigneeName="Alex Student"
    />,
  )

  expect(container.innerHTML).toBe('')
})

it('identifies an unassigned course project task', () => {
  render(
    <TaskAssigneeDetail
      projectId="project-1"
      projectSectionId="section-1"
      assigneeName={null}
    />,
  )

  expect(screen.getByText('Unassigned')).toBeTruthy()
})

it('shows the class recipient for a view-only course assignment', () => {
  render(
    <TaskAssigneeDetail
      projectId={null}
      projectSectionId={null}
      taskSectionId="section-1"
      assigneeName={null}
    />,
  )

  expect(screen.getByText('Assigned to class')).toBeTruthy()
})
