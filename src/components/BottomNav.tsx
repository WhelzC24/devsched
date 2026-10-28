import { NavLink, useLocation } from 'react-router-dom'
import { BookOpen, Calendar, CalendarDays, CheckSquare, LayoutDashboard, Megaphone, MoreHorizontal, Users } from 'lucide-react'
import { isNavigationDestinationActive, resolveNavTo, type Role } from './navConfig'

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
  onOpenMore: (trigger?: HTMLButtonElement) => void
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

  return <nav data-ds-ui="" aria-label="Primary" aria-hidden={moreOpen} inert={moreOpen} className="ds-bottom-nav">
    {PRIMARY_LINKS[role].map(item => {
      const finalTo = resolveNavTo(item.to, location.pathname, search)
      const active = isNavigationDestinationActive(item.to, location.pathname, search)
      const badge = item.badgeKey === 'tasks' ? taskCount : 0
      const Icon = item.icon
      return <NavLink key={item.to} to={finalTo} aria-label={item.label} aria-current={active ? 'page' : false} className={active ? 'is-active' : ''}>
        <span className="ds-bottom-icon"><Icon size={19} aria-hidden="true" />{badge > 0 && <span className="ds-notification-count" aria-hidden="true">{badge > 99 ? '99+' : badge}</span>}</span>
        <span className="ds-bottom-label">{item.label}</span>
      </NavLink>
    })}
    <button type="button" onClick={event => onOpenMore(event.currentTarget)} aria-label="More navigation options" aria-expanded={moreOpen}>
      <span className="ds-bottom-icon"><MoreHorizontal size={19} aria-hidden="true" /></span><span className="ds-bottom-label">More</span>
    </button>
  </nav>
}
