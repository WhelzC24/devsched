export function mobileDrawerReturnFocusTarget(
  isDesktop: boolean,
  mobileMenuButton: HTMLElement | null,
  desktopNavigationLink: HTMLElement | null,
) {
  return isDesktop ? desktopNavigationLink : mobileMenuButton
}

export function navbarAccessibility(isMobileDrawerOpen: boolean, isGuidanceVisible: boolean) {
  const inert = isMobileDrawerOpen || isGuidanceVisible
  return {
    inert,
    'aria-hidden': inert,
  }
}
