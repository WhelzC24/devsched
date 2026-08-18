// Shared nav-routing helpers consumed by both Layout.tsx (desktop rail +
// off-canvas panel) and BottomNav.tsx (mobile tab bar). Extracted to a
// standalone module so the two components don't import from each other.

export type Role = 'student' | 'instructor' | 'admin'

/** Merges the current query string onto a same-page link so filters/tabs survive navigation. */
export function resolveNavTo(to: string, currentPathname: string, search: string) {
  const linkPath = to.split('?')[0]
  const sameBase = linkPath === currentPathname
  return to.includes('?') ? to : (sameBase ? `${to}${search}` : to)
}

/** Resolves the active in-page tab for the tab-driven instructor/admin dashboards.
 *  Each dashboard's own default (when no ?tab= is present) must match the page
 *  component's own fallback: InstructorDashboard defaults to 'dashboard',
 *  AdminDashboard defaults to 'calendar' (thesis-aligned: Administrative Module first). */
export function getCurrentTab(pathname: string, search: string) {
  const rawTab = new URLSearchParams(search).get('tab')
  if (rawTab) return rawTab
  if (pathname === '/instructor-dashboard') return 'dashboard'
  if (pathname === '/admin-dashboard') return 'calendar'
  return null
}

/**
 * Role-scoped accent used for active-route highlighting in the bottom nav
 * (student=coral/primary, instructor=gold/warning, admin=emerald/success —
 * Bootstrap's own generated theme-color utilities, reading off the coral/
 * gold/emerald overrides in src/styles/_bootstrap-overrides.scss).
 */
export const ROLE_ACCENT: Record<Role, { solidBg: string; solidFg: string; softBg: string; softFg: string }> = {
  student: { solidBg: 'bg-primary', solidFg: 'text-white', softBg: 'bg-primary bg-opacity-10', softFg: 'text-primary' },
  instructor: { solidBg: 'bg-warning', solidFg: 'text-dark', softBg: 'bg-warning bg-opacity-10', softFg: 'text-warning-emphasis' },
  admin: { solidBg: 'bg-success', solidFg: 'text-white', softBg: 'bg-success bg-opacity-10', softFg: 'text-success' },
}
