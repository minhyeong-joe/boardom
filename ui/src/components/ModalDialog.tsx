import { useEffect, useRef, type ReactNode, type RefObject } from 'react'
import { createPortal } from 'react-dom'

export function ModalDialog({ children, titleId, className, onClose, dismissible = true, initialFocus, container }: {
  children: ReactNode
  titleId: string
  className: string
  onClose: () => void
  dismissible?: boolean
  initialFocus?: string
  container?: RefObject<HTMLElement | null>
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
        if (event.key !== 'Escape' || !event.currentTarget.contains(event.target as Node)) return
        event.stopPropagation()
        if (!dismissible) event.preventDefault()
      }}
      onCancel={(event) => {
        if (event.target !== event.currentTarget) return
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
    container?.current ?? document.body,
  )
}
