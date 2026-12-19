// Self-check for src/lib/blockOps.js and callout parsing: node scripts/check-block-ops.mjs
import assert from 'node:assert/strict'
import { moveRange, moveRangeTo, duplicateRange, indentRange, foldedIndices, foldOwner, foldKey, smartPasteUrl } from '../src/lib/blockOps.js'

const B = (type, content = type, extra = {}) => ({ id: content, type, content, ...extra })
const ids = bs => bs.map(b => b.id).join(',')
const list = [B('p', 'a'), B('p', 'b'), B('p', 'c'), B('p', 'd')]

assert.equal(ids(moveRange(list, { start: 1, end: 1 }, -1).blocks), 'b,a,c,d')
assert.equal(ids(moveRange(list, { start: 1, end: 2 }, 1).blocks), 'a,d,b,c')
assert.deepEqual(moveRange(list, { start: 1, end: 2 }, 1).range, { start: 2, end: 3 })
assert.equal(moveRange(list, { start: 0, end: 0 }, -1), null, 'top edge')
assert.equal(moveRange(list, { start: 3, end: 3 }, 1), null, 'bottom edge')
assert.equal(ids(moveRange(list, { start: 0, end: 0 }, 3).blocks), 'b,c,d,a', 'hop over several')
assert.equal(moveRange(list, { start: 1, end: 1 }, 3), null, 'hop past the end')

assert.equal(ids(moveRangeTo(list, { start: 0, end: 0 }, 3).blocks), 'b,c,a,d')
assert.equal(ids(moveRangeTo(list, { start: 2, end: 3 }, 0).blocks), 'c,d,a,b')
assert.equal(ids(moveRangeTo(list, { start: 0, end: 1 }, 4).blocks), 'c,d,a,b')
assert.equal(moveRangeTo(list, { start: 1, end: 1 }, 2), null, 'drop right after itself')
assert.equal(moveRangeTo(list, { start: 1, end: 1 }, 1), null, 'drop on itself')

let n = 0
const dup = duplicateRange([B('p', 'a'), B('todo', 't', { todoId: 'x' }), B('p', 'c')], { start: 0, end: 1 }, () => `n${n++}`)
assert.equal(ids(dup.blocks), 'a,t,n0,n1,c')
assert.equal(dup.blocks[3].todoId, undefined, 'duplicated todo gets no todoId')
assert.equal(dup.blocks[1].todoId, 'x', 'original todo keeps its id')
assert.deepEqual(dup.range, { start: 2, end: 3 })

const li = [B('bullet', 'x'), B('p', 'y'), B('numbered', 'z', { indent: 3 })]
const ind = indentRange(li, { start: 0, end: 2 }, 1)
assert.equal(ind[0].indent, 1); assert.equal(ind[1].indent, undefined); assert.equal(ind[2].indent, 3)
assert.equal(indentRange([B('p', 'y')], { start: 0, end: 0 }, 1), null, 'no list items → no change')

const doc = [B('h1', 'A'), B('p', '1'), B('h2', 'B'), B('p', '2'), B('h2', 'C'), B('p', '3'), B('h1', 'D'), B('p', '4')]
assert.deepEqual([...foldedIndices(doc, new Set([foldKey(doc[2])]))], [3])
assert.deepEqual([...foldedIndices(doc, new Set([foldKey(doc[0])]))], [1, 2, 3, 4, 5])
assert.deepEqual([...foldedIndices(doc, new Set())], [])
assert.equal(foldOwner(doc, new Set([foldKey(doc[0]), foldKey(doc[2])]), 3), 0, 'outermost visible heading owns it')
assert.equal(foldOwner(doc, new Set([foldKey(doc[2])]), 5), -1)

assert.deepEqual(smartPasteUrl('see docs here', 4, 8, 'https://x.dev/a'), { content: 'see [docs](https://x.dev/a) here', cursor: 27 })
assert.deepEqual(smartPasteUrl('go ', 3, 3, ' https://x.dev/ '), { content: 'go [x.dev](https://x.dev/)', cursor: 26 })
assert.equal(smartPasteUrl('a', 0, 0, 'not a url'), null)
assert.equal(smartPasteUrl('a', 0, 0, 'https://x.dev two words'), null)
assert.equal(smartPasteUrl('[t](', 4, 4, 'https://x.dev'), null, 'inside a link target')

const { parseBlocks, serializeBlocks } = await import('../src/lib/blocks.js')
const parsed = parseBlocks('> [!warning] Mind the gap\n> plain quote\n> [!WEIRD] x')
assert.deepEqual(parsed.map(b => [b.type, b.variant, b.content]), [['callout', 'warning', 'Mind the gap'], ['quote', undefined, 'plain quote'], ['callout', 'info', 'x']])
assert.equal(serializeBlocks(parsed), '> [!warning] Mind the gap\n> plain quote\n> [!info] x')
console.log('block ops checks passed')
