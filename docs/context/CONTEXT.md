# DevSched Domain Glossary

## Core Concepts

**Course Section**
An official academic block (`Block A` or `Block B`) of students taking a course together within a year level. Created by admins or instructors. Has a unique class code for student enrollment. The section's instructor handles that section's assignments, posts, materials, and projects.

**Enrollment**
A student's membership in a Course Section. Admins can manage enrollments; students can self-enroll via class code. Enrolled students can view course materials, submit assignments, join group projects, and see classmates.

**Student**
A user enrolled in one or more Course Sections, with access to course materials, assignments, personal tasks, and project workspaces within those sections.

**Instructor**
A user assigned to handle one or more Course Sections. Instructors create posts, materials, and assignments; review submissions; grade work; create course-scoped group and individual projects; and monitor student progress.

**Administrator**
A user with full system access. Administrators manage official course sections, enrollments, users, institutional events, announcements, and both Course and Project Oversight dashboards.

**Assignment**
A graded task created by an instructor within a Course Section, with optional attachments and due date. Students submit work; instructors review, grade, and give feedback.

**Submission**
A student's response to an Assignment. Includes content, status (submitted/graded/returned), grade, and instructor feedback.

**Course Material**
A resource (file, link, text) posted by an instructor for students in a Course Section. Read-only for students.

**Course Post**
An announcement or discussion item posted by an instructor in a Course Section. Read-only for students.

**Project**
A collaborative or individual workspace attached to a Course Section. Has two types: `individual` (single student owner) and `group` (student Group Leader + members). Includes a task board, comments, activity feed, and member roles.

**Group Leader**
A student who manages a group Project: invites members, transfers leadership, and oversees tasks. The stored role value is `manager`; UI displays "Group Leader" for students and "Instructor" for instructor project creators.

**Project Member**
A user added to a group Project, with one of two stored roles: `manager` (Group Leader) or `member`. Individual projects use a single owner.

**Project Task**
A task within a Project's board, assigned to a project member student. Separate from course Assignments.

**Personal Task**
A task created by any user, not tied to a course or project. Used for individual workload tracking.

**Task Context**
The origin of a task: `Course Assignment`, `Project Task`, or `Personal Task`. Determined by whether the task has `section_id`, `project_id`, or neither.

**Priority Matrix**
A deterministic Eisenhower-style prioritization view on the student dashboard, using due date, priority, submission status, and group progress. Not AI/ML.

**Institutional Event**
A system-wide event (holiday, exam week, deadline, emergency) visible to all authenticated users on the shared calendar. Created by any user; admin delete.

**Notification**
A realtime alert delivered to a user. Types: task_deadline, task_assigned, project_update, submission_graded, course_announcement, broadcast (admin announcements/emergency/holiday).

**Realtime**
Database-driven push updates via Supabase Realtime channels. Key tables (Project Workspace, Course Workspace, notifications) subscribe to `postgres_changes` so the UI updates without manual reloads.
