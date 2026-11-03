import { ArrowRight, Bell, CalendarDays, CheckCircle2, Users } from 'lucide-react'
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
        <Button type="button" color="secondary" size="sm" onClick={onSignIn}>
          Sign in
        </Button>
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

          <div className="auth-intro-preview" aria-label="Illustration of a DevSched course workspace">
            <div className="auth-intro-preview-top">
              <div className="auth-intro-preview-mark"><CalendarDays size={18} aria-hidden="true" /></div>
              <div>
                <span className="auth-intro-preview-kicker">COURSE WORKSPACE</span>
                <strong>One place to move forward</strong>
              </div>
              <span className="auth-intro-preview-dots" aria-hidden="true">•••</span>
            </div>
            <div className="auth-intro-preview-body">
              <div className="auth-intro-preview-title">
                <span>Project board</span>
                <span className="auth-intro-preview-label">Example view</span>
              </div>
              <div className="auth-intro-board">
                <div className="auth-intro-column">
                  <span className="auth-intro-column-heading">TO DO <span>01</span></span>
                  <div className="auth-intro-task">
                    <span className="auth-intro-task-priority">NEXT UP</span>
                    <strong>Plan the next milestone</strong>
                    <span>Keep the team on track</span>
                  </div>
                </div>
                <div className="auth-intro-column">
                  <span className="auth-intro-column-heading">IN PROGRESS <span>01</span></span>
                  <div className="auth-intro-task">
                    <span className="auth-intro-task-priority">IN MOTION</span>
                    <strong>Build the project</strong>
                    <span>Work together in one space</span>
                  </div>
                </div>
              </div>
              <div className="auth-intro-update"><Bell size={16} aria-hidden="true" /><span>Course announcements stay close to the work.</span></div>
            </div>
          </div>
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
