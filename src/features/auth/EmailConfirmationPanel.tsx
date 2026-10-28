import { Button } from '@/components/base/buttons/button'
import type { Ref } from 'react'

export default function EmailConfirmationPanel({ email, seconds, busy, error, notice, onResend, onEdit, onSignIn, titleRef }: {
  titleRef?: Ref<HTMLHeadingElement>
  email: string; seconds: number; busy: boolean; error: string; notice: string
  onResend: () => void; onEdit: () => void; onSignIn: () => void
}) {
  return <section className="auth-mode-card tw:rounded-xl tw:border tw:bg-card tw:shadow-sm tw:p-6 tw:space-y-4" aria-labelledby="confirm-email-title">
    <h2 id="confirm-email-title" ref={titleRef} className="tw:text-2xl" tabIndex={-1}>Check your email</h2>
    <p>{email ? <>If confirmation is required, follow the link sent to <strong>{email}</strong>.</> : 'If you just registered, check your inbox for a confirmation link.'}</p>
    <p className="tw:text-sm">After confirming, sign in to complete your six-digit Student ID setup. Check your spam folder if the email does not appear.</p>
    {notice && <p role="status">{notice}</p>}
    {error && <p role="alert">{error}</p>}
    <div className="tw:flex tw:flex-col tw:gap-2">
      <Button onClick={onSignIn}>Back to sign in</Button>
      <Button color="secondary" onClick={onResend} isDisabled={busy || seconds > 0 || !email} isLoading={busy}>Resend email{seconds > 0 ? ` (${seconds}s)` : ''}</Button>
      <Button color="link-color" onClick={onEdit} isDisabled={busy}>Edit email</Button>
    </div>
  </section>
}
