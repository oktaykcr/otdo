import assert from 'node:assert/strict'
import { extractLinks, collectLinks, filterLinks } from '../src/lib/noteLinks.js'

assert.deepEqual(extractLinks('[Docs](example.com/a) and https://b.io/x. ![img](.otdo-assets/a.png)'), [
  { url: 'https://example.com/a', title: 'Docs' },
  { url: 'https://b.io/x', title: '' },
])
assert.equal(extractLinks('(see https://c.io)')[0].url, 'https://c.io')
assert.equal(extractLinks('https://en.wikipedia.org/wiki/A_(b)')[0].url, 'https://en.wikipedia.org/wiki/A_(b)')
assert.equal(extractLinks('[W](https://en.wikipedia.org/wiki/A_(b))')[0].url, 'https://en.wikipedia.org/wiki/A_(b)')
assert.equal(extractLinks('[x](file:///etc/passwd)').length, 0)

const notes = [{ id: '1', name: 'Work', updatedAt: '2026-01-02' }, { id: '2', name: 'Home', updatedAt: '2026-01-01' }]
const contents = new Map([['1', 'https://a.io https://b.io'], ['2', '[B](https://b.io)']])
const links = collectLinks(notes, contents, { 'https://b.io': { n: 3, last: 1 } })
assert.deepEqual(links.map(l => [l.url, l.title]), [['https://b.io', 'B'], ['https://a.io', '']])
assert.deepEqual(filterLinks(links, 'work a.io').map(l => l.url), ['https://a.io'])
console.log('note links ok')
