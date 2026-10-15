export function desktopNavigationAccessibility(isDrawerOpen: boolean, isDrawerReady = isDrawerOpen) {
  const handoffPending = isDrawerOpen && !isDrawerReady
  return {
    rail: {
      inert: isDrawerOpen && !handoffPending,
      'aria-hidden': isDrawerOpen && !handoffPending,
    },
    drawer: {
      inert: !isDrawerOpen,
      'aria-hidden': !isDrawerOpen,
    },
  }
}

export function mobileDrawerAccessibility(isOpen: boolean) {
  return {
    inert: !isOpen,
    'aria-hidden': !isOpen,
  }
}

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
