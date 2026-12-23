import { useEffect, useRef, useState } from 'react'
import { format } from 'date-fns'
import { CheckSquare, StickyNote, X, AppWindow, ListTodo, Search, Link } from 'lucide-react'
import AppLogo from '../common/AppLogo'
import { TODO_PRIORITY, TODO_STATUS } from '../../lib/todoStatus'
import { parseTodoText } from '../../lib/todoNaturalDate'
import { filterLinks } from '../../lib/noteLinks'

const api = window.api?.quickAdd
const mod = window.api?.platform === 'darwin' ? '⌘' : 'Ctrl+'
const KINDS = [['todo', 'Todo', CheckSquare], ['note', 'Note', StickyNote], ['today', 'Today', ListTodo], ['links', 'Links', Link]]

// Rendered in the always-on-top windows: #/quick/bubble (draggable icon) and #/quick/panel (quick-add form).
export default function QuickAddWindow() {
  const mode = window.location.hash.startsWith('#/quick/panel') ? 'panel' : 'bubble'
  const [shownAt, setShownAt] = useState(0)
  const [kind, setKind] = useState('todo')
  const [priority, setPriority] = useState('medium')
  const [text, setText] = useState('')
  const [flash, setFlash] = useState('')
  const [today, setToday] = useState(null)
  const [links, setLinks] = useState(null)
  const inputRef = useRef(null)
  const drag = useRef(null)
  const busy = useRef(false)

  useEffect(() => {
    document.documentElement.style.background = 'transparent'
    document.body.style.background = 'transparent'
    return api?.onMode(() => setShownAt(Date.now()))
  }, [])

  useEffect(() => {
    if (mode !== 'panel') return
    setFlash('')
    setTimeout(() => inputRef.current?.focus(), 30) // the textarea, or the search box on Today
  }, [mode, shownAt, kind])

  useEffect(() => {
    if (mode !== 'panel' || kind !== 'today') return
    api.today().then(r => (r?.ok ? setToday(r.todos) : setFlash(r?.error || 'Could not load')))
  }, [mode, kind, shownAt])

  useEffect(() => {
    if (mode !== 'panel' || kind !== 'links') return
    api.links().then(r => (r?.ok ? setLinks(r.links) : setFlash(r?.error || 'Could not load')))
  }, [mode, kind, shownAt])

  const setStatus = async (todo, status) => {
    const r = await api.setStatus(todo.id, status)
    if (r?.ok) setToday(r.todos)
    else setFlash(r?.error || 'Could not update')
  }

  // Live preview of a date found in the first line, e.g. "tomorrow 15:00" -> "Due Fri, Dec 18 · 15:00".
  const dueHint = kind === 'todo' && text.trim()
    ? (l => (l ? `Due ${l}` : ''))(parseTodoText(text.split('\n')[0]).label)
    : ''

  const submit = async () => {
    if (!text.trim() || (kind !== 'todo' && kind !== 'note') || busy.current) return
    busy.current = true // a second Enter while waiting would add the same text twice
    setFlash('Adding…')
    const result = await api.submit({ kind, text, priority })
    busy.current = false
    if (result?.ok) {
      setText('')
      setFlash(kind === 'todo' ? 'Todo added' : 'Added to note')
    } else {
      setFlash(result?.error || 'Could not add')
    }
  }

  const onKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      submit()
    }
  }

  // Window-level so Esc, Cmd+K and Cmd+1-3 also work on the Today tab, where nothing has focus.
  useEffect(() => {
    if (mode !== 'panel') return
    const onKey = (e) => {
      if (e.key === 'Escape') api.close()
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        setFlash('')
        setKind(k => KINDS[(KINDS.findIndex(([v]) => v === k) + 1) % KINDS.length][0])
      }
      const tab = (e.metaKey || e.ctrlKey) && KINDS[Number(e.key) - 1]
      if (tab) {
        e.preventDefault()
        setFlash('')
        setKind(tab[0])
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [mode])

  // Manual drag so a short press still counts as a click on the bubble.
  const onPointerDown = (e) => {
    if (e.button !== 0) return
    e.currentTarget.setPointerCapture(e.pointerId)
    drag.current = { ox: e.clientX, oy: e.clientY, sx: e.screenX, sy: e.screenY, moved: false }
  }
  const onPointerMove = (e) => {
    const d = drag.current
    if (!d) return
    if (Math.abs(e.screenX - d.sx) + Math.abs(e.screenY - d.sy) > 4) d.moved = true
    if (d.moved) api.moveTo(e.screenX - d.ox, e.screenY - d.oy)
  }
  const onPointerUp = () => {
    const d = drag.current
    drag.current = null
    if (!d) return
    if (d.moved) api.dragEnd()
    else api.open()
  }

  if (mode === 'bubble') {
    return (
      <div className="h-full w-full flex items-center justify-center select-none">
        <button
          type="button"
          title="Click: quick add · Right-click: open OTDO, hide icon, quit"
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onContextMenu={(e) => { e.preventDefault(); api.menu() }}
          className="w-12 h-12 rounded-full bg-surface border border-border shadow-lg flex items-center justify-center
                     hover:border-accent transition-colors cursor-pointer"
        >
          <AppLogo size={30} className="rounded-full pointer-events-none" />
        </button>
      </div>
    )
  }

  return (
    <div className="h-full w-full p-1.5">
      <div className="h-full flex flex-col gap-2 rounded-2xl bg-surface border border-border shadow-modal p-3">
        <div className="flex items-center gap-2">
          <AppLogo size={18} />
          <span className="text-body-sm font-semibold text-text flex-1 truncate">
            {format(new Date(), 'MMM d')}
          </span>
          <div className="flex rounded-lg border border-border overflow-hidden text-label">
            {KINDS.map(([k, label, Icon], i) => (
              <button
                key={k}
                type="button"
                aria-label={label}
                title={`${label} (${mod}${i + 1} · ${mod}K cycles)`}
                onClick={() => { setKind(k); setFlash(''); inputRef.current?.focus() }}
                className={`flex items-center gap-1 px-2 py-1 transition-colors ${
                  kind === k ? 'bg-accent text-white' : 'text-text-muted hover:bg-surface2'
                }`}
              >
                <Icon size={12} /> {kind === k && label}
              </button>
            ))}
          </div>
          <button type="button" onClick={() => api.openMain()} title="Open OTDO" className="p-1 rounded-md text-text-faint hover:text-text hover:bg-surface2">
            <AppWindow size={14} />
          </button>
          <button type="button" onClick={() => api.close()} className="p-1 rounded-md text-text-faint hover:text-text hover:bg-surface2">
            <X size={14} />
          </button>
        </div>
        {kind === 'links' ? (
          <LinkList key={shownAt} inputRef={inputRef} links={links} flash={flash} />
        ) : kind === 'today' ? (
          <TodayList inputRef={inputRef} todos={today} onStatus={setStatus} flash={flash} />
        ) : (
          <>
          <textarea
            ref={inputRef}
            value={text}
            onChange={e => { setText(e.target.value); setFlash('') }}
            onKeyDown={onKeyDown}
            placeholder={kind === 'todo' ? 'New todo… try "tomorrow 15:00" or "every monday"' : 'Note for today…'}
            className="flex-1 w-full resize-none bg-surface2 border border-border rounded-lg px-3 py-2 text-body-md text-text
                       placeholder:text-text-faint focus:outline-none focus:ring-1 focus:ring-accent"
          />
          <div className="flex items-center gap-2 text-label">
            {kind === 'todo' && Object.entries(TODO_PRIORITY).map(([p, cfg]) => (
              <button
                key={p}
                type="button"
                onClick={() => setPriority(p)}
                className={`px-2 py-0.5 rounded-md capitalize border transition-colors ${
                  priority === p ? 'text-white border-transparent' : 'text-text-faint border-border hover:bg-surface2'
                }`}
                style={priority === p ? { backgroundColor: cfg.color } : undefined}
              >
                {p}
              </button>
            ))}
            <span className="flex-1 text-right text-text-faint truncate">
              {flash || dueHint || `Enter add · ⇧Enter line · ${mod}1-4 tabs · Esc`}
            </span>
          </div>
          </>
        )}
      </div>
    </div>
  )
}

const SHOWN_LINKS = 50

// Links from all notes, most opened first. ↑↓ pick, Enter opens in the browser.
function LinkList({ inputRef, links, flash }) {
  const [query, setQuery] = useState('')
  const [active, setActive] = useState(0)
  const activeRef = useRef(null)
  const found = filterLinks(links || [], query)
  const shown = found.slice(0, SHOWN_LINKS)

  useEffect(() => { activeRef.current?.scrollIntoView({ block: 'nearest' }) }, [active])

  const openLink = (link) => {
    window.api.shell.openExternal(link.url)
    api.close()
  }

  const onKeyDown = (e) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); setActive(i => Math.min(i + 1, shown.length - 1)) }
    if (e.key === 'ArrowUp') { e.preventDefault(); setActive(i => Math.max(i - 1, 0)) }
    if (e.key === 'Enter' && shown[active]) { e.preventDefault(); openLink(shown[active]) }
    if (e.key === 'Escape' && query) { e.preventDefault(); e.stopPropagation(); setQuery('') }
  }

  return (
    <div className="flex-1 min-h-0 flex flex-col gap-1">
      <input
        ref={inputRef}
        autoFocus
        value={query}
        onChange={e => { setQuery(e.target.value); setActive(0) }}
        onKeyDown={onKeyDown}
        placeholder={links ? `Search ${links.length} link${links.length === 1 ? '' : 's'}…` : 'Loading…'}
        aria-label="Search links"
        spellCheck={false}
        className="flex-none w-full px-2 py-1 rounded-md bg-surface2 border border-border text-body-sm text-text
                   placeholder:text-text-faint focus:outline-none focus:ring-1 focus:ring-accent"
      />
      <div role="listbox" className="flex-1 min-h-0 overflow-y-auto rounded-lg bg-surface2 border border-border">
        {links && !shown.length && (
          <p className="text-label text-text-faint p-3">{links.length ? 'No link matches.' : 'No links in your notes yet.'}</p>
        )}
        {shown.map((l, i) => (
          <button
            key={l.url}
            ref={i === active ? activeRef : null}
            type="button"
            role="option"
            aria-selected={i === active}
            title={`${l.url}\n${l.noteName}`}
            onMouseMove={() => setActive(i)}
            onClick={() => openLink(l)}
            className={`w-full flex items-baseline gap-2 px-2 py-1 text-left ${i === active ? 'bg-accent/20' : ''}`}
          >
            <span className="flex-none max-w-[60%] truncate text-body-sm text-text">{l.title || l.url.replace(/^https?:\/\/(www\.)?/, '')}</span>
            <span className="flex-1 truncate text-[10px] text-text-faint">{l.title ? l.url.replace(/^https?:\/\/(www\.)?/, '') : l.noteName}</span>
          </button>
        ))}
        {found.length > shown.length && (
          <p className="text-[10px] text-text-faint px-2 py-1">{found.length - shown.length} more — type to narrow down</p>
        )}
      </div>
      {flash && <p className="text-label text-text-faint truncate">{flash}</p>}
    </div>
  )
}

