import { X } from 'lucide-react'
import { useId, type ReactNode, type RefObject } from 'react'
import { ModalDialog } from './ModalDialog'

export function GamePieceDetailsDialog({ title, closeLabel, onClose, children, container, hideTitle = false, preserveChatFocus, size = 'regular' }: {
  title: string
  closeLabel: string
  onClose: () => void
  children?: ReactNode
  container?: RefObject<HTMLElement | null>
  hideTitle?: boolean
  preserveChatFocus?: boolean
  size?: 'regular' | 'wide'
}) {
  const titleId = useId()
  const width = size === 'wide' ? 'w-[min(36rem,calc(100%-2rem))]' : 'w-[min(24rem,calc(100%-2rem))]'
  return (
    <ModalDialog
      titleId={titleId}
      onClose={onClose}
      initialFocus="[data-close-details]"
      container={container}
      preserveChatFocus={preserveChatFocus}
      className={`room-ui m-auto ${width} overflow-y-auto rounded-xl border border-line bg-paper p-4 text-ink shadow-2xl backdrop:bg-black/70`}
    >
      <div className="flex items-center justify-between gap-2">
        <h2 id={titleId} className={hideTitle ? 'sr-only' : 'min-w-0 text-base font-bold wrap-anywhere'}>{title}</h2>
        <button
          type="button"
          data-close-details
          aria-label={closeLabel}
          onClick={onClose}
          className="ms-auto grid size-11 shrink-0 place-items-center rounded-lg bg-raised hover:bg-interactive"
        >
          <X size={18} aria-hidden="true" />
        </button>
      </div>
      {children}
    </ModalDialog>
  )
}
