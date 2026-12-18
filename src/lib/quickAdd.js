import useNoteStore from '../store/noteStore'
import useTodoStore from '../store/todoStore'
import { toCalendarDateKey } from './calendarNotes'
import { extractTodoIdsFromMarkdown } from './telegramTodos'
import { isNoteTrashed } from './noteTrash'
import { parseTodoText } from './todoNaturalDate'

// Requests run one at a time: in parallel, adds each create today's note and overwrite each other's appends.
let queue = Promise.resolve()

function enqueue(fn) {
  const run = queue.then(fn)
  queue = run.catch(() => {})
  return run
}

// Requests from the quick-add window, answered by the main window's stores.
export function handleQuickRequest({ type, payload } = {}) {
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

async function addToToday({ kind, text, priority }) {
  const lines = String(text || '').split('\n').map(l => l.trim()).filter(Boolean)
  if (!lines.length) return
  const noteStore = useNoteStore.getState()
  const note = await noteStore.ensureCalendarNote(new Date())
  const todoLines = []
  for (const line of kind === 'note' ? [] : lines) {
    const { title, dueDate, recurrence } = parseTodoText(line)
    const todo = await useTodoStore.getState().addTodo({ title, priority, dueDate, recurrence })
    todoLines.push(`- [ ] ${todo.title} <!--todo:${todo.id}-->`)
  }
  const result = await noteStore.appendToNote(note.id, kind === 'note' ? lines : todoLines)
  if (!result?.ok) throw new Error(result?.error || 'Could not write today\'s note')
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
