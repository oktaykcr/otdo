import { useEffect, useRef, useState } from 'react'
import { ImageOff } from 'lucide-react'
import { resolveNoteImageSrc } from '../../../lib/noteImages'

// Image on its own line. Selected with a click; Backspace/Delete removes it, Enter adds a paragraph below.
export default function ImageBlock({ block, focused, onFocus, onDelete, onEnter, onArrowUp, onArrowDown }) {
  const ref = useRef(null)
  const [url, setUrl] = useState(undefined)

  useEffect(() => {
    let alive = true
    setUrl(undefined)
    resolveNoteImageSrc(block.src).then(u => { if (alive) setUrl(u) })
    return () => { alive = false }
  }, [block.src])

  useEffect(() => {
    if (focused) ref.current?.focus()
  }, [focused])

  const onKeyDown = (e) => {
    if (e.key === 'Backspace' || e.key === 'Delete') { e.preventDefault(); onDelete() }
    else if (e.key === 'Enter') { e.preventDefault(); onEnter() }
    else if (e.key === 'ArrowUp') { e.preventDefault(); onArrowUp() }
    else if (e.key === 'ArrowDown') { e.preventDefault(); onArrowDown() }
  }

  return (
    <div
      ref={ref}
      tabIndex={0}
      onMouseDown={(e) => { e.preventDefault(); onFocus() }}
      onKeyDown={onKeyDown}
      className={`group relative inline-block max-w-full rounded-xl outline-none my-1 ${
        focused ? 'ring-2 ring-accent' : ''
      }`}
    >
      {url ? (
        <img src={url} alt={block.content || ''} draggable={false} className="block max-w-full max-h-[480px] rounded-xl" />
      ) : (
        <div className="flex items-center gap-2 px-3 py-2 rounded-xl bg-surface border border-border text-label text-text-faint">
          <ImageOff size={14} />
          {url === undefined ? 'Loading image…' : `Image not found: ${block.src.slice(0, 80)}`}
        </div>
      )}
      {focused && (
        <button
          type="button"
          title="Remove image"
          onMouseDown={(e) => { e.preventDefault(); e.stopPropagation(); onDelete() }}
          className="absolute top-2 right-2 px-2 py-0.5 rounded-md bg-primary/80 text-text-faint hover:text-tag-important text-sm"
        >
          ×
        </button>
      )}
    </div>
  )
}
