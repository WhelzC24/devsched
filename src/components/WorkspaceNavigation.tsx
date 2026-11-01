import { useEffect, useRef, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import type { LucideIcon } from 'lucide-react'
import './WorkspaceNavigation.css'

type WorkspaceNavigationItem = { id: string; label: string; href: string; count?: number; icon?: LucideIcon }

export default function WorkspaceNavigation({ items, activeId, label }: { items: WorkspaceNavigationItem[]; activeId: string; label: string }) {
  return <nav data-ds-ui="" className="workspace-navigation" aria-label={label}>
    {items.map(({ id, label: itemLabel, href, count, icon: Icon }) => <Link key={id} to={href} aria-current={activeId === id ? 'page' : undefined} className="workspace-navigation-link">
      {Icon && <Icon size={18} aria-hidden="true" className="workspace-navigation-icon" />}
      <span className="workspace-navigation-label">{itemLabel}</span>
      {count !== undefined && <span className="workspace-navigation-count">{count}</span>}
    </Link>)}
  </nav>
}

export function WorkspaceSection({ active, label, children }: { active: boolean; label: string; children: ReactNode }) {
  const element = useRef<HTMLElement>(null)
  const wasActive = useRef(active)
  useEffect(() => {
    if (active && !wasActive.current) {
      element.current?.focus({ preventScroll: true })
      element.current?.scrollIntoView({ block: 'start', behavior: 'instant' })
    }
    wasActive.current = active
  }, [active])
  return <section ref={element} hidden={!active} inert={!active} tabIndex={-1} aria-label={label} className="workspace-panel">{children}</section>
}
