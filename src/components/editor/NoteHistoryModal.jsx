import { useEffect, useState } from 'react'
import { format, formatDistanceToNow } from 'date-fns'
import { History, RotateCcw } from 'lucide-react'
import Modal from '../common/Modal'
import useNoteStore from '../../store/noteStore'
import { listNoteVersions, readNoteVersion, snapshotNoteVersion } from '../../lib/noteHistory'

// Lists saved versions of a note; restoring keeps the current text as a new version first.
export default function NoteHistoryModal({ open, onClose, noteId }) {
  const note = useNoteStore(s => s.notes.find(n => n.id === noteId))
  const [versions, setVersions] = useState(null)
  const [selected, setSelected] = useState(null)
  const [preview, setPreview] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (!open || !noteId) return
    let alive = true
    setVersions(null); setSelected(null); setPreview('')
    // Save pending edits first so the newest version and the file are current.
    useNoteStore.getState().flushAllOpenDrafts()
      .then(() => listNoteVersions(noteId))
      .then(list => { if (alive) { setVersions(list); setSelected(list[0] || null) } })
    return () => { alive = false }
  }, [open, noteId])

  useEffect(() => {
    if (!selected) return
    let alive = true
    readNoteVersion(selected.path).then(text => { if (alive) setPreview(text ?? '') })
    return () => { alive = false }
  }, [selected])

  const restore = async () => {
    if (!selected || !note?.path) return
    setBusy(true)
    try {
      const content = await readNoteVersion(selected.path)
      if (content == null) return
      await useNoteStore.getState().flushAllOpenDrafts()
      await snapshotNoteVersion(noteId, useNoteStore.getState().notes.find(n => n.id === noteId)?.path, content, { force: true })
      const res = await useNoteStore.getState().writeNoteContent(noteId, content)
      if (res.ok) onClose()
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal open={open} onClose={onClose} title={`History · ${note?.name || 'Note'}`} size="xl">
      {!note?.path ? (
        <p className="text-body-sm text-text-muted">Version history needs a notes folder (Settings → Storage).</p>
      ) : versions === null ? (
        <p className="text-body-sm text-text-muted">Loading…</p>
      ) : versions.length === 0 ? (
        <div className="text-center py-8 space-y-1">
          <History size={22} className="mx-auto text-text-faint" />
          <p className="text-body-sm text-text">No earlier versions yet.</p>
          <p className="text-label text-text-faint">OTDO keeps the previous text when you save, at most once every 10 minutes (up to 50 versions).</p>
        </div>
      ) : (
        <div className="flex gap-4 h-[60vh]">
          <ul className="w-56 flex-none overflow-y-auto space-y-0.5" aria-label="Versions">
            {versions.map(v => (
              <li key={v.path}>
                <button
                  type="button"
                  onClick={() => setSelected(v)}
                  className={`w-full text-left px-3 py-2 rounded-lg transition-colors ${
                    selected?.path === v.path ? 'bg-accent/20 text-accent' : 'text-text hover:bg-surface2'
                  }`}
                >
                  <div className="text-body-sm font-medium">{format(v.at, 'MMM d, HH:mm')}</div>
                  <div className="text-label text-text-faint">{formatDistanceToNow(v.at, { addSuffix: true })}</div>
                </button>
              </li>
            ))}
          </ul>
          <div className="flex-1 min-w-0 flex flex-col gap-3">
            <pre className="flex-1 min-h-0 overflow-auto rounded-lg bg-primary border border-border p-4
                            text-body-sm text-text-muted whitespace-pre-wrap break-words font-mono">{preview}</pre>
            <div className="flex items-center justify-between gap-3">
              <p className="text-label text-text-faint">The current text is kept as a version before restoring.</p>
              <button
                type="button"
                onClick={restore}
                disabled={busy || !selected}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-accent text-white text-body-sm font-medium
                           hover:bg-accent/90 disabled:opacity-50"
              >
                <RotateCcw size={14} />
                {busy ? 'Restoring…' : 'Restore this version'}
              </button>
            </div>
          </div>
        </div>
      )}
    </Modal>
  )
}
