import { useState, useCallback, useRef, useEffect, useMemo } from 'react'
import useUndoToastStore from '../../store/undoToastStore'
import Block from './blocks/Block'
import SlashMenu from './SlashMenu'
import { saveNoteImage, isPastableImage } from '../../lib/noteImages'
import { compileSearch, findRanges } from '../../lib/editorSearch'
import useEditorSearchStore from '../../store/editorSearchStore'
import { newBlock, getNumberedListIndex, createDefaultTable, insertMarkdownPaste, serializeBlocks, matchMarkdownShortcut } from '../../lib/blocks'
import {
  normalizeBlockRange,
  isBlockInRange,
  sliceBlocksByRange,
  removeBlocksByRange,
  blockIndexFromPoint,
} from '../../lib/blockSelection'
import { buildEditorViewportStyle, buildEditorColumnStyle } from '../../lib/editorLayout'
import { getEditorBasePx } from '../../lib/fontScale'
import { buildNoteTodoDisplayPlan } from '../../lib/noteTodoView'
import useTodoStore from '../../store/todoStore'
import useSettingsStore from '../../store/settingsStore'
import { buildTodoFromSlashForm } from '../../lib/todoStatus'
import { moveRange, moveRangeTo, duplicateRange, indentRange, foldedIndices, foldOwner, foldKey, headingLevel } from '../../lib/blockOps'
import MenuButton from '../common/MenuButton'
import { GripVertical, ChevronRight, ChevronDown, Type, Heading1, Heading2, Heading3, List, ListOrdered, Quote, Info, Copy, ArrowUp, ArrowDown, Trash2 } from 'lucide-react'
import { isMac } from '../../lib/platform'

const BLOCK_DRAG_MIME = 'application/x-otdo-blocks'
const TEXT_TYPES = new Set(['p', 'h1', 'h2', 'h3', 'bullet', 'numbered', 'quote', 'callout'])
const TURN_INTO = [
  { type: 'p', label: 'Text', Icon: Type },
  { type: 'h1', label: 'Heading 1', Icon: Heading1 },
  { type: 'h2', label: 'Heading 2', Icon: Heading2 },
  { type: 'h3', label: 'Heading 3', Icon: Heading3 },
  { type: 'bullet', label: 'Bullet list', Icon: List },
  { type: 'numbered', label: 'Numbered list', Icon: ListOrdered },
  { type: 'quote', label: 'Quote', Icon: Quote },
  { type: 'callout', label: 'Callout', Icon: Info },
]
// Gutter offset so its 1.6em row centres on the block's first line (heading size + top margin).
const GUTTER_TOP = { h1: '0.6em', h2: '0.98em', h3: '0.25em' }
const MOD = isMac ? '⌘' : 'Ctrl+'
const ALT = isMac ? '⌥' : 'Alt+'

// Folded headings per note, keyed by heading text (block ids change on every parse).
const foldStoreKey = noteId => `otdo-folds-${noteId}`
const loadFolds = (noteId) => {
  try { return new Set(noteId ? JSON.parse(localStorage.getItem(foldStoreKey(noteId)) || '[]') : []) } catch { return new Set() }
}
import { getSlashDateTimeInsert } from '../../lib/slashDateTime'

