import { expect, it } from 'vitest'

import { desktopNavigationAccessibility, mobileDrawerAccessibility, mobileDrawerReturnFocusTarget, navbarAccessibility } from './navigationAccessibility'

it('keeps the rail available until focus has moved into an open desktop drawer', () => {
  const opening = desktopNavigationAccessibility(true, false)
  const expanded = desktopNavigationAccessibility(true)
  const collapsed = desktopNavigationAccessibility(false)

  expect(opening.rail).toEqual({ inert: false, 'aria-hidden': false })
  expect(opening.drawer).toEqual({ inert: false, 'aria-hidden': false })
  expect(expanded.rail).toEqual({ inert: true, 'aria-hidden': true })
  expect(expanded.drawer).toEqual({ inert: false, 'aria-hidden': false })
  expect(collapsed.rail).toEqual({ inert: false, 'aria-hidden': false })
  expect(collapsed.drawer).toEqual({ inert: true, 'aria-hidden': true })
})

it('makes the still-mounted mobile drawer inert as soon as it closes', () => {
  expect(mobileDrawerAccessibility(false)).toEqual({ inert: true, 'aria-hidden': true })
  expect(mobileDrawerAccessibility(true)).toEqual({ inert: false, 'aria-hidden': false })
})

it('makes navbar controls inert while a mobile drawer or guided tour is open', () => {
  expect(navbarAccessibility(false, true)).toEqual({ inert: true, 'aria-hidden': true })
  expect(navbarAccessibility(true, false)).toEqual({ inert: true, 'aria-hidden': true })
  expect(navbarAccessibility(false, false)).toEqual({ inert: false, 'aria-hidden': false })
})

it('returns keyboard focus to desktop navigation when a mobile drawer closes at the desktop breakpoint', () => {
  const mobileMenu = {} as HTMLElement
  const desktopNavigation = {} as HTMLElement

  expect(mobileDrawerReturnFocusTarget(true, mobileMenu, desktopNavigation)).toBe(desktopNavigation)
  expect(mobileDrawerReturnFocusTarget(false, mobileMenu, desktopNavigation)).toBe(mobileMenu)
})
