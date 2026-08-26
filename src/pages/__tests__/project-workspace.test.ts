import { readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

const testDir = dirname(fileURLToPath(import.meta.url))
const projectRoot = resolve(testDir, '../../..')

function source(path: string) {
  return readFileSync(resolve(projectRoot, path), 'utf8')
}

describe('native project workspace', () => {
  it('routes project lists into a Monday-style Project Workspace', () => {
    const app = source('src/App.tsx')
    const studentProjects = source('src/pages/Projects.tsx')
    const courseWorkspace = source('src/pages/CourseWorkspace.tsx')

    expect(app).toContain("const ProjectWorkspace = lazy(() => import('./pages/ProjectWorkspace'))")
    expect(app).toContain('path="projects/:projectId"')
    expect(studentProjects).toContain('Open Workspace')
    expect(studentProjects).toContain('href={`/projects/${project.id}`}')
    expect(courseWorkspace).toContain('to={`/projects/${project.id}`}')
  })

  it('implements board, assignees, comments, activity, and workload natively', () => {
    const workspace = source('src/pages/ProjectWorkspace.tsx')
    const board = source('src/components/ProjectBoard.tsx')
    const migration = source('supabase/migrations/20260718_005_project_workspace.sql')
    const pkg = JSON.parse(source('package.json'))

    expect(workspace).toContain('Project Board')
    expect(workspace).toContain('<ProjectBoard')
    expect(workspace).not.toContain('function moveTask(')
    expect(board).toContain('DndContext')
    expect(board).toContain('@dnd-kit/core')
    expect(board).toContain('useDroppable({ id })')
    expect(board).not.toContain('@hello-pangea/dnd')
    expect(pkg.dependencies).toHaveProperty('@dnd-kit/core')
    expect(pkg.dependencies).not.toHaveProperty('@hello-pangea/dnd')
    expect(workspace).toContain('Backlog')
    expect(workspace).toContain('Doing')
    expect(workspace).toContain('Review')
    expect(workspace).toContain('Done')
    expect(workspace).toContain('Project Comments')
    expect(workspace).toContain('Team Workload')
    expect(workspace).toContain('Invite')
    expect(workspace).toContain('Add Member')
    expect(workspace).toContain("supabase.from('project_members').insert")
    expect(workspace).toContain('Activity Feed')
    expect(migration).toContain('create table if not exists public.project_comments')
    expect(migration).toContain('create table if not exists public.project_activity')
    expect(migration).toContain('private.is_project_member')
    expect(source('supabase/migrations/20260718_006_private_project_owner_trigger.sql')).toContain('private.add_project_owner_membership')
  })

  it('only allows project tasks to be assigned to student project members', () => {
    const workspace = source('src/pages/ProjectWorkspace.tsx')
    const migration = source('supabase/migrations/20260724_009_restrict_project_task_assignees_to_students.sql')

    expect(workspace).toContain("member.profiles?.role === 'student'")
    expect(workspace).toContain('{assignableMembers.map(member => (')
    expect(migration).toContain('ensure_project_task_student_assignee')
    expect(migration).toContain('new.project_id is not null and new.assigned_to is not null')
    expect(migration).toContain("and p.role = 'student'")
    expect(migration).toContain('Project tasks can only be assigned to student project members')
    expect(migration).toContain('revoke all on function public.ensure_project_task_student_assignee()')
  })

  it('uses student-friendly Owner and Group Leader labels for elevated project members', () => {
    const workspace = source('src/pages/ProjectWorkspace.tsx')
    const studentProjects = source('src/pages/Projects.tsx')
    const migration = source('supabase/migrations/20260724_007_project_type_individual_group.sql')

    expect(migration).toContain("project_type in ('individual', 'group')")
    expect(workspace).toContain('Individual Project Workspace')
    expect(workspace).toContain('Project Owner')
    expect(workspace).toContain("projectType === 'individual'")
    expect(workspace).toContain('Group Leader')
    expect(workspace).toContain('projectRoleLabel(inviteForm.role')
    expect(workspace).not.toContain('>Manager<')
    expect(studentProjects).toContain('Individual Project')
    expect(studentProjects).toContain('Group Project')
    expect(studentProjects).toContain('project_type: newProjectType')
    expect(workspace).toContain("if (role === 'manager') return 'Group Leader'")
  })

  it('limits instructor project management to handled course sections', () => {
    const migration = source('supabase/migrations/20260724_001_fix_high_priority_authorization_bugs.sql')
    const workspace = source('src/pages/ProjectWorkspace.tsx')

    expect(migration).toContain('join public.course_sections cs on cs.id = p.section_id')
    expect(migration).toContain('cs.instructor_id = (select auth.uid())')
    expect(migration).not.toContain("pr.role in ('instructor', 'admin')")
    expect(workspace).toContain('const isAssignedInstructor')
    expect(workspace).toContain("project?.course_sections?.instructor_id === user.id")
    expect(workspace).not.toContain("user?.role === 'instructor' ||\n    user?.role === 'admin'")
  })

  it('labels student project owners as Group Leader instead of Instructor', () => {
    const workspace = source('src/pages/ProjectWorkspace.tsx')
    const studentProjects = source('src/pages/Projects.tsx')

    expect(workspace).toContain("projectType === 'individual'")
    expect(workspace).toContain("profileRole === 'student' ? 'Group Leader'")
    expect(workspace).toContain("projectRoleLabel('owner', project.profiles?.role, project.project_type)")
    expect(workspace).toContain('projectRoleLabel(member.role, member.profiles?.role, project.project_type)')
    expect(studentProjects).toContain("project.projectType === 'individual' ? 'Owner' : 'Members'")
  })

  it('keeps group leadership student-only with replacement confirmation', () => {
    const workspace = source('src/pages/ProjectWorkspace.tsx')
    const courseWorkspace = source('src/pages/CourseWorkspace.tsx')
    const leaderMigration = source('supabase/migrations/20260723_001_project_group_leader_transfers.sql')
    const requestMigration = source('supabase/migrations/20260723_003_project_leader_transfer_requests.sql')
    const directPolicyMigration = source('supabase/migrations/20260723_004_project_leader_direct_update_policy.sql')
    const indexMigration = source('supabase/migrations/20260723_005_index_project_leader_transfer_request_users.sql')

    expect(workspace).toContain('function isGroupLeader(member: ProjectMember)')
    expect(workspace).toContain('Set as Group Leader')
    expect(workspace).toContain('Request Transfer')
    expect(workspace).toContain('Accept Leadership')
    expect(workspace).toContain("supabase.rpc('respond_to_leader_transfer_request'")
    expect(workspace).toContain('canDirectAssignLeader')
    expect(workspace).toContain('canRequestLeaderTransfer')
    expect(workspace).toContain("member.profiles?.role === 'student'")
    expect(courseWorkspace).toContain('Group Leader')
    expect(courseWorkspace).toContain('Select Group Leader')
    expect(courseWorkspace).toContain("role: studentId === projectForm.leaderId ? 'manager' : 'member'")
    expect(leaderMigration).toContain("p.role = 'student'")
    expect(requestMigration).toContain('project_leader_transfer_requests')
    expect(requestMigration).toContain('respond_to_leader_transfer_request')
    expect(requestMigration).toContain('Only the requested replacement can respond')
    expect(source('supabase/migrations/20260724_003_validate_leader_transfer_acceptance_state.sql')).toContain('Requester is no longer the current group leader')
    expect(source('supabase/migrations/20260724_003_validate_leader_transfer_acceptance_state.sql')).toContain('Archived projects cannot transfer leadership')
    expect(directPolicyMigration).toContain('Instructors and admins can update member roles')
    expect(directPolicyMigration).not.toContain('create policy "Project managers can update member roles"')
    expect(indexMigration).toContain('project_leader_transfer_requested_to_idx')
    expect(source('supabase/migrations/20260723_002_project_activity_leader_change_action.sql')).toContain('changed_leader')
  })

  it('keeps external Monday.com API integration out of the native workspace', () => {
    const workspace = source('src/pages/ProjectWorkspace.tsx')

    expect(workspace).not.toContain('monday.com')
    expect(workspace).not.toContain('api.monday.com')
  })

  it('replaces stale project coming-soon actions with workspace links', () => {
    const studentProjects = source('src/pages/Projects.tsx')
    const courseWorkspace = source('src/pages/CourseWorkspace.tsx')
    const workspace = source('src/pages/ProjectWorkspace.tsx')

    expect(studentProjects).toContain('Open Workspace')
    expect(workspace).toContain('Project Board')
    expect(workspace).toContain('Invite')
    expect(workspace).toContain('Activity Feed')
    expect(courseWorkspace).toContain('Latest activity')
    expect(courseWorkspace).toContain('to={`/projects/${project.id}`}')

    expect(studentProjects).not.toContain('CSV import parsing coming soon')
    expect(studentProjects).not.toContain('Milestone editor coming soon')
    expect(studentProjects).not.toContain('Invite feature coming soon')
    expect(studentProjects).not.toContain('Full activity log coming soon')
    expect(courseWorkspace).not.toContain('Activity feed coming soon')
  })

  it('lets projects be course-scoped without forcing it', () => {
    const migration = source('supabase/migrations/20260721_004_course_scoped_projects.sql')
    const studentProjects = source('src/pages/Projects.tsx')
    const workspace = source('src/pages/ProjectWorkspace.tsx')
    const courseWorkspace = source('src/pages/CourseWorkspace.tsx')
    const adminOversight = source('src/pages/admin/ProjectsOversightTab.tsx')

    expect(migration).toContain('add column if not exists section_id')
    expect(migration).toContain('references public.course_sections(id)')
    expect(migration).toContain('Users can create course-scoped projects')
    // Course is deliberately optional. The column is nullable, the insert policy's first
    // clause is `section_id IS NULL`, and the admin oversight column below already renders
    // 'Not assigned' — the create form was the only layer demanding one, which meant a
    // personal project could not be made at all. This previously asserted `isRequired`.
    expect(studentProjects).toContain('label="Course (optional)"')
    expect(studentProjects).toContain('No course — personal project')
    expect(studentProjects).toContain('section_id: newProjectSectionId || null')
    expect(courseWorkspace).toContain(".from('projects')")
    expect(courseWorkspace).toContain('section_id: courseId')
    expect(courseWorkspace).toContain('project_type: projectForm.projectType')
    expect(workspace).toContain('Course: {courseName(project.course_sections)}')
    expect(workspace).toContain('course_sections(id, name, code, year_level, section, instructor_id)')
    expect(workspace).toContain("Year: {project.course_sections?.year_level || 'No year'}")
    expect(workspace).toContain("Section: {project.course_sections?.section || 'No section'}")
    expect(courseWorkspace).toContain('Course Projects')
    expect(adminOversight).toContain("{project.courseName || 'Not assigned'}")
    expect(adminOversight).toContain("{project.sectionName || 'No section'}")
  })

  it('supports archiving, restoring, and guarded project deletion', () => {
    const migration = source('supabase/migrations/20260721_008_project_archive_and_safe_delete.sql')
    const workspace = source('src/pages/ProjectWorkspace.tsx')
    const studentProjects = source('src/pages/Projects.tsx')
    const courseWorkspace = source('src/pages/CourseWorkspace.tsx')
    const adminOversight = source('src/pages/admin/ProjectsOversightTab.tsx')

    expect(migration).toContain('add column if not exists archived_at')
    expect(migration).toContain('on delete cascade')
    expect(migration).toContain('Creators and admins can delete projects')
    expect(source('supabase/migrations/20260721_009_index_project_task_foreign_key.sql')).toContain('tasks_project_id_idx')
    expect(workspace).toContain('Archive Project')
    expect(workspace).toContain('Restore Project')
    expect(workspace).toContain('Delete Project')
    expect(workspace).toContain("archived_at: nextArchived ? new Date().toISOString() : null")
    expect(studentProjects).toContain("const [projectView, setProjectView] = useState<'active' | 'archived'>('active')")
    expect(courseWorkspace).toContain(".is('archived_at', null)")
    expect(adminOversight).toContain('archived_at')
  })

  it('refreshes project collaboration changes through Supabase Realtime', () => {
    const workspace = source('src/pages/ProjectWorkspace.tsx')
    const hook = source('src/hooks/useRealtimeRefresh.ts')
    const migration = source('supabase/migrations/20260723_006_project_workspace_realtime.sql')

    expect(migration).toContain('alter publication supabase_realtime add table public.%I')
    expect(migration).toContain('project_leader_transfer_requests')
    expect(workspace).toContain('useRealtimeRefresh({')
    expect(workspace).toContain('project-workspace:${projectId}')
    expect(workspace).toContain("table: 'project_members'")
    expect(workspace).toContain("table: 'project_leader_transfer_requests'")
    expect(workspace).toContain('onRefresh: () => loadWorkspace(true)')
    expect(hook).toContain(".on(\n        'postgres_changes'")
    expect(hook).toContain('supabase.removeChannel(channel)')
  })

  it('clears stale workspace and project detail state while loading new routes', () => {
    const workspace = source('src/pages/ProjectWorkspace.tsx')

    expect(workspace).toContain('const clearWorkspace = useCallback')
    expect(workspace).toContain('clearWorkspace()')
    expect(workspace).toContain('}, [clearWorkspace, projectId])')
    expect(workspace).toContain('void Promise.resolve().then(() => loadWorkspace())')
  })
})
