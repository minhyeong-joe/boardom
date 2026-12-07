import { useEffect, useId, useLayoutEffect, useRef, useState, type ReactNode } from 'react'

export function AssetDetails({ children, label, details, size = 'regular' }: {
  children: ReactNode
  label: string
  details?: ReactNode
  size?: 'regular' | 'large'
}) {
  const id = useId()
  const panel = useRef<HTMLDivElement>(null)
  const [hovered, setHovered] = useState(false)
  const [focused, setFocused] = useState(false)
  const [dismissed, setDismissed] = useState(false)
  const open = !dismissed && (hovered || focused)

  useLayoutEffect(() => {
    const tooltip = panel.current
    if (!open || !tooltip) return
    const rect = tooltip.getBoundingClientRect()
    if (rect.right > window.innerWidth - 8) {
      tooltip.style.translate = `${window.innerWidth - 8 - rect.right}px`
    }
    const anchorTop = tooltip.parentElement?.getBoundingClientRect().top ?? 0
    if (rect.bottom > window.innerHeight - 8 && anchorTop >= rect.height + 8) {
      tooltip.style.top = 'auto'
      tooltip.style.bottom = '100%'
    }
  }, [open])

  useEffect(() => {
    if (!open) return
    const dismiss = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setDismissed(true)
    }
    window.addEventListener('keydown', dismiss)
    return () => window.removeEventListener('keydown', dismiss)
  }, [open])

  return (
    <div
      className="relative inline-flex shrink-0"
      onPointerEnter={(event) => {
        if (event.pointerType === 'touch') return
        setHovered(true)
        setDismissed(false)
      }}
      onPointerLeave={() => setHovered(false)}
    >
      <button
        type="button"
        className="inline-flex cursor-help rounded-lg border-0 bg-transparent p-0 text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-blue"
        aria-label={label}
        aria-describedby={open && details ? id : undefined}
        onFocus={() => {
          setFocused(true)
          setDismissed(false)
        }}
        onBlur={() => setFocused(false)}
        onClick={(event) => {
          event.currentTarget.focus()
          setDismissed(false)
        }}
      >
        {children}
      </button>
      {open && (
        <div
          ref={panel}
          id={id}
          role="tooltip"
          className={`absolute start-0 top-full z-20 w-max rounded-lg border border-line bg-paper leading-snug text-ink shadow-lg ${
            size === 'large'
              ? 'max-w-[min(19.5rem,calc(100vw_-_1rem))] px-4 py-3 text-lg'
              : 'max-w-52 px-3 py-2 text-sm'
          }`}
        >
          <strong>{label}</strong>
          {details}
        </div>
      )}
    </div>
  )
}
