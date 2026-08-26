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
  /** Optional so callers that only need the count can keep passing project ids alone. */
  user_id?: string | null
}

/** Just enough of a profile to draw one avatar. */
export type DashboardMemberProfile = {
  full_name?: string | null
  email?: string | null
  avatar_url?: string | null
}

export type DashboardMemberFace = {
  name: string
  initials: string
  avatarUrl: string | null
}

export type DashboardGroupProject = {
  id: string
  name: string
  progress: number
  color: 'success' | 'coral' | 'warning'
  members: number
  /**
   * Members resolved to something renderable. Kept alongside `members` rather than
   * replacing it: the count still drives the "N members" label, and it stays correct even
   * when a member's profile cannot be read.
   */
  memberFaces: DashboardMemberFace[]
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
  profilesById?: Map<string, DashboardMemberProfile>,
): DashboardGroupProject[] {
  return projects.map((project) => {
    const projectTasks = tasks.filter(task => task.project_id === project.id)
    const completedTasks = projectTasks.filter(task => task.status === 'completed')
    const progress = projectTasks.length > 0
      ? Math.round((completedTasks.length / projectTasks.length) * 100)
      : 0

    const projectMembers = members.filter(member => member.project_id === project.id)

    return {
      id: project.id,
      name: project.name,
      progress,
      color: progressColor(progress),
      members: projectMembers.length,
      // A member with no readable profile is skipped rather than drawn as a blank circle.
      // The count above still includes them, so "3 members" beside two faces is accurate
      // rather than a mismatch — the dashboard is not the place to explain why.
      memberFaces: projectMembers.flatMap((member) => {
        const profile = member.user_id ? profilesById?.get(member.user_id) : undefined
        if (!profile) return []
        const name = profile.full_name || profile.email || 'Member'
        return [{
          name,
          // Same derivation as `initialsOf` in Projects.tsx, so one person reads the
          // same in both places.
          initials: name.split(' ').map((part) => part[0]).join('').slice(0, 2).toUpperCase() || 'PM',
          avatarUrl: profile.avatar_url ?? null,
        }]
      }),
    }
  })
}
