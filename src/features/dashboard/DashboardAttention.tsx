import type { Task } from '../../hooks/useTasks'
import { ArrowRight } from 'lucide-react'
import { Button } from '@/components/base/buttons/button'
import { Link } from 'react-router-dom'
import { Skeleton } from '../../components/Skeleton'
import { Card } from '@/components/base/card/card'
import { Pill } from '@/components/base/badges/pill'
import { statusEdgeClass } from '../../components/statusEdge'
import { taskAction } from './dashboardModel'

type AttentionItem = { task: Task; days: number | null }

type DashboardAttentionProps = {
  unavailable?: boolean
  items: AttentionItem[]
  loading: boolean
  search: string
}

export function DashboardAttention({ unavailable = false, items, loading, search }: DashboardAttentionProps) {
  return <Card>
    <div className="ds-dashboard-panel-heading tw:mb-6">
      <div><h3 className="tw:font-semibold tw:mb-0 tw:text-sm" style={{ color: 'var(--foreground)' }}>What Needs Attention</h3><p className="tw:mt-1 tw:mb-0" style={{ fontSize: '.875rem', color: 'var(--muted-foreground)' }}>Your next course assignments and project tasks.</p></div>
      <Button href={`/tasks${search}`} color="secondary" size="sm" iconTrailing={ArrowRight}>View workload</Button>
    </div>
    {loading ? <div className="ds-dashboard-grid ds-dashboard-cols-1 ds-dashboard-md-2 ds-dashboard-xl-3 ds-dashboard-gap-2">{[0, 1, 2].map(index => <div className="ds-dashboard-cell" key={index}><Skeleton style={{ height: 88, borderRadius: '14px' }} /></div>)}</div> : unavailable ? <p role="status" className="tw:text-sm tw:text-muted-foreground">Workload unavailable. Retry above to check your next tasks.</p> : items.length === 0 ? <div className="tw:rounded-lg tw:border tw:border-dashed tw:px-6 tw:py-8 tw:text-center" style={{ borderColor: 'var(--border)', backgroundColor: 'var(--card)' }}><p className="tw:mb-0 tw:text-sm tw:font-medium" style={{ color: 'var(--foreground)' }}>You’re all caught up.</p><p className="tw:mt-1 tw:mb-0" style={{ fontSize: '.875rem', color: 'var(--muted-foreground)' }}>New course work and project tasks will appear here.</p></div> : <div className="ds-dashboard-grid ds-dashboard-cols-1 ds-dashboard-md-2 ds-dashboard-xl-3 ds-dashboard-gap-2">{items.map(({ task, days }) => {
      const action = taskAction(task, search)
      const dueLabel = days === null ? 'No due date' : days < 0 ? `${Math.abs(days)} day${days === -1 ? '' : 's'} overdue` : days === 0 ? 'Due today' : `Due in ${days} day${days === 1 ? '' : 's'}`
      const overdue = days !== null && days < 0
      return <div className="ds-dashboard-cell" key={task.id}><Link to={action.href} className={`tw:block tw:h-full tw:rounded-lg tw:border tw:px-6 tw:py-4 tw:no-underline ${statusEdgeClass(task.due_date, task.status)}`} style={{ borderColor: 'var(--border)', backgroundColor: 'var(--card)' }}><div className="tw:flex tw:flex-wrap tw:items-start tw:justify-between tw:gap-3"><div style={{ minWidth: 0 }}><p className="tw:truncate tw:mb-0 tw:text-sm tw:font-semibold" style={{ color: 'var(--foreground)' }}>{task.title}</p><p className="tw:mt-1 tw:mb-0" style={{ fontSize: '.875rem', color: 'var(--muted-foreground)' }}>{task.project_id ? 'Project task' : task.section_id ? 'Course assignment' : 'Personal task'}</p></div><Pill color={overdue ? 'error' : 'warning'} size="sm">{dueLabel}</Pill></div><div className="tw:mt-4 tw:flex tw:items-center tw:justify-between" style={{ fontSize: '.875rem' }}><span style={{ color: 'var(--muted-foreground)' }}>Priority: {task.priority}</span><span className="tw:font-semibold" style={{ color: 'var(--primary)' }}>{action.label}</span></div></Link></div>
    })}</div>}
  </Card>
}
