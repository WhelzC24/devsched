import type { ElementType } from 'react'
import {
  BarChart3,
  BookOpen,
  Briefcase,
  Calendar,
  CalendarDays,
  CheckSquare,
  Folder,
  Grid3X3,
  Info,
  LayoutDashboard,
  Megaphone,
  Shield,
  Upload,
  Users,
} from 'lucide-react'
import { getCurrentTab } from '@/components/navConfig'

export type NavigationLink = {
  to: string
  label: string
  icon: ElementType
  badge?: number
}

export const MAIN_LINKS: NavigationLink[] = [
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/tasks', label: 'My Tasks', icon: CheckSquare },
  { to: '/calendar', label: 'Calendar', icon: Calendar },
  { to: '/projects', label: 'Projects', icon: Briefcase },
]

export const ACADEMIC_LINKS: NavigationLink[] = [
  { to: '/courses', label: 'My Courses', icon: BookOpen },
  { to: '/progress', label: 'Progress', icon: BarChart3 },
  { to: '/priority-matrix', label: 'Priority Matrix', icon: Grid3X3 },
  { to: '/resources', label: 'Resources', icon: Folder },
]

export const INFORMATION_LINKS: NavigationLink[] = [{ to: '/about', label: 'About', icon: Info }]

export const INSTRUCTOR_MAIN_LINKS: NavigationLink[] = [
  { to: '/instructor-dashboard?tab=dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/tasks', label: 'My Tasks', icon: CheckSquare },
  { to: '/calendar', label: 'Calendar', icon: CalendarDays },
]

export const INSTRUCTOR_ACADEMIC_LINKS: NavigationLink[] = [
  { to: '/courses', label: 'Courses', icon: BookOpen },
  { to: '/instructor-dashboard?tab=students', label: 'My Students', icon: Users },
  { to: '/instructor-dashboard?tab=schedule', label: 'Course Schedule', icon: Calendar },
  { to: '/priority-matrix', label: 'Priority Matrix', icon: Grid3X3 },
]

export const ADMIN_MAIN_LINKS: NavigationLink[] = [
  { to: '/admin-dashboard?tab=overview', label: 'Overview', icon: LayoutDashboard },
  { to: '/admin-dashboard?tab=calendar', label: 'Institutional Calendar', icon: CalendarDays },
  { to: '/admin-dashboard?tab=announcements', label: 'Announcements', icon: Megaphone },
]

export const ADMIN_ACADEMIC_LINKS: NavigationLink[] = [
  { to: '/admin-dashboard?tab=schedule', label: 'Class Schedules', icon: Upload },
  { to: '/admin-dashboard?tab=courses', label: 'Course Oversight', icon: BookOpen },
  { to: '/admin-dashboard?tab=projects', label: 'Project Oversight', icon: Briefcase },
]

export const ADMIN_MANAGEMENT_LINKS: NavigationLink[] = [
  { to: '/admin-dashboard?tab=users', label: 'Users', icon: Users },
  { to: '/admin-dashboard?tab=audit', label: 'Audit Log', icon: Shield },
]

export function currentNavigationTab(pathname: string, search: string) {
  return getCurrentTab(pathname, search)
}
