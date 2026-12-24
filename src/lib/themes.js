// Palettes live in src/index.css ([data-theme="…"]). 'dark' is the original look and what existing settings hold.
export const THEMES = [
  { id: 'dark', label: 'Midnight' },
  { id: 'graphite', label: 'Graphite' },
  { id: 'ocean', label: 'Ocean' },
  { id: 'forest', label: 'Forest' },
  { id: 'plum', label: 'Plum' },
  { id: 'ember', label: 'Ember' },
]

const STORAGE_KEY = 'otdo-theme'

export function applyTheme(theme) {
  document.documentElement.dataset.theme = THEMES.some(t => t.id === theme) ? theme : 'dark'
}

/** Applies the theme here and, through the storage event, in the quick-add windows. */
export function saveTheme(theme) {
  applyTheme(theme)
  localStorage.setItem(STORAGE_KEY, theme)
}

/** Every window, before the first render: settings load later (main window) or never (quick-add windows). */
export function initTheme() {
  applyTheme(localStorage.getItem(STORAGE_KEY))
  window.addEventListener('storage', e => { if (e.key === STORAGE_KEY) applyTheme(e.newValue) })
}
