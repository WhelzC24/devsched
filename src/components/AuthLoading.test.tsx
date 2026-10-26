// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, expect, it } from 'vitest'
import AuthLoading from './AuthLoading'

afterEach(cleanup)

it('shows the sign-in loading screen on its first rendered frame', () => {
  render(<AuthLoading />)
  const overlay = screen.getByRole('status', { name: 'Loading' })
  expect(getComputedStyle(overlay).opacity).toBe('1')
  expect(screen.getByRole('heading', { name: 'DevSched' })).toBeTruthy()
  expect(screen.getByText('Authenticating…')).toBeTruthy()
})
