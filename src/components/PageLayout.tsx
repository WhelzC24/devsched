import type { ReactNode } from 'react'

type PageLayoutProps = {
  children: ReactNode
  sidebar?: ReactNode
}

/** Places optional page tools beside content on desktop and above it on mobile. */
export function PageLayout({ children, sidebar }: PageLayoutProps) {
  if (!sidebar) return <>{children}</>

  return (
    <div className="page-context-layout">
      {sidebar}
      <div className="page-context-main">{children}</div>
    </div>
  )
}
