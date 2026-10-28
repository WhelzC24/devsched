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

  useEffect(() => {
    const timer = setInterval(() => {
      setMsgIdx(prev => (prev + 1) % messages.length)
    }, 1800)
    return () => clearInterval(timer)
  }, [messages])

  return (
    <div data-ds-ui="" className="auth-loading-overlay tw:fixed tw:inset-0 tw:z-[1090] tw:flex tw:flex-col tw:items-center tw:justify-center tw:gap-4 tw:bg-background tw:p-6"
      role="status" aria-live="polite" aria-label="Loading" style={{ opacity: 1 }}>
      <div className="auth-loading-mark tw:grid tw:size-20 tw:place-items-center tw:rounded-2xl tw:border tw:border-border tw:bg-secondary">
        <DevSchedIcon size={52} />
      </div>
      <h2 className="tw:text-2xl tw:font-semibold tw:tracking-tight">DevSched</h2>
      <span key={msgIdx} className="auth-loading-msg tw:text-sm tw:text-muted-foreground">{messages[msgIdx]}</span>
      <div aria-hidden="true" className="tw:mt-2 tw:flex tw:gap-2">
        {[0, 1, 2].map(i => (
          <span key={i} className="auth-loading-dot tw:size-1.5 tw:rounded-full tw:bg-primary"
            style={{ animationDelay: `${i * 0.15}s` }} />
        ))}
      </div>
      <style>{`
        @keyframes authLogoPulse { 0%, 100% { transform: scale(1); } 50% { transform: scale(1.035); } }
        @keyframes authDotPulse { 0%, 100% { opacity: .4; } 50% { opacity: 1; } }
        @keyframes authMsgFade { from { opacity: 0; } to { opacity: 1; } }
        .auth-loading-mark { animation: authLogoPulse 2s ease-in-out infinite; }
        .auth-loading-dot { animation: authDotPulse 1.2s ease-in-out infinite; }
        .auth-loading-msg { animation: authMsgFade .2s ease both; }
        @media (prefers-reduced-motion: reduce) {
          .auth-loading-mark, .auth-loading-dot, .auth-loading-msg { animation: none !important; }
        }
      `}</style>
    </div>
  )
}
