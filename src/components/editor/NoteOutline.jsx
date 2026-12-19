import { useEffect, useState } from 'react'
import { headingLevel } from '../../lib/blockOps'
import { EDITOR_MAX_WIDTH } from '../../lib/editorLayout'

const OUTLINE_WIDTH = 176

// Thin heading list at the right of the note; shown only when it fits beside the text column.
export default function NoteOutline({ blocks, maxWidth, containerRef, onJump }) {
  const [fits, setFits] = useState(false)
  const column = EDITOR_MAX_WIDTH[maxWidth] ?? EDITOR_MAX_WIDTH.md

  useEffect(() => {
    const el = containerRef.current
    if (!el || !column) { setFits(false); return }
    const check = () => setFits(el.clientWidth - column >= 2 * (OUTLINE_WIDTH + 24))
    check()
    const ro = new ResizeObserver(check)
    ro.observe(el)
    return () => ro.disconnect()
  }, [containerRef, column])

  const headings = blocks
    .map((b, idx) => ({ idx, level: headingLevel(b.type), text: b.content.replace(/[*_`~[\]]/g, '').trim() }))
    .filter(h => h.level && h.text)
  if (!fits || headings.length < 2) return null

  return (
    <nav
      aria-label="Outline"
      className="absolute top-6 right-4 max-h-[60%] overflow-y-auto py-1 z-10"
      style={{ width: OUTLINE_WIDTH }}
    >
      {headings.map(h => (
        <button
          key={`${h.idx}-${h.text}`}
          type="button"
          onClick={() => onJump(h.idx)}
          title={h.text}
          className="block w-full truncate text-left text-label text-text-faint hover:text-text py-0.5 rounded"
          style={{ paddingLeft: (h.level - 1) * 10 }}
        >
          {h.text}
        </button>
      ))}
    </nav>
  )
}
