import { useState } from 'react'
import useSettingsStore from '../../store/settingsStore'
import { isMac } from '../../lib/platform'

const MODIFIER_KEYS = new Set(['Meta', 'Control', 'Alt', 'Shift'])

// KeyboardEvent -> Electron accelerator; null until a non-modifier key is pressed with a modifier.
export function toAccelerator(e) {
  if (MODIFIER_KEYS.has(e.key)) return null
  const mods = []
  if (isMac ? e.metaKey : e.ctrlKey) mods.push('CommandOrControl')
  if (isMac && e.ctrlKey) mods.push('Control')
  if (e.altKey) mods.push('Alt')
  if (e.shiftKey) mods.push('Shift')
  if (!mods.length) return null
  const code = e.code || ''
  let key = null
  if (/^Key[A-Z]$/.test(code)) key = code.slice(3)
  else if (/^Digit\d$/.test(code)) key = code.slice(5)
  else if (/^F\d{1,2}$/.test(code)) key = code
  else if (code === 'Space') key = 'Space'
  if (!key) return null
  return [...mods, key].join('+')
}

export function formatAccelerator(acc) {
  if (!acc) return 'Off'
  return acc
    .replace('CommandOrControl', isMac ? '⌘' : 'Ctrl')
    .replace('Control', isMac ? '⌃' : 'Ctrl')
    .replace('Alt', isMac ? '⌥' : 'Alt')
    .replace('Shift', isMac ? '⇧' : 'Shift')
    .replaceAll('+', isMac ? '' : '+')
}

export default function QuickAddSettings({ Toggle }) {
  const bubble = useSettingsStore(s => s.quickBubbleEnabled)
  const shortcut = useSettingsStore(s => s.quickAddShortcut)
  const update = useSettingsStore(s => s.update)
  const [recording, setRecording] = useState(false)
  const [error, setError] = useState('')

  const save = async (acc) => {
    setRecording(false)
    const result = await window.api.quickAdd.configure({ bubble, shortcut: acc })
    if (!result?.ok) {
      setError(result?.error || 'Could not register shortcut')
      await window.api.quickAdd.configure({ bubble, shortcut })
      return
    }
    setError('')
    update({ quickAddShortcut: acc }, true)
  }

  const onKeyDown = (e) => {
    e.preventDefault()
    if (e.key === 'Escape') return setRecording(false)
    if (e.key === 'Backspace' || e.key === 'Delete') return save('')
    const acc = toAccelerator(e)
    if (acc) save(acc)
  }

  return (
    <>
      <Toggle
        label="Floating quick-add icon"
        description="Keeps the OTDO icon above all windows and spaces. Click it to add a todo or note to today's note. Drag to move."
        checked={bubble}
        onChange={v => update({ quickBubbleEnabled: v }, true)}
      />
      <div className="flex items-center justify-between gap-4">
        <div>
          <div className="text-body-md text-text">Quick-add shortcut</div>
          <div className="text-body-sm text-text-muted">
            Global: opens the quick-add window from any app. Click and press keys; Backspace turns it off.
          </div>
          {error && <div className="text-body-sm text-tag-important mt-1">{error}</div>}
        </div>
        <button
          type="button"
          onClick={() => setRecording(true)}
          onKeyDown={recording ? onKeyDown : undefined}
          onBlur={() => setRecording(false)}
          className={`min-w-[140px] px-3 py-1.5 rounded-lg border text-body-sm font-mono transition-colors ${
            recording ? 'border-accent text-accent bg-accent/10' : 'border-border text-text bg-surface2 hover:border-accent/50'
          }`}
        >
          {recording ? 'Press keys…' : formatAccelerator(shortcut)}
        </button>
      </div>
    </>
  )
}
