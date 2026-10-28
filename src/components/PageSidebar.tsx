import { Button } from '@/components/ui/button'
import { useEffect, useId, useState, type ReactNode } from 'react'

type PageSidebarProps = {
  children: ReactNode
  title: string
  mobileToolbar?: ReactNode
  mobileContent?: ReactNode
  mobileLabel?: string
}

/**
 * Bootstrap-native port of Supabase's SidebarHeader + SidebarContent anatomy.
 * Pages provide only useful controls; the shared shell supplies context and rhythm.
 */
export function PageSidebar({ children, title, mobileToolbar, mobileContent, mobileLabel = 'Filters' }: PageSidebarProps) {
  const [mobile, setMobile] = useState(() => typeof matchMedia === 'function' && matchMedia('(max-width: 767.98px)').matches)
  const [expanded, setExpanded] = useState(false)
  const contentId = useId()
  useEffect(() => {
    if (typeof matchMedia !== 'function') return
    const media = matchMedia('(max-width: 767.98px)')
    const changed = () => setMobile(media.matches)
    media.addEventListener('change', changed)
    return () => media.removeEventListener('change', changed)
  }, [])
  const compact = mobile && Boolean(mobileToolbar)
  return (
    <aside className="ds-page-sidebar" aria-label={`${title} page tools`}>
      {compact ? <div className="ds-page-toolbar">
        {mobileToolbar}
        <Button type="button" variant="outline" size="sm" aria-expanded={expanded} aria-controls={contentId} onClick={() => setExpanded(value => !value)}>{mobileLabel}</Button>
      </div> : <div className="ds-page-sidebar-header">
        <span>{title}</span>
      </div>}
      <div id={contentId} className="ds-page-sidebar-content" hidden={compact && !expanded}>{compact ? mobileContent ?? children : children}</div>
    </aside>
  )
}
