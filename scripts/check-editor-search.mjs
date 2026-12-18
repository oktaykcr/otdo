// Self-check for src/lib/editorSearch.js: node scripts/check-editor-search.mjs
import assert from 'node:assert/strict'
import { compileSearch, findRanges, replaceOne, replaceAllIn, findEditorMatches, isInvalidSearch } from '../src/lib/editorSearch.js'

assert.deepEqual(findRanges('Foo foo FOO', compileSearch('foo')), [[0, 3], [4, 7], [8, 11]])
assert.deepEqual(findRanges('Foo foo FOO', compileSearch('foo', { caseSensitive: true })), [[4, 7]])
assert.deepEqual(findRanges('cat catalog', compileSearch('cat', { wholeWord: true })), [[0, 3]])
assert.deepEqual(findRanges('a.b axb', compileSearch('a.b')), [[0, 3]]) // literal dot
assert.deepEqual(findRanges('a.b axb', compileSearch('a.b', { regex: true })), [[0, 3], [4, 7]])
assert.deepEqual(findRanges('x', compileSearch('a*', { regex: true })), []) // empty matches skipped
assert.equal(compileSearch('(', { regex: true }), null)
assert.equal(isInvalidSearch('(', { regex: true }), true)
assert.equal(isInvalidSearch('(', {}), false)

const re = compileSearch('(\\d+)-(\\d+)', { regex: true })
assert.equal(replaceAllIn('1-2 and 3-4', re, '$2-$1', true), '2-1 and 4-3')
assert.equal(replaceOne('1-2 and 3-4', 8, 11, re, '$2-$1', true), '1-2 and 4-3')
assert.equal(replaceAllIn('cost $5', compileSearch('$5'), '$$10', false), 'cost $$10') // literal, no $ expansion
assert.equal(replaceOne('aXa', 1, 2, compileSearch('x'), 'yy', false), 'ayya')

const blocks = [{ type: 'p', content: 'todo todo' }, { type: 'todo', content: 'Write todo', todoId: 't' }]
assert.equal(findEditorMatches(blocks, 'todo', [{ id: 't', description: 'todo later' }], ['todo']).length, 5)
console.log('editor search checks passed')
