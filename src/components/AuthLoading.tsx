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
      className="auth-loading-overlay position-fixed top-0 start-0 w-100 h-100 d-flex flex-column align-items-center justify-content-center"
      role="status"
      aria-live="polite"
      aria-label="Loading"
      style={{
        zIndex: 1090,
        background: 'var(--color-canvas)',
        opacity: visible ? 0.97 : 0,
        backdropFilter: 'blur(24px)',
        transition: 'opacity 0.5s',
      }}
    >
      <div className="position-relative mb-4 d-flex align-items-center justify-content-center" style={{ width: 96, height: 96 }}>
        <div className="auth-motion position-absolute rounded-circle border border-primary border-opacity-25" style={{ width: 96, height: 96, animation: 'spin 8s linear infinite' }} />
        <div className="auth-motion position-absolute rounded-circle border border-primary border-opacity-10" style={{ width: 72, height: 72, animation: 'spin 6s linear infinite reverse' }} />
        <div
          className="auth-motion position-relative rounded-4 bg-primary shadow d-flex align-items-center justify-content-center"
          style={{ width: 64, height: 64, zIndex: 1, animation: 'logoPulse 2s ease-in-out infinite' }}
        >
          <DevSchedIcon size={40} variant="white" />
        </div>
      </div>

      <h2 className="fw-bold text-center mb-2" style={{ fontFamily: 'var(--font-display)', letterSpacing: 'var(--tracking-display)' }}>
        DevSched
      </h2>

      <div className="mb-4" style={{ height: 24 }}>
        <span key={msgIdx} className="small text-secondary auth-loading-msg">
          {messages[msgIdx]}
        </span>
      </div>

      <div className="d-flex align-items-center gap-2">
        {[0, 1, 2, 3, 4].map(i => (
          <div
            key={i}
            className="auth-motion rounded-circle bg-primary bg-opacity-50"
            style={{ width: 8, height: 8, animation: 'dotBounce 1.2s ease-in-out infinite', animationDelay: `${i * 0.15}s` }}
          />
        ))}
      </div>

      <style>{`
        @keyframes spin {
          from { transform: rotate(0deg); }
          to { transform: rotate(360deg); }
        }
        @keyframes logoPulse {
          0%, 100% { transform: scale(1); }
          50% { transform: scale(1.05); }
        }
        @keyframes dotBounce {
          0%, 100% { transform: translateY(0); opacity: 0.4; }
          50% { transform: translateY(-8px); opacity: 1; }
        }
        @keyframes authMsgFade {
          from { opacity: 0; transform: translateY(3px); }
          to { opacity: 1; transform: translateY(0); }
        }
        .auth-loading-msg {
          animation: authMsgFade 0.35s ease both;
        }
        @media (prefers-reduced-motion: reduce) {
          .auth-motion, .auth-loading-msg { animation: none !important; }
          .auth-loading-overlay { transition: none !important; }
        }
      `}</style>
    </div>
  )
}
