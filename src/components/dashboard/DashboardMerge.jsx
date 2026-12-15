import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Merge } from 'lucide-react'
import useNoteStore, { MERGED_TODOS_NOTE_NAMES } from '../../store/noteStore'
import { isCanvasNote } from '../../lib/noteCanvas'
import { isNoteTrashed } from '../../lib/noteTrash'

const SCOPES = [
  { value: 'day', label: 'Day notes', hint: 'Todos of every calendar day note' },
  { value: 'all', label: 'All notes', hint: 'Todos of every note' },
  { value: 'selected', label: 'Selected notes', hint: 'Todos of the notes you tick below' },
]

export default function DashboardMerge() {
  const navigate = useNavigate()
  const notes = useNoteStore(s => s.notes)
  const mergeTodos = useNoteStore(s => s.mergeTodos)
  const [scope, setScope] = useState('day')
  const [picked, setPicked] = useState(() => new Set())
  const [query, setQuery] = useState('')
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')

  const mergedNames = new Set(Object.values(MERGED_TODOS_NOTE_NAMES))
  const q = query.trim().toLowerCase()
  const candidates = notes
    .filter(n => !isNoteTrashed(n) && !isCanvasNote(n) && !mergedNames.has(n.name))
    .filter(n => !q || n.name.toLowerCase().includes(q))
    .sort((a, b) => (b.calendarDate || '').localeCompare(a.calendarDate || '') || a.name.localeCompare(b.name))

  const toggle = (id) => setPicked(prev => {
    const next = new Set(prev)
    next.has(id) ? next.delete(id) : next.add(id)
    return next
  })

  const onMerge = async () => {
    setBusy(true)
    setMessage('')
    try {
      const { count } = await mergeTodos({ scope, noteIds: [...picked] })
      navigate('/')
      setMessage(`Merged ${count} todos`)
    } catch (err) {
      console.error('[OTDO] Merge failed:', err)
      setMessage(`Failed: ${err.message}`)
    } finally {
      setBusy(false)
    }
  }

  const disabled = busy || (scope === 'selected' && picked.size === 0)

  return (
    <div className="rounded-xl border border-border bg-surface2/40 p-3.5 space-y-3">
      <p className="text-label text-text-faint">
        Collects todos into one note (“{MERGED_TODOS_NOTE_NAMES[scope]}”). Todos stay linked to their original notes,
        so status changes apply everywhere. Merging again refreshes that note; export it from the editor.
      </p>
      <div className="flex flex-wrap items-center gap-2">
        <div className="flex items-center gap-1 p-0.5 rounded-lg bg-surface2 border border-border">
          {SCOPES.map(s => (
            <button
              key={s.value}
              type="button"
              title={s.hint}
              onClick={() => setScope(s.value)}
              className={`px-3 py-1 rounded-md text-label transition-colors ${
                scope === s.value ? 'bg-accent text-white' : 'text-text-muted hover:text-text'
              }`}
            >
              {s.label}
            </button>
          ))}
        </div>
        <button type="button" onClick={onMerge} disabled={disabled} className="btn-secondary flex items-center gap-1.5 ml-auto disabled:opacity-50">
          <Merge size={14} /> {busy ? 'Merging…' : scope === 'selected' ? `Merge ${picked.size} notes` : 'Merge into one note'}
        </button>
      </div>
      {scope === 'selected' && (
        <div className="space-y-2">
          <input value={query} onChange={e => setQuery(e.target.value)} placeholder="Filter notes..." className="input" />
          <div className="max-h-56 overflow-y-auto rounded-lg border border-border divide-y divide-border/50">
            {candidates.length === 0 && <p className="text-body-sm text-text-faint p-3 text-center">No notes</p>}
            {candidates.map(n => (
              <label key={n.id} className="flex items-center gap-2 px-3 py-1.5 text-body-sm text-text cursor-pointer hover:bg-surface2">
                <input type="checkbox" checked={picked.has(n.id)} onChange={() => toggle(n.id)} className="accent-accent" />
                <span className="truncate">{n.name}</span>
              </label>
            ))}
          </div>
        </div>
      )}
      {message && <p className="text-label text-text-muted">{message}</p>}
    </div>
  )
}
