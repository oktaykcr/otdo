import { create } from 'zustand'

// Find widget options (VS Code style toggles), shared by every place that highlights matches.
const useEditorSearchStore = create(set => ({
  regex: false,
  caseSensitive: false,
  wholeWord: false,
  toggle: key => set(s => ({ [key]: !s[key] })),
}))

export default useEditorSearchStore
