import { memo, useCallback } from 'react'
import { NavLink, useNavigate } from 'react-router-dom'
import { resolveNavTo } from '@/components/navConfig'
import type { NavigationLink } from './navigationConfig'

type SidebarLinkProps = NavigationLink & {
  search: string
  currentPathname: string
  onClick?: () => void
  currentTab?: string | null
}

function SidebarLink_({ to, label, icon: Icon, badge, search, currentPathname, onClick, currentTab }: SidebarLinkProps) {
  const navigate = useNavigate()
  const finalTo = resolveNavTo(to, currentPathname, search)
  const linkTab = to.includes('?') ? new URLSearchParams(to.split('?')[1]).get('tab') : null

  const handleClick = useCallback((event: React.MouseEvent<HTMLAnchorElement>) => {
    const pointerActivation = event.detail !== 0
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.button !== 0) {
      if (pointerActivation) event.currentTarget.blur()
      onClick?.()
      return
    }
    event.preventDefault()
    navigate(finalTo)
    if (pointerActivation) event.currentTarget.blur()
    onClick?.()
  }, [navigate, finalTo, onClick])

  return (
    <NavLink
      to={finalTo}
      onClick={handleClick}
      className={({ isActive }) => {
        const displayActive = linkTab ? linkTab === currentTab : isActive
        return `nav-link sidebar-menu-button sidebar-row d-flex align-items-center gap-2 ps-3 pe-2 py-2 mb-1 ${displayActive ? 'active text-white fw-semibold' : 'text-white-50'}`
      }}
    >
      <Icon size={18} className="flex-shrink-0" />
      <span className="sidebar-label flex-grow-1 text-truncate">{label}</span>
      {badge !== undefined && badge > 0 && <span className="badge rounded-pill bg-white bg-opacity-25 text-white">{badge}</span>}
    </NavLink>
  )
}

const SidebarLink = memo(SidebarLink_)

export function NavigationSection({ title, links, search, currentPathname, onClick, currentTab }: {
  title: string
  links: NavigationLink[]
  search: string
  currentPathname: string
  onClick?: () => void
  currentTab?: string | null
}) {
  return (
    <section className="sidebar-group mb-4">
      <div className="sidebar-group-label sidebar-section-label label-eyebrow px-3 mb-2" style={{ color: 'rgba(255,255,255,0.42)' }}>{title}</div>
      <ul className="sidebar-menu list-unstyled mb-0">
        {links.map((link) => (
          <li key={link.to} className="sidebar-menu-item">
            <SidebarLink {...link} search={search} currentPathname={currentPathname} currentTab={currentTab} onClick={onClick} />
          </li>
        ))}
      </ul>
    </section>
  )
}
