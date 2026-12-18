// Builds the find regex from the widget text + options. Returns null for an empty or invalid pattern.
export function compileSearch(query, { regex = false, caseSensitive = false, wholeWord = false } = {}) {
  const q = regex ? String(query || '') : String(query || '').trim()
  if (!q.trim()) return null
  let src = regex ? q : q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  if (wholeWord) src = `\\b(?:${src})\\b`
  try {
    return new RegExp(src, caseSensitive ? 'g' : 'gi')
  } catch {
    return null
  }
}

export function isInvalidSearch(query, options) {
  return !!options?.regex && !!String(query || '').trim() && !compileSearch(query, options)
}

// [start, end] of every non-empty match of `re` in text.
export function findRanges(text, re) {
  if (!re || !text) return []
  const out = []
  for (const m of String(text).matchAll(re)) {
    if (m[0].length) out.push([m.index, m.index + m[0].length])
  }
  return out
}

// Replacement text for one match; in regex mode $1 / $& work like String.replace.
export function replaceOne(text, start, end, re, replacement, regex) {
  const single = new RegExp(re.source, re.flags.replace('g', ''))
  const matched = text.slice(start, end)
  const value = regex ? matched.replace(single, replacement) : replacement
  return text.slice(0, start) + value + text.slice(end)
}

export function replaceAllIn(text, re, replacement, regex) {
  if (!text) return text
  return String(text).replace(re, regex ? replacement : () => replacement)
}

export function findEditorMatches(blocks, query, todos = [], noteTags = [], options = {}) {
  const re = compileSearch(query, options)
  if (!re) return []
  const matches = []
  const collect = (text, blockIdx, field) => {
    for (const [start, end] of findRanges(text, re)) matches.push({ blockIdx, start, end, field })
  }

  blocks?.forEach((block, blockIdx) => {
    collect(block.content || '', blockIdx, 'content')
    if (block.type === 'table' && block.rows) {
      block.rows.forEach((row, ri) => row.forEach((cell, ci) => collect(cell || '', blockIdx, `cell-${ri}-${ci}`)))
    }
    if (block.type === 'todo' && block.todoId) {
      const todo = todos.find(t => t.id === block.todoId)
      collect(todo?.description || '', blockIdx, 'description')
    }
  })
  noteTags.forEach((tag, tagIdx) => collect(tag, -1, `tag-${tagIdx}`))
  return matches
}
