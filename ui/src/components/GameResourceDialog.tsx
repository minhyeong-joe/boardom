import { X } from 'lucide-react'
import { Suspense, useId, type MouseEvent, type ReactNode } from 'react'
import { ModalDialog } from './ModalDialog'

function followDialogAnchor(event: MouseEvent<HTMLDivElement>) {
  if (!(event.target instanceof Element)) return
  const anchor = event.target.closest('a[href^="#"]')
  const id = anchor?.getAttribute('href')?.slice(1)
  if (!id) return

  event.preventDefault()
  const target = event.currentTarget.querySelector<HTMLElement>(`#${CSS.escape(id)}`)
  if (!target) return
  if (!target.hasAttribute('tabindex')) target.tabIndex = -1
  target.focus({ preventScroll: true })
  target.scrollIntoView({ block: 'start', inline: 'nearest' })
}

export function GameResourceDialog({ title, closeLabel, loadingLabel, onClose, className = '', children }: {
  title: string
  closeLabel: string
  loadingLabel: string
  onClose: () => void
  className?: string
  children: ReactNode
}) {
  const titleId = useId()

  return (
    <ModalDialog
      titleId={titleId}
      onClose={onClose}
      className={`m-auto h-[90dvh] max-h-[90dvh] w-[min(1100px,96vw)] max-w-none overflow-hidden rounded-xl border border-line bg-paper p-0 text-ink backdrop:bg-black/70 ${className}`}
    >
      <div className="flex h-full min-h-0 flex-col">
        <header className="flex items-center justify-between gap-3 border-b border-line p-4">
          <h2 id={titleId} className="m-0 text-lg font-bold">{title}</h2>
          <button type="button" autoFocus onClick={onClose} className="inline-flex cursor-pointer items-center gap-2 rounded-lg border-0 bg-raised px-3 py-2 text-sm text-ink hover:bg-interactive">
            <X size={14} aria-hidden="true" />{closeLabel}
          </button>
        </header>
        <div className="min-h-0 flex-1 overflow-auto overscroll-contain p-4" onClick={followDialogAnchor}>
          <Suspense fallback={<p role="status">{loadingLabel}</p>}>{children}</Suspense>
        </div>
      </div>
    </ModalDialog>
  )
}
