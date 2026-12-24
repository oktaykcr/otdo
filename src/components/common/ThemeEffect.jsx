import { useEffect } from 'react'
import useSettingsStore from '../../store/settingsStore'
import { saveTheme } from '../../lib/themes'

export default function ThemeEffect() {
  const theme = useSettingsStore(s => s.theme)
  const loaded = useSettingsStore(s => s.loaded)

  useEffect(() => {
    if (loaded) saveTheme(theme)
  }, [theme, loaded])

  return null
}
