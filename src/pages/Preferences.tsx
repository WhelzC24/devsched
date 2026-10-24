import { useState, useEffect } from 'react'
import { Moon, Bell } from 'lucide-react'
import { Toggle } from '@/components/base/toggle/toggle'
import usePushNotifications from '@/hooks/usePushNotifications'
import AccountSetupScreen from '../features/auth/AccountSetupScreen'
import { NOTIFICATION_TYPE_META } from '@/lib/notificationTypeMeta'
import type { NotificationType } from '@/hooks/useNotifications'
import { loadSettings, persistSettings, type Setting } from './preferencesStorage'
import EmailNotificationSettings from '@/features/notifications/EmailNotificationSettings'

const defaults: Setting[] = [
  { id: 'dark', label: 'Dark mode', description: 'Switch to a dark color scheme.', icon: Moon, value: false, persist: true },
]

function applyDarkMode(isDark: boolean) {
  document.documentElement.setAttribute('data-bs-theme', isDark ? 'dark' : 'light')
}

export default function Preferences() {
  const [settings, setSettings] = useState<Setting[]>(() => loadSettings(defaults))
  const [saved, setSaved] = useState(false)
  const [pushError, setPushError] = useState('')
  const { permission, isSubscribed, settings: pushSettings, loading: pushLoading, isSupported: pushSupported, subscribe, unsubscribe, updatePrefs } = usePushNotifications()

  useEffect(() => {
    persistSettings(settings)
    const darkSetting = settings.find(s => s.id === 'dark')
    if (darkSetting) applyDarkMode(darkSetting.value)
  }, [settings])

  const toggle = (id: string) => {
    setSettings(prev => prev.map(s => s.id === id ? { ...s, value: !s.value } : s))
    setSaved(true)
    setTimeout(() => setSaved(false), 1500)
  }

  return (
    <div className="mx-auto" style={{ maxWidth: '48rem' }}>
      <div className="d-flex flex-column gap-4">
        <h2 className="fs-4 fw-bold mb-0" style={{ color: 'var(--color-deep-50)', fontFamily: 'var(--font-display)', letterSpacing: 'var(--tracking-display)' }}>Preferences</h2>

        <div className="rounded-3 border overflow-hidden" style={{ borderColor: 'var(--color-border-cream)', backgroundColor: 'var(--color-surface)' }}>
          {settings.map((setting, i) => {
            const Icon = setting.icon
            return (
              <div
                key={setting.id}
                className={`d-flex align-items-center justify-content-between gap-4 px-4 py-3 ${i < settings.length - 1 ? 'border-bottom' : ''}`}
                style={{ borderColor: 'var(--color-border-cream)' }}
              >
                <div className="d-flex align-items-center gap-3" style={{ minWidth: 0 }}>
                  <div className="d-flex flex-shrink-0 align-items-center justify-content-center rounded-2 bg-primary-subtle text-primary" style={{ width: '2.25rem', height: '2.25rem' }}>
                    <Icon size={16} />
                  </div>
                  <div style={{ minWidth: 0 }}>
                    <p className="small fw-medium mb-0" style={{ color: 'var(--color-deep-100)' }}>{setting.label}</p>
                    <p className="mb-0 mt-1" style={{ fontSize: '0.75rem', color: 'var(--color-deep-400)' }}>{setting.description}</p>
                  </div>
                </div>
                <Toggle
                  aria-label={setting.label}
                  checked={setting.value}
                  onChange={() => toggle(setting.id)}
                />
              </div>
            )
          })}
        </div>

        {saved && (
          <p className="text-end mb-0" style={{ fontSize: '0.75rem', color: 'var(--color-accent)', fontWeight: 500 }}>Preferences saved</p>
        )}

        <div>
          <h2 className="small fw-bold mb-2" style={{ color: 'var(--color-deep-50)' }}>Notifications</h2>
          <div className="rounded-3 border overflow-hidden" style={{ borderColor: 'var(--color-border-cream)', backgroundColor: 'var(--color-surface)' }}>
            <div
              className={`d-flex align-items-center justify-content-between gap-4 px-4 py-3 ${isSubscribed && pushSettings ? 'border-bottom' : ''}`}
              style={{ borderColor: 'var(--color-border-cream)' }}
            >
              <div className="d-flex align-items-center gap-3" style={{ minWidth: 0 }}>
                <div className="d-flex flex-shrink-0 align-items-center justify-content-center rounded-2 bg-primary-subtle text-primary" style={{ width: '2.25rem', height: '2.25rem' }}>
                  <Bell size={16} />
                </div>
                <div style={{ minWidth: 0 }}>
                  <p className="small fw-medium mb-0" style={{ color: 'var(--color-deep-100)' }}>Push notifications</p>
                  <p className="mb-0 mt-1" style={{ fontSize: '0.75rem', color: 'var(--color-deep-400)' }}>
                    {!pushSupported ? 'Not available on this browser. On iOS, add DevSched to your Home Screen first.' : permission === 'denied' ? 'Blocked in your browser settings.' : 'Get notified about due dates, assignments, and announcements.'}
                  </p>
                </div>
              </div>
              <Toggle
                aria-label="Push notifications"
                checked={isSubscribed}
                disabled={pushLoading || permission === 'denied' || !pushSupported}
                onChange={(e) => {
                  setPushError('')
                  void (e.target.checked ? subscribe() : unsubscribe()).catch(() => setPushError('Push notifications could not be saved. Check your connection and try again.'))
                }}
              />
            </div>
            {pushError && <p role="alert" className="small px-4 py-2 mb-0">{pushError}</p>}
            {isSubscribed && pushSettings && (
              <div className="row gy-3 gx-4 px-4 py-3">
                {(Object.keys(NOTIFICATION_TYPE_META) as NotificationType[]).map((type) => (
                  <div key={type} className="col-12 col-sm-6 d-flex align-items-center justify-content-between gap-3">
                    <span className="fw-medium" style={{ fontSize: '0.75rem', color: 'var(--color-deep-200)' }}>{NOTIFICATION_TYPE_META[type].label}</span>
                    <Toggle
                      size="sm"
                      aria-label={NOTIFICATION_TYPE_META[type].label}
                      checked={pushSettings.prefs[type]}
                      onChange={(e) => void updatePrefs({ [type]: e.target.checked })}
                    />
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
        <EmailNotificationSettings />
        <AccountSetupScreen inline />
      </div>
    </div>
  )
}
