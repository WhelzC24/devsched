import { Mail } from 'lucide-react'
import { Toggle } from '@/components/base/toggle/toggle'
import useEmailNotifications from '@/hooks/useEmailNotifications'
import type { NotificationType } from '@/hooks/useNotifications'
import { NOTIFICATION_TYPE_META } from '@/lib/notificationTypeMeta'

export default function EmailNotificationSettings() {
  const { settings, online, loading, saving, saved, error, setEnabled, setType, retry } = useEmailNotifications()
  // Native disabling during a save blurs the switch and breaks repeated Space
  // activation. Announce the busy state without removing keyboard focus.
  const disabled = !online || loading || !settings

  return (
    <section aria-label="Email notification preferences">
      <h2 className="small fw-bold mb-2" style={{ color: 'var(--color-deep-50)' }}>Email notifications</h2>
      <div className="rounded-3 border overflow-hidden" style={{ borderColor: 'var(--color-border-cream)', backgroundColor: 'var(--color-surface)' }} aria-busy={loading || saving}>
        <div className="d-flex align-items-center justify-content-between gap-4 px-4 py-3 border-bottom" style={{ borderColor: 'var(--color-border-cream)' }}>
          <div className="d-flex align-items-center gap-3" style={{ minWidth: 0 }}>
            <div className="d-flex flex-shrink-0 align-items-center justify-content-center rounded-2 bg-primary-subtle text-primary" style={{ width: '2.25rem', height: '2.25rem' }}><Mail size={16} aria-hidden="true" /></div>
            <div style={{ minWidth: 0 }}>
              <p className="small fw-medium mb-0" style={{ color: 'var(--color-deep-100)' }}>Send notifications by email</p>
              <p className="small mb-0 mt-1" style={{ color: 'var(--color-deep-400)', overflowWrap: 'anywhere' }}>
                {settings?.email ? <span>{settings.email}</span> : 'Your account email address'}
              </p>
              <p className="small mb-0 mt-1" style={{ color: 'var(--color-deep-400)' }}>Works when DevSched is closed. Browser push permission is separate.</p>
            </div>
          </div>
          <Toggle aria-label="Email notifications" aria-disabled={saving || undefined} checked={settings?.enabled ?? false} disabled={disabled || (!settings?.verified && !settings?.enabled)} onChange={event => { if (!saving) void setEnabled(event.target.checked) }} />
        </div>
        <div className="px-4 py-3">
          {!online && <p role="status" className="small">Connect to the internet to load or save email preferences.</p>}
          {loading && <p role="status" className="small">Loading email preferences...</p>}
          {settings && !settings.verified && <p className="small">Verify your account email before enabling email notifications.</p>}
          {settings?.suppressed && <p className="small">Email delivery to this address is paused after a bounce or spam complaint. Contact support for help restoring delivery.</p>}
          <div className="row gy-3 gx-4">
            {(Object.keys(NOTIFICATION_TYPE_META) as NotificationType[]).map(type => (
              <div key={type} className="col-12 col-sm-6 d-flex align-items-center justify-content-between gap-3">
                <span className="fw-medium" style={{ fontSize: '0.75rem', color: 'var(--color-deep-200)' }}>{NOTIFICATION_TYPE_META[type].label}</span>
                <Toggle size="sm" aria-label={`Email ${NOTIFICATION_TYPE_META[type].label}`} aria-disabled={saving || undefined} checked={settings?.prefs[type] ?? false} disabled={disabled} onChange={event => { if (!saving) void setType(type, event.target.checked) }} />
              </div>
            ))}
          </div>
          <p className="small mb-0 mt-3" style={{ color: 'var(--color-deep-400)' }}>Your selected types apply when email is enabled. Account confirmation, password reset, and security emails are separate.</p>
          {saving && <p role="status" className="small mb-0 mt-2">Saving email preferences...</p>}
          {saved && <p role="status" className="small mb-0 mt-2" style={{ color: 'var(--color-accent)' }}>Email preferences saved</p>}
          {error && <div className="mt-2"><p role="alert" className="small mb-2">{error}</p><button type="button" className="btn btn-sm btn-outline-primary" aria-label="Retry email preferences" disabled={!online || loading || saving} onClick={() => void retry()}>Retry</button></div>}
        </div>
      </div>
    </section>
  )
}
