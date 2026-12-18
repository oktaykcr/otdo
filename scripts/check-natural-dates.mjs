// Self-check for src/lib/todoNaturalDate.js: node scripts/check-natural-dates.mjs
import assert from 'node:assert/strict'
import { parseTodoText, nextRecurrenceDate } from '../src/lib/todoNaturalDate.js'

const now = new Date(2026, 11, 17, 14, 30) // Thu Dec 17 2026 14:30
const at = (iso) => { const d = new Date(iso); return [d.getDate(), d.getHours(), d.getMinutes()] }

let r = parseTodoText('Send invoice tomorrow 15:00', now)
assert.equal(r.title, 'Send invoice'); assert.deepEqual(at(r.dueDate), [18, 15, 0]); assert.equal(r.recurrence, null)

r = parseTodoText('Faturayı gönder yarın saat 9:30', now)
assert.equal(r.title, 'Faturayı gönder'); assert.deepEqual(at(r.dueDate), [18, 9, 30])

r = parseTodoText('Call mom 3pm', now) // later today
assert.deepEqual(at(r.dueDate), [17, 15, 0])
r = parseTodoText('Call mom 10:00', now) // already past -> tomorrow
assert.deepEqual(at(r.dueDate), [18, 10, 0])

r = parseTodoText('Standup every monday 10am', now)
assert.equal(r.title, 'Standup'); assert.equal(r.recurrence, 'weekly'); assert.deepEqual(at(r.dueDate), [21, 10, 0])

r = parseTodoText('Spor her gün', now)
assert.equal(r.title, 'Spor'); assert.equal(r.recurrence, 'daily'); assert.deepEqual(at(r.dueDate), [17, 23, 59])

r = parseTodoText('Rapor cumartesi', now) // not "cuma"
assert.equal(r.title, 'Rapor'); assert.deepEqual(at(r.dueDate), [19, 23, 59])
r = parseTodoText('Review next friday', now)
assert.equal(r.title, 'Review'); assert.deepEqual(at(r.dueDate), [18, 23, 59])

r = parseTodoText('Buy 2 apples', now) // plain numbers are not times
assert.equal(r.title, 'Buy 2 apples'); assert.equal(r.dueDate, null)
r = parseTodoText('Pazaryeri raporu', now) // weekday inside a word
assert.equal(r.dueDate, null)
r = parseTodoText('tomorrow', now) // nothing left for a title
assert.equal(r.dueDate, null)

assert.deepEqual(at(nextRecurrenceDate(new Date(2026, 11, 14, 9).toISOString(), 'daily', now).toISOString()), [18, 9, 0])
assert.deepEqual(at(nextRecurrenceDate(new Date(2026, 11, 17, 23, 59).toISOString(), 'weekly', now).toISOString()), [24, 23, 59])
assert.equal(nextRecurrenceDate(null, 'monthly', now).getMonth(), 0)
console.log('natural date checks passed')
