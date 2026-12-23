import { useCallback, useState } from 'react'
import { Bug } from 'lucide-react'
import Modal from './Modal'

// Bottom-right bug button: shows the main-process log (errors and quick-add requests).
export default function DebugLog() {
  const [open, setOpen] = useState(false)
  const [log, setLog] = useState('')
  const close = useCallback(() => setOpen(false), [])
  const api = window.api?.log
  if (!api?.read) return null

  const load = () => api.read().then(setLog)
  const button = 'px-3 py-1.5 rounded-lg border border-border text-label text-text-muted hover:bg-surface2 hover:text-text'

  return (
    <>
      <button
        type="button"
        title="Debug log"
        aria-label="Debug log"
        onClick={() => { setOpen(true); load() }}
        className="fixed bottom-2 right-3 z-40 p-1 text-text-faint hover:text-text"
      >
        <Bug size={14} />
      </button>
      <Modal open={open} onClose={close} title="Debug log" size="xl">
        <pre
          ref={el => { if (el) el.scrollTop = el.scrollHeight }}
          className="h-[50vh] overflow-auto rounded-lg bg-primary border border-border p-3 text-[11px] leading-relaxed text-text-muted whitespace-pre-wrap break-all select-text"
        >
          {log || 'Log is empty.'}
        </pre>
        <div className="flex justify-end gap-2 pt-3">
          <button type="button" className={button} onClick={load}>Refresh</button>
          <button type="button" className={button} onClick={() => navigator.clipboard.writeText(log)}>Copy</button>
          <button type="button" className={button} onClick={() => api.reveal()}>Show file</button>
          <button type="button" className={button} onClick={() => api.clear().then(load)}>Clear</button>
        </div>
      </Modal>
    </>
  )
}
