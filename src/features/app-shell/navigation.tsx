import { memo, useCallback } from 'react'
import { NavLink, useNavigate } from 'react-router-dom'
import { isNavigationDestinationActive, resolveNavTo } from '@/components/navConfig'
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
  const displayActive = isNavigationDestinationActive(to, currentPathname, search)
  void currentTab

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
      title={label}
      onClick={handleClick}
      aria-current={displayActive ? 'page' : false}
      aria-label={badge && badge > 0 ? `${label}, ${badge}` : label}
      className={`ds-nav-link${displayActive ? ' is-active' : ''}`}
    >
      <Icon size={19} aria-hidden="true" />
      <span className="ds-nav-label">{label}</span>
      {badge !== undefined && badge > 0 && <span className="ds-nav-badge" aria-hidden="true">{badge}</span>}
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
    <section className="ds-nav-section">
      <div className="ds-nav-heading">{title}</div>
      <ul className="ds-nav-list">
        {links.map((link) => (
          <li key={link.to} >
            <SidebarLink {...link} search={search} currentPathname={currentPathname} currentTab={currentTab} onClick={onClick} />
          </li>
        ))}
      </ul>
    </section>
  )
}
