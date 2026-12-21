import { useEffect, useRef, type ReactNode, type RefObject } from 'react'
import { createPortal } from 'react-dom'
import { showRoomDialog } from './roomChatFocus'

export function ModalDialog({ children, titleId, className, onClose, dismissible = true, initialFocus, container, preserveChatFocus = false }: {
  children: ReactNode
  titleId: string
  className: string
  onClose: () => void
  dismissible?: boolean
  initialFocus?: string
  container?: RefObject<HTMLElement | null>
  preserveChatFocus?: boolean
}) {
  const dialog = useRef<HTMLDialogElement>(null)

  useEffect(() => {
    const element = dialog.current
    if (!element) return
    const opener = document.activeElement
    showRoomDialog(element, preserveChatFocus)
    const modal = element.matches(':modal')
    if (modal && initialFocus) element.querySelector<HTMLElement>(initialFocus)?.focus({ preventScroll: true })
    return () => {
      element.close()
      if (modal && opener instanceof HTMLElement && opener.isConnected) opener.focus({ preventScroll: true })
    }
  }, [initialFocus, preserveChatFocus])

  return createPortal(
    <dialog
      ref={dialog}
      aria-labelledby={titleId}
      className={preserveChatFocus ? `room-chat-compatible-dialog ${className}` : className}
      closedby={dismissible ? undefined : 'none'}
      onKeyDown={(event) => {
        if (event.key !== 'Escape' || !event.currentTarget.contains(event.target as Node)) return
        event.stopPropagation()
        if (!dismissible) event.preventDefault()
        else if (!event.currentTarget.matches(':modal')) {
          event.preventDefault()
          onClose()
        }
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
