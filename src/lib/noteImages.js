import useSettingsStore from '../store/settingsStore'

// Pasted images live in one hidden folder under the notes root, so moving a note between folders keeps its links.
export const NOTE_ASSETS_DIR = '.otdo-assets'
const ASSET_SRC_RE = /^\.otdo-assets\/[\w-]+\.(png|jpe?g|gif|webp)$/i
const MIME = { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif', webp: 'image/webp' }
const EXT = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/gif': 'gif', 'image/webp': 'webp' }
const cache = new Map()

export const isPastableImage = file => !!file && !!EXT[file.type]

function readAsDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(reader.result)
    reader.onerror = () => reject(reader.error)
    reader.readAsDataURL(file)
  })
}

const notesRoot = () => (window.api?.isElectron ? useSettingsStore.getState().notesPath?.trim() : '')

// Saves a pasted image and returns the markdown src. Without a notes folder (browser dev) it is inlined.
export async function saveNoteImage(file) {
  const dataUrl = await readAsDataUrl(file)
  const root = notesRoot()
  if (!root) return dataUrl
  const src = `${NOTE_ASSETS_DIR}/${crypto.randomUUID()}.${EXT[file.type]}`
  const result = await window.api.fs.writeFile(`${root}/${src}`, dataUrl.split(',')[1], { encoding: 'base64' })
  if (!result.ok) throw new Error(result.error || 'Could not save image')
  cache.set(src, dataUrl)
  return src
}

// URL an <img> can show. Only files inside .otdo-assets are read, so a note cannot point the app at other local files.
export async function resolveNoteImageSrc(src) {
  if (/^(https?:|data:image\/)/i.test(src)) return src
  if (!ASSET_SRC_RE.test(src)) return null
  if (cache.has(src)) return cache.get(src)
  const root = notesRoot()
  if (!root) return null
  const r = await window.api.fs.readFile(`${root}/${src}`, { encoding: 'base64' })
  if (!r.ok) return null
  const url = `data:${MIME[src.split('.').pop().toLowerCase()]};base64,${r.data}`
  cache.set(src, url)
  return url
}
