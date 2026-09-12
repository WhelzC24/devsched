import type { Task } from '../../hooks/useTasks'
import { Link } from 'react-router-dom'
import { Skeleton } from '../../components/Skeleton'
import { Card } from '@/components/base/card/card'
import { Pill } from '@/components/base/badges/pill'
import { statusEdgeClass } from '../../components/statusEdge'
import { taskAction } from './dashboardModel'

type AttentionItem = { task: Task; days: number | null }

type DashboardAttentionProps = {
  items: AttentionItem[]
  loading: boolean
  search: string
}

export function DashboardAttention({ items, loading, search }: DashboardAttentionProps) {
  return <Card>
    <div className="mb-4 d-flex align-items-center justify-content-between gap-3">
      <div><h3 className="fw-bold mb-0 small" style={{ color: 'var(--color-deep-50)' }}>What Needs Attention</h3><p className="mt-1 mb-0" style={{ fontSize: '0.75rem', color: 'var(--color-deep-300)' }}>Your next course assignments and project tasks.</p></div>
      <Link to={`/tasks${search}`} className="fw-semibold text-decoration-none" style={{ fontSize: '0.75rem', color: 'var(--color-accent)' }}>View workload &rarr;</Link>
    </div>
    {loading ? <div className="row row-cols-1 row-cols-md-2 row-cols-xl-3 g-2">{[0, 1, 2].map(index => <div className="col" key={index}><Skeleton style={{ height: 88, borderRadius: 'var(--bs-border-radius-lg)' }} /></div>)}</div> : items.length === 0 ? <div className="rounded-3 border border-dashed px-4 py-5 text-center" style={{ borderColor: 'var(--color-border-warm)', backgroundColor: 'var(--color-surface)' }}><p className="mb-0 small fw-medium" style={{ color: 'var(--color-deep-100)' }}>You’re all caught up.</p><p className="mt-1 mb-0" style={{ fontSize: '0.75rem', color: 'var(--color-deep-300)' }}>New course work and project tasks will appear here.</p></div> : <div className="row row-cols-1 row-cols-md-2 row-cols-xl-3 g-2">{items.map(({ task, days }) => {
      const action = taskAction(task, search)
      const dueLabel = days === null ? 'No due date' : days < 0 ? `${Math.abs(days)} day${days === -1 ? '' : 's'} overdue` : days === 0 ? 'Due today' : `Due in ${days} day${days === 1 ? '' : 's'}`
      const overdue = days !== null && days < 0
      return <div className="col" key={task.id}><Link to={action.href} className={`d-block h-100 rounded-3 border px-4 py-3 text-decoration-none ${statusEdgeClass(task.due_date, task.status)}`} style={{ borderColor: 'var(--color-border-cream)', backgroundColor: 'var(--color-surface)' }}><div className="d-flex align-items-start justify-content-between gap-3"><div style={{ minWidth: 0 }}><p className="text-truncate mb-0 small fw-semibold" style={{ color: 'var(--color-deep-100)' }}>{task.title}</p><p className="mt-1 mb-0" style={{ fontSize: 'var(--text-2xs)', color: 'var(--color-deep-300)' }}>{task.project_id ? 'Project task' : task.section_id ? 'Course assignment' : 'Personal task'}</p></div><Pill color={overdue ? 'error' : 'warning'} size="sm">{dueLabel}</Pill></div><div className="mt-3 d-flex align-items-center justify-content-between" style={{ fontSize: 'var(--text-2xs)' }}><span style={{ color: 'var(--color-deep-400)' }}>Priority: {task.priority}</span><span className="fw-semibold" style={{ color: 'var(--color-accent-dark)' }}>{action.label}</span></div></Link></div>
    })}</div>}
  </Card>
}
