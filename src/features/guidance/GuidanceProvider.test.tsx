// @vitest-environment jsdom
import { fireEvent, render, screen } from '@testing-library/react'
import { useState } from 'react'
import { MemoryRouter } from 'react-router-dom'
import { expect, it } from 'vitest'
import { GuidanceProvider } from './GuidanceProvider'
import { useGuidance } from './useGuidance'

const accountRole = 'student'

function StartTour() {
  const { startTour } = useGuidance()
  return <button onClick={() => startTour({ pathname: '/tasks', search: '' })}>Start tour</button>
}

function StatefulSignInForm() {
  const [email, setEmail] = useState('')
  return <input aria-label="Email" value={email} onChange={event => setEmail(event.target.value)} />
}

it('preserves the sign-in form while the account changes from signed out to signed in', () => {
  const view = render(<MemoryRouter>
    <GuidanceProvider role={accountRole} accountId={null}><StatefulSignInForm /></GuidanceProvider>
  </MemoryRouter>)

  fireEvent.change(screen.getByRole('textbox', { name: 'Email' }), { target: { value: 'student@example.com' } })
  view.rerender(<MemoryRouter>
    <GuidanceProvider role={accountRole} accountId="student-a"><StatefulSignInForm /></GuidanceProvider>
  </MemoryRouter>)

  expect((screen.getByRole('textbox', { name: 'Email' }) as HTMLInputElement).value).toBe('student@example.com')
})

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
