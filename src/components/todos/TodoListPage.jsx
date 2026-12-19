import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { format, isPast } from 'date-fns'
import { ArrowLeft, ListTodo, FileText, Calendar, Check } from 'lucide-react'
import useTodoStore from '../../store/todoStore'
import useNoteStore from '../../store/noteStore'
import useSettingsStore from '../../store/settingsStore'
import { SidebarOpenButton } from '../layout/SidebarToggle'
import { isMac } from '../../lib/platform'
import { APP_HEADER_HEIGHT } from '../../lib/editorLayout'
import { TODO_FILTERS, upcomingDayLabel } from '../../lib/dashboardStats'
import { STATUS_OPTIONS, TODO_PRIORITY, TODO_STATUS } from '../../lib/todoStatus'
import BadgeMenu from '../common/BadgeMenu'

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
        if (config.groupByDay) return new Date(a.dueDate) - new Date(b.dueDate)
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
    if (ids?.length) document.querySelector('[data-todo-row]')?.focus()
  }, [ids])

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

  const toggleDone = todo => updateTodo(todo.id, { status: todo.status === 'done' ? 'pending' : 'done' })

  // ↑/↓ move between rows, Space toggles done, Enter opens the note.
  const onRowKey = (e, todo, note) => {
    if (e.target !== e.currentTarget) return
    const rowEls = [...document.querySelectorAll('[data-todo-row]')]
    const i = rowEls.indexOf(e.currentTarget)
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault()
      rowEls[Math.min(rowEls.length - 1, Math.max(0, i + (e.key === 'ArrowDown' ? 1 : -1)))]?.focus()
    } else if (e.key === ' ') {
      e.preventDefault()
      toggleDone(todo)
    } else if (e.key === 'Enter' && note) {
      e.preventDefault()
      goToNote(note.id)
    }
  }

  return (
    <div className="h-full flex flex-col bg-primary">

      <div
        className="flex-none flex items-center gap-3 px-4 border-b border-border bg-surface/50 drag-region"
        style={{ height: APP_HEADER_HEIGHT }}
      >
        {!sidebarOpen && <SidebarOpenButton className={isMac ? 'ml-16' : ''} />}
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
        <span className="ml-auto text-label text-text-faint hidden md:block">↑↓ move · Space done · Enter open note</span>
      </div>

      <div className="flex-1 min-h-0 overflow-y-auto">
        <div className="max-w-4xl mx-auto px-6 py-6 space-y-1.5">
          {rows.length === 0 && (
            <p className="text-body-sm text-text-muted text-center py-12">
              {config.groupByDay ? 'Nothing due in the next 7 days.' : 'No todos here.'}
            </p>
          )}
          {rows.map((todo, i) => {
            const day = config.groupByDay ? upcomingDayLabel(todo.dueDate) : null
            const header = day && (i === 0 || upcomingDayLabel(rows[i - 1].dueDate) !== day)
            const note = noteIndex.get(todo.id)
            const pcfg = TODO_PRIORITY[todo.priority] || TODO_PRIORITY.medium
            const scfg = STATUS_OPTIONS.find(o => o.v === todo.status) || STATUS_OPTIONS[0]
            const overdue = todo.dueDate && isPast(new Date(todo.dueDate))
              && todo.status !== 'done' && todo.status !== 'cancelled'
            return (
              <div key={todo.id}>
              {header && (
                <h2 className={`text-label font-semibold uppercase tracking-wide pt-4 pb-1 ${
                  day === 'Overdue' ? 'text-tag-important' : 'text-text-muted'
                }`}>{day}</h2>
              )}
              <div
                data-todo-row
                tabIndex={0}
                onKeyDown={e => onRowKey(e, todo, note)}
                className="group flex items-center gap-3 rounded-xl border border-border bg-surface2/40 px-3 py-2
                           focus:outline-none focus:border-accent/60 focus:bg-surface2/70"
              >
                <button
                  type="button"
                  tabIndex={-1}
                  onClick={() => toggleDone(todo)}
                  title={todo.status === 'done' ? 'Mark pending' : 'Mark done (Space)'}
                  aria-label={todo.status === 'done' ? 'Mark pending' : 'Mark done'}
                  className="w-[18px] h-[18px] flex-none rounded-md border border-border flex items-center justify-center hover:border-accent"
                  style={todo.status === 'done' ? { backgroundColor: TODO_STATUS.done.accent, borderColor: 'transparent' } : undefined}
                >
                  {todo.status === 'done' && <Check size={12} className="text-white" />}
                </button>
                <BadgeMenu
                  title="Change priority"
                  className="font-medium capitalize"
                  style={{ backgroundColor: pcfg.bg, color: pcfg.color }}
                  label={todo.priority || 'medium'}
                  value={todo.priority || 'medium'}
                  options={Object.entries(TODO_PRIORITY).map(([v, p]) => ({ v, label: v, color: p.color }))}
                  onPick={v => updateTodo(todo.id, { priority: v })}
                />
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
                    {format(new Date(todo.dueDate), config.groupByDay ? 'HH:mm' : 'MMM d, HH:mm')}
                  </span>
                )}
                <BadgeMenu
                  title="Change status"
                  className={`border ${scfg.badge}`}
                  label={scfg.label}
                  value={todo.status}
                  options={STATUS_OPTIONS.map(o => ({ v: o.v, label: o.label, color: o.accent }))}
                  onPick={v => updateTodo(todo.id, { status: v })}
                />
                {note ? (
                  <button
                    type="button"
                    tabIndex={-1}
                    onClick={() => goToNote(note.id)}
                    className="flex items-center gap-1 text-label text-text-faint hover:text-accent flex-none max-w-[11rem]"
                    title={`Open ${note.name} (Enter)`}
                  >
                    <FileText size={12} className="flex-none" />
                    <span className="truncate">{note.name}</span>
                  </button>
                ) : (
                  <span className="text-label text-text-faint flex-none">No note</span>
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
