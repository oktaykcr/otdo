// Self-check for note backlinks, history snapshot rules and word count: node scripts/check-note-history.mjs
import assert from 'node:assert/strict'
import { shouldSnapshot, SNAPSHOT_INTERVAL_MS } from '../src/lib/noteHistory.js'
import { findBacklinks } from '../src/lib/noteMentions.js'
import { computeNoteStats } from '../src/lib/noteStats.js'

const now = 1_000_000_000
assert.equal(shouldSnapshot({ previous: 'a', next: 'b', lastAt: null, now }), true)
assert.equal(shouldSnapshot({ previous: 'a', next: 'a', lastAt: null, now }), false, 'unchanged')
assert.equal(shouldSnapshot({ previous: '  \n', next: 'b', lastAt: null, now }), false, 'empty previous')
assert.equal(shouldSnapshot({ previous: null, next: 'b', lastAt: null, now }), false, 'new file')
assert.equal(shouldSnapshot({ previous: 'a', next: 'b', lastAt: now - 1000, now }), false, 'throttled')
assert.equal(shouldSnapshot({ previous: 'a', next: 'b', lastAt: now - SNAPSHOT_INTERVAL_MS, now }), true)
assert.equal(shouldSnapshot({ previous: 'a', next: 'b', lastAt: now - 1000, now, force: true }), true, 'force')

const id = '11111111-2222-3333-4444-555555555555'
const notes = [{ id: 'a', name: 'A' }, { id: 'b', name: 'B' }, { id, name: 'Target' }]
const contents = new Map([
  ['a', `# Plan\n- [ ] call about [Target](otdo://note/${id}) soon <!--todo:x-->`],
  ['b', 'nothing here'],
  [id, `self [Target](otdo://note/${id})`],
])
const links = findBacklinks(notes, contents, id)
assert.deepEqual(links.map(l => l.note.id), ['a'])
assert.equal(links[0].snippet, 'call about @Target soon')
assert.deepEqual(findBacklinks(notes, contents, id.slice(0, -1)), [], 'prefix of an id is not a link')
assert.equal(computeNoteStats('# Plan\n- [ ] Call the bank <!--todo:abc-123-->\nİstanbul\'da 2 toplantı, don’t-skip').words, 8) // Plan Call the bank İstanbul'da 2 toplantı don’t-skip
assert.equal(computeNoteStats('').words, 0)
console.log('note history checks passed')
