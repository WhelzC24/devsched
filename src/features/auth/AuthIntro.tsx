import { ArrowRight, CalendarDays, CheckCircle2, ListChecks, Users } from 'lucide-react'
import DevSchedIcon from '../../components/DevSchedIcon'
import { Button } from '@/components/base/buttons/button'
import type { Ref } from 'react'

type AuthIntroProps = {
  titleRef?: Ref<HTMLHeadingElement>
  onSignIn: () => void
  onRegister: () => void
  onJoinCourse?: () => void
}

export default function AuthIntro({ onSignIn, onRegister, onJoinCourse, titleRef }: AuthIntroProps) {
  return (
    <main data-ds-ui="" id="auth-main-content" tabIndex={-1} className="auth-intro auth-page">
      <header className="auth-intro-header">
        <div className="auth-intro-brand">
          <DevSchedIcon size={36} variant="primary" />
          <span>DevSched</span>
        </div>
      </header>

      <div className="auth-intro-content">
        <section className="auth-intro-hero" aria-labelledby="auth-intro-title">
          <div className="auth-intro-copy">
            <p className="auth-intro-eyebrow">BISU Calape Campus / Your academic workspace</p>
            <h1 id="auth-intro-title" ref={titleRef} tabIndex={-1}>Make room for the work that matters.</h1>
            <p className="auth-intro-description">
              Keep coursework, project tasks, deadlines, and course updates together.
              Know what needs your attention and move forward with your team.
            </p>
            <div className="auth-intro-actions">
              <Button type="button" color="primary" size="lg" iconTrailing={ArrowRight} onClick={onSignIn}>
                Sign in to DevSched
              </Button>
              <Button type="button" color="secondary" size="lg" onClick={onRegister}>
                Create an account
              </Button>
              {onJoinCourse && <Button type="button" color="secondary" size="lg" onClick={onJoinCourse}>Join a course</Button>}
            </div>
            <p className="auth-intro-access">Students can register. Instructors can request access for school approval.</p>
          </div>

          <section className="auth-intro-preview" aria-labelledby="auth-preview-title">
            <div className="auth-intro-preview-top">
              <div className="auth-intro-preview-mark"><ListChecks size={18} aria-hidden="true" /></div>
              <div>
                <h2 id="auth-preview-title" className="tw:text-base tw:font-semibold">My Tasks</h2>
                <p className="tw:text-xs tw:text-muted-foreground">Course assignments and projects</p>
              </div>
            </div>
            <div className="auth-intro-preview-body">
              <div className="auth-intro-preview-title">
                <span>Workflow</span>
                <span className="auth-intro-preview-label">Example view</span>
              </div>
              <div className="auth-intro-board">
                {[
                  { stage: 'To Do', title: 'Database design worksheet', kind: 'Course assignment' },
                  { stage: 'Submitted', title: 'Inventory app prototype', kind: 'Course project' },
                  { stage: 'Completed', title: 'SQL practice exercise', kind: 'Course assignment' },
                ].map(({ stage, title, kind }) => (
                  <div className="auth-intro-column" key={stage}>
                    <h3 className="auth-intro-column-heading">{stage}</h3>
                    <div className="auth-intro-task">
                      <strong>{title}</strong>
                      <span>Database Systems</span>
                      <span>{kind}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </section>
        </section>

        <section className="auth-intro-benefits" aria-label="What you can do in DevSched">
          <div><CalendarDays size={20} aria-hidden="true" /><strong>See what is next</strong><span>Find tasks and deadlines across your courses.</span></div>
          <div><Users size={20} aria-hidden="true" /><strong>Work as a team</strong><span>Coordinate project tasks in a shared workspace.</span></div>
          <div><CheckCircle2 size={20} aria-hidden="true" /><strong>Keep progress clear</strong><span>Follow work from planning through completion.</span></div>
        </section>
      </div>
    </main>
  )
}
