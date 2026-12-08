import { useEffect, useRef, type ReactNode } from 'react'
import { createPortal } from 'react-dom'

export function ModalDialog({ children, titleId, className, onClose, dismissible = true, initialFocus }: {
  children: ReactNode
  titleId: string
  className: string
  onClose: () => void
  dismissible?: boolean
  initialFocus?: string
}) {
  const dialog = useRef<HTMLDialogElement>(null)

  useEffect(() => {
    const opener = document.activeElement
    const element = dialog.current
    element?.showModal()
    if (initialFocus) element?.querySelector<HTMLElement>(initialFocus)?.focus({ preventScroll: true })
    return () => {
      element?.close()
      if (opener instanceof HTMLElement && opener.isConnected) opener.focus({ preventScroll: true })
    }
  }, [initialFocus])

  return createPortal(
    <dialog
      ref={dialog}
      aria-labelledby={titleId}
      className={className}
      closedby={dismissible ? undefined : 'none'}
      onKeyDown={(event) => {
        if (!dismissible && event.key === 'Escape') event.preventDefault()
      }}
      onCancel={(event) => {
        event.preventDefault()
        if (dismissible) onClose()
      }}
      onClick={(event) => {
        if (!dismissible || event.target !== event.currentTarget) return
        const { left, top, right, bottom } = event.currentTarget.getBoundingClientRect()
        if (event.clientX < left || event.clientX > right || event.clientY < top || event.clientY > bottom) onClose()
      }}
    >
      {children}
    </dialog>,
    document.body,
  )
}
