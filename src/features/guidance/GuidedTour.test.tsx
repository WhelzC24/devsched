// @vitest-environment jsdom
import { useEffect, useState } from 'react'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter, useLocation } from 'react-router-dom'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { Role } from '../../components/navConfig'
import { GuidanceProvider } from './GuidanceProvider'
import { useGuidance } from './useGuidance'

function LocationDisplay() {
  const location = useLocation()
  return <output data-testid="location">{location.pathname}{location.search}</output>
}

function TourStarter({ returnTo = { pathname: '/help', search: '' } }: { returnTo?: { pathname: string; search: string } }) {
  const { startTour } = useGuidance()
  return <button type="button" onClick={() => startTour(returnTo)}>Start product tour</button>
}

function TourTarget({ afterStart = false, offscreen = false }: { afterStart?: boolean; offscreen?: boolean }) {
  const location = useLocation()
  const [ready, setReady] = useState(!afterStart)
  const targetRef = (target: HTMLDivElement | null) => {
    if (!target || !offscreen) return
    target.scrollIntoView = vi.fn()
    target.getBoundingClientRect = () => ({
      top: -160, right: 180, bottom: -120, left: 0, width: 180, height: 40, x: 0, y: -160, toJSON: () => ({}),
    }) as DOMRect
  }
  useEffect(() => {
    if (!afterStart || location.pathname === '/help') return
    const timer = window.setTimeout(() => setReady(true), 30)
    return () => window.clearTimeout(timer)
  }, [afterStart, location.pathname])
  if ((afterStart && location.pathname === '/help') || !ready) return null
  return (
    <div ref={offscreen ? targetRef : undefined} data-testid="tour-target" data-tour-target="global-navigation">
      Navigation target
      <button type="button">Target action</button>
    </div>
  )
}

