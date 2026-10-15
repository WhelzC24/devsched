import { NavLink, useLocation } from 'react-router-dom'
import { BookOpen, Calendar, CalendarDays, CheckSquare, LayoutDashboard, Megaphone, MoreHorizontal, Users } from 'lucide-react'
import { getCurrentTab, resolveNavTo, ROLE_ACCENT, type Role } from './navConfig'

interface PrimaryLink {
  to: string
  label: string
  icon: React.ElementType
  badgeKey?: 'tasks'
}

// 4-5 most-used destinations per role, tuned for one-thumb reach. Every role
// has more destinations than fit here — the trailing "More" button opens the
// same mobile offcanvas nav as the header's hamburger trigger.
const PRIMARY_LINKS: Record<Role, PrimaryLink[]> = {
  student: [
    { to: '/dashboard', label: 'Home', icon: LayoutDashboard },
    { to: '/tasks', label: 'Tasks', icon: CheckSquare, badgeKey: 'tasks' },
    { to: '/calendar', label: 'Calendar', icon: Calendar },
    { to: '/courses', label: 'Courses', icon: BookOpen },
  ],
  instructor: [
    { to: '/instructor-dashboard?tab=dashboard', label: 'Home', icon: LayoutDashboard },
    { to: '/tasks', label: 'Tasks', icon: CheckSquare, badgeKey: 'tasks' },
    { to: '/courses', label: 'Courses', icon: BookOpen },
    { to: '/instructor-dashboard?tab=students', label: 'Students', icon: Users },
    { to: '/calendar', label: 'Calendar', icon: CalendarDays },
  ],
  admin: [
    { to: '/admin-dashboard?tab=overview', label: 'Home', icon: LayoutDashboard },
    { to: '/admin-dashboard?tab=calendar', label: 'Calendar', icon: CalendarDays },
    { to: '/admin-dashboard?tab=announcements', label: 'Alerts', icon: Megaphone },
    { to: '/admin-dashboard?tab=users', label: 'Users', icon: Users },
  ],
}

interface BottomNavProps {
  role: Role
  taskCount: number
  /** Whether the offcanvas the "More" tab opens is currently on screen. */
  moreOpen: boolean
  onOpenMore: () => void
}

/**
 * Fixed bottom tab bar shown only below the `md` breakpoint. Surfaces each
 * role's most-used destinations; everything else lives one tap away behind
 * "More", which opens the same mobile offcanvas nav as the header's
 * hamburger trigger.
 */
export default function BottomNav({ role, taskCount, moreOpen, onOpenMore }: BottomNavProps) {
  const location = useLocation()
  const search = location.search
  const currentTab = getCurrentTab(location.pathname, location.search)
  const accent = ROLE_ACCENT[role]

  return (
    <nav
      aria-label="Primary"
      aria-hidden={moreOpen}
      inert={moreOpen}
      className="d-md-none fixed-bottom d-flex bg-body border-top px-1 pt-1"
      style={{ paddingBottom: 'max(0.375rem, env(safe-area-inset-bottom))', zIndex: 1040 }}
    >
      {PRIMARY_LINKS[role].map((item) => {
        const finalTo = resolveNavTo(item.to, location.pathname, search)
        const linkTab = item.to.includes('?') ? new URLSearchParams(item.to.split('?')[1]).get('tab') : null
        const badge = item.badgeKey === 'tasks' ? taskCount : undefined
        const Icon = item.icon

        return (
          <NavLink
            key={item.to}
            to={finalTo}
            aria-label={item.label}
            className="flex-fill d-flex flex-column align-items-center justify-content-center gap-1 py-1 text-decoration-none"
          >
            {({ isActive }) => {
              const displayActive = linkTab ? linkTab === currentTab : isActive
              return (
                <>
                  <span className={`position-relative d-flex align-items-center justify-content-center rounded-2 ${displayActive ? accent.softBg : ''}`} style={{ width: 32, height: 32 }}>
                    <Icon size={18} className={displayActive ? accent.softFg : 'text-secondary'} />
                    {badge !== undefined && badge > 0 && (
                      <span className="badge-pulse position-absolute top-0 start-100 translate-middle badge rounded-pill bg-danger" style={{ fontSize: '0.55rem' }}>
                        {badge > 99 ? '99+' : badge}
                      </span>
                    )}
                  </span>
                  <span className={`fw-semibold ${displayActive ? '' : 'text-secondary'}`} style={{ fontSize: 'var(--text-2xs)' }}>{item.label}</span>
                </>
              )
            }}
          </NavLink>
        )
      })}

      <button
        type="button"
        onClick={onOpenMore}
        aria-label="More navigation options"
        aria-expanded={moreOpen}
        className="border-0 bg-transparent cursor-pointer flex-fill d-flex flex-column align-items-center justify-content-center gap-1 py-1 text-secondary"
      >
        <span className="d-flex align-items-center justify-content-center rounded-2" style={{ width: 32, height: 32 }}>
          <MoreHorizontal size={18} />
        </span>
        <span className="fw-semibold" style={{ fontSize: 'var(--text-2xs)' }}>More</span>
      </button>
    </nav>
  )
}
