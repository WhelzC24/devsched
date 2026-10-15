import { useEffect, useRef } from 'react'
import { ArrowRight, BookOpen, ClipboardList, Compass, Megaphone, ShieldCheck, Users, type LucideIcon } from 'lucide-react'
import { useLocation, useNavigate } from 'react-router-dom'
import type { Role } from '../../components/navConfig'
import DevSchedIcon from '../../components/DevSchedIcon'
import useAuth from '../../hooks/useAuth'
import { safeGuidanceReturnTo } from './guidance'
import { useGuidance } from './useGuidance'
import { markWelcomeCompleteForSession } from './welcomeSession'

type WelcomeCapability = {
  title: string
  description: string
  icon: LucideIcon
}

type WelcomeContent = {
  intro: string
  capabilities: readonly WelcomeCapability[]
}

const welcomeContent: Record<Role, WelcomeContent> = {
  student: {
    intro: 'Your coursework, shared projects, and course updates stay together in one focused workspace.',
    capabilities: [
      { title: 'Keep coursework moving', description: 'See personal, course, and project tasks in one board.', icon: ClipboardList },
      { title: 'Stay close to your courses', description: 'Open course workspaces for materials, assignments, and updates.', icon: BookOpen },
      { title: 'Work clearly with your group', description: 'Follow shared project progress and continue the discussion in context.', icon: Users },
    ],
  },
  instructor: {
    intro: 'Keep course work visible, support project teams, and share timely updates without leaving DevSched.',
    capabilities: [
      { title: 'Guide course work', description: 'Use course workspaces to organize materials and course activity.', icon: BookOpen },
      { title: 'Monitor project progress', description: 'Review team work and add comments in each project workspace.', icon: ClipboardList },
      { title: 'Share the right update', description: 'Publish announcements in a course or a project when they are ready.', icon: Megaphone },
    ],
  },
  admin: {
    intro: 'Use one clear administrative workspace to oversee people, academic work, and institutional communication.',
    capabilities: [
      { title: 'Oversee academic operations', description: 'Start with an institutional overview of active coursework.', icon: ShieldCheck },
      { title: 'Manage courses and users', description: 'Keep course records and account administration together.', icon: Users },
      { title: 'Coordinate announcements', description: 'Prepare and publish announcements for the intended audience.', icon: Megaphone },
    ],
  },
}

function locationFromPath(path: string) {
  const separator = path.indexOf('?')
  return separator === -1
    ? { pathname: path, search: '' }
    : { pathname: path.slice(0, separator), search: path.slice(separator) }
}

export default function WelcomeScreen({ storage }: { storage?: Storage }) {
  const { user, loading } = useAuth()
  const { startTour, role: guidanceRole } = useGuidance()
  const location = useLocation()
  const navigate = useNavigate()
  const primaryActionRef = useRef<HTMLButtonElement>(null)
  const role = (user?.role ?? 'student') as Role
  const content = welcomeContent[role]
  const returnTo = safeGuidanceReturnTo(new URLSearchParams(location.search).get('returnTo'), role)

  useEffect(() => {
    if (!loading) primaryActionRef.current?.focus()
  }, [loading])

  const completeWelcome = () => {
    if (user?.id) markWelcomeCompleteForSession(user.id, storage)
  }

  const openWorkspace = () => {
    completeWelcome()
    navigate(returnTo, { replace: true })
  }

  const startQuickTour = () => {
    completeWelcome()
    startTour(locationFromPath(returnTo))
  }

  if (loading) return <main className="welcome-screen" aria-busy="true" />

  return (
    <main className="welcome-screen">
      <section className="welcome-screen__panel" aria-labelledby="welcome-title">
        <div className="welcome-screen__brand" aria-label="DevSched">
          <span className="welcome-screen__brand-mark"><DevSchedIcon size={30} variant="primary" /></span>
          <span>DevSched</span>
        </div>

        <div className="welcome-screen__intro">
          <p className="label-eyebrow mb-2">A focused academic workspace</p>
          <h1 id="welcome-title">Welcome to DevSched</h1>
          <p>{content.intro}</p>
        </div>

        <div className="welcome-screen__capabilities">
          {content.capabilities.map(({ title, description, icon: Icon }) => (
            <article key={title} className="welcome-screen__capability">
              <span className="welcome-screen__capability-icon" aria-hidden="true"><Icon size={19} /></span>
              <div>
                <h2>{title}</h2>
                <p>{description}</p>
              </div>
            </article>
          ))}
        </div>

        <div className="welcome-screen__actions">
          <button ref={primaryActionRef} type="button" className="btn btn-primary d-inline-flex align-items-center justify-content-center gap-2" onClick={openWorkspace}>
            Open my workspace <ArrowRight size={17} aria-hidden="true" />
          </button>
          <button type="button" className="btn btn-outline-secondary d-inline-flex align-items-center justify-content-center gap-2" onClick={startQuickTour} disabled={guidanceRole !== role}>
            <Compass size={17} aria-hidden="true" /> Take a quick tour
          </button>
          <button type="button" className="btn btn-link" onClick={openWorkspace}>Skip for now</button>
        </div>
      </section>
    </main>
  )
}
