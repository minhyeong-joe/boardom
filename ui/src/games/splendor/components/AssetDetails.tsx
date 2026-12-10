import { GamePieceDetailsDialog } from '../../../components/GamePieceDetailsDialog'
import { translateRoom } from '../../../i18n/roomText'
import type { Language } from '../../../i18n/translations'
import { useEffect, useId, useLayoutEffect, useRef, useState, type ReactNode } from 'react'

export function AssetDetails({ children, language, label, details, size = 'regular', onActivate, wrapperClassName = '', motionKey }: {
  children: ReactNode
  language: Language
  label: string
  details?: ReactNode
  size?: 'regular' | 'large'
  onActivate?: () => void
  wrapperClassName?: string
  motionKey?: string
}) {
  const id = useId()
  const trigger = useRef<HTMLButtonElement>(null)
  const panel = useRef<HTMLDivElement>(null)
  const [openBy, setOpenBy] = useState<'hover' | 'focus' | null>(null)
  const [detailsOpen, setDetailsOpen] = useState(false)
  const open = openBy !== null && !detailsOpen

  useLayoutEffect(() => {
    const button = trigger.current
    const tooltip = panel.current
    if (!open || !button || !tooltip) return
    const position = () => {
      const anchor = button.getBoundingClientRect()
      const { width, height } = tooltip.getBoundingClientRect()
      const margin = 8
      const placeAbove = anchor.bottom + height > window.innerHeight - margin &&
        anchor.top > window.innerHeight - anchor.bottom
      const top = placeAbove ? anchor.top - height : anchor.bottom
      tooltip.style.top = `${Math.max(margin, Math.min(top, window.innerHeight - height - margin))}px`
      tooltip.style.left = `${Math.max(margin, Math.min(anchor.left, window.innerWidth - width - margin))}px`
      tooltip.style.visibility = anchor.bottom <= 0 || anchor.top >= window.innerHeight ? 'hidden' : ''
    }
    tooltip.showPopover()
    position()
    const observer = new ResizeObserver(position)
    observer.observe(button)
    observer.observe(tooltip)
    window.addEventListener('scroll', position, true)
    window.addEventListener('resize', position)
    return () => {
      observer.disconnect()
      window.removeEventListener('scroll', position, true)
      window.removeEventListener('resize', position)
      if (tooltip.matches(':popover-open')) tooltip.hidePopover()
    }
  }, [open])

  useEffect(() => {
    if (!open) return
    const dismiss = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !event.defaultPrevented) {
        event.preventDefault()
        setOpenBy(null)
      }
    }
    window.addEventListener('keydown', dismiss)
    return () => window.removeEventListener('keydown', dismiss)
  }, [open])

  return (
    <div className={`inline-flex min-w-0 shrink-0 ${wrapperClassName}`} data-splendor-motion={motionKey}>
      <button
        ref={trigger}
        type="button"
        className={`inline-flex w-full min-w-0 rounded-lg border-0 bg-transparent p-0 text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-blue ${onActivate ? 'cursor-pointer' : 'cursor-help'}`}
        aria-label={label}
        aria-describedby={details ? id : undefined}
        aria-haspopup="dialog"
        onPointerEnter={(event) => {
          if (event.pointerType !== 'touch') setOpenBy('hover')
        }}
        onPointerDown={(event) => {
          if (event.pointerType !== 'touch') setOpenBy('hover')
        }}
        onPointerLeave={() => setOpenBy((current) => current === 'hover' ? null : current)}
        onFocus={(event) => {
          if (event.currentTarget.matches(':focus-visible')) setOpenBy('focus')
        }}
        onBlur={() => setOpenBy((current) => current === 'focus' ? null : current)}
        onClick={() => {
          setOpenBy(null)
          if (onActivate) onActivate()
          else setDetailsOpen(true)
        }}
      >
        {children}
      </button>
      <div
        ref={panel}
        id={id}
        role="tooltip"
        popover="manual"
        className={`pointer-events-none fixed inset-auto m-0 max-h-[calc(100dvh-1rem)] w-max overflow-auto rounded-lg border border-line bg-paper leading-snug text-ink shadow-lg ${
          size === 'large'
            ? 'max-w-[min(19.5rem,calc(100vw_-_1rem))] px-4 py-3 text-lg'
            : 'max-w-[min(16rem,calc(100vw_-_1rem))] px-3 py-2 text-sm'
        }`}
      >
        <strong>{label}</strong>
        {details}
      </div>
      {detailsOpen && (
        <GamePieceDetailsDialog title={label} closeLabel={translateRoom(language, 'close')} onClose={() => setDetailsOpen(false)}>
          {details}
        </GamePieceDetailsDialog>
      )}
    </div>
  )
}
