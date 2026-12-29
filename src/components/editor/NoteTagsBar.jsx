import { useState, useRef, useEffect } from 'react'
import { Plus, X, Bell, Pin } from 'lucide-react'
import { format } from 'date-fns'
import { getTagStyle, normalizeTag } from '../../lib/noteTags'
import { needsReminderWeekday, needsReminderDatetime, reminderWeekdayLabel } from '../../lib/reminderTypes'
import NoteReminderModal from './NoteReminderModal'
import useNoteStore from '../../store/noteStore'
import { compileSearch, findRanges } from '../../lib/editorSearch'
import useEditorSearchStore from '../../store/editorSearchStore'

function TagPill({ tag, highlighted, active, onRemove, onRename }) {
  const [editing, setEditing] = useState(false)
  const [value, setValue] = useState(tag)
  const inputRef = useRef(null)
  const style = getTagStyle(tag)

  useEffect(() => {
    if (editing) inputRef.current?.focus()
  }, [editing])

  useEffect(() => {
    if (!editing) setValue(tag)
  }, [tag, editing])

  const commitEdit = () => {
    const next = normalizeTag(value)
    setEditing(false)
    if (next && next !== tag) onRename(tag, next)
  }

  if (editing) {
    return (
      <input
        ref={inputRef}
        value={value}
        onChange={e => setValue(e.target.value)}
        onBlur={commitEdit}
        onKeyDown={e => {
          if (e.key === 'Enter') { e.preventDefault(); commitEdit() }
          if (e.key === 'Escape') { e.preventDefault(); setEditing(false); setValue(tag) }
        }}
        className="h-6 px-2 rounded-full text-xs bg-surface2 border border-accent text-text outline-none min-w-[4rem] max-w-[8rem]"
      />
    )
  }

  return (
    <span
      className={`group inline-flex items-center gap-1 rounded-full font-medium px-2.5 py-0.5 text-xs transition-all ${
        active ? 'ring-2 ring-accent ring-offset-1 ring-offset-primary' : ''
      } ${highlighted ? 'brightness-125' : ''}`}
      style={{ color: style.color, backgroundColor: style.bg }}
    >
      <button
        type="button"
        onClick={() => setEditing(true)}
        className="hover:opacity-80 transition-opacity"
        title="Rename tag"
      >
        #{tag}
      </button>
      <button
        type="button"
        onClick={() => onRemove(tag)}
        className="opacity-0 group-hover:opacity-100 hover:text-tag-important transition-all p-0.5 -mr-0.5 rounded-full"
        title="Remove tag"
      >
        <X size={11} />
      </button>
    </span>
  )
}

function ReminderButton({ reminder, onClick }) {
  const enabled = !!reminder?.enabled
  const title = enabled
    ? [
        'Reminder active',
        reminder.type,
        needsReminderDatetime(reminder.type) && reminder.at
          ? format(new Date(reminder.at), 'MMM d, HH:mm')
          : null,
        needsReminderWeekday(reminder.type) ? reminderWeekdayLabel(reminder.dayOfWeek) : null,
        reminder.type !== 'once' ? reminder.time : null,
      ].filter(Boolean).join(' · ')
    : 'Set note reminder'

  return (
    <button
      type="button"
      onClick={onClick}
      title={title}
      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs transition-colors ${
        enabled
          ? 'text-accent bg-accent/15 hover:bg-accent/25'
          : 'text-text-faint hover:text-text hover:bg-surface2'
      }`}
    >
      <Bell size={12} strokeWidth={enabled ? 2 : 1.75} />
      {enabled && <span>Reminder</span>}
    </button>
  )
}

function PinButton({ pinned, onClick }) {
  return (
    <button
      type="button"
      onClick={onClick}
      title={pinned ? 'Unpin note' : 'Pin note'}
      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs transition-colors ${
        pinned
          ? 'text-accent bg-accent/15 hover:bg-accent/25'
          : 'text-text-faint hover:text-text hover:bg-surface2'
      }`}
    >
      <Pin size={12} className={pinned ? 'rotate-45' : ''} strokeWidth={pinned ? 2 : 1.75} />
      {pinned && <span>Pinned</span>}
    </button>
  )
}

