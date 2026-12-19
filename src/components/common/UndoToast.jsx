import { useEffect } from 'react'
import { Undo2, X } from 'lucide-react'
import useUndoToastStore from '../../store/undoToastStore'

const DURATION_MS = 6000

export default function UndoToast() {
  const toast = useUndoToastStore(s => s.toast)
  const clear = useUndoToastStore(s => s.clear)

  useEffect(() => {
    if (!toast) return
    const t = setTimeout(clear, DURATION_MS)
    return () => clearTimeout(t)
  }, [toast, clear])

  if (!toast) return null
  const undo = async () => {
    clear()
    await toast.undo()
  }
  return (
    <div className="fixed bottom-14 left-1/2 -translate-x-1/2 z-[60] animate-toast-in" role="status" aria-live="polite">
      <div className="flex items-center gap-3 pl-4 pr-2 py-2 rounded-xl bg-surface2 border border-border shadow-modal">
        <span className="text-body-sm text-text">{toast.message}</span>
        <button
          type="button"
          onClick={undo}
          className="flex items-center gap-1 px-2.5 py-1 rounded-lg text-body-sm font-medium text-accent hover:bg-accent/10"
        >
          <Undo2 size={14} />
          Undo
        </button>
        <button type="button" onClick={clear} aria-label="Dismiss" className="p-1 rounded-md text-text-faint hover:text-text">
          <X size={14} />
        </button>
      </div>
    </div>
  )
}
