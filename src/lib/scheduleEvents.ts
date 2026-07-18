type Course = {
  code: string
  name: string
  schedule: string
  room: string
  professor: string
  credits: number
  color: string
}

export type CalendarEvent = {
  id: string
  title: string
  date: string // YYYY-MM-DD
  type: 'class' | 'exam' | 'deadline' | 'thesis' | 'institutional'
  course?: string
  description?: string
  time?: string
  location?: string
  color?: string
}

const SAMPLE_COURSES: Course[] = [
  { code: 'CS 201', name: 'Data Structures & Algorithms', schedule: 'MWF 10–11AM', room: 'CL 102', professor: 'Dr. Reyes', credits: 3, color: '#6366f1' },
  { code: 'CS 213', name: 'Database Systems', schedule: 'TTh 1–2:30PM', room: 'CL 105', professor: 'Prof. Mercado', credits: 3, color: '#22d3ee' },
  { code: 'CS 311', name: 'Software Engineering', schedule: 'MWF 9–10AM', room: 'CL 203', professor: 'Dr. Santos', credits: 3, color: '#f59e0b' },
  { code: 'CS 405', name: 'IS Project Lab', schedule: 'TTh 3–4:30PM', room: 'LB 301', professor: 'Prof. Laniba', credits: 3, color: '#10b981' },
  { code: 'CS 421', name: 'Machine Learning', schedule: 'MW 2–3:30PM', room: 'CL 301', professor: 'Dr. Tan', credits: 3, color: '#f472b6' },
]

export function generateCourseEvents(year: number, month: number): CalendarEvent[] {
  const events: CalendarEvent[] = []
  const daysInMonth = new Date(year, month + 1, 0).getDate()

  // Generate recurring class events
  for (let day = 1; day <= daysInMonth; day++) {
    const date = new Date(year, month, day)
    const dow = date.getDay() // 0=Sun
    const dateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`

    // MWF courses (Mon=1, Wed=3, Fri=5)
    if (dow === 1 || dow === 3 || dow === 5) {
      SAMPLE_COURSES.filter(c => c.schedule.includes('MWF')).forEach(c => {
        events.push({
          id: `class-${c.code}-${dateStr}`,
          title: c.name,
          date: dateStr,
          type: 'class',
          course: c.code,
          time: c.schedule.split(' ').slice(1).join(' '),
          location: c.room,
          color: c.color,
        })
      })
    }

    // TTh courses (Tue=2, Thu=4)
    if (dow === 2 || dow === 4) {
      SAMPLE_COURSES.filter(c => c.schedule.includes('TTh')).forEach(c => {
        events.push({
          id: `class-${c.code}-${dateStr}`,
          title: c.name,
          date: dateStr,
          type: 'class',
          course: c.code,
          time: c.schedule.split(' ').slice(1).join(' '),
          location: c.room,
          color: c.color,
        })
      })
    }
  }

  // Add exam and deadline events
  if (month === 5) { // June
    events.push(
      { id: 'exam-midterms-cs201', title: 'CS 201 — Midterm Exam', date: '2026-06-10', type: 'exam', course: 'CS 201', time: '10:00AM', location: 'CL 102', color: '#ef4444' },
      { id: 'deadline-is-lab', title: 'IS Lab Report 4 Due', date: '2026-06-10', type: 'deadline', course: 'CS 405', description: 'Progress report + working prototype', color: '#f59e0b' },
      { id: 'deadline-algo-ps3', title: 'Algorithm Problem Set 3 Due', date: '2026-06-12', type: 'deadline', course: 'CS 201', color: '#f59e0b' },
      { id: 'deadline-db-midterm', title: 'DB Midterm Project Due', date: '2026-06-10', type: 'deadline', course: 'CS 213', color: '#f59e0b' },
    )
  }

  return events
}
