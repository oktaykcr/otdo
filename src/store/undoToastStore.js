import { create } from 'zustand'

// One "Undo" toast at a time; a newer action replaces the older offer.
const useUndoToastStore = create((set) => ({
  toast: null,
  show: (message, undo) => set({ toast: { id: Date.now(), message, undo } }),
  clear: () => set({ toast: null }),
}))

export default useUndoToastStore
