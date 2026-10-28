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

/** Query-driven workspaces must expose one current section, not every same-path link. */
export function isNavigationDestinationActive(to: string, pathname: string, search: string) {
  const [path, query] = to.split('?')
  const tab = query ? new URLSearchParams(query).get('tab') : null
  if (tab) return pathname === path && getCurrentTab(pathname, search) === tab
  return pathname === path || pathname.startsWith(path + '/')
}

/**
 * Role-scoped accent used for active-route highlighting in the bottom nav.
 *
 * These deliberately avoid the reserved status trio. The previous map used
 * `bg-warning` for instructor and `bg-success` for admin, which meant amber
 * said "due soon" on a task chip and "you are an instructor" in the tab bar,
 * on the same screen. Role is identity, not status, so it is drawn from the
 * identity family instead: maroon for student (the DevSched mark's own
 * colour), plum for instructor, ink for admin. Emerald, amber, and rose are
 * left free to mean complete, due soon, and overdue and nothing else.
 */
export const ROLE_ACCENT: Record<Role, { solidBg: string; solidFg: string; softBg: string; softFg: string }> = {
  student: { solidBg: 'bg-primary', solidFg: 'text-white', softBg: 'bg-brand-soft', softFg: 'text-brand' },
  instructor: { solidBg: 'bg-purple', solidFg: 'text-white', softBg: 'bg-plum-soft', softFg: 'text-purple' },
  admin: { solidBg: 'bg-ink', solidFg: 'text-white', softBg: 'bg-slate-soft', softFg: 'text-slate' },
}
