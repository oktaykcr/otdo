import useNoteStore from '../store/noteStore'
import useTodoStore from '../store/todoStore'

// Appends a todo or a plain note line to today's calendar note (created if missing).
export async function handleQuickAdd({ kind, text, priority }) {
  const lines = String(text || '').split('\n').map(l => l.trim()).filter(Boolean)
  if (!lines.length) return
  const noteStore = useNoteStore.getState()
  const note = await noteStore.ensureCalendarNote(new Date())
  if (kind === 'note') {
    await noteStore.appendToNote(note.id, lines)
    return
  }
  const todoLines = []
  for (const title of lines) {
    const todo = await useTodoStore.getState().addTodo({ title, priority })
    todoLines.push(`- [ ] ${todo.title} <!--todo:${todo.id}-->`)
  }
  await noteStore.appendToNote(note.id, todoLines)
}