// Search box over the tags of all notes, most used first; the last row creates a new one.
function TagPicker({ ownTags, onPick, onClose }) {
  const notes = useNoteStore(s => s.notes)
  const [query, setQuery] = useState('')
  const [active, setActive] = useState(0)
  const inputRef = useRef(null)
  const activeRef = useRef(null)

  const counts = new Map()
  for (const n of notes) {
    if (!n.deletedAt) for (const t of n.tags || []) counts.set(t, (counts.get(t) || 0) + 1)
  }
  const q = normalizeTag(query)
  const rows = [...counts]
    .filter(([t]) => !ownTags.includes(t) && t.includes(q))
    .sort((a, b) => (b[0] === q) - (a[0] === q) || b[1] - a[1] || a[0].localeCompare(b[0]))
    .map(([tag, count]) => ({ tag, count }))
  if (q && !counts.has(q)) rows.push({ tag: q, create: true })

  useEffect(() => { inputRef.current?.focus() }, [])
  useEffect(() => { activeRef.current?.scrollIntoView({ block: 'nearest' }) }, [active])

  const onKeyDown = (e) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); setActive(i => Math.min(i + 1, rows.length - 1)) }
    if (e.key === 'ArrowUp') { e.preventDefault(); setActive(i => Math.max(i - 1, 0)) }
    if (e.key === 'Enter') { e.preventDefault(); if (rows[active]) onPick(rows[active].tag) }
    if (e.key === 'Escape') { e.preventDefault(); onClose() }
  }

  return (
    <div className="relative">
      <input
        ref={inputRef}
        value={query}
        onChange={e => { setQuery(e.target.value); setActive(0) }}
        onBlur={onClose}
        onKeyDown={onKeyDown}
        role="combobox"
        aria-expanded="true"
        aria-controls="tag-options"
        aria-label="Search or create a tag"
        placeholder="tag name"
        className="h-6 px-2 rounded-full text-xs bg-surface2 border border-border text-text
                   placeholder:text-text-faint outline-none focus:border-accent w-40"
      />
      <div
        id="tag-options"
        role="listbox"
        className="absolute left-0 top-full mt-1 z-30 w-56 max-h-56 overflow-y-auto p-1 rounded-xl
                   bg-surface border border-border shadow-modal"
        onMouseDown={e => e.preventDefault()} // keep the input focused, its blur closes the list
      >
        {rows.length === 0 && (
          <p className="px-2 py-1.5 text-xs text-text-faint">
            {ownTags.includes(q) ? 'Already on this note' : 'Type to create a tag'}
          </p>
        )}
        {rows.map(({ tag, count, create }, i) => (
          <button
            key={tag}
            ref={i === active ? activeRef : null}
            type="button"
            role="option"
            aria-selected={i === active}
            onMouseMove={() => setActive(i)}
            onClick={() => onPick(tag)}
            className={`w-full flex items-center gap-2 px-2 py-1.5 rounded-lg text-xs text-left ${i === active ? 'bg-accent/15' : ''}`}
          >
            {create && <Plus size={12} className="flex-none text-text-faint" />}
            <span className="flex-1 truncate text-text">
              {create && 'Create '}<span style={{ color: getTagStyle(tag).color }}>#{tag}</span>
            </span>
            {count && <span className="text-text-faint tabular-nums">{count}</span>}
          </button>
        ))}
      </div>
    </div>
  )
}

export default function NoteTagsBar({
  tags = [],
  searchQuery = '',
  activeTagIdx = null,
  onAdd,
  onRemove,
  onRename,
  reminder,
  onReminderChange,
  pinned = false,
  onPinToggle,
}) {
  const [adding, setAdding] = useState(false)
  const [reminderOpen, setReminderOpen] = useState(false)

  const searchOptions = useEditorSearchStore()
  const searchRe = compileSearch(searchQuery, searchOptions)

  const showReminder = !!onReminderChange
  const showPin = !!onPinToggle
  const showActions = showReminder || showPin

  return (
    <>
      <div className="flex flex-wrap items-center gap-1.5 pb-3 mb-1 border-b border-border/40">
        {tags.map((tag, idx) => (
          <TagPill
            key={tag}
            tag={tag}
            highlighted={!!searchRe && findRanges(tag, searchRe).length > 0}
            active={activeTagIdx === idx}
            onRemove={onRemove}
            onRename={onRename}
          />
        ))}

        {adding ? (
          <TagPicker
            ownTags={tags}
            onPick={tag => { onAdd(tag); setAdding(false) }}
            onClose={() => setAdding(false)}
          />
        ) : tags.length > 0 ? (
          <button
            type="button"
            onClick={() => setAdding(true)}
            className="inline-flex items-center gap-0.5 p-1 rounded-full text-text-faint
                       hover:text-accent hover:bg-accent/10 transition-colors"
            title="Add tag"
          >
            <Plus size={13} />
          </button>
        ) : (
          <button
            type="button"
            onClick={() => setAdding(true)}
            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs text-text-faint
                       hover:text-text hover:bg-surface2 transition-colors"
          >
            <Plus size={12} />
            Add tag
          </button>
        )}

        {showActions && (
          <div className="ml-auto flex items-center gap-1">
            {showPin && <PinButton pinned={pinned} onClick={onPinToggle} />}
            {showReminder && (
              <ReminderButton reminder={reminder} onClick={() => setReminderOpen(true)} />
            )}
          </div>
        )}
      </div>

      {showReminder && (
        <NoteReminderModal
          open={reminderOpen}
          onClose={() => setReminderOpen(false)}
          reminder={reminder}
          onChange={onReminderChange}
        />
      )}
    </>
  )
}
