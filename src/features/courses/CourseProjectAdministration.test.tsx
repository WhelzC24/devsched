// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { CourseProjectAdministration } from './CourseProjectAdministration'

afterEach(cleanup)

it('keeps roster selections open after a rejected save', async () => {
  const onSaveRoster = vi.fn().mockRejectedValue(new Error('Roster changed on the server'))
  render(
    <CourseProjectAdministration
      project={{ id: 'project', name: 'Group', project_type: 'group', status: 'active', due_date: null, archived_at: null, progress: 0, taskCount: 0, completedTaskCount: 0, openTaskCount: 0, overdueTaskCount: 0, myTaskCount: 0, memberCount: 1, groupLeader: 'Student One', ownerName: 'Student One', latestActivity: null }}
      roster={[
        { id: 'enrollment-1', student_id: 'student-1', profiles: { full_name: 'Student One', email: null } },
        { id: 'enrollment-2', student_id: 'student-2', profiles: { full_name: 'Student Two', email: null } },
      ]}
      members={[{ project_id: 'project', user_id: 'student-1', role: 'manager', profiles: null }]}
      isOnline
      onSaveRoster={onSaveRoster}
      onArchive={async () => {}}
      onDelete={async () => {}}
    />,
  )

  fireEvent.click(screen.getByRole('button', { name: 'Manage Group' }))
  fireEvent.click(screen.getByLabelText('Student Two'))
  fireEvent.change(screen.getByLabelText('Group Leader'), { target: { value: 'student-2' } })
  fireEvent.click(screen.getByRole('button', { name: 'Save Group' }))

  await waitFor(() => expect(screen.getByRole('alert').textContent).toBe('Roster changed on the server'))
  expect((screen.getByLabelText('Student Two') as HTMLInputElement).checked).toBe(true)
  expect((screen.getByLabelText('Group Leader') as HTMLSelectElement).value).toBe('student-2')
})

it('keeps course project administration actions unavailable while offline', () => {
  render(
    <CourseProjectAdministration
      project={{ id: 'project', name: 'Group', project_type: 'group', status: 'active', due_date: null, archived_at: null, progress: 0, taskCount: 0, completedTaskCount: 0, openTaskCount: 0, overdueTaskCount: 0, myTaskCount: 0, memberCount: 1, groupLeader: 'Student One', ownerName: 'Student One', latestActivity: null }}
      roster={[]}
      members={[]}
      isOnline={false}
      onSaveRoster={async () => {}}
      onArchive={async () => {}}
      onDelete={async () => {}}
    />,
  )

  expect(screen.getByText('Reconnect to manage project members or lifecycle.')).toBeTruthy()
  expect((screen.getByRole('button', { name: 'Manage Group' }) as HTMLButtonElement).disabled).toBe(true)
  expect((screen.getByRole('button', { name: 'Archive Project' }) as HTMLButtonElement).disabled).toBe(true)
  expect((screen.getByRole('button', { name: 'Delete Project' }) as HTMLButtonElement).disabled).toBe(true)
})
