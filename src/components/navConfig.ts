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
 * Role-scoped accent used for active-route highlighting across the rail, the
 * off-canvas nav panel, and the bottom nav.
 *
 * The rail/panel dark surface itself uses `bg-ink` (Layout.tsx), the
 * genuinely mode-invariant #151313 brand token. `solidFg` below uses
 * `text-primary-foreground` — also invariant at #151313 in both light and
 * dark theme blocks (src/index.css) — as icon/text color ON TOP of the
 * bright solid accent pill (verified ≥5.3:1 contrast against coral/gold/
 * emerald in both themes; beats plain white, which fails as low as 1.68:1
 * against dark-mode emerald).
 * `soft*` is for the light (bg-surface) bottom nav, where accent tint +
 * accent-dark text follows the existing tag-pill convention.
 */
export const ROLE_ACCENT: Record<Role, { solidBg: string; solidFg: string; softBg: string; softFg: string }> = {
  student: { solidBg: 'bg-accent', solidFg: 'text-primary-foreground', softBg: 'bg-accent/12', softFg: 'text-accent-dark' },
  instructor: { solidBg: 'bg-gold', solidFg: 'text-primary-foreground', softBg: 'bg-gold/15', softFg: 'text-gold-dark' },
  admin: { solidBg: 'bg-emerald', solidFg: 'text-primary-foreground', softBg: 'bg-emerald/12', softFg: 'text-emerald-dark' },
}
