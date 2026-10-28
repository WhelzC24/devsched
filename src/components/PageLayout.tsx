import type { ReactNode } from 'react'

type PageLayoutProps = {
  children: ReactNode
  sidebar?: ReactNode
}

/** Places optional page tools beside content on desktop and above it on mobile. */
export function PageLayout({ children, sidebar }: PageLayoutProps) {
  if (!sidebar) return <>{children}</>

  return (
    <div className="ds-page-layout">
      {sidebar}
      <div className="ds-page-main">{children}</div>
    </div>
  )
}
