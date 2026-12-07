import { Layers, Trophy, X } from 'lucide-react'
import { SPLENDOR_GEMS, type SplendorBoardState } from '../../../../../shared/splendor-room.mjs'
import { MemberAvatar } from '../../../components/MemberAvatar'
import { translateRoom } from '../../../i18n/roomText'
import { splendorLobbyText, splendorRoomText, splendorText } from '../i18n'
import { useSplendorPlay, type SplendorRoomDetail } from '../playContext'
import { Gem } from './Gem'

type Player = SplendorRoomDetail['players'][number]

export function SplendorPlayers({ players, hostId, firstPlayerId, onOpenProfile }: {
  players: Player[]
  hostId: string
  firstPlayerId?: string
  onOpenProfile: (userId: string) => void
}) {
  const { language, user } = useSplendorPlay()
  const labels = splendorLobbyText[language]
  const roomLabels = splendorRoomText[language]

  return (
    <ul className="splendor-players" aria-label={labels.players}>
      {players.map((player) => (
        <li key={player.userId} className="splendor-player" data-highlight={(firstPlayerId ?? user.id) === player.userId}>
          <div className="splendor-player-heading">
            <MemberAvatar avatarId={player.avatarId} size={40} />
            <div className="min-w-0">
              {player.userId === user.id ? (
                <strong className="wrap-anywhere">{player.displayName}</strong>
              ) : (
                <button type="button" aria-haspopup="dialog" onClick={() => onOpenProfile(player.userId)}
                  className="cursor-pointer border-0 bg-transparent p-0 text-left font-bold wrap-anywhere text-inherit hover:underline">
                  {player.displayName}
                </button>
              )}
              {player.isIdle && <span className="ml-1" title={translateRoom(language, "memberIdle")}>…</span>}
              {player.userId === hostId && <span className="splendor-host">{translateRoom(language, "hostBadge")}</span>}
              {!player.isConnected ? (
                <div className="splendor-player-ready" data-ready={false}>{labels.reconnecting}</div>
              ) : !firstPlayerId && player.userId !== hostId && (
                <div className="splendor-player-ready" data-ready={player.isReady}>
                  {translateRoom(language, player.isReady ? "readyBadge" : "notReadyBadge")}
                </div>
              )}
            </div>
          </div>
          <GemInventory showCounts={!!firstPlayerId} />
          <details className="splendor-player-details">
            <summary><Layers size={14} aria-hidden="true" />{roomLabels.developments} (0)</summary>
            <p>{roomLabels.emptyCards}</p>
          </details>
          <details className="splendor-player-details">
            <summary><Layers size={14} aria-hidden="true" />{roomLabels.reserved} (0)</summary>
            <p>{roomLabels.emptyReservations}</p>
          </details>
        </li>
      ))}
    </ul>
  )
}

function GemInventory({ showCounts }: { showCounts: boolean }) {
  const { language } = useSplendorPlay()
  return (
    <ul className="splendor-inventory" aria-label={splendorRoomText[language].ownedGems}>
      {SPLENDOR_GEMS.map((gem) => (
        <li key={gem}><Gem gem={gem} alt={splendorText[language].gems[gem]} />{showCounts && <span>0</span>}</li>
      ))}
    </ul>
  )
}

export function SplendorPlayerArea({ player, started }: { player: Player; started: boolean }) {
  const { language } = useSplendorPlay()
  const labels = splendorRoomText[language]
  return (
    <section className="splendor-personal">
      <h2><MemberAvatar avatarId={player.avatarId} size={28} />{labels.personalArea(player.displayName)}</h2>
      <div className="splendor-personal-grid">
        <section>
          <h3>{labels.reserved} (0/3)</h3>
          <div className="splendor-reserved" aria-hidden="true">
            {[0, 1, 2].map((slot) => <span className="splendor-placeholder" key={slot} />)}
          </div>
        </section>
        <section>
          <h3>{labels.developments} (0)</h3>
          <div className="splendor-empty"><Layers size={24} aria-hidden="true" />{labels.emptyCards}</div>
        </section>
        <section>
          <h3>{labels.ownedGems}</h3>
          <GemInventory showCounts={started} />
        </section>
        <section className="splendor-prestige">
          <h3>{labels.prestige}</h3>
          <strong><Trophy size={20} aria-hidden="true" />0</strong>
        </section>
      </div>
    </section>
  )
}

export function SplendorRoomHistory({ id, board, onClose }: {
  id: string
  board: SplendorBoardState | null
  onClose: () => void
}) {
  const { language } = useSplendorPlay()
  const labels = splendorRoomText[language]
  return (
    <section id={id} aria-labelledby={`${id}-title`}
      className="absolute bottom-full right-0 mb-2 w-[min(24rem,calc(100vw-1.5rem))] rounded-xl border border-line bg-canvas/95 shadow-2xl">
      <header className="flex items-center justify-between border-b border-line px-3 py-1">
        <h2 className="m-0 text-sm font-semibold" id={`${id}-title`}>{labels.history}</h2>
        <button type="button" className="flex size-9 cursor-pointer items-center justify-center rounded-lg hover:bg-surface"
          onClick={onClose} aria-label={splendorLobbyText[language].close}><X size={16} aria-hidden="true" /></button>
      </header>
      <p className="m-0 px-3 py-2 text-sm text-muted">{board ? labels.started(board.firstPlayerName) : labels.noHistory}</p>
    </section>
  )
}
