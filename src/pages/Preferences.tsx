import { useState, useEffect } from 'react'
import { Moon, Bell } from 'lucide-react'
import { Toggle } from '@/components/base/toggle/toggle'
import usePushNotifications from '@/hooks/usePushNotifications'
import { NOTIFICATION_TYPE_META } from '@/lib/notificationTypeMeta'
import type { NotificationType } from '@/hooks/useNotifications'
import { loadSettings, persistSettings, type Setting } from './preferencesStorage'

const defaults: Setting[] = [
  { id: 'dark', label: 'Dark mode', description: 'Switch to a dark color scheme.', icon: Moon, value: false, persist: true },
]

function applyDarkMode(isDark: boolean) {
  document.documentElement.classList.toggle('dark', isDark)
}

export default function Preferences() {
  const [settings, setSettings] = useState<Setting[]>(() => loadSettings(defaults))
  const [saved, setSaved] = useState(false)
  const { permission, isSubscribed, settings: pushSettings, loading: pushLoading, subscribe, unsubscribe, updatePrefs } = usePushNotifications()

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
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-deep-50 tracking-tight" style={{ fontFamily: 'var(--font-display)' }}>Preferences</h1>
        <p className="text-sm text-deep-300">Customize your DevSched experience.</p>
      </div>

      <div className="rounded-lg border border-border-cream bg-surface overflow-hidden">
        {settings.map((setting, i) => {
          const Icon = setting.icon
          return (
            <div
              key={setting.id}
              className={`flex items-center justify-between gap-4 px-5 py-4 ${i < settings.length - 1 ? 'border-b border-border-cream' : ''}`}
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="flex h-9 w-9 items-center justify-center rounded-md bg-accent/8 text-accent shrink-0">
                  <Icon className="h-4 w-4" />
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-medium text-deep-100">{setting.label}</p>
                  <p className="text-xs text-deep-400 mt-0.5">{setting.description}</p>
                </div>
              </div>
              <Toggle
                aria-label={setting.label}
                isSelected={setting.value}
                onChange={() => toggle(setting.id)}
              />
            </div>
          )
        })}
      </div>

      {saved && (
        <p className="text-xs text-accent font-medium text-right">Preferences saved</p>
      )}

      <div>
        <h2 className="text-sm font-bold text-deep-50 mb-2">Notifications</h2>
        <div className="rounded-lg border border-border-cream bg-surface overflow-hidden">
          <div className={`flex items-center justify-between gap-4 px-5 py-4 ${isSubscribed && pushSettings ? 'border-b border-border-cream' : ''}`}>
            <div className="flex items-center gap-3 min-w-0">
              <div className="flex h-9 w-9 items-center justify-center rounded-md bg-accent/8 text-accent shrink-0">
                <Bell className="h-4 w-4" />
              </div>
              <div className="min-w-0">
                <p className="text-sm font-medium text-deep-100">Push notifications</p>
                <p className="text-xs text-deep-400 mt-0.5">
                  {permission === 'denied' ? 'Blocked in your browser settings.' : 'Get notified about due dates, assignments, and announcements.'}
                </p>
              </div>
            </div>
            <Toggle
              aria-label="Push notifications"
              isSelected={isSubscribed}
              isDisabled={pushLoading || permission === 'denied'}
              onChange={(selected) => void (selected ? subscribe() : unsubscribe())}
            />
          </div>
          {isSubscribed && pushSettings && (
            <div className="grid grid-cols-1 gap-x-6 gap-y-3 px-5 py-4 sm:grid-cols-2">
              {(Object.keys(NOTIFICATION_TYPE_META) as NotificationType[]).map((type) => (
                <div key={type} className="flex items-center justify-between gap-3">
                  <span className="text-xs font-medium text-deep-200">{NOTIFICATION_TYPE_META[type].label}</span>
                  <Toggle
                    size="sm"
                    aria-label={NOTIFICATION_TYPE_META[type].label}
                    isSelected={pushSettings.prefs[type]}
                    onChange={(selected) => void updatePrefs({ [type]: selected })}
                  />
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
