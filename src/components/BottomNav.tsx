import { NavLink, useLocation, useNavigate } from 'react-router-dom'
import { BellDot, BookOpen, Calendar, CalendarDays, CheckSquare, LayoutDashboard, Megaphone, MoreHorizontal, Users } from 'lucide-react'
import { getCurrentTab, resolveNavTo, ROLE_ACCENT, type Role } from './navConfig'

interface PrimaryLink {
  to: string
  label: string
  icon: React.ElementType
  badgeKey?: 'tasks' | 'notifications'
}

// 4-5 most-used destinations per role, tuned for one-thumb reach. Every role
// has more destinations than fit here — the trailing "More" button opens the
// same off-canvas nav panel used by the desktop rail's expand affordance.
const PRIMARY_LINKS: Record<Role, PrimaryLink[]> = {
  student: [
    { to: '/dashboard', label: 'Home', icon: LayoutDashboard },
    { to: '/tasks', label: 'Tasks', icon: CheckSquare, badgeKey: 'tasks' },
    { to: '/calendar', label: 'Calendar', icon: Calendar },
    { to: '/courses', label: 'Courses', icon: BookOpen },
    { to: '/notifications', label: 'Alerts', icon: BellDot, badgeKey: 'notifications' },
  ],
  instructor: [
    { to: '/instructor-dashboard?tab=dashboard', label: 'Home', icon: LayoutDashboard },
    { to: '/courses', label: 'Courses', icon: BookOpen },
    { to: '/instructor-dashboard?tab=students', label: 'Students', icon: Users },
    { to: '/calendar', label: 'Calendar', icon: CalendarDays },
    { to: '/notifications', label: 'Alerts', icon: BellDot, badgeKey: 'notifications' },
  ],
  admin: [
    { to: '/admin-dashboard?tab=overview', label: 'Home', icon: LayoutDashboard },
    { to: '/admin-dashboard?tab=calendar', label: 'Calendar', icon: CalendarDays },
    { to: '/admin-dashboard?tab=announcements', label: 'Alerts', icon: Megaphone },
    { to: '/admin-dashboard?tab=users', label: 'Users', icon: Users },
    { to: '/notifications', label: 'Notices', icon: BellDot, badgeKey: 'notifications' },
  ],
}

interface BottomNavProps {
  role: Role
  taskCount: number
  unreadCount: number
  onOpenMore: () => void
}

/**
 * Fixed bottom tab bar shown only below the `md` breakpoint (mirrors how
 * Layout's own mobile drawer trigger is scoped with `md:hidden`). Surfaces
 * each role's most-used destinations; everything else lives one tap away
 * behind "More", which opens the same off-canvas nav panel as the desktop
 * rail's expand button and the header's hamburger trigger.
 */
export default function BottomNav({ role, taskCount, unreadCount, onOpenMore }: BottomNavProps) {
  const location = useLocation()
  const navigate = useNavigate()
  const search = location.search
  const currentTab = getCurrentTab(location.pathname, location.search)
  const accent = ROLE_ACCENT[role]

  return (
    <nav
      aria-label="Primary"
      className="fixed inset-x-0 bottom-0 z-40 flex items-stretch justify-around border-t border-border-cream bg-surface/95 px-1 pt-1.5 backdrop-blur-sm md:hidden"
      style={{ paddingBottom: 'max(0.375rem, env(safe-area-inset-bottom))' }}
    >
      {PRIMARY_LINKS[role].map((item) => {
        const finalTo = resolveNavTo(item.to, location.pathname, search)
        const linkTab = item.to.includes('?') ? new URLSearchParams(item.to.split('?')[1]).get('tab') : null
        const badge = item.badgeKey === 'tasks' ? taskCount : item.badgeKey === 'notifications' ? unreadCount : undefined
        const Icon = item.icon

        return (
          <NavLink
            key={item.to}
            to={finalTo}
            onClick={(e) => { e.preventDefault(); navigate(finalTo) }}
            aria-label={item.label}
            className="flex flex-1 flex-col items-center justify-center gap-0.5 py-1.5"
          >
            {({ isActive }) => {
              const displayActive = linkTab ? linkTab === currentTab : isActive
              return (
                <>
                  <span className={`relative flex h-8 w-8 items-center justify-center rounded-lg transition-colors duration-150 ${
                    displayActive ? `${accent.softBg} ${accent.softFg}` : 'text-deep-300'
                  }`}>
                    <Icon className="h-[18px] w-[18px]" />
                    {badge !== undefined && badge > 0 && (
                      <span className="badge-pulse absolute -top-1 -right-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-rose px-1 text-[9px] font-bold leading-none text-white">
                        {badge > 99 ? '99+' : badge}
                      </span>
                    )}
                  </span>
                  <span className={`text-[10px] font-semibold ${displayActive ? 'text-deep-50' : 'text-deep-300'}`}>{item.label}</span>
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
        className="flex flex-1 flex-col items-center justify-center gap-0.5 py-1.5 text-deep-300"
      >
        <span className="flex h-8 w-8 items-center justify-center rounded-lg">
          <MoreHorizontal className="h-[18px] w-[18px]" />
        </span>
        <span className="text-[10px] font-semibold">More</span>
      </button>
    </nav>
  )
}
