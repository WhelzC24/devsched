import { ArrowRight } from 'lucide-react'
import { Button } from '@/components/base/buttons/button'
import { Link } from 'react-router-dom'
import { Skeleton } from '../../components/Skeleton'
import { Card } from '@/components/base/card/card'
import { ProgressBar } from '@/components/base/progress-bar/progress-bar'
import { AvatarStack } from '@/components/base/avatar/avatar-stack'
import type { DashboardGroupProject } from './dashboardGroupProjectsModel'

type DashboardGroupProjectsProps = { unavailable?: boolean; projects: DashboardGroupProject[]; loading: boolean; search: string }

export function DashboardGroupProjects({ unavailable = false, projects, loading, search }: DashboardGroupProjectsProps) {
  return <Card className="tw:h-full">
    <div className="ds-dashboard-panel-heading tw:mb-6"><h3 className="tw:font-semibold tw:mb-0 tw:text-sm" style={{ color: 'var(--foreground)' }}>Group Project Progress</h3><Button href={`/projects${search}`} color="secondary" size="sm" iconTrailing={ArrowRight} aria-label="View all projects">View All</Button></div>
    <div className="tw:flex tw:flex-col tw:gap-6">
      {projects.map(project => <Link key={project.id} to={`/projects/${project.id}${search}`} className="tw:block tw:rounded-lg tw:p-2 tw:no-underline" style={{ margin: '0 -0.5rem' }}><div className="tw:flex tw:items-center tw:justify-between tw:mb-2"><span className="tw:font-medium" style={{ fontSize: '.9375rem', color: 'var(--foreground)' }}>{project.name}</span><span style={{ fontSize: '.875rem', color: 'var(--muted-foreground)' }}>{project.progress}%</span></div><ProgressBar value={project.progress} size="sm" color={project.color} /><div className="tw:mt-2 tw:flex tw:items-center tw:gap-2">{project.memberFaces.length > 0 && <AvatarStack members={project.memberFaces.map(face => ({ initials: face.initials, alt: face.name, src: face.avatarUrl ?? undefined }))} size="xs" max={4} />}<span className="tw:font-medium" style={{ fontSize: '.875rem', color: 'var(--muted-foreground)' }}>{project.members} member{project.members === 1 ? '' : 's'}</span></div></Link>)}
      {loading ? <>{[0, 1].map(index => <Skeleton key={index} style={{ height: 64 }} />)}</> : unavailable ? <p role="status" className="tw:text-sm tw:text-muted-foreground">Data unavailable. Retry above to refresh this panel.</p> : projects.length === 0 && <div className="tw:rounded-lg tw:border tw:border-dashed tw:px-6 tw:py-8 tw:text-center" style={{ borderColor: 'var(--border)', backgroundColor: 'var(--card)' }}><p className="tw:mb-0 tw:text-sm tw:font-medium" style={{ color: 'var(--foreground)' }}>No course projects yet</p><p className="tw:mt-1 tw:mb-0" style={{ fontSize: '.9375rem', color: 'var(--muted-foreground)' }}>Joined projects will show progress here.</p></div>}
    </div>
  </Card>
}
