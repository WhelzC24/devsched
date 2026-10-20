// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, expect, it, vi } from 'vitest'
const mock = vi.hoisted(() => ({ reset: vi.fn() }))
vi.mock('../lib/supabase', () => ({ supabase: { auth: { resetPasswordForEmail: mock.reset } } }))
vi.mock('../components/AuthLoading', () => ({ default: () => null }))
import ForgotPassword from './ForgotPassword'
afterEach(() => { cleanup(); vi.unstubAllGlobals(); vi.resetAllMocks() })

it('recovers from a rejected reset request without claiming an email was sent', async () => {
  vi.stubGlobal('navigator', { onLine: false })
  mock.reset.mockRejectedValueOnce(new TypeError('Failed to fetch'))
  render(<MemoryRouter><ForgotPassword /></MemoryRouter>)
  fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'qa@example.invalid' } })
  fireEvent.click(screen.getByRole('button', { name: 'Send Reset Link' }))
  expect((await screen.findByRole('alert')).textContent).toContain('offline')
  expect(screen.queryByText('Check your inbox')).toBeNull()
})