const STATUS_CYCLE = Object.keys(TODO_STATUS)

// Today's calendar-note todos: the checkbox toggles done, the status badge cycles through all statuses.
function TodayList({ inputRef, todos, onStatus, flash }) {
  const [query, setQuery] = useState('')
  if (!todos) return <p className="flex-1 text-label text-text-faint p-2">Loading…</p>
  const q = query.trim().toLocaleLowerCase()
  const shown = q ? todos.filter(t => (t.title || '').toLocaleLowerCase().includes(q)) : todos
  return (
    <div className="flex-1 min-h-0 flex flex-col gap-1">
      <div className="relative flex-none">
        <Search size={12} className="absolute left-2 top-1/2 -translate-y-1/2 text-text-faint pointer-events-none" />
        <input
          ref={inputRef}
          autoFocus
          value={query}
          onChange={e => setQuery(e.target.value)}
          onKeyDown={e => {
            // Esc clears the search first, a second Esc closes the panel.
            if (e.key === 'Escape' && query) { e.preventDefault(); e.stopPropagation(); setQuery('') }
          }}
          placeholder={`Search ${todos.length} todo${todos.length === 1 ? '' : 's'}…`}
          aria-label="Search today's todos"
          spellCheck={false}
          className="w-full pl-7 pr-2 py-1 rounded-md bg-surface2 border border-border text-body-sm text-text
                     placeholder:text-text-faint focus:outline-none focus:ring-1 focus:ring-accent"
        />
      </div>
      <div className="flex-1 min-h-0 overflow-y-auto rounded-lg bg-surface2 border border-border divide-y divide-border">
        {todos.length === 0 && <p className="text-label text-text-faint p-3">No todos in today's note yet.</p>}
        {todos.length > 0 && shown.length === 0 && <p className="text-label text-text-faint p-3">No todo matches “{query.trim()}”.</p>}
        {shown.map(t => {
          const done = t.status === 'done'
          return (
            <div key={t.id} className="flex items-center gap-2 px-2 py-1.5">
              <button
                type="button"
                title={done ? 'Mark pending' : 'Mark done'}
                onClick={() => onStatus(t, done ? 'pending' : 'done')}
                className="w-4 h-4 flex-none rounded border border-border flex items-center justify-center hover:border-accent"
                style={done ? { backgroundColor: TODO_STATUS.done.accent, borderColor: 'transparent' } : undefined}
              >
                {done && <span className="text-white text-[10px] leading-none">✓</span>}
              </button>
              <span
                className="w-1.5 h-1.5 rounded-full flex-none"
                style={{ backgroundColor: TODO_PRIORITY[t.priority]?.color || TODO_PRIORITY.medium.color }}
              />
              <span className={`flex-1 truncate text-body-sm ${TODO_STATUS[t.status]?.title || 'text-text'}`}>
                {t.title || 'Untitled'}
              </span>
              <button
                type="button"
                title="Change status"
                onClick={() => onStatus(t, STATUS_CYCLE[(STATUS_CYCLE.indexOf(t.status) + 1) % STATUS_CYCLE.length])}
                className={`px-1.5 py-0.5 rounded-md text-[10px] flex-none ${TODO_STATUS[t.status]?.badge || ''}`}
              >
                {TODO_STATUS[t.status]?.label || t.status}
              </button>
            </div>
          )
        })}
      </div>
      {flash && <p className="text-label text-text-faint truncate">{flash}</p>}
    </div>
  )
}
