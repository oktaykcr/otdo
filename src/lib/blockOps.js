// Pure block-list operations for the editor: move, duplicate, indent, heading folds, smart URL paste.
// Ranges are { start, end } of block indices (inclusive), as in lib/blockSelection.

const HEADING_LEVEL = { h1: 1, h2: 2, h3: 3 }
export const headingLevel = type => HEADING_LEVEL[type] || 0

const clampRange = (blocks, range) => ({
  start: Math.max(0, Math.min(range.start, range.end)),
  end: Math.min(blocks.length - 1, Math.max(range.start, range.end)),
})

// Moves the range by delta blocks (−1 up, +1 down; more to hop over a folded section). Null past an edge.
export function moveRange(blocks, range, delta) {
  const { start, end } = clampRange(blocks, range)
  if (!delta || start + delta < 0 || end + delta > blocks.length - 1) return null
  const next = [...blocks]
  const chunk = next.splice(start, end - start + 1)
  next.splice(start + delta, 0, ...chunk)
  return { blocks: next, range: { start: start + delta, end: end + delta } }
}

// Drag & drop: puts the range before block `to` (0..length). Returns null when nothing changes.
export function moveRangeTo(blocks, range, to) {
  const { start, end } = clampRange(blocks, range)
  if (to >= start && to <= end + 1) return null
  const next = [...blocks]
  const chunk = next.splice(start, end - start + 1)
  const at = to > end ? to - chunk.length : to
  next.splice(at, 0, ...chunk)
  return { blocks: next, range: { start: at, end: at + chunk.length - 1 } }
}

// Copies the range right after itself. Duplicated todos lose their todoId so they don't
// share one todo record; the copy gets its own record when first used.
export function duplicateRange(blocks, range, makeId) {
  const { start, end } = clampRange(blocks, range)
  const copies = blocks.slice(start, end + 1).map(b => {
    const { todoId, ...rest } = b
    return { ...(b.type === 'todo' ? rest : b), id: makeId(), ...(b.rows ? { rows: b.rows.map(r => [...r]) } : {}) }
  })
  const next = [...blocks.slice(0, end + 1), ...copies, ...blocks.slice(end + 1)]
  return { blocks: next, range: { start: end + 1, end: end + copies.length } }
}

// Tab / Shift+Tab on a selection: only list items have an indent level (0–3).
export function indentRange(blocks, range, delta) {
  const { start, end } = clampRange(blocks, range)
  let changed = false
  const next = blocks.map((b, i) => {
    if (i < start || i > end || (b.type !== 'bullet' && b.type !== 'numbered')) return b
    const indent = Math.max(0, Math.min(3, (b.indent || 0) + delta))
    if (indent === (b.indent || 0)) return b
    changed = true
    return { ...b, indent }
  })
  return changed ? next : null
}

// Key that survives re-parsing (block ids don't): heading type + text.
export const foldKey = block => `${block.type}:${block.content}`

// Indices hidden by folded headings: everything after a folded heading until a heading of the same or higher level.
export function foldedIndices(blocks, folded) {
  const hidden = new Set()
  let level = 0
  blocks.forEach((b, i) => {
    const l = headingLevel(b.type)
    if (level && l && l <= level) level = 0
    if (level) { hidden.add(i); return }
    if (l && folded.has(foldKey(b))) level = l
  })
  return hidden
}

// The folded heading that hides block `idx`, or -1.
export function foldOwner(blocks, folded, idx) {
  const hidden = foldedIndices(blocks, folded)
  if (!hidden.has(idx)) return -1
  for (let i = idx - 1; i >= 0; i--) if (!hidden.has(i) && headingLevel(blocks[i].type)) return i
  return -1
}

const URL_RE = /^https?:\/\/[^\s<>()]+$/i

// Pasting a single URL: over a selection → [selection](url); otherwise a link labelled with the
// URL minus its protocol. Returns { content, cursor } or null to paste normally.
export function smartPasteUrl(content, start, end, text) {
  const url = String(text || '').trim()
  if (!URL_RE.test(url)) return null
  const selected = content.slice(start, end)
  if (selected.includes('\n') || /\]\(|\[/.test(selected)) return null
  // Inside an existing markdown link target "(…)" keep the raw URL.
  if (/\]\($/.test(content.slice(0, start))) return null
  const label = selected.trim() || url.replace(/^https?:\/\//i, '').replace(/\/$/, '')
  const link = `[${label}](${url})`
  return { content: content.slice(0, start) + link + content.slice(end), cursor: start + link.length }
}
