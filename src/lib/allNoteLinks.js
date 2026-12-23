import useNoteStore from '../store/noteStore'
import { collectLinks } from './noteLinks'
import { isNoteTrashed } from './noteTrash'
import { isCanvasNote } from './noteCanvas'

export async function readLinkOpens() {
  return (await window.api?.store.get('linkOpens')) || {}
}

export async function allNoteLinks() {
  const { notes, readNoteContent } = useNoteStore.getState()
  const live = notes.filter(n => !isNoteTrashed(n) && !isCanvasNote(n))
  const contents = new Map(await Promise.all(live.map(async n => [n.id, await readNoteContent(n.id)])))
  return collectLinks(live, contents, await readLinkOpens())
}
