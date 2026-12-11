import { Pin, PinOff, X, type LucideIcon } from 'lucide-react'
import { useEffect, useRef, type ReactNode } from 'react'
import { translateRoom } from '../i18n/roomText'
import type { Language } from '../i18n/translations'
import type { GameRoomDockPin } from './useGameRoomDock'

export function GameRoomDock({ children, open, pinned, onClose, className = '' }: {
  children: ReactNode
  open: boolean
  pinned: boolean
  onClose: () => void
  className?: string
}) {
  const dock = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    function outsidePress(event: PointerEvent) {
      if (pinned) return
      const target = event.target
      if (target instanceof Element && target.closest('dialog[open]')) return
      if (target instanceof Node && !dock.current?.contains(target)) onClose()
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
  }, [open, pinned, onClose])

  useEffect(() => {
    const element = dock.current
    const viewport = window.visualViewport
    if (!element || !viewport) return
    function syncViewport() {
      if (!element || !viewport) return
      const keyboardInset = viewport.scale === 1
        ? Math.max(0, window.innerHeight - viewport.height - viewport.offsetTop)
        : 0
      element.style.setProperty('--room-dock-inset', `${keyboardInset}px`)
      element.style.setProperty('--room-dock-height', `${viewport.scale === 1 ? viewport.height : window.innerHeight}px`)
    }
    syncViewport()
    viewport.addEventListener('resize', syncViewport)
    viewport.addEventListener('scroll', syncViewport)
    window.addEventListener('resize', syncViewport)
    return () => {
      viewport.removeEventListener('resize', syncViewport)
      viewport.removeEventListener('scroll', syncViewport)
      window.removeEventListener('resize', syncViewport)
    }
  }, [])

  return (
    <div ref={dock} className={`game-room-dock fixed right-3 z-40 flex items-center gap-2 text-ink ${className}`}>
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

export function GameRoomDockCloseButton({ label, onClose, compact = false }: {
  label: string
  onClose: () => void
  compact?: boolean
}) {
  return (
    <button
      type="button"
      aria-label={label}
      className={`grid shrink-0 cursor-pointer place-items-center rounded-lg border-0 bg-transparent p-0 text-muted hover:bg-raised hover:text-ink ${compact ? 'size-9' : 'size-11'}`}
      onClick={onClose}
    >
      <X size={16} aria-hidden="true" />
    </button>
  )
}

export function GameRoomDockPinButton({ language, pin: { pinned, togglePin }, compact = false }: {
  language: Language
  pin: GameRoomDockPin
  compact?: boolean
}) {
  const label = translateRoom(language, 'pinPanel')
  const Icon = pinned ? PinOff : Pin

  return (
    <button
      type="button"
      aria-label={label}
      aria-pressed={pinned}
      title={pinned ? translateRoom(language, 'unpinPanel') : label}
      className={`grid shrink-0 cursor-pointer place-items-center rounded-lg border-0 bg-transparent p-0 text-muted hover:bg-raised hover:text-ink aria-pressed:bg-raised aria-pressed:text-ink ${compact ? 'size-9' : 'size-11'}`}
      onClick={togglePin}
    >
      <Icon size={16} aria-hidden="true" />
    </button>
  )
}
