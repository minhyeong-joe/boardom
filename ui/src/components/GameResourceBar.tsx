import { ArrowLeft, LogOut, type LucideIcon } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { Link } from 'react-router'
import { GameBanner } from './GameBanner'
import { GameResourceDialog } from './GameResourceDialog'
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
  bannerClassName?: string
}

export function GameResourceBar({ resource, closeLabel, loadingLabel, lobby, roomActions, dialogClassName = '' }: {
  resource: GameResource
  closeLabel: string
  loadingLabel: string
  lobby?: GameLobbyHeader
  roomActions?: RoomActions
  dialogClassName?: string
}) {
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
          title={lobby.gameTitle}
          heading={lobby.lobbyTitle}
          banner={lobby.banner}
          imagePosition={lobby.imagePosition}
          className={lobby.bannerClassName}
        />
      )}
      {open && (
        <GameResourceDialog title={label} closeLabel={closeLabel} loadingLabel={loadingLabel}
          onClose={() => setOpen(false)} className={dialogClassName}>{content}</GameResourceDialog>
      )}
    </>
  )
}
