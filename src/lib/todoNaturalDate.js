import { addDays, addWeeks, addMonths, format, isBefore, startOfDay } from 'date-fns'

// Natural-language due dates and repeats in quick-add text (English + Turkish).
//   "Send invoice tomorrow 15:00"  -> due tomorrow 15:00
//   "Standup every monday 10am"    -> due next Monday 10:00, repeats weekly
//   "Spor her gün"                 -> due today, repeats daily

export const RECURRENCE_LABELS = { daily: 'Daily', weekly: 'Weekly', monthly: 'Monthly' }

const WEEKDAYS = [
  [0, 'sunday', 'pazar'],
  [1, 'monday', 'pazartesi'],
  [2, 'tuesday', 'salı', 'sali'],
  [3, 'wednesday', 'çarşamba', 'carsamba'],
  [4, 'thursday', 'perşembe', 'persembe'],
  [5, 'friday', 'cuma'],
  [6, 'saturday', 'cumartesi'],
]
const WEEKDAY_BY_NAME = new Map(WEEKDAYS.flatMap(([d, ...names]) => names.map(n => [n, d])))
// Longest first so "cumartesi" wins over "cuma" and "pazartesi" over "pazar".
const WEEKDAY_RE = [...WEEKDAY_BY_NAME.keys()].sort((a, b) => b.length - a.length).join('|')

const B = '(?<![\\p{L}\\d])' // word start that also works for ç, ş, ı …
const E = '(?![\\p{L}\\d])'
const rx = src => new RegExp(`${B}(?:${src})${E}`, 'iu')

const RULES = {
  everyWeekday: rx(`(?:every|her)\\s+(${WEEKDAY_RE})`),
  daily: rx('every\\s+day|daily|her\\s+gün|her\\s+gun|hergün'),
  weekly: rx('every\\s+week|weekly|her\\s+hafta'),
  monthly: rx('every\\s+month|monthly|her\\s+ay'),
  today: rx('today|bugün|bugun'),
  tomorrow: rx('tomorrow|yarın|yarin'),
  weekday: rx(`(?:next\\s+|gelecek\\s+)?(${WEEKDAY_RE})`),
  time: rx('(?:at\\s+|saat\\s+)?(\\d{1,2})(?:[:.](\\d{2}))?\\s*(am|pm)|(?:at\\s+|saat\\s+)?(\\d{1,2})[:.](\\d{2})'),
}

const withTime = (date, h, m) => { const d = new Date(date); d.setHours(h, m, 0, 0); return d }
const nextWeekday = (from, day) => addDays(startOfDay(from), ((day - from.getDay() + 7) % 7) || 7)

/**
 * Returns { title, dueDate: ISO|null, recurrence: 'daily'|'weekly'|'monthly'|null, label }.
 * Text without date words comes back unchanged with dueDate null.
 */
export function parseTodoText(text, now = new Date()) {
  let rest = ` ${String(text || '')} `
  const take = (re) => {
    const m = rest.match(re)
    if (m) rest = `${rest.slice(0, m.index)} ${rest.slice(m.index + m[0].length)}`
    return m
  }

  let recurrence = null
  let day = null // Date at midnight
  let m = take(RULES.everyWeekday)
  if (m) { recurrence = 'weekly'; day = nextWeekdayOrToday(now, WEEKDAY_BY_NAME.get(m[1].toLowerCase())) }
  else if (take(RULES.daily)) recurrence = 'daily'
  else if (take(RULES.weekly)) recurrence = 'weekly'
  else if (take(RULES.monthly)) recurrence = 'monthly'

  if (!day) {
    if (take(RULES.today)) day = startOfDay(now)
    else if (take(RULES.tomorrow)) day = addDays(startOfDay(now), 1)
    else if ((m = take(RULES.weekday))) day = nextWeekday(now, WEEKDAY_BY_NAME.get(m[1].toLowerCase()))
  }

  let time = null
  if ((m = take(RULES.time))) {
    let h = Number(m[1] ?? m[4])
    const min = Number(m[2] ?? m[5] ?? 0)
    const ampm = m[3]?.toLowerCase()
    if (ampm === 'pm' && h < 12) h += 12
    if (ampm === 'am' && h === 12) h = 0
    if (h <= 23 && min <= 59) time = [h, min]
  }

  const title = rest.replace(/\s+/g, ' ').trim()
  if (!title || (!day && !time && !recurrence)) {
    return { title: String(text || '').trim(), dueDate: null, recurrence: null, label: '' }
  }

  if (!day) {
    day = startOfDay(now)
    // A bare time already past today means tomorrow.
    if (time && !recurrence && isBefore(withTime(day, ...time), now)) day = addDays(day, 1)
  }
  const due = time ? withTime(day, ...time) : withTime(day, 23, 59)
  const label = [
    format(due, time ? 'EEE, MMM d · HH:mm' : 'EEE, MMM d'),
    recurrence && `repeats ${recurrence}`,
  ].filter(Boolean).join(' · ')
  return { title, dueDate: due.toISOString(), recurrence, label }
}

function nextWeekdayOrToday(now, day) {
  return now.getDay() === day ? startOfDay(now) : nextWeekday(now, day)
}

// Next due date of a repeating todo, moved past `now` so a late completion doesn't spawn an overdue copy.
export function nextRecurrenceDate(dueDate, recurrence, now = new Date()) {
  const step = { daily: d => addDays(d, 1), weekly: d => addWeeks(d, 1), monthly: d => addMonths(d, 1) }[recurrence]
  if (!step) return null
  let next = step(dueDate ? new Date(dueDate) : now)
  while (isBefore(next, now)) next = step(next)
  return next
}
