// Most recently opened note ids (newest first), kept in localStorage for the command palette.
const KEY = 'otdo-recent-notes'
const MAX = 20

export function getRecentNoteIds() {
  try {
    const ids = JSON.parse(localStorage.getItem(KEY) || '[]')
    return Array.isArray(ids) ? ids : []
  } catch {
    return []
  }
}

export function pushRecentNote(id) {
  if (!id) return
  try {
    localStorage.setItem(KEY, JSON.stringify([id, ...getRecentNoteIds().filter(x => x !== id)].slice(0, MAX)))
  } catch {
    // storage full / unavailable: recents are a convenience only
  }
}
