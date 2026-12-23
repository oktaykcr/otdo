import useNoteStore from '../store/noteStore'
import useTodoStore from '../store/todoStore'
import { toCalendarDateKey } from './calendarNotes'
import { extractTodoIdsFromMarkdown } from './telegramTodos'
import { isNoteTrashed } from './noteTrash'
import { parseTodoText } from './todoNaturalDate'
import { allNoteLinks } from './allNoteLinks'

// Requests run one at a time: in parallel, adds each create today's note and overwrite each other's appends.
let queue = Promise.resolve()

function enqueue(fn) {
  const run = queue.then(fn)
  queue = run.catch(() => {})
  return run
}

// Requests from the quick-add window, answered by the main window's stores.
export function handleQuickRequest({ type, payload } = {}) {
  // Read-only, so it does not wait behind (or hold up) the writes.
  if (type === 'links') return allNoteLinks().then(links => ({ ok: true, links }))
  return enqueue(async () => {
    if (type === 'add') {
      await addToToday(payload)
      return { ok: true }
    }
    if (type === 'setStatus') {
      await useTodoStore.getState().updateTodo(payload.id, { status: payload.status })
      return { ok: true, todos: await todayTodos() }
    }
    if (type === 'today') return { ok: true, todos: await todayTodos() }
    return { ok: false, error: 'Unknown request' }
  })
}

// A saved Slack to-do; the seen check runs inside the queue, so overlapping polls add it once.
export function addSlackTodo(item) {
  return enqueue(async () => {
    const seen = (await window.api.store.get('slackImported')) || []
    if (seen.includes(item.id)) return
    // One line, no comment markers: the title goes into a markdown todo line.
    const title = String(item.title || '').replace(/<!--|-->/g, '').replace(/\s+/g, ' ').trim()
    await writeToToday([], [{
      title: title || 'Slack to-do',
      description: item.permalink || '',
      dueDate: item.date_due ? new Date(item.date_due * 1000).toISOString() : null,
    }])
    await window.api.store.set('slackImported', [...seen, item.id])
  })
}

async function addToToday({ kind, text, priority }) {
  const lines = String(text || '').split('\n').map(l => l.trim()).filter(Boolean)
  if (!lines.length) return
  if (kind === 'note') return writeToToday(lines, [])
  await writeToToday([], lines.map(line => {
    const { title, dueDate, recurrence } = parseTodoText(line)
    return { title, priority, dueDate, recurrence }
  }))
}

async function writeToToday(textLines, todos) {
  const noteStore = useNoteStore.getState()
  const note = await noteStore.ensureCalendarNote(new Date())
  const added = []
  for (const data of todos) added.push(await useTodoStore.getState().addTodo(data))
  const result = await noteStore.appendToNote(note.id, [...textLines, ...added.map(t => `- [ ] ${t.title} <!--todo:${t.id}-->`)])
  if (!result?.ok) {
    // Don't leave todos no note links to; the caller retries.
    for (const t of added) await useTodoStore.getState().deleteTodo(t.id)
    throw new Error(result?.error || 'Could not write today\'s note')
  }
}

// Todos linked in today's calendar note, in document order.
async function todayTodos() {
  const key = toCalendarDateKey(new Date())
  const note = useNoteStore.getState().notes.find(n => n.calendarDate === key && !isNoteTrashed(n))
  if (!note) return []
  const ids = extractTodoIdsFromMarkdown(await useNoteStore.getState().readNoteContent(note.id))
  const byId = new Map(useTodoStore.getState().todos.map(t => [t.id, t]))
  return [...ids].map(id => byId.get(id)).filter(Boolean)
    .map(({ id, title, status, priority }) => ({ id, title, status, priority }))
}
