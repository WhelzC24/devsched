// @vitest-environment jsdom
import { useRef, useState } from 'react'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { ProjectTaskEditor, type ProjectTaskUpdate } from './ProjectTaskEditor'
import type { ProjectMember, ProjectTask } from './projectWorkspaceTypes'

HTMLDialogElement.prototype.showModal = function () { this.open = true }
HTMLDialogElement.prototype.close = function () { this.open = false }
afterEach(cleanup)

const task = {
  id: 'task-1', title: 'Draft', description: 'Old', status: 'todo', priority: 'medium', due_date: '2026-09-20',
  assigned_to: 'leader', created_by: 'leader', updated_at: '', profiles: null,
} satisfies ProjectTask
const members = [
  { id: 'm1', project_id: 'p1', user_id: 'leader', role: 'manager', joined_at: '', profiles: { id: 'leader', full_name: 'Leader', email: null, role: 'student' } },
  { id: 'm2', project_id: 'p1', user_id: 'member', role: 'member', joined_at: '', profiles: { id: 'member', full_name: 'Member', email: null, role: 'student' } },
] satisfies ProjectMember[]

it('submits all editable fields without authority fields', async () => {
  const onSave = vi.fn(async (taskId: string, updates: ProjectTaskUpdate) => { void taskId; void updates })
  render(<ProjectTaskEditor task={task} members={members} onSave={onSave} onDelete={vi.fn()} onClose={vi.fn()} />)
  fireEvent.change(screen.getByLabelText('Title'), { target: { value: 'Final draft' } })
  fireEvent.change(screen.getByLabelText('Description'), { target: { value: 'Updated' } })
  fireEvent.change(screen.getByLabelText('Priority'), { target: { value: 'high' } })
  fireEvent.change(screen.getByLabelText('Due date'), { target: { value: '2026-10-01' } })
  fireEvent.change(screen.getByLabelText('Assignee'), { target: { value: 'member' } })
  fireEvent.click(screen.getByRole('button', { name: 'Save task' }))
  await waitFor(() => expect(onSave).toHaveBeenCalledWith('task-1', {
    title: 'Final draft', description: 'Updated', priority: 'high', due_date: '2026-10-01T23:59:59.999+08:00', assigned_to: 'member',
  }))
  expect(onSave.mock.calls[0]?.[1]).not.toHaveProperty('created_by')
  expect(onSave.mock.calls[0]?.[1]).not.toHaveProperty('project_id')
})

it('confirms deletion', async () => {
  const onDelete = vi.fn(async () => undefined)
  render(<ProjectTaskEditor task={task} members={members} onSave={vi.fn()} onDelete={onDelete} onClose={vi.fn()} />)
  fireEvent.click(screen.getByRole('button', { name: 'Delete task' }))
  fireEvent.click(screen.getByRole('button', { name: 'Confirm delete' }))
  await waitFor(() => expect(onDelete).toHaveBeenCalledWith('task-1'))
})

it('keeps project task mutations available while offline', () => {
  render(<ProjectTaskEditor task={task} members={members} onSave={vi.fn()} onDelete={vi.fn()} onClose={vi.fn()} />)

  expect(screen.getByText('Changes save locally while offline and sync when you reconnect.')).toBeTruthy()
  expect((screen.getByRole('button', { name: 'Save task' }) as HTMLButtonElement).disabled).toBe(false)
  expect((screen.getByRole('button', { name: 'Delete task' }) as HTMLButtonElement).disabled).toBe(false)
})

function DeleteFocusHarness(){
 const heading=useRef<HTMLHeadingElement>(null)
 const [exists,setExists]=useState(true),[open,setOpen]=useState(false)
 return <><h2 ref={heading} tabIndex={-1}>Project Board</h2>{exists&&<button onClick={()=>setOpen(true)}>Open task editor</button>}{open&&<ProjectTaskEditor task={task} members={members} focusFallbackRef={heading} onSave={async()=>{}} onDelete={async()=>{setExists(false)}} onClose={()=>setOpen(false)}/>}</>
}
it('returns focus to the board after deleting the task and its opener',async()=>{
 render(<DeleteFocusHarness/>);const opener=screen.getByRole('button',{name:'Open task editor'});opener.focus();fireEvent.click(opener)
 fireEvent.click(screen.getByRole('button',{name:'Delete task'}));fireEvent.click(screen.getByRole('button',{name:'Confirm delete'}))
 await waitFor(()=>expect(document.activeElement).toBe(screen.getByRole('heading',{name:'Project Board'})))
})
