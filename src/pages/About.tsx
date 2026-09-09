import { BookOpen, CalendarDays, GraduationCap } from 'lucide-react'
import DevSchedIcon from '../components/DevSchedIcon'
import { Card } from '../components/base/card/card'
import { Pill } from '../components/base/badges/pill'

export default function About() {
  return (
    <div className="mx-auto d-flex flex-column gap-4" style={{ maxWidth: 960 }}>
      <Card variant="coral" noPadding className="p-4 p-md-5">
        <div className="row align-items-center g-4">
          <div className="col-12 col-md">
            <Pill color="coral" size="sm" uppercase>About DevSched</Pill>
            <h2
              className="display-6 fw-bold mt-3 mb-3"
              style={{ color: 'var(--color-deep-50)', fontFamily: 'var(--font-display)', letterSpacing: 'var(--tracking-display)', textWrap: 'balance' }}
            >
              One place for academic work.
            </h2>
            <p className="mb-0" style={{ maxWidth: '62ch', color: 'var(--color-deep-300)', lineHeight: 1.7 }}>
              DevSched centralizes schedules, tasks, courses, and collaborative projects so students, instructors, and administrators can coordinate academic work with the context each role needs.
            </p>
          </div>
          <div className="col-12 col-md-auto">
            <div
              className="d-flex align-items-center justify-content-center rounded-4"
              style={{ width: 112, height: 112, background: 'var(--color-surface)', border: '1px solid var(--color-border-cream)' }}
            >
              <DevSchedIcon size={64} variant="primary" />
            </div>
          </div>
        </div>
      </Card>

      <Card>
        <div className="d-flex align-items-start gap-3">
          <div
            className="d-flex flex-shrink-0 align-items-center justify-content-center rounded-3 bg-primary-subtle text-primary"
            style={{ width: 44, height: 44 }}
          >
            <BookOpen size={20} aria-hidden="true" />
          </div>
          <div style={{ minWidth: 0 }}>
            <h2 className="fs-5 fw-bold mb-2" style={{ color: 'var(--color-deep-50)', fontFamily: 'var(--font-display)' }}>
              Academic Project
            </h2>
            <p className="mb-0 fw-medium" style={{ color: 'var(--color-deep-200)', textWrap: 'pretty' }}>
              BISU Calape Campus · BSCS Thesis 2025–2026 · Laniba &amp; Magallen
            </p>
          </div>
        </div>
      </Card>

      <div className="row g-3">
        <div className="col-12 col-sm-6">
          <Card className="h-100">
            <GraduationCap size={20} className="text-primary mb-3" aria-hidden="true" />
            <h2 className="fs-6 fw-bold mb-1" style={{ color: 'var(--color-deep-50)' }}>Campus</h2>
            <p className="small mb-0" style={{ color: 'var(--color-deep-300)' }}>Bohol Island State University — Calape Campus</p>
          </Card>
        </div>
        <div className="col-12 col-sm-6">
          <Card className="h-100">
            <CalendarDays size={20} className="text-primary mb-3" aria-hidden="true" />
            <h2 className="fs-6 fw-bold mb-1" style={{ color: 'var(--color-deep-50)' }}>Academic Year</h2>
            <p className="small mb-0" style={{ color: 'var(--color-deep-300)' }}>2025–2026</p>
          </Card>
        </div>
      </div>
    </div>
  )
}