function TourFixture({ accountRole = 'student', includeTarget = true, targetAfterStart = false, offscreenTarget = false }: { accountRole?: Role; includeTarget?: boolean; targetAfterStart?: boolean; offscreenTarget?: boolean }) {
  return (
    <MemoryRouter initialEntries={['/help']}>
      <GuidanceProvider role={accountRole} accountId="tour-test">
        <TourStarter />
        <LocationDisplay />
        {includeTarget && <TourTarget afterStart={targetAfterStart} offscreen={offscreenTarget} />}
        <button type="button">Outside action</button>
      </GuidanceProvider>
    </MemoryRouter>
  )
}

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('GuidanceProvider tour', () => {
  it('starts the student tour, advances through a read-only route, and returns to Help when skipped', async () => {
    render(<TourFixture />)

    fireEvent.click(screen.getByRole('button', { name: 'Start product tour' }))

    expect((await screen.findByRole('dialog', { name: /devsched tour/i })).textContent).toContain('1 of 5')
    expect(screen.getByRole('dialog').textContent).toContain('Move between your workspaces')
    expect(screen.getByTestId('location').textContent).toBe('/dashboard')

    fireEvent.click(screen.getByRole('button', { name: 'Next' }))
    await waitFor(() => expect(screen.getByTestId('location').textContent).toBe('/tasks'))

    fireEvent.click(screen.getByRole('button', { name: 'Back' }))
    await waitFor(() => expect(screen.getByTestId('location').textContent).toBe('/dashboard'))

    fireEvent.click(screen.getByRole('button', { name: 'Next' }))
    await waitFor(() => expect(screen.getByTestId('location').textContent).toBe('/tasks'))

    fireEvent.click(screen.getByRole('button', { name: 'Skip tour' }))
    await waitFor(() => expect(screen.queryByRole('dialog', { name: /devsched tour/i })).toBeNull())
    expect(screen.getByTestId('location').textContent).toBe('/help')
  })

  it('rechecks a target after its destination route has rendered', async () => {
    render(<TourFixture targetAfterStart />)

    fireEvent.click(screen.getByRole('button', { name: 'Start product tour' }))

    const dialog = await screen.findByRole('dialog', { name: /devsched tour/i })
    await waitFor(() => expect(dialog.getAttribute('data-tour-placement')).toBe('callout'))
  })


  it('scrolls an offscreen tour target into view before positioning its callout', async () => {
    render(<TourFixture offscreenTarget />)

    fireEvent.click(screen.getByRole('button', { name: 'Start product tour' }))

    const target = await screen.findByTestId('tour-target')
    await waitFor(() => expect(target.scrollIntoView).toHaveBeenCalledWith({ block: 'center', inline: 'nearest', behavior: 'instant' }))
  })

  it('makes a highlighted target inert for the duration of its tour step', async () => {
    render(<TourFixture />)

    fireEvent.click(screen.getByRole('button', { name: 'Start product tour' }))

    const target = await screen.findByTestId('tour-target')
    await waitFor(() => expect(target.hasAttribute('inert')).toBe(true))

    fireEvent.click(screen.getByRole('button', { name: 'Next' }))
    await waitFor(() => expect(target.hasAttribute('inert')).toBe(false))
  })

  it('uses the instructor tour steps and keeps the return route safe', async () => {
    render(<TourFixture accountRole="instructor" />)

    fireEvent.click(screen.getByRole('button', { name: 'Start product tour' }))

    expect((await screen.findByRole('dialog', { name: /devsched tour/i })).textContent).toContain('Move between teaching workspaces')
    expect(screen.getByTestId('location').textContent).toBe('/instructor-dashboard')

    fireEvent.click(screen.getByRole('button', { name: 'Skip tour' }))
    await waitFor(() => expect(screen.queryByRole('dialog', { name: /devsched tour/i })).toBeNull())
    expect(screen.getByTestId('location').textContent).toBe('/help')
  })

  it('uses the administrator tour steps and closes with Escape', async () => {
    render(<TourFixture accountRole="admin" />)

    fireEvent.click(screen.getByRole('button', { name: 'Start product tour' }))

    expect((await screen.findByRole('dialog', { name: /devsched tour/i })).textContent).toContain('Move between administrative workspaces')
    expect(screen.getByTestId('location').textContent).toBe('/admin-dashboard?tab=overview')

    fireEvent.keyDown(window, { key: 'Escape' })
    await waitFor(() => expect(screen.queryByRole('dialog', { name: /devsched tour/i })).toBeNull())
    expect(screen.getByTestId('location').textContent).toBe('/help')
  })

  it('uses a centered explanation when a desktop target is unavailable', async () => {
    render(<TourFixture includeTarget={false} />)

    fireEvent.click(screen.getByRole('button', { name: 'Start product tour' }))

    const dialog = await screen.findByRole('dialog', { name: /devsched tour/i })
    expect(dialog.getAttribute('data-tour-placement')).toBe('center')
    expect(dialog.textContent).toContain('This part of DevSched is not available on this page yet.')
  })

  it('keeps reverse Tab inside the tour when the dialog receives initial focus', async () => {
    render(<TourFixture />)

    fireEvent.click(screen.getByRole('button', { name: 'Start product tour' }))

    const dialog = await screen.findByRole('dialog', { name: /devsched tour/i })
    dialog.focus()
    fireEvent.keyDown(dialog, { key: 'Tab', shiftKey: true })

    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Next' }))
  })

  it('returns focus to tour controls when background navigation receives focus', async () => {
    render(<TourFixture />)
    fireEvent.click(screen.getByRole('button', { name: 'Start product tour' }))
    await screen.findByRole('dialog', { name: /devsched tour/i })

    const outside = screen.getByRole('button', { name: 'Outside action' })
    outside.focus()
    fireEvent.keyDown(window, { key: 'Tab' })

    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Skip tour' }))
  })

  it('uses a bottom sheet on a narrow viewport', async () => {
    vi.stubGlobal('matchMedia', vi.fn().mockImplementation(query => ({
      matches: query === '(max-width: 767.98px)',
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    })))

    render(<TourFixture />)
    fireEvent.click(screen.getByRole('button', { name: 'Start product tour' }))

    expect((await screen.findByRole('dialog', { name: /devsched tour/i })).getAttribute('data-tour-placement')).toBe('sheet')
  })
})
