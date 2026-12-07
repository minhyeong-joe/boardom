import type { LucideIcon } from 'lucide-react'
import { useEffect, useRef, type ReactNode } from 'react'

export function GameRoomDock({ children, open, onClose, className = '' }: {
  children: ReactNode
  open: boolean
  onClose: () => void
  className?: string
}) {
  const dock = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    function outsidePress(event: PointerEvent) {
      if (event.target instanceof Node && !dock.current?.contains(event.target)) onClose()
    }
    function escape(event: KeyboardEvent) {
      if (event.key !== 'Escape' || !(event.target instanceof Node) || !dock.current?.contains(event.target)) return
      dock.current.querySelector<HTMLButtonElement>('button[aria-expanded="true"]')?.focus()
      onClose()
    }
    document.addEventListener('pointerdown', outsidePress)
    document.addEventListener('keydown', escape)
    return () => {
      document.removeEventListener('pointerdown', outsidePress)
      document.removeEventListener('keydown', escape)
    }
  }, [open, onClose])

  return (
    <div ref={dock} className={`fixed right-3 bottom-[calc(4rem+env(safe-area-inset-bottom))] z-40 flex items-center gap-2 text-ink sm:bottom-[max(.75rem,env(safe-area-inset-bottom))] ${className}`}>
      {children}
    </div>
  )
}

export function GameRoomDockButton({ label, accessibleLabel = label, icon: Icon, iconOnly = false, open, controls, onClick, children }: {
  label: string
  accessibleLabel?: string
  icon: LucideIcon
  iconOnly?: boolean
  open: boolean
  controls: string
  onClick: () => void
  children?: ReactNode
}) {
  return (
    <button
      type="button"
      aria-label={accessibleLabel}
      aria-expanded={open}
      aria-controls={open ? controls : undefined}
      title={label}
      className={`relative inline-flex h-11 cursor-pointer items-center justify-center gap-2 border border-line bg-canvas/95 text-sm font-semibold text-ink shadow-2xl hover:bg-surface ${iconOnly ? 'w-11 rounded-full' : 'rounded-xl px-3'}`}
      onClick={onClick}
    >
      <Icon size={16} aria-hidden="true" />
      {!iconOnly && label}
      {children}
    </button>
  )
}
