import { useMemo } from 'react'
import { formatDistanceToNow } from 'date-fns'
import { computeNoteStats, formatNoteSize } from '../../lib/noteStats'
import { formatNoteDateTime } from './EditorStatusBar'
import { EDITOR_META_HEIGHT } from '../../lib/editorLayout'

// Quiet status bar: "Edited 5 minutes ago" and the word count; the full details are in the tooltips.
export default function EditorNoteStats({ content, selectionLength = 0, createdAt, updatedAt }) {
  const stats = useMemo(() => computeNoteStats(content), [content])
  const dates = [createdAt && `Created ${formatNoteDateTime(createdAt)}`, updatedAt && `Updated ${formatNoteDateTime(updatedAt)}`]
    .filter(Boolean).join('\n')
  const details = `${formatNoteSize(stats.bytes)} · ${stats.chars.toLocaleString()} chars · ${stats.lines.toLocaleString()} lines`

  return (
    <div
      className="flex-none border-t border-border bg-surface/40 pl-6 pr-12 flex items-center justify-between gap-4 text-label text-text-faint tabular-nums select-none"
      style={{ height: EDITOR_META_HEIGHT }}
    >
      <span className="truncate" title={dates}>
        {updatedAt && `Edited ${formatDistanceToNow(new Date(updatedAt), { addSuffix: true })}`}
      </span>
      <div className="flex items-center gap-3 flex-none">
        {selectionLength > 0 && (
          <span className="text-text-muted" title="Selected text length">
            {selectionLength.toLocaleString()} selected
          </span>
        )}
        <span title={details}>
          {stats.words.toLocaleString()} word{stats.words === 1 ? '' : 's'}
        </span>
      </div>
    </div>
  )
}
