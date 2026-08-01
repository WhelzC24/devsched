import { readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

const testDir = dirname(fileURLToPath(import.meta.url))
const projectRoot = resolve(testDir, '../../..')

function source(path: string) {
  return readFileSync(resolve(projectRoot, path), 'utf8').replace(/\r\n/g, '\n')
}

describe('google calendar-style academic calendar', () => {
  const calendar = source('src/components/AcademicCalendar.tsx')

  it('uses dnd-kit core for drag-to-reschedule', () => {
    expect(calendar).toContain("from '@dnd-kit/core'")
    expect(calendar).toContain('DndContext')
    expect(calendar).toContain('useDraggable')
    expect(calendar).toContain('useDroppable')
    expect(calendar).toContain('DragOverlay')
  })

  it('builds a unified entry model with task, project, and event kinds and workspace links', () => {
    expect(calendar).toContain("kind: 'task' | 'project' | 'event'")
    expect(calendar).toContain('`/courses/${t.section_id}`')
    expect(calendar).toContain('`/projects/${t.project_id}`')
    expect(calendar).toContain("'/tasks'")
    expect(calendar).toContain('`/projects/${p.id}`')
    expect(calendar).toContain("kind: 'project' as const")
    expect(calendar).toContain("kind: 'event' as const")
  })

  it('quick-creates personal tasks for students with created_by set to the current user', () => {
    expect(calendar).toContain(".from('tasks')\n      .insert({")
    expect(calendar).toContain('created_by: user.id')
    expect(calendar).toContain("status: 'todo'")
    expect(calendar).toContain("priority: 'medium'")
    expect(calendar).toContain("user?.role === 'student'")
  })

  it('guards drag rescheduling to tasks owned by the user and updates due_date', () => {
    expect(calendar).toContain('task.created_by === user.id')
    expect(calendar).toContain('.update({ due_date: newDate })')
    expect(calendar).toContain('setDueDateOverrides')
  })

  it('refreshes institutional events and tasks through Supabase Realtime', () => {
    expect(calendar).toContain('useRealtimeRefresh({')
    expect(calendar).toContain("table: 'institutional_events'")
    expect(calendar).toContain("table: 'tasks'")
    expect(calendar).toContain("academic-calendar:${user?.id ?? 'anon'}")
  })

  it('keeps external Google Calendar API usage out of the native calendar', () => {
    expect(calendar).not.toContain('googleapis')
    expect(calendar).not.toContain('calendar.googleapis')
  })
})
