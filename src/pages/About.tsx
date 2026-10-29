import '@/styles/role-pages.css'
import { BookOpen, CalendarDays, GraduationCap } from 'lucide-react'
import DevSchedIcon from '../components/DevSchedIcon'
import { Card } from '../components/base/card/card'
import { Pill } from '../components/base/badges/pill'

export default function About() {
  return (
    <div data-ds-ui="" className="tw:mx-auto tw:flex tw:flex-col tw:gap-6" style={{ maxWidth: 960 }}>
      <Card variant="coral" noPadding className="tw:p-6 tw:md:p-8">
        <div className="ds-role-grid tw:items-center ds-role-gap-4">
          <div className="ds-role-full ds-role-md-fill">
            <Pill color="coral" size="sm" uppercase>About DevSched</Pill>
            <h2
              className="tw:text-4xl tw:font-semibold tw:mt-4 tw:mb-4"
              style={{ color: 'var(--foreground)', fontFamily: 'var(--tw-font-sans)', letterSpacing: '-.025em', textWrap: 'balance' }}
            >
              One place for academic work.
            </h2>
            <p className="tw:mb-0" style={{ maxWidth: '62ch', color: 'var(--muted-foreground)', lineHeight: 1.7 }}>
              DevSched centralizes schedules, tasks, courses, and collaborative projects so students, instructors, and administrators can coordinate academic work with the context each role needs.
            </p>
          </div>
          <div className="ds-role-full ds-role-md-auto">
            <div
              className="tw:flex tw:items-center tw:justify-center tw:rounded-xl"
              style={{ width: 112, height: 112, background: 'var(--card)', border: '1px solid var(--border)' }}
            >
              <DevSchedIcon size={64} variant="primary" />
            </div>
          </div>
        </div>
      </Card>

      <Card>
        <div className="tw:flex tw:items-start tw:gap-4">
          <div
            className="tw:flex tw:shrink-0 tw:items-center tw:justify-center tw:rounded-lg tw:bg-secondary tw:text-primary"
            style={{ width: 44, height: 44 }}
          >
            <BookOpen size={20} aria-hidden="true" />
          </div>
          <div style={{ minWidth: 0 }}>
            <h2 className="tw:text-xl tw:font-semibold tw:mb-2" style={{ color: 'var(--foreground)', fontFamily: 'var(--tw-font-sans)' }}>
              Academic Project
            </h2>
            <p className="tw:mb-0 tw:font-medium" style={{ color: 'var(--foreground)', textWrap: 'pretty' }}>
              BISU Calape Campus · BSCS Thesis 2025–2026 · Laniba &amp; Magallen
            </p>
          </div>
        </div>
      </Card>

      <div className="ds-role-grid ds-role-gap-3">
        <div className="ds-role-full ds-role-sm-half">
          <Card className="tw:h-full">
            <GraduationCap size={20} className="tw:text-primary tw:mb-4" aria-hidden="true" />
            <h2 className="tw:text-base tw:font-semibold tw:mb-1" style={{ color: 'var(--foreground)' }}>Campus</h2>
            <p className="tw:text-sm tw:mb-0" style={{ color: 'var(--muted-foreground)' }}>Bohol Island State University — Calape Campus</p>
          </Card>
        </div>
        <div className="ds-role-full ds-role-sm-half">
          <Card className="tw:h-full">
            <CalendarDays size={20} className="tw:text-primary tw:mb-4" aria-hidden="true" />
            <h2 className="tw:text-base tw:font-semibold tw:mb-1" style={{ color: 'var(--foreground)' }}>Academic Year</h2>
            <p className="tw:text-sm tw:mb-0" style={{ color: 'var(--muted-foreground)' }}>2025–2026</p>
          </Card>
        </div>
      </div>
    </div>
  )
}