export default function BlockEditor({
  blocks,
  onChange,
  showLineNumbers,
  spellCheck,
  fontSize = 'md',
  paddingTop = 48,
  paddingLeft = 32,
  paddingRight = 32,
  paddingBottom = 128,
  maxWidth = 'md',
  align = 'center',
  showBounds = false,
  activeMatch = null,
  matchBlockIndices = [],
  searchQuery = '',
  onSelectionLengthChange,
  activeNoteId = null,
  onOpenNote,
  embedded = false,
  isActiveEditor = true,
  selectionApiRef = null,
  blockApiRef = null,
}) {
  const [focusIdx, setFocusIdx] = useState(0)
  const [focusCursorAt, setFocusCursorAt] = useState('end')
  const [slashMenu, setSlashMenu] = useState(null)
  const [lineSelection, setLineSelection] = useState(null)
  const containerRef = useRef(null)
  const dragSelectRef = useRef(null)
  const lineSelectionRef = useRef(null)
  const selectionAnchorRef = useRef(null)
  const blocksRef = useRef(blocks)
  const focusIdxRef = useRef(0)
  focusIdxRef.current = focusIdx
  const [folded, setFolded] = useState(() => loadFolds(activeNoteId))
  const [dropTo, setDropTo] = useState(null)
  const dragRangeRef = useRef(null)

  useEffect(() => {
    lineSelectionRef.current = lineSelection
  }, [lineSelection])

  useEffect(() => {
    blocksRef.current = blocks
  }, [blocks])

  useEffect(() => {
    setLineSelection(null)
    dragSelectRef.current = null
    selectionAnchorRef.current = null
    setFolded(loadFolds(activeNoteId))
  }, [activeNoteId])

  // shortcut: folds are keyed by heading text, so two identical headings fold together.
  const saveFolds = useCallback((next) => {
    setFolded(next)
    if (!activeNoteId) return
    try { localStorage.setItem(foldStoreKey(activeNoteId), JSON.stringify([...next])) } catch { /* ignore */ }
  }, [activeNoteId])

  useEffect(() => {
    if (!lineSelection || !isActiveEditor || !containerRef.current) return
    const root = containerRef.current
    if (!root.hasAttribute('tabindex')) root.tabIndex = -1
    root.focus({ preventScroll: true })
  }, [lineSelection, isActiveEditor])
  const addTodo = useTodoStore(s => s.addTodo)
  const todos = useTodoStore(s => s.todos)
  const showDoneTodos = useSettingsStore(s => s.showDoneTodos)
  const showCancelledTodos = useSettingsStore(s => s.showCancelledTodos)
  const noteTodoFilter = useSettingsStore(s => s.noteTodoFilter)
  const noteTodoSort = useSettingsStore(s => s.noteTodoSort)

  const displayPlan = useMemo(
    () => buildNoteTodoDisplayPlan(blocks, todos, {
      filter: noteTodoFilter,
      sortBy: noteTodoSort,
      showDoneTodos,
      showCancelledTodos,
    }),
    [blocks, todos, noteTodoFilter, noteTodoSort, showDoneTodos, showCancelledTodos]
  )

  // Moving / folding by index only makes sense while blocks show in document order.
  const canReorder = displayPlan.every((p, i) => p.sourceBlockIdx === i)
  const hiddenByFold = useMemo(
    () => (canReorder ? foldedIndices(blocks, folded) : new Set()),
    [canReorder, blocks, folded]
  )
  const hiddenRef = useRef(hiddenByFold)
  hiddenRef.current = hiddenByFold
  const canReorderRef = useRef(canReorder)
  canReorderRef.current = canReorder

  const toggleFold = useCallback((block) => {
    const next = new Set(folded)
    const key = foldKey(block)
    if (next.has(key)) next.delete(key)
    else next.add(key)
    saveFolds(next)
  }, [folded, saveFolds])

  // Opens every fold that hides block idx (used by search, outline and arrow keys).
  const revealBlock = useCallback((idx) => {
    const current = blocksRef.current || []
    let next = null
    let owner = foldOwner(current, next || folded, idx)
    while (owner !== -1) {
      next = new Set(next || folded)
      next.delete(foldKey(current[owner]))
      owner = foldOwner(current, next, idx)
    }
    if (next) saveFolds(next)
  }, [folded, saveFolds])

  const nextVisible = useCallback((idx, dir) => {
    let i = idx + dir
    while (i >= 0 && i < blocks.length && hiddenByFold.has(i)) i += dir
    return Math.max(0, Math.min(blocks.length - 1, i))
  }, [blocks.length, hiddenByFold])

  const focusBlock = useCallback((idx, cursor = 'end') => {
    setLineSelection(null)
    setFocusCursorAt(cursor)
    setFocusIdx(idx)
  }, [])

  const updateBlock = useCallback((idx, updated) => {
    const next = [...blocks]
    const current = blocks[idx]
    if (!current) return

    const shortcut = matchMarkdownShortcut(updated.content, current.type)
    if (shortcut) {
      setSlashMenu(null)
      if (shortcut.type === 'divider') {
        next.splice(idx, 1, { ...current, type: 'divider', content: '' }, newBlock('p'))
        onChange(next)
        focusBlock(idx + 1, 'start')
        return
      }
      next[idx] = {
        ...current,
        ...updated,
        type: shortcut.type,
        content: shortcut.content,
        ...shortcut.extra,
      }
      onChange(next)
      focusBlock(idx, 'start')
      return
    }

    // Detect slash typed at start of empty block
    if (
      updated.type !== 'todo' &&
      updated.type !== 'table' &&
      updated.content?.endsWith('/') &&
      (updated.content === '/' || current.content === '')
    ) {
      // Get approximate position from the block DOM element
      const el  = containerRef.current?.querySelector(`[data-block-index="${idx}"]`)
      const rect = el?.getBoundingClientRect()
      const pos  = rect
        ? { top: rect.bottom + 4, left: rect.left }
        : { top: 200, left: 200 }

      // Remove the slash from content
      next[idx] = { ...updated, content: updated.content.slice(0, -1) }
      onChange(next)
      setSlashMenu({ position: pos, query: '', blockIdx: idx })
      return
    }

    // If menu is open and user keeps typing after /
    if (slashMenu && slashMenu.blockIdx === idx) {
      const typed = updated.content.slice(blocks[idx].content.length - (slashMenu.typedBefore?.length || 0))
      // If backspace removes past slash start, close menu
      if (updated.content.length < (slashMenu.originalContent?.length || 0)) {
        setSlashMenu(null)
      } else {
        const q = updated.content.slice(slashMenu.originalContent?.length || updated.content.length)
        setSlashMenu(m => ({ ...m, query: q }))
      }
    }

    next[idx] = updated
    onChange(next)
  }, [blocks, onChange, slashMenu, focusBlock])

  const selectAllLines = useCallback(() => {
    if (!blocksRef.current?.length) return
    selectionAnchorRef.current = 0
    setLineSelection({ start: 0, end: blocksRef.current.length - 1 })
  }, [])

  const copyLineSelection = useCallback(async () => {
    const current = blocksRef.current || []
    const range = lineSelectionRef.current
    const selected = range ? sliceBlocksByRange(current, range) : current
    const text = serializeBlocks(selected)
    await navigator.clipboard.writeText(text)
    return text.length
  }, [])

  const removeLineSelection = useCallback(() => {
    const current = blocksRef.current || []
    const range = lineSelectionRef.current || (current.length
      ? { start: 0, end: current.length - 1 }
      : null)
    const { blocks: next, focusIdx: nextFocus } = removeBlocksByRange(current, range, newBlock)
    onChange(next)
    setLineSelection(null)
    setFocusCursorAt('start')
    setFocusIdx(nextFocus)
  }, [onChange])

  // A range that ends on a folded heading carries its hidden section along.
  const withFolded = (r) => {
    let end = Math.max(r.start, r.end)
    while (hiddenRef.current.has(end + 1)) end++
    return { start: Math.min(r.start, r.end), end }
  }

  // Up / down one visible step; a folded section counts as one step. Returns the new range or null.
  const moveBlocks = useCallback((range, dir) => {
    if (!canReorderRef.current) return null
    const cur = blocksRef.current || []
    const hidden = hiddenRef.current
    const r = withFolded(range)
    let delta
    if (dir < 0) {
      let i = r.start - 1
      while (i >= 0 && hidden.has(i)) i--
      if (i < 0) return null
      delta = i - r.start
    } else {
      let i = r.end + 1
      if (i >= cur.length) return null
      while (hidden.has(i + 1)) i++
      delta = i - r.end
    }
    const res = moveRange(cur, r, delta)
    if (!res) return null
    onChange(res.blocks)
    return res.range
  }, [onChange])

  const duplicateBlocks = useCallback((range) => {
    if (!canReorderRef.current) return null
    const res = duplicateRange(blocksRef.current || [], withFolded(range), () => newBlock('p').id)
    onChange(res.blocks)
    return res.range
  }, [onChange])

  // After a move / duplicate: keep the caret in a text block, otherwise line-select the result.
  const landOn = useCallback((range, caret, keepSelection) => {
    const block = blocksRef.current?.[range.start]
    if (keepSelection || range.end > range.start || !TEXT_TYPES.has(block?.type)) {
      selectionAnchorRef.current = range.start
      setLineSelection(range)
      return
    }
    setLineSelection(null)
    setFocusIdx(range.start)
    // React may re-insert the moved textarea, which drops focus; put it back.
    requestAnimationFrame(() => {
      const ta = containerRef.current?.querySelector(`[data-block-index="${range.start}"] textarea`)
      if (!ta) return
      ta.focus()
      const pos = typeof caret === 'number' ? Math.min(caret, ta.value.length) : ta.value.length
      ta.setSelectionRange(pos, pos)
    })
  }, [])

  const copyBlockText = useCallback((idx) => {
    navigator.clipboard.writeText(serializeBlocks([blocksRef.current[idx]])).catch(() => {})
  }, [])

  useEffect(() => {
    if (!blockApiRef) return
    blockApiRef.current = {
      reveal: (idx) => {
        revealBlock(idx)
        requestAnimationFrame(() => {
          containerRef.current?.querySelector(`[data-block-index="${idx}"]`)?.scrollIntoView({ block: 'start', behavior: 'smooth' })
          focusBlock(idx, 'end')
        })
      },
    }
  }, [blockApiRef, revealBlock, focusBlock])

  useEffect(() => {
    if (!selectionApiRef || !isActiveEditor) return
    selectionApiRef.current = {
      selectAll: selectAllLines,
      removeAll: removeLineSelection,
      copy: copyLineSelection,
      hasSelection: () => !!lineSelectionRef.current,
    }
    return () => {
      if (selectionApiRef.current?.selectAll === selectAllLines) {
        selectionApiRef.current = null
      }
    }
  }, [selectionApiRef, isActiveEditor, selectAllLines, removeLineSelection, copyLineSelection])

  useEffect(() => {
    if (!isActiveEditor) return

    const onMove = (e) => {
      const drag = dragSelectRef.current
      if (!drag || e.buttons !== 1) return
      const idx = blockIndexFromPoint(e.clientX, e.clientY, containerRef.current)
      if (idx == null) return
      if (idx !== drag.anchorIdx || drag.crossed) {
        if (!drag.crossed) {
          drag.crossed = true
          const active = document.activeElement
          if (active && containerRef.current?.contains(active)) active.blur()
        }
        setLineSelection(normalizeBlockRange(drag.anchorIdx, idx))
      }
    }

    const onUp = () => {
      dragSelectRef.current = null
    }

    window.addEventListener('mousemove', onMove)
    window.addEventListener('mouseup', onUp)
    return () => {
      window.removeEventListener('mousemove', onMove)
      window.removeEventListener('mouseup', onUp)
    }
  }, [isActiveEditor])

  useEffect(() => {
    if (!isActiveEditor) return

    const onKeyDown = (e) => {
      const root = containerRef.current
      const active = document.activeElement
      const inside = !!root && (active === root || root.contains(active))
      const range = lineSelectionRef.current

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'a') {
        if (!inside) return
        e.preventDefault()
        selectAllLines()
        return
      }

      if (!inside) return
      const blockEl = active?.closest?.('[data-block-index]')
      const target = range || (blockEl ? { start: Number(blockEl.dataset.blockIndex), end: Number(blockEl.dataset.blockIndex) } : null)
      const caret = active instanceof HTMLTextAreaElement ? active.selectionStart : 'end'

      // ⌥↑ / ⌥↓ move the line (or selected lines)
      if (target && e.altKey && !e.metaKey && !e.ctrlKey && !e.shiftKey && (e.key === 'ArrowUp' || e.key === 'ArrowDown')) {
        e.preventDefault()
        e.stopPropagation()
        const moved = moveBlocks(target, e.key === 'ArrowUp' ? -1 : 1)
        if (moved) landOn(moved, caret, !!range)
        return
      }

      // ⌘D duplicates the line (or selected lines)
      if (target && (e.metaKey || e.ctrlKey) && !e.shiftKey && !e.altKey && e.key.toLowerCase() === 'd') {
        e.preventDefault()
        e.stopPropagation()
        const copy = duplicateBlocks(target)
        if (copy) landOn(copy, caret, !!range)
        return
      }

      if (!range) return

      // Tab / ⇧Tab indent every selected list item
      if (e.key === 'Tab' && !e.metaKey && !e.ctrlKey && !e.altKey) {
        e.preventDefault()
        e.stopPropagation()
        const next = indentRange(blocksRef.current || [], range, e.shiftKey ? -1 : 1)
        if (next) onChange(next)
        return
      }

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'c') {
        e.preventDefault()
        copyLineSelection()
        return
      }

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'x') {
        e.preventDefault()
        copyLineSelection().then(() => removeLineSelection())
        return
      }

      if (e.key === 'Backspace' || e.key === 'Delete') {
        e.preventDefault()
        removeLineSelection()
      }

      if (e.key === 'Escape') {
        e.preventDefault()
        setLineSelection(null)
      }
    }

    document.addEventListener('keydown', onKeyDown, true)
    return () => document.removeEventListener('keydown', onKeyDown, true)
  }, [isActiveEditor, selectAllLines, copyLineSelection, removeLineSelection, moveBlocks, duplicateBlocks, landOn, onChange])

  const handleBlockMouseDown = useCallback((sourceIdx, e) => {
    if (e.button !== 0) return
    if (e.target.closest('button, a, input, [data-inline-format-toolbar]')) return

    if (e.shiftKey) {
      const anchor = selectionAnchorRef.current ?? focusIdx
      selectionAnchorRef.current = anchor
      setLineSelection(normalizeBlockRange(anchor, sourceIdx))
      e.preventDefault()
      return
    }

    selectionAnchorRef.current = sourceIdx
    dragSelectRef.current = { anchorIdx: sourceIdx, crossed: false }
    if (lineSelectionRef.current) setLineSelection(null)
  }, [focusIdx])

  const handlePasteMarkdown = useCallback((idx, start, end, text) => {
    const result = insertMarkdownPaste(blocks, idx, start, end, text)
    if (!result) return false
    setLineSelection(null)
    onChange(result.blocks)
    focusBlock(result.focusIdx, result.cursor)
    return true
  }, [blocks, onChange, focusBlock])

  // Pasted / dropped images: saved under the notes folder, inserted as image blocks plus a paragraph to keep typing in.
  const handlePasteImage = useCallback(async (idx, files) => {
    const srcs = []
    for (const file of [].concat(files)) {
      try {
        srcs.push(await saveNoteImage(file))
      } catch (err) {
        console.error('[OTDO] Could not add image:', err)
      }
    }
    if (!srcs.length) return
    const current = blocksRef.current || []
    const anchor = current[idx]
    const replace = anchor?.type === 'p' && !anchor.content.trim()
    const inserted = [...srcs.map(src => newBlock('image', '', { src })), newBlock('p')]
    const start = replace ? idx : idx + 1
    const next = [...current.slice(0, start), ...inserted, ...current.slice(idx + 1)]
    setLineSelection(null)
    onChange(next)
    focusBlock(start + srcs.length, 'start')
  }, [onChange, focusBlock])

  // Drag & drop images: dropped below the block under the pointer (or at the end).
  const [dropActive, setDropActive] = useState(false)
  const hasFiles = e => [...(e.dataTransfer?.types || [])].includes('Files')
  // Block drag from the ⠿ handle: drop line goes before block `dropTo`.
  const startBlockDrag = useCallback((idx, e) => {
    const sel = lineSelectionRef.current
    const range = withFolded(sel && isBlockInRange(idx, sel) ? sel : { start: idx, end: idx })
    dragRangeRef.current = range
    e.dataTransfer.effectAllowed = 'move'
    e.dataTransfer.setData(BLOCK_DRAG_MIME, JSON.stringify(range))
    const row = containerRef.current?.querySelector(`[data-block-index="${idx}"]`)
    if (row) e.dataTransfer.setDragImage(row, 0, 0)
  }, [])
  // First visible row whose middle is below the pointer; past the last row → end.
  const dropIndexAt = (e) => {
    for (const row of containerRef.current?.querySelectorAll('[data-block-index]') || []) {
      const rect = row.getBoundingClientRect()
      if (e.clientY < rect.top + rect.height / 2) return Number(row.dataset.blockIndex)
    }
    return blocksRef.current.length
  }
  const isBlockDrag = e => [...(e.dataTransfer?.types || [])].includes(BLOCK_DRAG_MIME)
  const handleBlockDragOver = useCallback((e) => {
    if (!isBlockDrag(e) || !dragRangeRef.current) return false
    e.preventDefault()
    e.dataTransfer.dropEffect = 'move'
    const to = dropIndexAt(e)
    setDropTo(prev => (prev === to ? prev : to))
    return true
  }, [])
  const endBlockDrag = useCallback(() => {
    dragRangeRef.current = null
    setDropTo(null)
  }, [])
  const handleBlockDrop = useCallback((e) => {
    if (!isBlockDrag(e) || !dragRangeRef.current) return false
    e.preventDefault()
    const range = dragRangeRef.current
    const res = moveRangeTo(blocksRef.current || [], range, dropIndexAt(e))
    endBlockDrag()
    if (res) {
      onChange(res.blocks)
      selectionAnchorRef.current = res.range.start
      setLineSelection(res.range)
    }
    return true
  }, [onChange, endBlockDrag])

  const handleDragOver = useCallback((e) => {
    if (handleBlockDragOver(e)) return
    if (!hasFiles(e)) return
    e.preventDefault()
    e.dataTransfer.dropEffect = 'copy'
    setDropActive(true)
  }, [handleBlockDragOver])
  const handleDrop = useCallback(async (e) => {
    if (handleBlockDrop(e)) return
    if (!hasFiles(e)) return
    e.preventDefault()
    setDropActive(false)
    const images = [...e.dataTransfer.files].filter(isPastableImage)
    if (!images.length) return
    const target = e.target.closest?.('[data-block-index]')
    const idx = target ? Number(target.dataset.blockIndex) : Math.max(0, (blocksRef.current?.length || 1) - 1)
    await handlePasteImage(idx, images)
  }, [handlePasteImage, handleBlockDrop])

  // undo: { message, before } from a todo delete / move → offer an Undo toast that puts the block back.
  const deleteBlock = useCallback((idx, undo) => {
    setLineSelection(null)
    if (undo?.message) {
      const removed = blocks[idx]
      useUndoToastStore.getState().show(undo.message, async () => {
        await undo.before?.()
        // shortcut: reinserts into this editor's latest blocks; if the note was closed meanwhile
        // the block goes into its draft only. Fine for a 6 s window.
        const cur = blocksRef.current || []
        const at = Math.min(idx, cur.length)
        onChange([...cur.slice(0, at), removed, ...cur.slice(at)])
      })
    }
    if (blocks.length === 1) {
      onChange([newBlock('p')])
      focusBlock(0)
      return
    }
    const next = blocks.filter((_, i) => i !== idx)
    onChange(next)
    focusBlock(Math.max(0, idx - 1))
  }, [blocks, onChange, focusBlock])

  const insertAfter = useCallback((idx, type = 'p', cursor = 'start') => {
    const nb   = newBlock(type)
    const next = [...blocks.slice(0, idx + 1), nb, ...blocks.slice(idx + 1)]
    onChange(next)
    focusBlock(idx + 1, cursor)
  }, [blocks, onChange, focusBlock])

  const handleLineGapClick = useCallback((idx) => {
    const nextIdx = idx + 1
    if (nextIdx < blocks.length) {
      focusBlock(nextIdx, 'start')
      return
    }
    insertAfter(idx, 'p', 'start')
  }, [blocks.length, focusBlock, insertAfter])

  const changeType = useCallback((idx, type) => {
    const next = [...blocks]
    next[idx] = { ...blocks[idx], type, ...(type === 'callout' && !blocks[idx].variant ? { variant: 'info' } : {}) }
    onChange(next)
    focusBlock(idx)
  }, [blocks, onChange, focusBlock])

  const handleMenuSelect = useCallback(async ({ type: selType, insert, insertType, data }) => {
    if (!slashMenu) return
    const idx = slashMenu.blockIdx
    setSlashMenu(null)

    if (selType === 'divider') {
      const nb = newBlock('divider')
      const next = [...blocks]
      next.splice(idx, 1, nb, newBlock('p'))
      onChange(next)
      focusBlock(idx + 1, 'start')
      return
    }

    if (selType === 'block') {
      const next = [...blocks]
      next[idx] = newBlock('code', '', { lang: '' })
      onChange(next)
      focusBlock(idx)
      return
    }

    if (selType === 'table') {
      const next = [...blocks]
      next[idx] = newBlock('table', '', { rows: createDefaultTable(2, 2) })
      onChange(next)
      focusBlock(idx)
      return
    }

    if (selType === 'todo-create') {
      const payload = buildTodoFromSlashForm(data)
      const t = await addTodo(payload)
      const nb = newBlock('todo', data.title, { todoId: t.id })
      const next = [...blocks]
      next[idx] = nb
      onChange(next)
      focusBlock(idx)
      return
    }

    if (selType === 'link-create') {
      const { label, href } = data
      const md = `[${label}](${href})`
      const next = [...blocks]
      next[idx] = { ...blocks[idx], type: 'p', content: md }
      onChange(next)
      focusBlock(idx)
      return
    }

    if (selType === 'insert-today' || selType === 'insert-date' || selType === 'insert-time') {
      const kind = selType.replace('insert-', '')
      const text = getSlashDateTimeInsert(kind)
      const next = [...blocks]
      next[idx] = { ...blocks[idx], type: 'p', content: text }
      onChange(next)
      focusBlock(idx)
      return
    }

    // Line / type change
    const targetType = insertType || selType
    const next = [...blocks]
    next[idx] = { ...blocks[idx], type: targetType, ...(targetType === 'callout' ? { variant: 'info' } : {}) }
    onChange(next)
    focusBlock(idx)
  }, [slashMenu, blocks, onChange, addTodo, focusBlock])

  useEffect(() => {
    if (activeMatch && hiddenRef.current.has(activeMatch.blockIdx)) revealBlock(activeMatch.blockIdx)
  }, [activeMatch, revealBlock])

  useEffect(() => {
    if (!activeMatch || !blocks?.length) return
    containerRef.current?.querySelector(`[data-block-index="${activeMatch.blockIdx}"]`)?.scrollIntoView({ behavior: 'smooth', block: 'nearest' })
  }, [activeMatch, blocks?.length])

  useEffect(() => {
    if (!onSelectionLengthChange) return

    const readSelection = () => {
      const range = lineSelectionRef.current
      if (range) {
        const selected = sliceBlocksByRange(blocksRef.current || [], range)
        onSelectionLengthChange(serializeBlocks(selected).length)
        return
      }
      const root = containerRef.current
      const el = document.activeElement
      if (!root?.contains(el)) {
        onSelectionLengthChange(0)
        return
      }
      if (el instanceof HTMLTextAreaElement || el instanceof HTMLInputElement) {
        onSelectionLengthChange(Math.abs(el.selectionEnd - el.selectionStart))
        return
      }
      onSelectionLengthChange(0)
    }

    document.addEventListener('selectionchange', readSelection)
    document.addEventListener('mouseup', readSelection)
    document.addEventListener('keyup', readSelection)
    readSelection()

    return () => {
      document.removeEventListener('selectionchange', readSelection)
      document.removeEventListener('mouseup', readSelection)
      document.removeEventListener('keyup', readSelection)
    }
  }, [onSelectionLengthChange, blocks.length, lineSelection])

  const columnRef = useRef(null)
  const searchOptions = useEditorSearchStore()
  // Highlight the matched words inside rendered block text (CSS Custom Highlight API).
  useEffect(() => {
    if (!CSS.highlights) return
    const re = compileSearch(searchQuery, searchOptions)
    const root = columnRef.current
    if (!re || !root) { CSS.highlights.delete('otdo-search'); return }
    const ranges = []
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT)
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      for (const [start, end] of findRanges(node.data, re)) {
        const r = new Range()
        r.setStart(node, start)
        r.setEnd(node, end)
        ranges.push(r)
      }
    }
    CSS.highlights.set('otdo-search', new Highlight(...ranges))
    return () => CSS.highlights.delete('otdo-search')
  }, [searchQuery, searchOptions, blocks, focusIdx])

  if (!blocks?.length) return null

  const viewportStyle = embedded ? undefined : buildEditorViewportStyle({
    paddingTop,
    paddingLeft,
    paddingRight,
    paddingBottom,
    align,
  })

  const columnStyle = embedded ? undefined : buildEditorColumnStyle({ maxWidth })

  const matchSet = new Set(matchBlockIndices)
  const editorBasePx = getEditorBasePx(fontSize)

  const blocksColumn = (
    <div
      ref={columnRef}
      className={`space-y-0.5 ${
        showBounds
          ? 'border border-dashed border-accent/40 rounded-xl bg-surface/10 px-3 py-2 shadow-[inset_0_0_0_1px_rgb(var(--c-accent)/0.06)]'
          : ''
      }`}
      style={embedded ? { fontSize: `${editorBasePx}px` } : { ...columnStyle, fontSize: `${editorBasePx}px` }}
    >
        {displayPlan.map(({ displayBlock, blockIdx, sourceBlockIdx, hidden }, planIdx) => {
          if (hidden || hiddenByFold.has(sourceBlockIdx)) return null

          const isLastVisible = !displayPlan.slice(planIdx + 1).some(item => !item.hidden && !hiddenByFold.has(item.sourceBlockIdx))
          const isHeading = canReorder && headingLevel(displayBlock.type) > 0
          const isFolded = isHeading && folded.has(foldKey(displayBlock))
          const blockMenu = [
            ...(TEXT_TYPES.has(displayBlock.type)
              ? TURN_INTO.map(t => ({ label: t.label, Icon: t.Icon, active: displayBlock.type === t.type, onClick: () => changeType(sourceBlockIdx, t.type) }))
                .concat('divider')
              : []),
            { label: 'Duplicate', Icon: Copy, hint: `${MOD}D`, disabled: !canReorder, onClick: () => { const r = duplicateBlocks({ start: sourceBlockIdx, end: sourceBlockIdx }); if (r) landOn(r, 'end') } },
            { label: 'Move up', Icon: ArrowUp, hint: `${ALT}↑`, disabled: !canReorder, onClick: () => { const r = moveBlocks({ start: sourceBlockIdx, end: sourceBlockIdx }, -1); if (r) landOn(r, 'end') } },
            { label: 'Move down', Icon: ArrowDown, hint: `${ALT}↓`, disabled: !canReorder, onClick: () => { const r = moveBlocks({ start: sourceBlockIdx, end: sourceBlockIdx }, 1); if (r) landOn(r, 'end') } },
            { label: 'Copy text', Icon: Copy, onClick: () => copyBlockText(sourceBlockIdx) },
            'divider',
            { label: 'Delete', Icon: Trash2, danger: true, onClick: () => deleteBlock(sourceBlockIdx, { message: 'Line deleted' }) },
          ]

          const lineSelected = isBlockInRange(sourceBlockIdx, lineSelection)

          return (
          <div key={displayBlock.id}>
          <div
            data-block
            data-block-index={sourceBlockIdx}
            onMouseDown={e => handleBlockMouseDown(sourceBlockIdx, e)}
            className={`group/row relative flex items-start gap-0 rounded-lg transition-colors ${
              lineSelected
                ? 'bg-accent/25 ring-1 ring-accent/30'
                : activeMatch?.blockIdx === blockIdx
                  ? 'ring-2 ring-accent/60 bg-accent/10'
                  : matchSet.has(blockIdx)
                    ? 'bg-accent/5'
                    : ''
            }`}
          >
            {dropTo === sourceBlockIdx && (
              <div className="pointer-events-none absolute -top-[3px] left-0 right-0 h-0.5 rounded bg-accent" aria-hidden />
            )}
            {/* Gutter: drag handle + block menu, and the fold arrow on headings */}
            <div
              className="absolute right-full flex items-center gap-0.5 pr-1 h-[1.6em]"
              style={{ fontSize: `${editorBasePx}px`, top: GUTTER_TOP[displayBlock.type] || 0 }}
            >
              <div className="opacity-0 group-hover/row:opacity-100 focus-within:opacity-100 transition-opacity">
                <MenuButton
                  icon={<GripVertical size={14} />}
                  title={canReorder ? 'Drag to move · click for options' : 'Block options'}
                  align="left"
                  items={blockMenu}
                  buttonClassName="p-0.5 rounded text-text-faint hover:text-text hover:bg-surface2 cursor-grab active:cursor-grabbing"
                  buttonProps={{
                    draggable: canReorder,
                    onDragStart: e => startBlockDrag(sourceBlockIdx, e),
                    onDragEnd: endBlockDrag,
                    'data-block-handle': '',
                  }}
                />
              </div>
              {isHeading && (
                <button
                  type="button"
                  onClick={() => toggleFold(displayBlock)}
                  title={isFolded ? 'Expand section' : 'Collapse section'}
                  aria-label={isFolded ? 'Expand section' : 'Collapse section'}
                  aria-expanded={!isFolded}
                  className={`p-0.5 rounded text-text-faint hover:text-text hover:bg-surface2 transition-opacity ${
                    isFolded ? 'opacity-100' : 'opacity-0 group-hover/row:opacity-100 focus:opacity-100'
                  }`}
                >
                  {isFolded ? <ChevronRight size={14} /> : <ChevronDown size={14} />}
                </button>
              )}
            </div>
            {showLineNumbers && (
              <span
                className="w-8 flex-none text-right pr-3 pt-0.5 text-[0.75em] text-text-faint/70
                           font-mono tabular-nums select-none leading-relaxed"
                aria-hidden
              >
                {blockIdx + 1}
              </span>
            )}
            <div className="flex-1 min-w-0">
              <Block
                block={displayBlock}
                searchQuery={searchQuery}
                searchHit={!!searchQuery.trim() && matchSet.has(blockIdx)}
                index={sourceBlockIdx}
                listNumber={getNumberedListIndex(blocks, blockIdx)}
                focused={focusIdx === sourceBlockIdx && !lineSelection}
                cursorAt={focusIdx === sourceBlockIdx && !lineSelection ? focusCursorAt : undefined}
                spellCheck={spellCheck}
                onFocus={() => setFocusIdx(sourceBlockIdx)}
                onChange={updated => updateBlock(sourceBlockIdx, updated)}
                onDelete={undo => deleteBlock(sourceBlockIdx, undo)}
                onEnter={() => {
                  const cont = ['bullet','numbered'].includes(displayBlock.type) ? displayBlock.type : 'p'
                  insertAfter(sourceBlockIdx, cont)
                }}
                onArrowUp={() => focusBlock(nextVisible(sourceBlockIdx, -1), 'end')}
                onArrowDown={() => focusBlock(nextVisible(sourceBlockIdx, 1), 'start')}
                onTypeChange={type => changeType(sourceBlockIdx, type)}
                onPasteMarkdown={(start, end, text) =>
                  handlePasteMarkdown(sourceBlockIdx, start, end, text)
                }
                onPasteImage={file => handlePasteImage(sourceBlockIdx, file)}
                activeNoteId={activeNoteId}
                onOpenNote={onOpenNote}
              />
            </div>
          </div>
          {isFolded && (
            <button
              type="button"
              onClick={() => toggleFold(displayBlock)}
              className="ml-1 mt-0.5 px-1.5 rounded text-label text-text-faint hover:text-text hover:bg-surface2"
            >
              ⋯ folded
            </button>
          )}
          {!isLastVisible && (
            <div
              className="min-h-[1.25em] cursor-text"
              aria-hidden
              onMouseDown={(e) => {
                e.preventDefault()
                handleLineGapClick(sourceBlockIdx)
              }}
            />
          )}
          </div>
          )
        })}

        {dropTo === blocks.length && (
          <div className="pointer-events-none h-0.5 rounded bg-accent" aria-hidden />
        )}
        {/* Click-to-add below last block */}
        <div
          className="min-h-[4rem] cursor-text flex-1"
          onMouseDown={(e) => {
            e.preventDefault()
            const lastIdx = blocks.length - 1
            const last = blocks[lastIdx]
            if (last.content.trim()) {
              insertAfter(lastIdx, 'p', 'start')
            } else {
              focusBlock(lastIdx, 'start')
            }
          }}
        />
    </div>
  )

  return (
    <div
      ref={containerRef}
      tabIndex={-1}
      onDragOver={handleDragOver}
      onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) { setDropActive(false); setDropTo(null) } }}
      onDrop={handleDrop}
      className={`${embedded ? 'relative outline-none' : 'flex-1 min-h-0 overflow-y-auto relative outline-none'} ${
        dropActive ? 'ring-2 ring-accent/60 ring-offset-4 ring-offset-primary rounded-xl' : ''
      }`}
    >
      {embedded ? blocksColumn : (
        <div style={viewportStyle}>
          {blocksColumn}
        </div>
      )}

      {slashMenu && (
        <SlashMenu
          position={slashMenu.position}
          query={slashMenu.query}
          onSelect={handleMenuSelect}
          onClose={() => setSlashMenu(null)}
        />
      )}
    </div>
  )
}
