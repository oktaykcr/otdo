// Links written in notes, for the quick panel's Links tab and the command palette.
import { normalizeLinkUrl } from './openExternalLink.js'

// [title](url) — not images — or a bare http(s) URL.
const LINK_RE = /(!?)\[([^\]]*)\]\(\s*((?:[^()\s]|\([^()\s]*\))+)\s*\)|(https?:\/\/[^\s<>"'`\]]+)/g

export function extractLinks(content) {
  const out = []
  for (const [, image, title, target, bare] of String(content || '').matchAll(LINK_RE)) {
    if (image) continue
    let url = target ?? bare.replace(/[.,;:!?*_~]+$/, '')
    // "(see https://x.com)" must not keep the closing bracket.
    while (bare && url.endsWith(')') && url.split(')').length > url.split('(').length) url = url.slice(0, -1)
    url = normalizeLinkUrl(url)
    if (!/^(https?:\/\/|mailto:)/i.test(url)) continue
    out.push({ url, title: (title || '').trim() })
  }
  return out
}

// One entry per URL. Most opened first, then most recently opened, then the newest note.
export function collectLinks(notes, contents, opens = {}) {
  const byUrl = new Map()
  const newestFirst = [...notes].sort((a, b) => String(b.updatedAt || '').localeCompare(String(a.updatedAt || '')))
  for (const note of newestFirst) {
    for (const { url, title } of extractLinks(contents.get(note.id))) {
      const seen = byUrl.get(url)
      if (!seen) byUrl.set(url, { url, title, noteId: note.id, noteName: note.name })
      else if (!seen.title) seen.title = title
    }
  }
  const count = l => opens[l.url]?.n || 0
  const last = l => opens[l.url]?.last || 0
  return [...byUrl.values()].sort((a, b) => count(b) - count(a) || last(b) - last(a))
}

// Every word of the query must appear in the title, address or note name.
export function filterLinks(links, query) {
  const words = String(query || '').toLocaleLowerCase().split(/\s+/).filter(Boolean)
  if (!words.length) return links
  return links.filter(l => {
    const text = `${l.title} ${l.url} ${l.noteName}`.toLocaleLowerCase()
    return words.every(w => text.includes(w))
  })
}
