// Note version history: before a note file is overwritten, its previous content is
// copied to notesPath/.otdo-history/<noteId>/<epoch-ms>.md (dot folder, so the notes scan skips it).

export const NOTE_HISTORY_DIR = '.otdo-history'
export const SNAPSHOT_INTERVAL_MS = 10 * 60 * 1000
export const MAX_VERSIONS = 50

const isElectron = typeof window !== 'undefined' && window.api?.isElectron
const lastSnapshotAt = new Map()

async function historyDir(noteId) {
  if (!isElectron || !noteId) return null
  const settings = (await window.api.store.get('settings')) || {}
  const base = settings.notesPath?.trim()
  return base ? `${base}/${NOTE_HISTORY_DIR}/${noteId}` : null
}

// Pure: should the old content be kept before writing the new one?
export function shouldSnapshot({ previous, next, lastAt, now, force = false }) {
  if (previous == null || !previous.trim() || previous === next) return false
  return force || !lastAt || now - lastAt >= SNAPSHOT_INTERVAL_MS
}

// shortcut: one snapshot per note per 10 min (plus one before every restore), so up to
// 10 min of edits can be lost between versions; lower SNAPSHOT_INTERVAL_MS if that bites.
// Electron + notesPath only; localStorage-only notes have no history.
export async function snapshotNoteVersion(noteId, filePath, nextContent, { force = false } = {}) {
  try {
    const dir = await historyDir(noteId)
    if (!dir || !filePath) return
    const now = Date.now()
    if (!force && lastSnapshotAt.has(noteId) && now - lastSnapshotAt.get(noteId) < SNAPSHOT_INTERVAL_MS) return
    const prev = await window.api.fs.readFile(filePath)
    if (!shouldSnapshot({ previous: prev.ok ? prev.data : null, next: nextContent, lastAt: lastSnapshotAt.get(noteId), now, force })) return
    const res = await window.api.fs.writeFile(`${dir}/${now}.md`, prev.data)
    if (!res.ok) return
    lastSnapshotAt.set(noteId, now)
    const old = (await listNoteVersions(noteId)).slice(MAX_VERSIONS)
    for (const v of old) await window.api.fs.deleteFile(v.path)
  } catch (err) {
    // History must never block a save.
    console.error('[OTDO] Note snapshot failed:', err)
  }
}

// Newest first: [{ path, at: Date }]
export async function listNoteVersions(noteId) {
  const dir = await historyDir(noteId)
  if (!dir) return []
  const res = await window.api.fs.listDir(dir)
  if (!res.ok) return []
  return res.data
    .filter(e => !e.isDir && /^\d+\.md$/.test(e.name))
    .map(e => ({ path: e.path, at: new Date(Number(e.name.slice(0, -3))) }))
    .sort((a, b) => b.at - a.at)
}

export async function readNoteVersion(path) {
  const res = await window.api.fs.readFile(path)
  return res.ok ? res.data : null
}

export async function deleteNoteHistory(noteId) {
  const dir = await historyDir(noteId)
  if (!dir) return
  for (const v of await listNoteVersions(noteId)) await window.api.fs.deleteFile(v.path)
  await window.api.fs.rmdir(dir)
  lastSnapshotAt.delete(noteId)
}
