import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { format, isPast } from 'date-fns'
import { ArrowLeft, ListTodo, FileText, Calendar } from 'lucide-react'
import useTodoStore from '../../store/todoStore'
import useNoteStore from '../../store/noteStore'
import useSettingsStore from '../../store/settingsStore'
import { SidebarOpenButton } from '../layout/SidebarToggle'
import { isMac } from '../../lib/platform'
import { MAC_TITLEBAR_HEIGHT, APP_HEADER_HEIGHT } from '../../lib/editorLayout'
import { TODO_FILTERS } from '../../lib/dashboardStats'
import { STATUS_OPTIONS, TODO_PRIORITY } from '../../lib/todoStatus'

const PRIORITY_ORDER = { high: 0, medium: 1, low: 2 }

// Temporary view: the list is frozen on open so a todo doesn't vanish the moment its status changes.
export default function TodoListPage() {
  const { filter } = useParams()
  const navigate = useNavigate()
  const config = TODO_FILTERS[filter] || TODO_FILTERS.open
  const todos = useTodoStore(s => s.todos)
  const updateTodo = useTodoStore(s => s.updateTodo)
  const getTodoNoteIndex = useNoteStore(s => s.getTodoNoteIndex)
  const openNote = useNoteStore(s => s.openNote)
  const sidebarOpen = useSettingsStore(s => s.sidebarOpen)

  const [ids, setIds] = useState(null)
  const [noteIndex, setNoteIndex] = useState(new Map())

  // Freeze once todos have loaded (the page may be opened before the store is ready).
  useEffect(() => {
    if (ids || !todos.length) return
    setIds(todos
      .filter(config.test)
      .sort((a, b) => {
        const p = (PRIORITY_ORDER[a.priority] ?? 1) - (PRIORITY_ORDER[b.priority] ?? 1)
        if (p) return p
        if (!a.dueDate || !b.dueDate) return a.dueDate ? -1 : b.dueDate ? 1 : 0
        return new Date(a.dueDate) - new Date(b.dueDate)
      })
      .map(t => t.id))
  }, [ids, todos, config])
  const notes = useNoteStore(s => s.notes)
  useEffect(() => { getTodoNoteIndex().then(setNoteIndex) }, [getTodoNoteIndex, notes])

  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape') navigate('/dashboard') }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [navigate])

  const byId = new Map(todos.map(t => [t.id, t]))
  const rows = (ids || []).map(id => byId.get(id)).filter(Boolean)

  const goToNote = async (noteId) => {
    await openNote(noteId)
    navigate('/')
  }

  return (
    <div className="h-full flex flex-col bg-primary">
      {isMac && <div className="flex-none titlebar" style={{ height: MAC_TITLEBAR_HEIGHT }} />}

      <div
        className="flex-none flex items-center gap-3 px-4 border-b border-border bg-surface/50"
        style={{ height: APP_HEADER_HEIGHT }}
      >
        {!sidebarOpen && <SidebarOpenButton className={isMac ? 'ml-12' : ''} />}
        <button
          type="button"
          onClick={() => navigate('/dashboard')}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-body-sm
                     text-text-muted hover:bg-surface2 hover:text-text transition-colors"
        >
          <ArrowLeft size={16} />
          Dashboard
        </button>
        <div className="flex items-center gap-2 min-w-0">
          <ListTodo size={18} className="text-accent flex-none" />
          <h1 className="text-body-md font-semibold text-text truncate">{config.label}</h1>
          <span className="text-label text-text-faint tabular-nums">{rows.length}</span>
        </div>
      </div>

      <div className="flex-1 min-h-0 overflow-y-auto">
        <div className="max-w-4xl mx-auto px-6 py-6 space-y-2">
          {rows.length === 0 && (
            <p className="text-body-sm text-text-muted text-center py-12">No todos here.</p>
          )}
          {rows.map(todo => {
            const note = noteIndex.get(todo.id)
            const pcfg = TODO_PRIORITY[todo.priority] || TODO_PRIORITY.medium
            const overdue = todo.dueDate && isPast(new Date(todo.dueDate))
              && todo.status !== 'done' && todo.status !== 'cancelled'
            return (
              <div key={todo.id} className="rounded-xl border border-border bg-surface2/40 px-4 py-3 space-y-2">
                <div className="flex items-center gap-2 min-w-0">
                  <span
                    className="text-label px-1.5 py-0.5 rounded-md font-medium capitalize flex-none"
                    style={{ backgroundColor: pcfg.bg, color: pcfg.color }}
                  >
                    {todo.priority || 'medium'}
                  </span>
                  <p className={`flex-1 min-w-0 truncate text-body-md ${
                    STATUS_OPTIONS.find(s => s.v === todo.status)?.title || 'text-text'
                  }`}>
                    {todo.title || 'Untitled'}
                  </p>
                  {todo.dueDate && (
                    <span className={`flex items-center gap-1 text-label px-1.5 py-0.5 rounded-md font-mono flex-none ${
                      overdue ? 'text-tag-important bg-tag-important/10' : 'text-text-faint bg-surface2'
                    }`}>
                      <Calendar size={10} />
                      {format(new Date(todo.dueDate), 'MMM d, HH:mm')}
                    </span>
                  )}
                </div>
                <div className="flex items-center justify-between gap-3 flex-wrap">
                  <div className="flex gap-1 flex-wrap">
                    {STATUS_OPTIONS.map(s => (
                      <button
                        key={s.v}
                        type="button"
                        onClick={() => updateTodo(todo.id, { status: s.v })}
                        className={`px-2 py-0.5 rounded-md text-[11px] border transition-all ${
                          todo.status === s.v ? s.badgeActive : `${s.badge} hover:opacity-90`
                        }`}
                      >
                        {s.label}
                      </button>
                    ))}
                  </div>
                  {note ? (
                    <button
                      type="button"
                      onClick={() => goToNote(note.id)}
                      className="flex items-center gap-1 text-label text-text-muted hover:text-accent truncate max-w-[50%]"
                      title="Open note"
                    >
                      <FileText size={12} className="flex-none" />
                      <span className="truncate">{note.name}</span>
                    </button>
                  ) : (
                    <span className="text-label text-text-faint">Not in a note</span>
                  )}
                </div>
              </div>
            )
          })}
        </div>
      </div>
    </div>
  )
}
