import { useState } from 'react'
import Modal from '../common/Modal'
import useNoteStore from '../../store/noteStore'
import { isCanvasNote } from '../../lib/noteCanvas'
import { getNoteIcon } from '../../lib/noteIcons'

export default function NotePickerModal({ open, onClose, onPick, title = 'Choose a note', excludeId }) {
  const notes = useNoteStore(s => s.notes)
  const [query, setQuery] = useState('')
  const q = query.trim().toLowerCase()
  const items = notes
    .filter(n => !n.deletedAt && !isCanvasNote(n) && n.id !== excludeId)
    .filter(n => !q || n.name.toLowerCase().includes(q))
    .sort((a, b) => (b.calendarDate || '').localeCompare(a.calendarDate || '') || a.name.localeCompare(b.name))

  return (
    <Modal open={open} onClose={onClose} title={title} size="sm">
      <input
        autoFocus
        value={query}
        onChange={e => setQuery(e.target.value)}
        onKeyDown={e => { if (e.key === 'Enter' && items[0]) onPick(items[0]) }}
        placeholder="Search notes..."
        className="input w-full mb-3"
      />
      <div className="max-h-72 overflow-y-auto space-y-0.5">
        {items.length === 0 && <p className="text-body-sm text-text-muted py-4 text-center">No notes</p>}
        {items.map(note => {
          const Icon = getNoteIcon(note.icon)
          return (
            <button
              key={note.id}
              type="button"
              onClick={() => onPick(note)}
              className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-left text-body-sm
                         text-text hover:bg-surface2 transition-colors"
            >
              <Icon size={14} className="text-text-muted flex-none" />
              <span className="truncate">{note.name}</span>
            </button>
          )
        })}
      </div>
    </Modal>
  )
}
