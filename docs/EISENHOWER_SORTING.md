# Eisenhower method task sorting

Source: [`src/pages/PriorityMatrix.tsx`](../src/pages/PriorityMatrix.tsx). This document copies the classification and grouping code for explanation; the running implementation remains in that source file.

## How the quadrants are chosen

```ts
type QuadrantKey = 'q1' | 'q2' | 'q3' | 'q4'

function daysUntil(dateStr: string | null): number | null {
  if (!dateStr) return null
  const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime()
  return Math.round((startOfDay(new Date(dateStr)) - startOfDay(new Date())) / 86400000)
}

function classifyTask(priority: string, due_date: string | null): QuadrantKey {
  const days = daysUntil(due_date)
  const urgent = days !== null && days <= 3
  const important = priority === 'high' || priority === 'critical'

  if (urgent && important) return 'q1'
  if (!urgent && important) return 'q2'
  if (urgent && !important) return 'q3'
  return 'q4'
}
```

`daysUntil` compares local calendar days, so a task due today has `days === 0`. A due date within three days, including an overdue date, makes a task urgent. A missing due date makes it nonurgent. Only `high` and `critical` priorities make a task important. Both inputs come from task data supplied by users; there is no prediction or learned ranking.

| Quadrant | Label | Condition |
| --- | --- | --- |
| `q1` | Do First | Urgent and important |
| `q2` | Schedule | Not urgent and important |
| `q3` | Delegate | Urgent and not important |
| `q4` | Eliminate | Not urgent and not important |

## Which tasks are grouped

The page first limits tasks to the signed-in user's workload and tasks that still need action. It then applies the selected task-context filter before classification:

```ts
const myTasks = useMemo(() =>
  user
    ? tasks.filter(task => isTaskInRoleWorkload(task, { id: user.id, role: user.role ?? 'student' })).filter(needsStudentAction)
    : [],
  [tasks, user]
)

const filteredTasks = useMemo(() => {
  if (activeFilter === 'All Tasks') return myTasks
  return myTasks.filter(t => taskContextLabel(t) === activeFilter)
}, [myTasks, activeFilter])
```

`isTaskInRoleWorkload` is defined in [`src/features/tasks/taskScope.ts`](../src/features/tasks/taskScope.ts). Students see their personal tasks, course assignments, and project tasks they created or were assigned. Instructors and admins see their own personal tasks. `needsStudentAction`, in [`src/features/tasks/studentTaskState.ts`](../src/features/tasks/studentTaskState.ts), excludes completed and cancelled tasks and submitted assignments awaiting review.

The remaining tasks are put into the quadrant returned by `classifyTask`:

```ts
const tasksByQuadrant = useMemo(() => {
  const map: Record<QuadrantKey, MatrixTask[]> = {
    q1: [], q2: [], q3: [], q4: [],
  }
  for (const t of filteredTasks) {
    const q = classifyTask(t.priority, t.due_date)
    map[q].push({
      id: t.id,
      title: t.title,
      context: taskContextLabel(t),
      priority: t.priority,
      due_date: t.due_date,
      section_id: t.section_id,
      project_id: t.project_id,
      projectSectionId: t.projectSectionId,
      assigneeName: t.assigneeName,
      showOnPersonalProject: t.assigned_to !== user?.id,
    })
  }
  return map
}, [filteredTasks, user?.id])
```

The page renders quadrants in `q1`, `q2`, `q3`, `q4` order. It does not sort tasks within a quadrant; each quadrant retains the order of `filteredTasks`.
