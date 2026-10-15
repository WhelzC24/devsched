// @vitest-environment jsdom
import { render } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { expect, it } from 'vitest'
import BottomNav from './BottomNav'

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
