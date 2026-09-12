import { Link } from 'react-router-dom'
import { Skeleton } from '../../components/Skeleton'
import { Card } from '@/components/base/card/card'
import { ProgressBar } from '@/components/base/progress-bar/progress-bar'
import { AvatarStack } from '@/components/base/avatar/avatar-stack'
import type { DashboardGroupProject } from './dashboardGroupProjectsModel'

type DashboardGroupProjectsProps = { projects: DashboardGroupProject[]; loading: boolean; search: string }

export function DashboardGroupProjects({ projects, loading, search }: DashboardGroupProjectsProps) {
  return <Card className="h-100">
    <div className="d-flex align-items-center justify-content-between mb-4"><h3 className="fw-bold mb-0 small" style={{ color: 'var(--color-deep-50)' }}>Group Project Progress</h3><Link to={`/projects${search}`} className="fw-medium text-decoration-none" style={{ fontSize: 'var(--text-xs)', color: 'var(--color-accent)' }}>View All &rarr;</Link></div>
    <div className="d-flex flex-column gap-4">
      {projects.map(project => <Link key={project.id} to={`/projects/${project.id}${search}`} className="d-block rounded-3 p-2 text-decoration-none" style={{ margin: '0 -0.5rem' }}><div className="d-flex align-items-center justify-content-between mb-2"><span className="fw-medium" style={{ fontSize: 'var(--text-xs)', color: 'var(--color-deep-100)' }}>{project.name}</span><span style={{ fontSize: 'var(--text-2xs)', color: 'var(--color-deep-400)' }}>{project.progress}%</span></div><ProgressBar value={project.progress} size="sm" color={project.color} /><div className="mt-2 d-flex align-items-center gap-2">{project.memberFaces.length > 0 && <AvatarStack members={project.memberFaces.map(face => ({ initials: face.initials, alt: face.name, src: face.avatarUrl ?? undefined }))} size="xs" max={4} />}<span className="fw-medium" style={{ fontSize: 'var(--text-2xs)', color: 'var(--color-deep-400)' }}>{project.members} member{project.members === 1 ? '' : 's'}</span></div></Link>)}
      {loading ? <>{[0, 1].map(index => <Skeleton key={index} style={{ height: 64 }} />)}</> : projects.length === 0 && <div className="rounded-3 border border-dashed px-4 py-5 text-center" style={{ borderColor: 'var(--color-border-warm)', backgroundColor: 'var(--color-surface)' }}><p className="mb-0 small fw-medium" style={{ color: 'var(--color-deep-100)' }}>No course projects yet</p><p className="mt-1 mb-0" style={{ fontSize: 'var(--text-xs)', color: 'var(--color-deep-300)' }}>Joined projects will show progress here.</p></div>}
    </div>
  </Card>
}
