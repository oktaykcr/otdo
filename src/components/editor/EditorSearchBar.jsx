import { useEffect, useRef, useState } from 'react'
import { ChevronUp, ChevronDown, ChevronRight, X, CaseSensitive, WholeWord, Regex, Replace, ReplaceAll } from 'lucide-react'
import useEditorSearchStore from '../../store/editorSearchStore'

const mod = navigator.platform?.startsWith('Mac') ? '⌘' : 'Ctrl+'
const alt = navigator.platform?.startsWith('Mac') ? '⌥' : 'Alt+'

function Toggle({ on, onClick, title, children }) {
  return (
    <button
      type="button"
      onClick={onClick}
      title={title}
      aria-pressed={on}
      className={`p-0.5 rounded border transition-colors ${
        on ? 'text-accent bg-accent/15 border-accent/50' : 'text-text-faint border-transparent hover:text-text hover:bg-surface'
      }`}
    >
      {children}
    </button>
  )
}

function IconButton({ onClick, disabled, title, children }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      title={title}
      className="p-1 rounded-md text-text-faint hover:text-text hover:bg-surface2 disabled:opacity-30"
    >
      {children}
    </button>
  )
}

// VS Code style find / replace widget floating over the top-right of the editor.
// ⌘F find · ⌘⌥F replace · ⌥C case · ⌥W whole word · ⌥R regex · ⌘↵ replace all
export default function EditorSearchBar({
  query,
  onQueryChange,
  matchCount,
  matchIndex,
  onNext,
  onPrev,
  onClose,
  inputRef,
  options,
  invalid = false,
  replaceOpen = false,
  onReplaceOpenChange,
  onReplace,
}) {
  const toggle = useEditorSearchStore(s => s.toggle)
  const [replacement, setReplacement] = useState('')
  const replaceRef = useRef(null)

  useEffect(() => {
    inputRef.current?.focus()
    inputRef.current?.select()
  }, [inputRef])

  useEffect(() => {
    if (replaceOpen) replaceRef.current?.focus()
  }, [replaceOpen])

  // Shared by both inputs: option toggles and close.
  const commonKeys = (e) => {
    if (e.altKey && !e.metaKey && !e.ctrlKey) {
      const key = { KeyC: 'caseSensitive', KeyW: 'wholeWord', KeyR: 'regex' }[e.code]
      if (key) { e.preventDefault(); toggle(key); return true }
    }
    if (e.key === 'Escape') { e.preventDefault(); onClose(); return true }
    return false
  }

  const onFindKeyDown = (e) => {
    if (commonKeys(e)) return
    if (e.key === 'Enter') {
      e.preventDefault()
      e.shiftKey ? onPrev() : onNext()
    }
  }

  const onReplaceKeyDown = (e) => {
    if (commonKeys(e)) return
    if (e.key === 'Enter') {
      e.preventDefault()
      onReplace(replacement, e.metaKey || e.ctrlKey)
    }
  }

  const label = invalid ? 'Invalid regex'
    : !query.trim() ? ''
      : matchCount === 0 ? 'No results'
        : `${Math.min(matchIndex, matchCount - 1) + 1} of ${matchCount}`

  return (
    <div
      role="search"
      className="absolute top-12 right-6 z-30 flex items-start gap-1 pl-1 pr-1 py-1 rounded-lg
                 bg-surface border border-border shadow-modal"
    >
      <button
        type="button"
        onClick={() => onReplaceOpenChange(!replaceOpen)}
        title={`Toggle replace (${mod}${alt}F)`}
        className={`self-stretch px-0.5 rounded-md text-text-faint hover:text-text hover:bg-surface2 ${replaceOpen ? 'text-text' : ''}`}
      >
        {replaceOpen ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
      </button>

      <div className="flex flex-col gap-1">
        <div className="flex items-center gap-1">
          <div className={`flex items-center w-72 rounded-md bg-surface2 border ${
            invalid ? 'border-tag-important' : 'border-border focus-within:border-accent'
          }`}>
            <input
              ref={inputRef}
              type="text"
              value={query}
              onChange={e => onQueryChange(e.target.value)}
              onKeyDown={onFindKeyDown}
              placeholder="Find"
              aria-label="Find in note"
              spellCheck={false}
              className="flex-1 min-w-0 px-2 py-1 bg-transparent text-body-sm text-text placeholder:text-text-faint focus:outline-none"
            />
            <div className="flex items-center gap-0.5 pr-1">
              <Toggle on={options.caseSensitive} onClick={() => toggle('caseSensitive')} title={`Match case (${alt}C)`}>
                <CaseSensitive size={15} />
              </Toggle>
              <Toggle on={options.wholeWord} onClick={() => toggle('wholeWord')} title={`Match whole word (${alt}W)`}>
                <WholeWord size={15} />
              </Toggle>
              <Toggle on={options.regex} onClick={() => toggle('regex')} title={`Use regular expression (${alt}R)`}>
                <Regex size={15} />
              </Toggle>
            </div>
          </div>
          <span className={`text-label font-mono w-24 text-center flex-none truncate ${
            invalid || (matchCount === 0 && query.trim()) ? 'text-tag-important' : 'text-text-faint'
          }`}>
            {label}
          </span>
          <IconButton onClick={onPrev} disabled={matchCount === 0} title="Previous match (Shift+Enter)"><ChevronUp size={15} /></IconButton>
          <IconButton onClick={onNext} disabled={matchCount === 0} title="Next match (Enter)"><ChevronDown size={15} /></IconButton>
          <IconButton onClick={onClose} title="Close (Esc)"><X size={15} /></IconButton>
        </div>

        {replaceOpen && (
          <div className="flex items-center gap-1">
            <input
              ref={replaceRef}
              type="text"
              value={replacement}
              onChange={e => setReplacement(e.target.value)}
              onKeyDown={onReplaceKeyDown}
              placeholder={options.regex ? 'Replace ($1, $& …)' : 'Replace'}
              aria-label="Replace with"
              spellCheck={false}
              className="w-72 px-2 py-1 rounded-md bg-surface2 border border-border text-body-sm text-text
                         placeholder:text-text-faint focus:outline-none focus:border-accent"
            />
            <IconButton onClick={() => onReplace(replacement, false)} disabled={matchCount === 0} title="Replace (Enter)">
              <Replace size={15} />
            </IconButton>
            <IconButton onClick={() => onReplace(replacement, true)} disabled={matchCount === 0} title={`Replace all (${mod}Enter)`}>
              <ReplaceAll size={15} />
            </IconButton>
          </div>
        )}
      </div>
    </div>
  )
}
