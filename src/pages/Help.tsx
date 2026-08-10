import { Accordion } from '@/components/base/accordion/accordion'
import { Pill } from '@/components/base/badges/pill'

const faqs = [
  {
    q: 'How do I create a project?',
    a: 'Go to the Projects page, fill in the name and description, then click "Create project." Your project will appear in the sidebar list and on the Dashboard under "Active projects."',
  },
  {
    q: 'How do I add tasks to a project?',
    a: 'Open the Tasks page and click "+ Add Task." You can set a title, description, priority (Low → Critical), status (To Do → Cancelled), and optionally link it to a project. Tasks with due dates appear on the Calendar.',
  },
  {
    q: 'What is the Priority Matrix?',
    a: 'The Priority Matrix uses the Eisenhower method to sort your tasks into four quadrants based on priority and due date. Urgent/Important tasks go first; Not Urgent/Not Important get deprioritized automatically.',
  },
  {
    q: 'How does the Dashboard work?',
    a: 'The Dashboard aggregates your data: task stats (due this week, overdue counts), an Upcoming Tasks list showing the next 5 tasks sorted by due date, and Active Projects with descriptions. All data updates live from the database.',
  },
  {
    q: 'Can I collaborate with others?',
    a: 'Multi-user support is planned. Currently tasks and projects are personal — each user creates and manages their own items. A team/group feature will be added in a future update.',
  },
  {
    q: 'How do I reset my password?',
    a: 'Click "Log out" in the sidebar, then on the Auth page click the "Forgot password" link. A reset link will be sent to your registered email address.',
  },
  {
    q: 'Data privacy — where is my data stored?',
    a: 'All data is stored in a hosted Supabase PostgreSQL database. Each user\'s data is isolated via Row Level Security (RLS) policies — you can only see and edit your own projects and tasks.',
  },
  {
    q: 'How do I report a bug or request a feature?',
    a: 'This is a student project (DevSched MVP). Bugs and feature requests can be submitted via the project repository issues page, or you can tell the developer directly.',
  },
]

const shortcuts = [
  { action: 'New Task', keys: 'Ctrl + T' },
  { action: 'Quick Search', keys: 'Ctrl + K' },
  { action: 'Go to Dashboard', keys: 'Ctrl + 1' },
  { action: 'Go to Tasks', keys: 'Ctrl + 2' },
]

export default function Help() {
  return (
    <div className="space-y-5">
      <header className="flex items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-deep-50 tracking-tight" style={{ fontFamily: 'var(--font-display)' }}>Help & FAQ</h1>
          <p className="mt-1 text-sm text-deep-300">Common questions and how-to guides for DevSched</p>
        </div>
      </header>

      <Accordion>
        {faqs.map((faq, i) => (
          <Accordion.Item key={i} id={`faq-${i}`} title={faq.q}>
            {faq.a}
          </Accordion.Item>
        ))}
      </Accordion>

      <section className="rounded-lg border border-border-cream bg-surface px-5 py-5">
        <h2 className="text-[11px] font-semibold uppercase tracking-[0.12em] text-deep-400 mb-3">Keyboard Shortcuts</h2>
        <div className="grid gap-2 sm:grid-cols-2">
          {shortcuts.map((shortcut) => (
            <div
              key={shortcut.action}
              className="flex items-center justify-between rounded-md border border-border-cream bg-surface-warm/30 px-3 py-2"
            >
              <span className="text-xs text-deep-300">{shortcut.action}</span>
              <Pill color="neutral" size="sm" className="font-mono">{shortcut.keys}</Pill>
            </div>
          ))}
        </div>
      </section>
    </div>
  )
}
