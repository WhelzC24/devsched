import '@/styles/role-pages.css'
import { Button as UiButton } from '@/components/ui/button'
import { Accordion } from '@/components/base/accordion/accordion'
import { Pill } from '@/components/base/badges/pill'
import { useGuidance } from '../features/guidance/useGuidance'

const faqs = [
  {
    q: 'How do I create a project?',
    a: 'Go to the Projects page and click "New Project." Fill in the project name, choose the course it belongs to, and pick a project type (individual or group), then click "Create." Your project will appear on the Projects page and on the Dashboard under "Group Project Progress."',
  },
  {
    q: 'How do I add tasks to a project?',
    a: 'Personal tasks are created from My Tasks and stay private to their owner. In a group Project Workspace, the student Group Leader creates project tasks and assigns them only to student members or themselves. Instructors monitor the task list but do not create or receive project tasks.',
  },
  {
    q: 'Where do instructors manage course and project work?',
    a: 'Course assignments are created and reviewed in the Course Workspace, separate from the instructor\'s private My Tasks board. The Course Workspace is also where the instructor selects project members, chooses a student Group Leader, and archives or deletes course projects.',
  },
  {
    q: 'What can an instructor do inside a Project Workspace?',
    a: 'The assigned instructor can monitor the student task list, progress, workload, and activity. They can post official project announcements and participate in project comments. Task, member, leader, archive, and delete controls remain with the student workflow or the parent Course Workspace.',
  },
  {
    q: 'How does the Priority view in My Tasks work?',
    a: 'Choose Priority in Coursework to find overdue work, revisions, and upcoming deadlines. In Teaching Work, Priority highlights grading, project reviews, and follow-ups. Choose Priority under Personal to sort your private tasks into four quadrants by due date and importance.',
  },
  {
    q: 'How does the Dashboard work?',
    a: 'The Dashboard aggregates your data: quick stats (tasks today, due this week, course projects, completion rate), a "What Needs Attention" list of upcoming or overdue work, "Today\'s Tasks," and "Group Project Progress" showing completion for every project you\'re part of. All data updates live from the database.',
  },
  {
    q: 'Can I collaborate with others?',
    a: 'Yes. Group projects have a student Group Leader, student members, a shared task list, project announcements, comments, and an activity feed. The instructor manages the official group roster from the Course Workspace, while the student leader coordinates tasks inside the Project Workspace.',
  },
  {
    q: 'How do I reset my password?',
    a: 'Click your avatar in the top navbar, select "Sign out" if you\'re signed in, then on the Auth page click "Forgot password." A reset link will be sent to your registered email address.',
  },
  {
    q: 'Data privacy - where is my data stored?',
    a: 'All data is stored in a hosted Supabase PostgreSQL database. Each user\'s data is isolated via Row Level Security (RLS) policies - you can only see and edit your own projects and tasks, plus whatever your enrolled courses or joined projects explicitly share with you.',
  },
  {
    q: 'How do I report a bug or request a feature?',
    a: 'This is a student thesis project (DevSched). Bugs and feature requests can be submitted via the project repository issues page, or you can tell the developer directly.',
  },
]

const shortcuts = [
  { action: 'New Task', keys: 'Ctrl + T' },
  { action: 'Quick Search', keys: 'Ctrl + K' },
  { action: 'Go to Dashboard', keys: 'Ctrl + 1' },
  { action: 'Go to Tasks', keys: 'Ctrl + 2' },
]

export default function Help() {
  const { startTour } = useGuidance()

  function requestInstall() {
    window.dispatchEvent(new Event('devsched-request-install-prompt'))
  }

  return (
    <div data-ds-ui="" className="tw:flex tw:flex-col tw:gap-6">
      <header>
        <h2 className="tw:text-2xl tw:font-semibold tw:mb-0" style={{ color: 'var(--foreground)', fontFamily: 'var(--tw-font-sans)', letterSpacing: '-.025em' }}>Help &amp; FAQ</h2>
      </header>

      <Accordion>
        {faqs.map((faq, i) => (
          <Accordion.Item key={i} title={faq.q}>
            {faq.a}
          </Accordion.Item>
        ))}
      </Accordion>

      <section className="tw:rounded-lg tw:border tw:px-6 tw:py-6 tw:flex tw:flex-col tw:sm:flex-row tw:sm:items-center tw:justify-between tw:gap-4" style={{ borderColor: 'var(--border)', backgroundColor: 'var(--card)' }}>
        <div>
          <h2 className="tw:text-base tw:font-semibold tw:mb-1">Take a quick product tour</h2>
          <p className="tw:text-sm tw:text-muted-foreground tw:mb-0">Review the parts of DevSched that matter for your account.</p>
        </div>
        <UiButton variant="default" type="button" className="tw:shrink-0" onClick={() => startTour({ pathname: '/help', search: '' })}>Start product tour</UiButton>
      </section>

      <section className="tw:rounded-lg tw:border tw:px-6 tw:py-6 tw:flex tw:flex-col tw:sm:flex-row tw:sm:items-center tw:justify-between tw:gap-4" style={{ borderColor: 'var(--border)', backgroundColor: 'var(--card)' }}>
        <div>
          <h2 className="tw:text-base tw:font-semibold tw:mb-1">Install DevSched</h2>
          <p className="tw:text-sm tw:text-muted-foreground tw:mb-0">Reopen the installation steps to add DevSched to this device.</p>
        </div>
        <UiButton variant="outline" type="button" className="tw:shrink-0" onClick={requestInstall}>Install DevSched</UiButton>
      </section>

      <section className="tw:rounded-lg tw:border tw:px-6 tw:py-6" style={{ borderColor: 'var(--border)', backgroundColor: 'var(--card)' }}>
        <h2 className="tw:uppercase tw:font-semibold tw:mb-4" style={{ fontSize: '0.6875rem', letterSpacing: '0.12em', color: 'var(--muted-foreground)' }}>Keyboard Shortcuts</h2>
        <div className="ds-role-grid ds-role-gap-2">
          {shortcuts.map((shortcut) => (
            <div key={shortcut.action} className="ds-role-full ds-role-sm-half">
              <div
                className="tw:flex tw:items-center tw:justify-between tw:rounded-md tw:border tw:px-4 tw:py-2"
                style={{ borderColor: 'var(--border)', backgroundColor: 'var(--muted)' }}
              >
                <span className="tw:text-sm" style={{ color: 'var(--muted-foreground)' }}>{shortcut.action}</span>
                <Pill color="neutral" size="sm" className="tw:font-mono">{shortcut.keys}</Pill>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  )
}
