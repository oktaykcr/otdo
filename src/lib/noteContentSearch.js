// Full-text search over note bodies for the command palette.

const clean = text => String(text || '')
  .replace(/<!--todo:[^>]*-->/g, '')
  .replace(/!\[[^\]]*\]\([^)]*\)/g, '')

// Returns [{ note, snippet, line }] for notes whose content contains q (case-insensitive).
export function findContentMatches(notes, contents, q, limit = 30) {
  const needle = String(q || '').trim().toLowerCase()
  if (needle.length < 2) return []
  const out = []
  for (const note of notes) {
    const lines = clean(contents.get(note.id)).split('\n')
    const idx = lines.findIndex(l => l.toLowerCase().includes(needle))
    if (idx === -1) continue
    const line = lines[idx].replace(/^\s*(#{1,3}|[-*]|\d+\.|>|- \[[ x]\])\s+/, '').trim()
    const at = line.toLowerCase().indexOf(needle)
    const start = Math.max(0, at - 30)
    const snippet = `${start > 0 ? '…' : ''}${line.slice(start, at + needle.length + 50)}${at + needle.length + 50 < line.length ? '…' : ''}`
    out.push({ note, snippet, line: idx })
    if (out.length >= limit) break
  }
  return out
}
