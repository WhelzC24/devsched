// @vitest-environment jsdom
import { fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { expect, it } from 'vitest'
import { GuidanceProvider } from './GuidanceProvider'
import { useGuidance } from './useGuidance'

const accountRole = 'student'

function StartTour() {
  const { startTour } = useGuidance()
  return <button onClick={() => startTour({ pathname: '/tasks', search: '' })}>Start tour</button>
}

it('dismisses the active tour when the account signs out', () => {
  const view = render(<MemoryRouter initialEntries={['/tasks']}>
    <GuidanceProvider role={accountRole} accountId="student-a"><StartTour /></GuidanceProvider>
  </MemoryRouter>)

  fireEvent.click(screen.getByRole('button', { name: 'Start tour' }))
  expect(screen.getByRole('dialog', { name: 'DevSched tour' })).toBeTruthy()

  view.rerender(<MemoryRouter initialEntries={['/auth']}>
    <GuidanceProvider role={accountRole} accountId={null}><StartTour /></GuidanceProvider>
  </MemoryRouter>)

  expect(screen.queryByRole('dialog', { name: 'DevSched tour' })).toBeNull()
})
