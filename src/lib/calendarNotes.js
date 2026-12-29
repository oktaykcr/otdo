import { format, parseISO, subDays } from 'date-fns'

export const CALENDAR_FOLDER_NAME = 'calendar'

export function toCalendarDateKey(date) {
  return format(date, 'yyyy-MM-dd')
}

export function calendarNoteTitle(date) {
  return format(date, 'MMM d, yyyy')
}

export function findNoteByCalendarDate(notes, date) {
  const key = toCalendarDateKey(date)
  return notes.find(n => n.calendarDate === key) || null
}

export function findCalendarFolder(folders) {
  return folders.find(f => !f.parentId && f.name === CALENDAR_FOLDER_NAME) || null
}

/** Sidebar label: Today / Yesterday / "Tue, Dec 22"; a renamed note keeps its own name. */
export function dailyNoteLabel(note, now = new Date()) {
  const day = parseISO(note.calendarDate)
  if (note.name !== calendarNoteTitle(day)) return note.name
  if (note.calendarDate === toCalendarDateKey(now)) return 'Today'
  if (note.calendarDate === toCalendarDateKey(subDays(now, 1))) return 'Yesterday'
  return format(day, day.getFullYear() === now.getFullYear() ? 'EEE, MMM d' : 'MMM d, yyyy')
}

/** Newest first: pinned notes and the last 7 days (and anything later) in `recent`, the rest grouped by month. */
export function groupDailyNotes(notes, now = new Date()) {
  const since = toCalendarDateKey(subDays(now, 6))
  const recent = []
  const months = new Map()
  const sorted = [...notes].sort((a, b) =>
    (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0) || b.calendarDate.localeCompare(a.calendarDate))
  for (const n of sorted) {
    if (n.pinned || n.calendarDate >= since) { recent.push(n); continue }
    const key = n.calendarDate.slice(0, 7)
    if (!months.has(key)) months.set(key, { key, label: format(parseISO(n.calendarDate), 'MMMM yyyy'), notes: [] })
    months.get(key).notes.push(n)
  }
  return { recent, months: [...months.values()] }
}

export function folderLabel(folder, folders) {
  return findCalendarFolder(folders)?.id === folder.id ? 'Daily notes' : folder.name
}
