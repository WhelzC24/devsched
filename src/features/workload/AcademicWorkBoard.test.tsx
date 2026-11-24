// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { MemoryRouter } from 'react-router-dom'
import { AcademicWorkBoard } from './AcademicWorkBoard'
import type { AcademicWorkCard } from './academicWorkTypes'
afterEach(cleanup)
const card: AcademicWorkCard = { key: 'assignment:a', sourceId: 'a', kind: 'assignment', courseId: 'course', courseName: 'Data structures', title: 'Final assignment', priority: 'high', dueAt: null, href: '/courses/course#assignment-a', flags: [], counts: null, role: 'student', state: 'todo' }
const show = (props = {}) => render(<MemoryRouter><AcademicWorkBoard actorRole="student" cards={[card]} courses={[{ id: 'course', name: 'Data structures' }]} loading={false} available cached={false} offline={false} error={null} onRetry={vi.fn()} now={new Date('2026-11-02T08:00:00Z')} {...props} /></MemoryRouter>)
it('opens the exact source through a keyboard-accessible link without academic drag or status controls', () => {
  show()
  const link = screen.getByRole('link', { name: /Final assignment/ })
  expect(link.getAttribute('href')).toBe('/courses/course#assignment-a')
  expect(link.getAttribute('draggable')).toBeNull()
  expect(screen.queryByRole('button', { name: /move|edit|add task/i })).toBeNull()
  expect(screen.getByRole('region', { name: 'To Do, 1 item' })).toBeTruthy()
  expect(screen.getByRole('region', { name: 'Submitted, 0 items' })).toBeTruthy()
  expect(screen.queryByText('Under Review')).toBeNull()
})
it('shows a single instructor card with complete counts and follow-up context', () => {
  show({ actorRole: 'instructor', cards: [{ ...card, role: 'instructor', state: 'needs_action', flags: ['needs_follow_up'], counts: { required: 12, received: 8, awaitingReview: 3, graded: 4, returned: 1, missing: 4 } }] })
  const region = screen.getByRole('region', { name: 'Needs Action, 1 item' })
  expect(within(region).getAllByRole('link')).toHaveLength(1)
  expect(screen.getByText('3 awaiting review')).toBeTruthy()
  expect(screen.getByText('4 missing')).toBeTruthy()
  expect(screen.getByText('Needs follow-up')).toBeTruthy()
})
it('keeps failures and saved data visible instead of reporting a false empty account', () => {
  show({ cards: [], available: false, error: new Error('Unavailable') })
  expect(screen.getByRole('alert').textContent).toContain('Coursework is unavailable')
  expect(screen.queryByText('No coursework yet.')).toBeNull()
  expect(screen.getByRole('button', { name: 'Retry coursework' })).toBeTruthy()
})
it('labels saved offline data and filters without hiding the saved-data notice', () => {
  show({ cached: true, offline: true })
  expect(screen.getByText(/Saved coursework/)).toBeTruthy()
  fireEvent.change(screen.getByLabelText('Search coursework'), { target: { value: 'unmatched' } })
  expect(screen.queryByRole('link', { name: /Final assignment/ })).toBeNull()
  expect(screen.getByText(/Saved coursework/)).toBeTruthy()
})

it('clears both coursework filters and restores focus and results', () => {
  show({ courses: [{ id: 'course', name: 'Data structures' }, { id: 'other', name: 'Other course' }] })
  const search = screen.getByLabelText<HTMLInputElement>('Search coursework')
  const course = screen.getByLabelText<HTMLSelectElement>('Filter by course')
  fireEvent.change(search, { target: { value: 'unmatched' } })
  fireEvent.change(course, { target: { value: 'other' } })

  fireEvent.click(screen.getByRole('button', { name: 'Clear filters' }))

  expect(search.value).toBe('')
  expect(course.value).toBe('all')
  expect(document.activeElement).toBe(search)
  expect(screen.getByRole('link', { name: /Final assignment/ })).toBeTruthy()
})
