export type ProjectSummaryRow = {
  id: string
  name: string
}

export type ProjectTaskSummaryRow = {
  project_id: string | null
  status: string | null
}

export type ProjectMemberSummaryRow = {
  project_id: string | null
}

export type DashboardGroupProject = {
  id: string
  name: string
  progress: number
  color: 'success' | 'coral' | 'warning'
  members: number
}

function progressColor(progress: number): 'success' | 'coral' | 'warning' {
  if (progress >= 80) return 'success'
  if (progress >= 50) return 'coral'
  return 'warning'
}

export function getDashboardGroupProjects(
  projects: ProjectSummaryRow[],
  tasks: ProjectTaskSummaryRow[],
  members: ProjectMemberSummaryRow[],
): DashboardGroupProject[] {
  return projects.map((project) => {
    const projectTasks = tasks.filter(task => task.project_id === project.id)
    const completedTasks = projectTasks.filter(task => task.status === 'completed')
    const progress = projectTasks.length > 0
      ? Math.round((completedTasks.length / projectTasks.length) * 100)
      : 0

    return {
      id: project.id,
      name: project.name,
      progress,
      color: progressColor(progress),
      members: members.filter(member => member.project_id === project.id).length,
    }
  })
}
