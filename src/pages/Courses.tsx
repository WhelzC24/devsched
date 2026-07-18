import { useState } from 'react'

type Course = {
  code: string
  name: string
  schedule: string
  room: string
  professor: string
  credits: number
  color: string
}

const currentCourses: Course[] = [
  { code: 'CS 311', name: 'Software Engineering', schedule: 'MWF 9:00–10:00', room: 'CL 204', professor: 'Dr. Mercado', credits: 3, color: 'accent' },
  { code: 'CS 312', name: 'Database Systems', schedule: 'TTh 10:30–12:00', room: 'CL 205', professor: 'Prof. Reyes', credits: 3, color: 'emerald' },
  { code: 'CS 313', name: 'Networking & Security', schedule: 'MWF 11:00–12:00', room: 'CL 206', professor: 'Dr. Santos', credits: 3, color: 'amber' },
  { code: 'CS 314', name: 'Human-Computer Interaction', schedule: 'TTh 1:00–2:30', room: 'CL 207', professor: 'Prof. Cruz', credits: 3, color: 'rose' },
  { code: 'CS 315', name: 'Capstone Research', schedule: 'W 2:00–5:00', room: 'CL 301', professor: 'Dr. Mercado', credits: 3, color: 'cyan' },
  { code: 'GEC 10', name: 'Great Books', schedule: 'MW 1:00–2:30', room: 'LH 102', professor: 'Prof. Garcia', credits: 3, color: 'deeppurple' },
]

const colorMap: Record<string, string> = {
  accent: 'border-accent/30 bg-accent/8 text-accent-dark',
  emerald: 'border-emerald/30 bg-emerald/8 text-emerald-dark',
  amber: 'border-amber/30 bg-amber/8 text-amber-dark',
  rose: 'border-rose/30 bg-rose/8 text-rose',
  cyan: 'border-accent-light/30 bg-accent-light/8 text-accent-light',
  deeppurple: 'border-accent/30 bg-surface-warm/50 text-deep-200',
}

export default function Courses() {
  const [selected, setSelected] = useState<string | null>(null)

  const totalCredits = currentCourses.reduce((s, c) => s + c.credits, 0)

  return (
    <div className="space-y-5">
      <header className="flex items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-deep-50 tracking-tight">My Courses</h1>
          <p className="mt-1 text-sm text-deep-300">{currentCourses.length} courses · {totalCredits} total credits · 3rd Year — 1st Semester</p>
        </div>
      </header>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {currentCourses.map((course) => (
          <button
            key={course.code}
            onClick={() => setSelected(selected === course.code ? null : course.code)}
            className={`rounded-2xl border text-left bg-surface px-4 py-4 transition-all hover:shadow-sm ${
              selected === course.code ? 'ring-1 ring-accent/50 border-accent/40' : 'border-border-cream'
            }`}
          >
            <div className="flex items-center justify-between mb-3">
              <span className={`rounded-md border px-2 py-0.5 text-[11px] font-semibold ${colorMap[course.color]}`}>
                {course.code}
              </span>
              <span className="text-[11px] text-deep-400">{course.credits} cr</span>
            </div>
            <h3 className="text-sm font-semibold text-deep-100">{course.name}</h3>

            <div className="mt-2 space-y-1 text-xs text-deep-400">
              <div>{course.schedule}</div>
              <div>{course.room} · {course.professor}</div>
            </div>

            {selected === course.code && (
              <div className="mt-3 pt-3 border-t border-border-cream space-y-2">
                <div className="flex items-center gap-2 text-xs text-deep-200">
                  <span className="text-deep-400">Status:</span>
                  <span className="rounded bg-emerald/8 px-1.5 py-0.5 text-[11px] font-medium text-emerald-dark">Active</span>
                </div>
                <div className="flex items-center gap-2 text-xs text-deep-200">
                  <span className="text-deep-400">Projects:</span>
                  <span className="text-deep-400">—</span>
                </div>
                <div className="flex items-center gap-2 text-xs text-deep-200">
                  <span className="text-deep-400">Grade:</span>
                  <span className="text-deep-400">—</span>
                </div>
              </div>
            )}
          </button>
        ))}
      </div>
    </div>
  )
}
