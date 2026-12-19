import { useEffect, useRef, useState } from 'react'

// Badge that opens a menu of colored options (todo priority / status).
export default function BadgeMenu({ label, value, options, onPick, title, className = '', style }) {
  const [open, setOpen] = useState(false)
  const ref = useRef(null)
  useEffect(() => {
    if (!open) return
    const close = (e) => { if (!ref.current?.contains(e.target)) setOpen(false) }
    const onKey = (e) => { if (e.key === 'Escape') { e.stopPropagation(); setOpen(false) } }
    document.addEventListener('mousedown', close, true)
    document.addEventListener('keydown', onKey, true)
    return () => {
      document.removeEventListener('mousedown', close, true)
      document.removeEventListener('keydown', onKey, true)
    }
  }, [open])
  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        title={title}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={(e) => { e.stopPropagation(); setOpen(o => !o) }}
        className={`text-label px-1.5 py-0.5 rounded-md hover:brightness-125 transition ${className}`}
        style={style}
      >
        {label}
      </button>
      {open && (
        <div role="menu" className="absolute right-0 top-full mt-1 z-40 min-w-[7.5rem] py-1 rounded-lg bg-surface border border-border shadow-modal">
          {options.map(o => (
            <button
              key={o.v}
              type="button"
              role="menuitemradio"
              aria-checked={o.v === value}
              onClick={(e) => { e.stopPropagation(); setOpen(false); if (o.v !== value) onPick(o.v) }}
              className={`w-full flex items-center gap-2 px-2.5 py-1 text-left text-label capitalize hover:bg-surface2 ${
                o.v === value ? 'text-text font-semibold' : 'text-text-muted'
              }`}
            >
              <span className="w-2 h-2 rounded-full flex-none" style={{ backgroundColor: o.color }} />
              {o.label}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
