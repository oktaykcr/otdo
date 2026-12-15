import { format } from 'date-fns'
import { isCanvasNote } from './noteCanvas'
import { isNoteTrashed } from './noteTrash'
import { getStatusLabel, getPriorityLabel } from './reminderMessages'
import { downloadTextFile } from './todoReportExport'

const yearOf = (value) => (value ? new Date(value).getFullYear() : null)

export function noteYear(note) {
  return note.calendarDate ? Number(note.calendarDate.slice(0, 4)) : yearOf(note.createdAt)
}

export function todoInYear(todo, year) {
  return [todo.createdAt, todo.dueDate, todo.completedAt].some(v => yearOf(v) === year)
}

export function availableYears(notes, todos) {
  const years = new Set([new Date().getFullYear()])
  notes.forEach(n => { const y = noteYear(n); if (y) years.add(y) })
  todos.forEach(t => [t.createdAt, t.dueDate, t.completedAt].forEach(v => { const y = yearOf(v); if (y) years.add(y) }))
  return [...years].sort((a, b) => b - a)
}

const fmt = (v) => (v ? format(new Date(v), 'yyyy-MM-dd HH:mm') : '')
const cell = (v) => String(v ?? '').replaceAll('|', '\\|').replaceAll('\n', ' ')

// Turns `- [ ] title <!--todo:id-->` into a checkbox that reflects the stored status.
export function renderTodoLines(markdown, todosById) {
  return markdown.replace(/^- \[( |x)\] (.+?)\s*<!--todo:([^>]+)-->\s*$/gm, (_, _x, title, id) => {
    const todo = todosById.get(id)
    if (!todo) return `- [ ] ${title}`
    if (todo.status === 'done') return `- [x] ${title}`
    if (todo.status === 'cancelled') return `- [ ] ~~${title}~~ _(cancelled)_`
    if (todo.status === 'in-progress') return `- [ ] ${title} _(in progress)_`
    return `- [ ] ${title}`
  })
}

export function buildYearExportMarkdown(year, notesWithContent, todos) {
  const todosById = new Map(todos.map(t => [t.id, t]))
  const yearTodos = todos
    .filter(t => todoInYear(t, year))
    .sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt))
  const lines = [
    `# OTDO ${year}`,
    '',
    `Exported ${format(new Date(), 'yyyy-MM-dd HH:mm')} · ${notesWithContent.length} notes · ${yearTodos.length} todos`,
    '',
    `## Todos (${yearTodos.length})`,
    '',
  ]
  if (yearTodos.length) {
    lines.push('| Title | Status | Priority | Created | Due | Completed |', '| --- | --- | --- | --- | --- | --- |')
    for (const t of yearTodos) {
      lines.push(`| ${cell(t.title || 'Untitled')} | ${getStatusLabel(t.status)} | ${getPriorityLabel(t.priority)} | ${fmt(t.createdAt)} | ${fmt(t.dueDate)} | ${fmt(t.completedAt)} |`)
    }
  } else {
    lines.push('_None_')
  }
  lines.push('', `## Notes (${notesWithContent.length})`, '')
  for (const { note, content } of notesWithContent) {
    lines.push('---', '', `## ${note.name}`, '')
    lines.push(isCanvasNote(note) ? '_Canvas note (not included as text)_' : renderTodoLines(content, todosById).trim(), '')
  }
  return lines.join('\n')
}

export async function exportYear(year, { notes, todos, readNoteContent }) {
  const yearNotes = notes
    .filter(n => !isNoteTrashed(n) && noteYear(n) === year)
    .sort((a, b) => (a.calendarDate || a.createdAt).localeCompare(b.calendarDate || b.createdAt))
  const notesWithContent = []
  for (const note of yearNotes) {
    notesWithContent.push({ note, content: isCanvasNote(note) ? '' : await readNoteContent(note.id) })
  }
  const content = buildYearExportMarkdown(year, notesWithContent, todos)
  return downloadTextFile(`otdo-${year}.md`, content, 'text/markdown;charset=utf-8')
}
