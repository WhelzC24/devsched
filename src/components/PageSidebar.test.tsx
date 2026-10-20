// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { PageSidebar } from './PageSidebar'

afterEach(() => { cleanup(); vi.unstubAllGlobals() })

it('keeps mobile actions visible while filters expand inline', () => {
  vi.stubGlobal('matchMedia', () => ({ matches: true, addEventListener() {}, removeEventListener() {} }))
  render(<PageSidebar title="Task tools" mobileToolbar={<button>Add Task</button>} mobileContent={<label>Context<select aria-label="Task context"><option>All</option></select></label>}><p>Desktop tools</p></PageSidebar>)
  expect(screen.getByRole('button', { name: 'Add Task' })).toBeTruthy()
  expect(screen.queryByRole('combobox')).toBeNull()
  const toggle = screen.getByRole('button', { name: 'Filters' })
  expect(toggle.getAttribute('aria-expanded')).toBe('false')
  fireEvent.click(toggle)
  expect(screen.getByRole('combobox', { name: 'Task context' })).toBeTruthy()
  expect(toggle.getAttribute('aria-expanded')).toBe('true')
  fireEvent.click(toggle)
  expect(screen.queryByRole('combobox')).toBeNull()
})

it('retains the complete desktop page sidebar', () => {
  vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener() {}, removeEventListener() {} }))
  render(<PageSidebar title="Tools" mobileToolbar={<button>Mobile action</button>}><button>Desktop action</button></PageSidebar>)
  expect(screen.getByRole('button', { name: 'Desktop action' })).toBeTruthy()
  expect(screen.queryByRole('button', { name: 'Filters' })).toBeNull()
})
