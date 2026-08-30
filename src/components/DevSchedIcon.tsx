interface DevSchedIconProps {
  size?: number
  variant?: 'primary' | 'dark' | 'light' | 'white' | 'student' | 'instructor' | 'admin'
  className?: string
}

export default function DevSchedIcon({ size = 40, variant = 'primary', className = '' }: DevSchedIconProps) {
  // Variants track the app's identity family so the mark never disagrees with
  // the interface around it. `line` is the connector network, drawn one step
  // lighter than the grid so the two read as separate layers.
  const colors = {
    primary: { stroke: '#7f1d1d', node: '#7f1d1d', line: '#b06a6a' },
    dark: { stroke: '#c2453f', node: '#c2453f', line: '#e2938d' },
    light: { stroke: '#14161a', node: '#14161a', line: '#656c79' },
    white: { stroke: '#f7f8fa', node: '#f7f8fa', line: '#f7f8fa' },
    student: { stroke: '#7f1d1d', node: '#7f1d1d', line: '#b06a6a' },
    instructor: { stroke: '#5b4a8a', node: '#5b4a8a', line: '#9d90c2' },
    admin: { stroke: '#14161a', node: '#14161a', line: '#656c79' },
  }

  const c = colors[variant]

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 120 120"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
    >
      {/* Calendar grid base */}
      <rect x="16" y="24" width="88" height="80" rx="8" stroke={c.stroke} strokeWidth="4" fill="none" />
      <line x1="16" y1="44" x2="104" y2="44" stroke={c.stroke} strokeWidth="3" />
      <line x1="44" y1="44" x2="44" y2="104" stroke={c.stroke} strokeWidth="2" opacity="0.4" />
      <line x1="72" y1="44" x2="72" y2="104" stroke={c.stroke} strokeWidth="2" opacity="0.4" />
      <line x1="16" y1="64" x2="104" y2="64" stroke={c.stroke} strokeWidth="2" opacity="0.4" />
      <line x1="16" y1="84" x2="104" y2="84" stroke={c.stroke} strokeWidth="2" opacity="0.4" />
      {/* Calendar tabs */}
      <line x1="36" y1="16" x2="36" y2="32" stroke={c.stroke} strokeWidth="4" strokeLinecap="round" />
      <line x1="60" y1="16" x2="60" y2="32" stroke={c.stroke} strokeWidth="4" strokeLinecap="round" />
      <line x1="84" y1="16" x2="84" y2="32" stroke={c.stroke} strokeWidth="4" strokeLinecap="round" />
      {/* Connection nodes */}
      <circle cx="30" cy="54" r="5" fill={c.node} />
      <circle cx="58" cy="74" r="5" fill={c.node} />
      <circle cx="90" cy="54" r="5" fill={c.node} />
      <circle cx="58" cy="94" r="5" fill={c.node} />
      {/* Connection lines */}
      <line x1="30" y1="54" x2="58" y2="74" stroke={c.line} strokeWidth="2.5" strokeLinecap="round" />
      <line x1="58" y1="74" x2="90" y2="54" stroke={c.line} strokeWidth="2.5" strokeLinecap="round" />
      <line x1="30" y1="54" x2="58" y2="94" stroke={c.line} strokeWidth="2" strokeLinecap="round" opacity="0.6" />
      <line x1="58" y1="94" x2="90" y2="54" stroke={c.line} strokeWidth="2" strokeLinecap="round" opacity="0.6" />
    </svg>
  )
}
