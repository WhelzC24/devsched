# Task authority

- Three task scopes remain distinct: private personal tasks; instructor-created course assignments; and student-managed project tasks. Personal tasks are private to their creator and have no assignee.
- Course assignments are created by the assigned instructor or an administrator in the Course Workspace. They are not instructor personal tasks.
- `project_members` contains students only. A project task may be unassigned or assigned only to a student member of that project.
- Instructors create and administer course projects, monitor boards, workload, activity, and membership, post course or project announcements, and read/post project comments. They cannot be project members, group leaders, project-task assignees, or mutate project tasks.
- A student group leader creates project tasks, assigns only student members or themselves, edits/deletes tasks they created, and can transfer leadership to another student member who accepts. Regular student members can update status only for tasks assigned to them.
- In individual projects, the sole student owner has leader task permissions but may assign only themselves.
- Course announcements notify course enrollees; project announcements notify current student project members; task-assignment notifications go only to the student assignee. Project activity records task creation/movement, membership changes, leader transfers, comments, and project announcements.
- Read `mem:architecture/system-map` for code boundaries and `mem:workflow/verification-and-deployment` for the required verification workflow.