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

/** Synchronously reads whether dark mode is enabled, straight from localStorage (no React state). */
export function isDarkModeEnabled(): boolean {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY)
    if (raw) {
      const saved = JSON.parse(raw) as Record<string, boolean>
      return !!saved.dark
    }
  } catch {
    // Keep the default theme when localStorage is unavailable or malformed.
  }
  return false
}

export function initDarkMode() {
  document.documentElement.setAttribute('data-bs-theme', isDarkModeEnabled() ? 'dark' : 'light')
}
