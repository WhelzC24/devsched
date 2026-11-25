import { expect, it } from 'vitest'

import { mobileDrawerReturnFocusTarget, navbarAccessibility } from './navigationAccessibility'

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
