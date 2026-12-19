import { useEffect, useMemo, useState } from 'react'
import { Link2 } from 'lucide-react'
import useNoteStore from '../../store/noteStore'
import { findBacklinks } from '../../lib/noteMentions'
import { activeNotes } from '../../lib/noteTrash'
import { isCanvasNote } from '../../lib/noteCanvas'

// "Linked from" list under a note: other notes that @mention it.
export default function NoteBacklinks({ noteId, onOpenNote }) {
  const notes = useNoteStore(s => s.notes)
  const [links, setLinks] = useState([])

  const sources = useMemo(
    () => activeNotes(notes).filter(n => n.id !== noteId && !isCanvasNote(n)),
    [notes, noteId],
  )
  // Re-scan only when another note changed; saving this note can't add a backlink to itself.
  const sourcesKey = sources.map(n => `${n.id}:${n.updatedAt || ''}`).join('|')

  useEffect(() => {
    if (!noteId) return
    let alive = true
    const read = useNoteStore.getState().readNoteContent
    Promise.all(sources.map(async n => [n.id, await read(n.id)]))
      .then(pairs => { if (alive) setLinks(findBacklinks(sources, new Map(pairs), noteId)) })
    return () => { alive = false }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [noteId, sourcesKey])

  if (!links.length) return null
  return (
    <section aria-label="Backlinks" className="mt-2 mb-10 pt-4 border-t border-border">
      <h3 className="flex items-center gap-1.5 text-label font-semibold uppercase tracking-wide text-text-faint mb-2">
        <Link2 size={13} />
        Linked from {links.length} note{links.length === 1 ? '' : 's'}
      </h3>
      <div className="space-y-1">
        {links.map(({ note, snippet }) => (
          <button
            key={note.id}
            type="button"
            onClick={() => onOpenNote(note.id)}
            className="w-full text-left px-3 py-2 rounded-lg hover:bg-surface2 transition-colors"
          >
            <div className="text-body-sm text-text font-medium truncate">{note.name}</div>
            {snippet && <div className="text-label text-text-faint truncate">{snippet}</div>}
          </button>
        ))}
      </div>
    </section>
  )
}
