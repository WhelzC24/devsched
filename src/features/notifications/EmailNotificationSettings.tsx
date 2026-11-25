import '@/styles/role-pages.css'
import { Button as UiButton } from '@/components/ui/button'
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
    <section data-ds-ui="" aria-label="Email notification preferences">
      <h2 className="tw:text-sm tw:font-semibold tw:mb-2" style={{ color: 'var(--foreground)' }}>Email notifications</h2>
      <div className="tw:rounded-lg tw:border overflow-hidden" style={{ borderColor: 'var(--border)', backgroundColor: 'var(--card)' }} aria-busy={loading || saving}>
        <div className="tw:flex tw:items-center tw:justify-between tw:gap-6 tw:px-6 tw:py-4 tw:border-b" style={{ borderColor: 'var(--border)' }}>
          <div className="tw:flex tw:items-center tw:gap-4" style={{ minWidth: 0 }}>
            <div className="tw:flex tw:shrink-0 tw:items-center tw:justify-center tw:rounded-md tw:bg-secondary tw:text-primary" style={{ width: '2.25rem', height: '2.25rem' }}><Mail size={16} aria-hidden="true" /></div>
            <div style={{ minWidth: 0 }}>
              <p className="tw:text-sm tw:font-medium tw:mb-0" style={{ color: 'var(--foreground)' }}>Send notifications by email</p>
              <p className="tw:text-sm tw:mb-0 tw:mt-1" style={{ color: 'var(--muted-foreground)', overflowWrap: 'anywhere' }}>
                {settings?.email ? <span>{settings.email}</span> : 'Your account email address'}
              </p>
              <p className="tw:text-sm tw:mb-0 tw:mt-1" style={{ color: 'var(--muted-foreground)' }}>Works when DevSched is closed. Browser push permission is separate.</p>
            </div>
          </div>
          <Toggle aria-label="Email notifications" aria-disabled={saving || undefined} checked={settings?.enabled ?? false} disabled={disabled || (!settings?.verified && !settings?.enabled)} onChange={event => { if (!saving) void setEnabled(event.target.checked) }} />
        </div>
        <div className="tw:px-6 tw:py-4">
          {!online && <p role="status" className="tw:text-sm">Connect to the internet to load or save email preferences.</p>}
          {loading && <p role="status" className="tw:text-sm">Loading email preferences...</p>}
          {settings && !settings.verified && <p className="tw:text-sm">Verify your account email before enabling email notifications.</p>}
          {settings?.suppressed && <p className="tw:text-sm">Email delivery to this address is paused after a bounce or spam complaint. Contact support for help restoring delivery.</p>}
          <div className="ds-role-grid ds-role-gap-y ds-role-gap-x">
            {(Object.keys(NOTIFICATION_TYPE_META) as NotificationType[]).map(type => (
              <div key={type} className="ds-role-full ds-role-sm-half tw:flex tw:items-center tw:justify-between tw:gap-4">
                <span className="tw:font-medium" style={{ fontSize: '.875rem', color: 'var(--foreground)' }}>{NOTIFICATION_TYPE_META[type].label}</span>
                <Toggle size="sm" aria-label={`Email ${NOTIFICATION_TYPE_META[type].label}`} aria-disabled={saving || undefined} checked={settings?.prefs[type] ?? false} disabled={disabled} onChange={event => { if (!saving) void setType(type, event.target.checked) }} />
              </div>
            ))}
          </div>
          <p className="tw:text-sm tw:mb-0 tw:mt-4" style={{ color: 'var(--muted-foreground)' }}>Your selected types apply when email is enabled. Account confirmation, password reset, and security emails are separate.</p>
          {saving && <p role="status" className="tw:text-sm tw:mb-0 tw:mt-2">Saving email preferences...</p>}
          {saved && <p role="status" className="tw:text-sm tw:mb-0 tw:mt-2" style={{ color: 'var(--primary)' }}>Email preferences saved</p>}
          {error && <div className="tw:mt-2"><p role="alert" className="tw:text-sm tw:mb-2">{error}</p><UiButton variant="outline" type="button" className="tw:text-sm" aria-label="Retry email preferences" disabled={!online || loading || saving} onClick={() => void retry()}>Retry</UiButton></div>}
        </div>
      </div>
    </section>
  )
}
