import '@/styles/role-pages.css'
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
    <div data-ds-ui="" className="tw:mx-auto" style={{ maxWidth: '48rem' }}>
      <div className="tw:flex tw:flex-col tw:gap-6">
        <h2 className="tw:text-2xl tw:font-semibold tw:mb-0" style={{ color: 'var(--foreground)', fontFamily: 'var(--tw-font-sans)', letterSpacing: '-.025em' }}>Preferences</h2>

        <div className="tw:rounded-lg tw:border overflow-hidden" style={{ borderColor: 'var(--border)', backgroundColor: 'var(--card)' }}>
          {settings.map((setting, i) => {
            const Icon = setting.icon
            return (
              <div data-ds-ui=""
                key={setting.id}
                className={`tw:flex tw:items-center tw:justify-between tw:gap-6 tw:px-6 tw:py-4 ${i < settings.length - 1 ? 'tw:border-b' : ''}`}
                style={{ borderColor: 'var(--border)' }}
              >
                <div className="tw:flex tw:items-center tw:gap-4" style={{ minWidth: 0 }}>
                  <div className="tw:flex tw:shrink-0 tw:items-center tw:justify-center tw:rounded-md tw:bg-secondary tw:text-primary" style={{ width: '2.25rem', height: '2.25rem' }}>
                    <Icon size={16} />
                  </div>
                  <div style={{ minWidth: 0 }}>
                    <p className="tw:text-sm tw:font-medium tw:mb-0" style={{ color: 'var(--foreground)' }}>{setting.label}</p>
                    <p className="tw:mb-0 tw:mt-1" style={{ fontSize: '0.75rem', color: 'var(--muted-foreground)' }}>{setting.description}</p>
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
          <p className="tw:text-right tw:mb-0" style={{ fontSize: '0.75rem', color: 'var(--primary)', fontWeight: 500 }}>Preferences saved</p>
        )}

        <div>
          <h2 className="tw:text-sm tw:font-semibold tw:mb-2" style={{ color: 'var(--foreground)' }}>Notifications</h2>
          <div className="tw:rounded-lg tw:border overflow-hidden" style={{ borderColor: 'var(--border)', backgroundColor: 'var(--card)' }}>
            <div
              className={`tw:flex tw:items-center tw:justify-between tw:gap-6 tw:px-6 tw:py-4 ${isSubscribed && pushSettings ? 'tw:border-b' : ''}`}
              style={{ borderColor: 'var(--border)' }}
            >
              <div className="tw:flex tw:items-center tw:gap-4" style={{ minWidth: 0 }}>
                <div className="tw:flex tw:shrink-0 tw:items-center tw:justify-center tw:rounded-md tw:bg-secondary tw:text-primary" style={{ width: '2.25rem', height: '2.25rem' }}>
                  <Bell size={16} />
                </div>
                <div style={{ minWidth: 0 }}>
                  <p className="tw:text-sm tw:font-medium tw:mb-0" style={{ color: 'var(--foreground)' }}>Push notifications</p>
                  <p className="tw:mb-0 tw:mt-1" style={{ fontSize: '0.75rem', color: 'var(--muted-foreground)' }}>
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
            {pushError && <p role="alert" className="tw:text-sm tw:px-6 tw:py-2 tw:mb-0">{pushError}</p>}
            {isSubscribed && pushSettings && (
              <div className="ds-role-grid ds-role-gap-y ds-role-gap-x tw:px-6 tw:py-4">
                {(Object.keys(NOTIFICATION_TYPE_META) as NotificationType[]).map((type) => (
                  <div key={type} className="ds-role-full ds-role-sm-half tw:flex tw:items-center tw:justify-between tw:gap-4">
                    <span className="tw:font-medium" style={{ fontSize: '0.75rem', color: 'var(--foreground)' }}>{NOTIFICATION_TYPE_META[type].label}</span>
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
