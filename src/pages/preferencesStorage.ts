const SETTINGS_KEY = 'devsched-preferences'

export type Setting = {
  id: string
  label: string
  description: string
  icon: React.ElementType
  value: boolean
  persist?: boolean
}

export function loadSettings(defaults: Setting[]): Setting[] {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY)
    if (!raw) return defaults
    const saved = JSON.parse(raw) as Record<string, boolean>
    return defaults.map(s => ({ ...s, value: saved[s.id] ?? s.value }))
  } catch {
    return defaults
  }
}

export function persistSettings(settings: Setting[]) {
  const obj: Record<string, boolean> = {}
  settings.forEach(s => { if (s.persist) obj[s.id] = s.value })
  localStorage.setItem(SETTINGS_KEY, JSON.stringify(obj))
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
  } catch {
    // Keep the default theme when localStorage is unavailable or malformed.
  }
  document.documentElement.classList.remove('dark')
}
