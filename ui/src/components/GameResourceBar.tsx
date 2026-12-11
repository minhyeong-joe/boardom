import { ArrowLeft, LogOut, X, type LucideIcon } from 'lucide-react'
import { Suspense, useId, useState, type MouseEvent, type ReactNode } from 'react'
import { Link } from 'react-router'
import { GameBanner } from './GameBanner'
import { ModalDialog } from './ModalDialog'
import { desktopRoomActionClass, RoomActionsMenu, type RoomActions } from './RoomActionsMenu'

type GameResource = {
  label: string
  icon: LucideIcon
  content: ReactNode
}

type GameLobbyHeader = {
  backTo: string
  backLabel: string
  gameTitle: string
  lobbyTitle: string
  banner?: string
  imagePosition?: string
}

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

export function GameResourceBar({ resource, closeLabel, loadingLabel, lobby, roomActions, dialogClassName = '' }: {
  resource: GameResource
  closeLabel: string
  loadingLabel: string
  lobby?: GameLobbyHeader
  roomActions?: RoomActions
  dialogClassName?: string
}) {
  const titleId = useId()
  const [open, setOpen] = useState(false)
  const { icon: Icon, label, content } = resource
  const onSelect = () => setOpen(true)

  return (
    <>
      {roomActions ? (
        <div className="flex shrink-0 items-center gap-3">
          <button type="button" aria-haspopup="dialog" className={desktopRoomActionClass} onClick={onSelect}>
            <Icon size={16} aria-hidden="true" />{label}
          </button>
          <button type="button" aria-haspopup="dialog" className={desktopRoomActionClass}
            disabled={roomActions.disabled} onClick={roomActions.onLeave}>
            <LogOut size={16} aria-hidden="true" />{roomActions.t('leave')}
          </button>
          <RoomActionsMenu {...roomActions} resource={{ label, icon: Icon, onSelect }} />
        </div>
      ) : <nav className={lobby
        ? 'mb-4 flex flex-wrap items-center justify-between gap-3'
        : 'flex flex-wrap items-center text-xs text-muted'}>
        {lobby && (
          <Link className="game-back-link" to={lobby.backTo}>
            <ArrowLeft size={18} aria-hidden="true" />{lobby.backLabel}
          </Link>
        )}
        <button type="button" aria-haspopup="dialog" onClick={onSelect}
          className={lobby
            ? 'game-back-link ml-auto cursor-pointer'
            : 'inline-flex cursor-pointer items-center gap-2 border-0 bg-transparent p-0 text-inherit hover:text-ink'}>
          <Icon size={lobby ? 18 : 14} aria-hidden="true" />{label}
        </button>
      </nav>}
      {lobby && (
        <GameBanner
          variant="lobby"
          title={lobby.gameTitle}
          heading={lobby.lobbyTitle}
          banner={lobby.banner}
          imagePosition={lobby.imagePosition}
        />
      )}
      {open && (
        <ModalDialog
          titleId={titleId}
          onClose={() => setOpen(false)}
          className={`m-auto h-[90dvh] max-h-[90dvh] w-[min(1100px,96vw)] max-w-none overflow-hidden rounded-xl border border-line bg-paper p-0 text-ink backdrop:bg-black/70 ${dialogClassName}`}
        >
          <div className="flex h-full min-h-0 flex-col">
            <header className="flex items-center justify-between gap-3 border-b border-line p-4">
              <h2 id={titleId} className="m-0 text-lg font-bold">{label}</h2>
              <button type="button" autoFocus onClick={() => setOpen(false)} className="inline-flex cursor-pointer items-center gap-2 rounded-lg border-0 bg-raised px-3 py-2 text-sm text-ink hover:bg-interactive">
                <X size={14} aria-hidden="true" />{closeLabel}
              </button>
            </header>
            <div className="min-h-0 flex-1 overflow-auto overscroll-contain p-4" onClick={followDialogAnchor}>
              <Suspense fallback={<p role="status">{loadingLabel}</p>}>{content}</Suspense>
            </div>
          </div>
        </ModalDialog>
      )}
    </>
  )
}
