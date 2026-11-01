// @vitest-environment jsdom
import { cleanup, render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, expect, it } from 'vitest'
import BottomNav from './BottomNav'

afterEach(cleanup)

it('makes the bottom navigation inert while its mobile drawer is open', () => {
  const accountRole = 'student' as const
  render(
    <MemoryRouter initialEntries={['/dashboard']}>
      <BottomNav role={accountRole} taskCount={0} moreOpen onOpenMore={() => {}} />
    </MemoryRouter>,
  )

  const navigation = document.querySelector('nav[aria-label="Primary"]')
  expect(navigation?.hasAttribute('inert')).toBe(true)
  expect(navigation?.getAttribute('aria-hidden')).toBe('true')
})

it.each([
  ['instructor', '/instructor-dashboard?tab=students', 'Students'],
  ['admin', '/admin-dashboard?tab=announcements', 'Alerts'],
] as const)('announces only the current %s destination on mobile', (role, route, name) => {
  render(<MemoryRouter initialEntries={[route]}><BottomNav role={role} taskCount={0} moreOpen={false} onOpenMore={() => {}} /></MemoryRouter>)
  const active = within(screen.getByRole('navigation', { name: 'Primary' })).getAllByRole('link', { current: 'page' })
  expect(active).toHaveLength(1)
  expect(active[0].getAttribute('aria-label')).toBe(name)
})
