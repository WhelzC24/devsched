import markUrl from '../assets/devsched-mark.svg?url&no-inline'

interface DevSchedIconProps {
  size?: number
  variant?: 'primary' | 'dark' | 'light' | 'white' | 'student' | 'instructor' | 'admin'
  className?: string
}

export default function DevSchedIcon({ size = 40, variant = 'primary', className = '' }: DevSchedIconProps) {
  const colors = {
    primary: 'var(--primary, #166534)', student: 'var(--primary, #166534)',
    instructor: 'var(--primary, #166534)', admin: 'var(--primary, #166534)',
    dark: '#86EFAC', light: '#192A20', white: '#FAF9F5',
  }
  return (
    <svg width={size} height={size} viewBox="0 0 120 120" className={className}
      style={{ color: colors[variant] }} aria-hidden="true" focusable="false">
      <use href={`${markUrl}#devsched-glyph`} />
    </svg>
  )
}
