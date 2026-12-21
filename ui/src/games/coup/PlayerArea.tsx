import { MemberAvatar } from '../../components/MemberAvatar'
import { RoomSeatReadiness } from '../../components/RoomSeatReadiness'
import { formatMatchOutcome } from '../../i18n/formatMatchOutcome'
import type { Language } from '../../i18n/translations'
import { CoupCoinCount, CoupInfluenceCard } from './GamePieces'
import { coupText } from './i18n'
import type { CoupInfluence, CoupRole } from './pieces'

export type CoupPlayerView = {
  id: string
  name: string
  avatarId?: string
  coins?: number
  influence?: readonly [CoupInfluence, CoupInfluence]
  hideActiveInfluence?: boolean
  seatStatus?: string
  isReady?: boolean
  onOpenProfile?: () => void
  isTurn?: boolean
  isTarget?: boolean
  isResponding?: boolean
  isEliminated?: boolean
  placement?: number
  reveal?: { slot: number; eventId: number }
  proof?: { slot: number; role: CoupRole; eventId?: number }
  replacementSlot?: number
  coinEventId?: number
  highlightedRole?: CoupRole
}

export function CoupPlayerArea({ player, language, local = false, tableSeat = true }: {
  player: CoupPlayerView
  language: Language
  local?: boolean
  tableSeat?: boolean
}) {
  const text = coupText[language]
  const eliminated = player.placement === undefined ? text.eliminated
    : `${text.eliminated} - ${formatMatchOutcome({ rank: player.placement }, language)}`
  const statuses = player.isEliminated ? [eliminated] : [
    player.seatStatus,
    player.isTurn && text.turn,
    player.isTarget && text.target,
    player.isResponding && text.responding,
  ].filter(status => typeof status === 'string')

  return (
    <section aria-label={local ? `${player.name} · ${text.you}` : player.name}
      data-coup-seat={tableSeat ? player.id : undefined}
      data-current={player.isTurn && !player.isEliminated ? 'true' : undefined}
      data-deciding={player.isResponding && !player.isEliminated ? 'true' : undefined}
      className={`@container/seat grid min-w-0 content-start gap-2 rounded-xl border p-2.5 ${player.isResponding && !player.isEliminated
        ? 'border-warning-line bg-warning-surface ring-1 ring-warning-line'
        : player.isTurn && !player.isEliminated ? 'border-info-line bg-info-surface' : 'border-line bg-paper'}`}>
      <header className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1.5">
        <div className="flex min-w-0 items-center gap-2 @max-[7rem]/seat:flex-wrap">
          <MemberAvatar avatarId={player.avatarId} size={56} previewName={player.name} />
          <h3 className="min-w-0 text-sm leading-tight font-semibold text-ink [overflow-wrap:anywhere]">
            {player.onOpenProfile
              ? <button type="button" className="cursor-pointer text-start hover:underline" onClick={player.onOpenProfile}>{player.name}</button>
              : player.name}
            {local && <span className="ms-1 text-xs font-medium text-muted">({text.you})</span>}
          </h3>
        </div>
        {player.coins !== undefined && <span key={player.coinEventId} className={player.coinEventId ? 'coup-event inline-flex' : 'inline-flex'}>
          <CoupCoinCount count={player.coins} language={language} />
        </span>}
      </header>

      {(statuses.length > 0 || player.isReady !== undefined) && <ul className="m-0 flex list-none flex-wrap gap-1 p-0">
        {player.isReady !== undefined && <li><RoomSeatReadiness isReady={player.isReady} language={language} /></li>}
        {statuses.map(status => <li key={status} className={`rounded-full border px-2 py-0.5 text-xs ${status === text.responding
          ? 'border-warning-line bg-warning-surface font-semibold text-ink'
          : status === text.turn ? 'border-info-line bg-info-surface text-ink' : 'border-line bg-surface text-ink'}`}>{status}</li>)}
      </ul>}

      {player.influence && <div className={`mx-auto grid w-full grid-cols-2 items-start gap-2 ${local && !tableSeat ? 'max-w-64' : 'max-w-44'}`}>
        {player.influence.map((influence, slot) => {
          const proof = player.proof?.slot === slot ? player.proof : undefined
          const visibleInfluence = player.hideActiveInfluence && influence.kind === 'active' ? { kind: 'face-down' } as const : influence
          return (
            <div key={slot} data-coup-slot={slot} className={player.replacementSlot === slot ? 'coup-replacement-slot min-w-0' : 'min-w-0'}>
              <CoupInfluenceCard influence={proof ? { kind: 'active', role: proof.role } : visibleInfluence} language={language}
                highlighted={local && visibleInfluence.kind === 'active' && visibleInfluence.role === player.highlightedRole}
                shownProof={!!proof} revealEventId={proof?.eventId ?? (player.reveal?.slot === slot ? player.reveal.eventId : undefined)} />
            </div>
          )
        })}
      </div>}
    </section>
  )
}
