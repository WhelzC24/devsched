import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { statusEdgeClass } from '../statusEdge'

// A behavioural test — it calls the function and checks the result, rather than
// asserting that a string appears in a source file. The thresholds here are the
// contract three surfaces depend on (dashboard attention list, task board,
// project board), so they are worth pinning.

const at = (iso: string) => new Date(iso)

describe('statusEdgeClass', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    // Mid-afternoon, so "later today" and "earlier today" both fall on the
    // same calendar day as now — the case a millisecond comparison gets wrong.
    vi.setSystemTime(at('2026-03-10T14:30:00'))
  })
  afterEach(() => vi.useRealTimers())

  it('marks a past due date as overdue', () => {
    expect(statusEdgeClass('2026-03-09T09:00:00')).toContain('status-edge-late')
  })

  it('treats a deadline earlier today as still due today, not overdue', () => {
    // 09:00 today has passed in wall-clock terms, but the task is due *today*.
    // Comparing elapsed milliseconds would classify this as overdue.
    expect(statusEdgeClass('2026-03-10T09:00:00')).toContain('status-edge-soon')
  })

  it('treats a deadline one minute after midnight tomorrow as due soon, not overdue', () => {
    expect(statusEdgeClass('2026-03-11T00:01:00')).toContain('status-edge-soon')
  })

  it('marks deadlines inside the two-day window as due soon', () => {
    expect(statusEdgeClass('2026-03-11T08:00:00')).toContain('status-edge-soon')
    expect(statusEdgeClass('2026-03-12T23:00:00')).toContain('status-edge-soon')
  })

  it('marks deadlines beyond the window as merely scheduled', () => {
    expect(statusEdgeClass('2026-03-13T08:00:00')).toContain('status-edge-plan')
    expect(statusEdgeClass('2026-04-01T08:00:00')).toContain('status-edge-plan')
  })

  it('lets a completed status win over an overdue date', () => {
    // Work handed in late is done, not outstanding — it must not keep shouting.
    expect(statusEdgeClass('2026-01-01T08:00:00', 'completed')).toContain('status-edge-clear')
  })

  it('marks a completed task with no due date as clear', () => {
    expect(statusEdgeClass(null, 'completed')).toContain('status-edge-clear')
  })

  it('returns no edge for an unscheduled task', () => {
    // Absence of an edge is meaningful: the task has no deadline at all.
    expect(statusEdgeClass(null)).toBe('')
    expect(statusEdgeClass(undefined, 'todo')).toBe('')
    expect(statusEdgeClass('')).toBe('')
  })

  it('returns no edge for an unparseable date rather than throwing', () => {
    expect(statusEdgeClass('not a date')).toBe('')
  })

  it('accepts a Date as well as an ISO string', () => {
    expect(statusEdgeClass(at('2026-03-09T09:00:00'))).toContain('status-edge-late')
    expect(statusEdgeClass(at('2026-04-01T09:00:00'))).toContain('status-edge-plan')
  })

  it('always pairs the modifier with the base class the stylesheet needs', () => {
    for (const due of ['2026-03-09', '2026-03-11', '2026-04-01']) {
      expect(statusEdgeClass(due).split(' ')[0]).toBe('status-edge')
    }
  })
})
