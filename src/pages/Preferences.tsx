import { useState, useEffect } from 'react'
import { Bell, Moon, LayoutGrid, FileText } from 'lucide-react'

const SETTINGS_KEY = 'devsched-preferences'

interface Setting {
  id: string
  label: string
  description: string
  icon: React.ElementType
  value: boolean
  persist?: boolean
}

const defaults: Setting[] = [
  { id: 'notifications', label: 'Email notifications', description: 'Receive task reminders and updates via email.', icon: Bell, value: true, persist: true },
  { id: 'digest', label: 'Weekly digest', description: 'Get a summary of your week every Monday.', icon: FileText, value: false, persist: true },
  { id: 'dark', label: 'Dark mode', description: 'Switch to a dark color scheme.', icon: Moon, value: false, persist: true },
  { id: 'compact', label: 'Compact lists', description: 'Show smaller rows in tables and lists.', icon: LayoutGrid, value: false, persist: true },
]

function loadSettings(): Setting[] {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY)
    if (!raw) return defaults
    const saved = JSON.parse(raw) as Record<string, boolean>
    return defaults.map(s => ({ ...s, value: saved[s.id] ?? s.value }))
  } catch {
    return defaults
  }
}

function persistSettings(settings: Setting[]) {
  const obj: Record<string, boolean> = {}
  settings.forEach(s => { if (s.persist) obj[s.id] = s.value })
  localStorage.setItem(SETTINGS_KEY, JSON.stringify(obj))
}

function applyDarkMode(isDark: boolean) {
  document.documentElement.classList.toggle('dark', isDark)
}

export function initDarkMode() {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY)
    if (raw) {
      const saved = JSON.parse(raw) as Record<string, boolean>
      if (saved.dark) {
        document.documentElement.classList.add('dark')
        return
      }
    }
  } catch {}
  document.documentElement.classList.remove('dark')
}

function Toggle({ checked, onChange }: { checked: boolean; onChange: () => void }) {
  return (
    <label className="toggle-switch">
      <input type="checkbox" checked={checked} onChange={onChange} />
      <span className="toggle-track" />
      <span className="toggle-thumb" />
    </label>
  )
}

export default function Preferences() {
  const [settings, setSettings] = useState<Setting[]>(loadSettings)
  const [saved, setSaved] = useState(false)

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
        <h1 className="text-2xl font-bold text-deep-50 tracking-tight">Preferences</h1>
        <p className="text-sm text-deep-300">Customize your DevSched experience.</p>
      </div>

      <div className="rounded-2xl border border-border-cream bg-surface overflow-hidden">
        {settings.map((setting, i) => {
          const Icon = setting.icon
          return (
            <div
              key={setting.id}
              className={`flex items-center justify-between gap-4 px-5 py-4 ${i < settings.length - 1 ? 'border-b border-border-cream' : ''}`}
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-accent/8 text-accent shrink-0">
                  <Icon className="h-4 w-4" />
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-medium text-deep-100">{setting.label}</p>
                  <p className="text-xs text-deep-400 mt-0.5">{setting.description}</p>
                </div>
              </div>
              <Toggle checked={setting.value} onChange={() => toggle(setting.id)} />
            </div>
          )
        })}
      </div>

      {saved && (
        <p className="text-xs text-accent font-medium text-right">Preferences saved</p>
      )}
    </div>
  )
}
