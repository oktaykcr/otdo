import { useEffect, useState } from 'react'
import { History, X } from 'lucide-react'
import useNoteStore from '../../store/noteStore'
import useTodoStore from '../../store/todoStore'
import { toCalendarDateKey } from '../../lib/calendarNotes'

const DISMISS_KEY = 'otdo-carryover-dismissed'

// On today's day note: offers to move open todos left in earlier day notes into it.
export default function CarryOverBanner({ note }) {
  const todayKey = toCalendarDateKey(new Date())
  const isToday = note?.calendarDate === todayKey
  const noteRev = useNoteStore(s => (note && s.noteRevs[note.id]) || 0)
  const openCount = useTodoStore(s => s.todos.filter(t => t.status === 'pending' || t.status === 'in-progress').length)
  const [items, setItems] = useState([])
  const [busy, setBusy] = useState(false)
  const [dismissed, setDismissed] = useState(() => localStorage.getItem(DISMISS_KEY) === todayKey)

  useEffect(() => {
    if (!isToday || dismissed) return
    let alive = true
    useNoteStore.getState().findCarryOverTodos().then(found => { if (alive) setItems(found) })
    return () => { alive = false }
  }, [isToday, dismissed, noteRev, openCount])

  if (!isToday || dismissed || !items.length) return null

  const carry = async () => {
    setBusy(true)
    try {
      await useNoteStore.getState().carryOverTodos(note.id, items)
      setItems([])
    } finally {
      setBusy(false)
    }
  }

  const dismiss = () => {
    localStorage.setItem(DISMISS_KEY, todayKey)
    setDismissed(true)
  }

  const days = new Set(items.map(i => i.note.id)).size
  return (
    <div className="flex items-center gap-3 mb-4 px-3 py-2 rounded-xl border border-accent/30 bg-accent/[0.07]">
      <History size={16} className="text-accent flex-none" />
      <div className="flex-1 min-w-0 text-body-sm text-text">
        <span className="font-medium">{items.length} unfinished todo{items.length === 1 ? '' : 's'}</span>
        <span className="text-text-muted"> from {days} earlier day note{days === 1 ? '' : 's'}</span>
        <div className="text-label text-text-faint truncate" title={items.map(i => i.todo.title).join('\n')}>
          {items.slice(0, 3).map(i => i.todo.title).join(' · ')}{items.length > 3 ? ' …' : ''}
        </div>
      </div>
      <button
        type="button"
        onClick={carry}
        disabled={busy}
        className="flex-none px-3 py-1 rounded-lg bg-accent text-white text-label font-medium hover:bg-accent/90 disabled:opacity-50"
      >
        {busy ? 'Moving…' : 'Move to today'}
      </button>
      <button type="button" onClick={dismiss} title="Not today" className="p-1 rounded-md text-text-faint hover:text-text hover:bg-surface2">
        <X size={14} />
      </button>
    </div>
  )
}
