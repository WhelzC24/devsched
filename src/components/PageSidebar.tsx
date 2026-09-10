import type { ReactNode } from 'react'

type PageSidebarProps = {
  children: ReactNode
  title: string
}

/**
 * Bootstrap-native port of Supabase's SidebarHeader + SidebarContent anatomy.
 * Pages provide only useful controls; the shared shell supplies context and rhythm.
 */
export function PageSidebar({ children, title }: PageSidebarProps) {
  return (
    <aside className="page-context-sidebar" aria-label={`${title} page tools`}>
      <div className="page-sidebar-header">
        <span className="label-eyebrow">{title}</span>
      </div>
      <div className="page-sidebar-content">{children}</div>
    </aside>
  )
}
