import { useEffect, useLayoutEffect, useRef, useState } from 'react'

// Icon button that opens a small menu of actions; closes on pick, outside click or Esc.
// items: [{ label, Icon, onClick, danger, active, disabled } | 'divider']
// buttonProps / buttonClassName let a caller reuse the trigger (e.g. as a drag handle).
export default function MenuButton({ icon, title, items, disabled = false, align = 'right', buttonProps = {}, buttonClassName = null }) {
  const [open, setOpen] = useState(false)
  const ref = useRef(null)
  const menuRef = useRef(null)
  const [up, setUp] = useState(false)

  // Open upwards when the menu would run past the bottom of the window.
  useLayoutEffect(() => {
    if (!open) { setUp(false); return }
    const btn = ref.current?.getBoundingClientRect()
    const h = menuRef.current?.offsetHeight || 0
    setUp(btn && btn.bottom + h + 8 > window.innerHeight && btn.top - h - 8 > 0)
  }, [open])

  useEffect(() => {
    if (!open) return
    const onDown = (e) => { if (!ref.current?.contains(e.target)) setOpen(false) }
    const onKey = (e) => { if (e.key === 'Escape') { e.stopPropagation(); setOpen(false) } }
    document.addEventListener('mousedown', onDown)
    document.addEventListener('keydown', onKey, true)
    return () => {
      document.removeEventListener('mousedown', onDown)
      document.removeEventListener('keydown', onKey, true)
    }
  }, [open])

  return (
    <div ref={ref} className="relative no-drag">
      <button
        type="button"
        onClick={() => setOpen(o => !o)}
        disabled={disabled}
        title={title}
        aria-label={title}
        aria-haspopup="menu"
        aria-expanded={open}
        className={buttonClassName ?? `p-1.5 rounded-lg transition-all disabled:opacity-40 ${
          open ? 'text-text bg-surface' : 'text-text-faint hover:bg-surface hover:text-text'
        }`}
        {...buttonProps}
      >
        {icon}
      </button>
      {open && (
        <div
          ref={menuRef}
          role="menu"
          className={`absolute ${up ? 'bottom-full mb-1' : 'top-full mt-1'} ${align === 'right' ? 'right-0' : 'left-0'} z-40 min-w-[13rem] py-1
                      rounded-xl bg-surface border border-border shadow-modal`}
        >
          {items.map((item, i) => item === 'divider'
            ? <div key={i} className="my-1 h-px bg-border" />
            : (
              <button
                key={item.label}
                type="button"
                role="menuitem"
                disabled={item.disabled}
                onClick={() => { setOpen(false); item.onClick() }}
                className={`w-full flex items-center gap-2.5 px-3 py-1.5 text-body-sm text-left transition-colors disabled:opacity-40 ${
                  item.danger ? 'text-tag-important hover:bg-tag-important/10'
                    : item.active ? 'text-accent hover:bg-surface2' : 'text-text hover:bg-surface2'
                }`}
              >
                {item.Icon && <item.Icon size={14} className="flex-none" />}
                <span className="flex-1 whitespace-nowrap">{item.label}</span>
                {item.hint && <span className="text-label text-text-faint whitespace-nowrap">{item.hint}</span>}
              </button>
            ))}
        </div>
      )}
    </div>
  )
}
