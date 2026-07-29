import { useEffect, useState } from 'react'
import DevSchedIcon from './DevSchedIcon'

const DEFAULT_MESSAGES = [
  'Authenticating\u2026',
  'Fetching your profile\u2026',
  'Loading your dashboard\u2026',
  'Preparing your tasks\u2026',
  'Almost there\u2026',
]

interface AuthLoadingProps {
  messages?: string[]
}

export default function AuthLoading({ messages = DEFAULT_MESSAGES }: AuthLoadingProps) {
  const [msgIdx, setMsgIdx] = useState(0)
  const [visible, setVisible] = useState(false)

  useEffect(() => {
    requestAnimationFrame(() => setVisible(true))
  }, [])

  useEffect(() => {
    const timer = setInterval(() => {
      setMsgIdx(prev => (prev + 1) % messages.length)
    }, 1800)
    return () => clearInterval(timer)
  }, [messages])

  return (
    <div
      className={`fixed inset-0 z-[9999] flex flex-col items-center justify-center bg-canvas/98 backdrop-blur-xl transition-opacity duration-500 ${
        visible ? 'opacity-100' : 'opacity-0'
      }`}
    >
      {/* Warm ambient glow */}
      <div className="absolute inset-0 overflow-hidden">
        <div className="auth-motion absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[500px] h-[500px] rounded-full bg-accent/6 blur-[100px] animate-pulse" />
        <div className="auth-motion absolute top-1/3 left-1/4 w-[300px] h-[300px] rounded-full bg-accent-light/5 blur-[80px] animate-pulse" style={{ animationDelay: '0.5s' }} />
        <div className="auth-motion absolute bottom-1/3 right-1/4 w-[350px] h-[350px] rounded-full bg-amber/5 blur-[90px] animate-pulse" style={{ animationDelay: '1s' }} />
      </div>

      {/* Orbiting ring system */}
      <div className="relative mb-10">
        {/* Outer ring */}
        <div
          className="auth-motion absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-48 h-48 rounded-full border border-accent/12"
          style={{ animation: 'spin 8s linear infinite' }}
        >
          <div className="auth-motion absolute -top-2 left-1/2 -translate-x-1/2 w-4 h-4 rounded-full bg-accent shadow-lg shadow-accent/20 animate-pulse" />
        </div>

        {/* Middle ring */}
        <div
          className="auth-motion absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-36 h-36 rounded-full border border-accent-light/10"
          style={{ animation: 'spin 6s linear infinite reverse' }}
        >
          <div
            className="auth-motion absolute bottom-0 left-1/2 -translate-x-1/2 w-3 h-3 rounded-full bg-accent-light shadow-lg shadow-accent-light/20 animate-pulse"
            style={{ animationDelay: '0.3s' }}
          />
        </div>

        {/* Inner ring */}
        <div
          className="auth-motion absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-24 h-24 rounded-full border border-amber/10"
          style={{ animation: 'spin 4s linear infinite' }}
        >
          <div
            className="auth-motion absolute top-0 left-1/2 -translate-x-1/2 w-2.5 h-2.5 rounded-full bg-amber shadow-lg shadow-amber/20 animate-pulse"
            style={{ animationDelay: '0.6s' }}
          />
        </div>

        {/* Center logo */}
        <div
          className="auth-motion relative z-10 flex h-20 w-20 items-center justify-center rounded-2xl bg-gradient-to-br from-accent via-accent to-accent-dark shadow-2xl shadow-accent/30"
          style={{ animation: 'logoPulse 2s ease-in-out infinite' }}
        >
          <DevSchedIcon size={56} variant="white" />
        </div>
      </div>

      {/* Brand text */}
      <div className="relative z-10 mb-3">
        <h2 className="text-2xl font-bold text-deep-50 tracking-tight text-center">
          Dev<span className="text-accent">Sched</span>
        </h2>
      </div>

      {/* Animated message */}
      <div className="relative z-10 mb-8 h-6 flex items-center">
        <span
          key={msgIdx}
          className="text-sm text-deep-300 animate-in fade-in slide-in-from-bottom-2 duration-500"
        >
          {messages[msgIdx]}
        </span>
      </div>

      {/* Progress dots */}
      <div className="relative z-10 flex items-center gap-3">
        {[0, 1, 2, 3, 4].map(i => (
          <div
            key={i}
            className="auth-motion size-2 rounded-full bg-accent/50"
            style={{
              animation: 'dotBounce 1.2s ease-in-out infinite',
              animationDelay: `${i * 0.15}s`,
            }}
          />
        ))}
      </div>

      {/* Inline keyframes */}
      <style>{`
        @keyframes spin {
          from { transform: translate(-50%, -50%) rotate(0deg); }
          to { transform: translate(-50%, -50%) rotate(360deg); }
        }
        @keyframes logoPulse {
          0%, 100% { transform: scale(1); box-shadow: 0 0 40px rgba(201, 100, 66, 0.25); }
          50% { transform: scale(1.05); box-shadow: 0 0 60px rgba(201, 100, 66, 0.4); }
        }
        @keyframes dotBounce {
          0%, 100% { transform: translateY(0); opacity: 0.4; }
          50% { transform: translateY(-8px); opacity: 1; }
        }
        @media (prefers-reduced-motion: reduce) {
          .auth-motion { animation: none !important; }
        }
      `}</style>
    </div>
  )
}
