import { Check, Circle, Crown, HatGlasses, Plus, Shuffle, UserRound, UsersRound } from 'lucide-react'
import { CODENAMES_TEAMS, codenamesTeamCapacity, type CodenamesWaitingAction } from '../../../../../shared/codenames-room.mjs'
import { IdleIndicator } from '../../../components/IdleIndicator'
import { MemberAvatar } from '../../../components/MemberAvatar'
import { roomLobbyText } from '../../../i18n/roomLobbyText'
import { translateRoom } from '../../../i18n/roomText'
import type { Language } from '../../../i18n/translations'
import { codenamesWaitingText } from '../i18n'
import type { CodenamesRoomDetail, CodenamesRoomPlayer } from '../playContext'

const teamColors = {
  red: { border: 'border-danger-red/55', header: 'bg-danger-fill text-white', accent: 'bg-danger-red/10 text-danger-red' },
  blue: { border: 'border-info-line', header: 'bg-action-blue text-white', accent: 'bg-info-surface text-info' },
}

const waitingColors = { border: 'border-line', header: 'text-ink', accent: 'bg-surface text-ink' }

export function CodenamesTeams({ room, player, language, disabled, onAction, onOpenProfile }: {
  room: CodenamesRoomDetail
  player: CodenamesRoomPlayer | undefined
  language: Language
  disabled: boolean
  onAction: (action: CodenamesWaitingAction) => void
  onOpenProfile: (userId: string) => void
}) {
  const labels = codenamesWaitingText[language]
  const lobbyLabels = roomLobbyText[language]
  const capacity = codenamesTeamCapacity(room.maxPlayers)
  const reviewers = new Set(room.reviewingUserIds)
  const t = (key: 'readyBadge' | 'notReadyBadge' | 'memberIdle') => translateRoom(language, key)

  return (
    <div className="grid gap-3 sm:grid-cols-2 sm:gap-4 lg:grid-cols-3">
      {[...CODENAMES_TEAMS, null].map((team) => {
        const members = room.players.filter((member) => member.team === team)
        const title = team ? labels.teams[team] : labels.waitingArea
        const colors = team ? teamColors[team] : waitingColors
        const Icon = team ? HatGlasses : UsersRound
        const ownTeam = team !== null && player?.team === team
        const joinRandom = team === null && player?.team === null
        const starts = team !== null && room.firstPlayerMode === `${team}-first`
        return (
          <section key={team ?? 'waiting'} className={`flex min-w-0 flex-col rounded-2xl border bg-paper shadow-sm ${colors.border} ${team ? 'min-h-96' : 'h-96 sm:col-span-2 lg:col-span-1'}`}>
            <h2 className={`m-0 flex shrink-0 items-center gap-2.5 rounded-t-[inherit] px-4 py-3.5 text-base font-bold ${colors.header} ${team ? '' : 'justify-center pt-5'}`}>
              <Icon size={23} className={`shrink-0 ${team ? '' : 'text-muted'}`} aria-hidden="true" />
              <span className="flex min-w-0 flex-wrap items-center gap-x-1.5 gap-y-1">
                <span>{title}</span>
                {starts && <span className="whitespace-nowrap rounded-full border border-white/35 bg-black/15 px-2 py-0.5 text-xs leading-tight">
                  {labels.firstTurnBadge}
                </span>}
              </span>
              {team && <span className="ml-auto shrink-0 rounded-full bg-black/15 px-2.5 py-0.5 text-sm tabular-nums">{members.length}/{capacity}</span>}
            </h2>
            {!team && (
              <div className="flex shrink-0 flex-wrap justify-center gap-1.5 px-3 pb-2" role="img"
                aria-label={labels.waitingCount(members.length)}>
                {members.map(({ userId }) => (
                  <UserRound key={userId} size={18} aria-hidden="true" className="fill-current text-info" />
                ))}
              </div>
            )}
            <ul className={`m-0 grid flex-1 list-none content-start px-3 pb-2 text-ink sm:px-4 ${team ? '' : 'min-h-0 overflow-y-auto overscroll-contain'}`}
              tabIndex={!team && members.length > 0 ? 0 : undefined} aria-label={team ? undefined : title}>
              {members.map((member) => {
                const own = member.userId === player?.userId
                const host = member.userId === room.hostUserId
                const reviewing = reviewers.has(member.userId)
                const readyLabel = t(member.isReady ? 'readyBadge' : 'notReadyBadge')
                return (
                  <li key={member.userId} className="grid min-h-12 grid-cols-[minmax(0,1fr)_auto] items-center gap-x-2 gap-y-1 border-b border-line py-1.5 last:border-b-0">
                    {own ? (
                      <span className="flex min-w-0 items-center gap-2 text-sm font-semibold">
                        <MemberAvatar avatarId={member.avatarId} size={30} />
                        <span className="wrap-anywhere">{member.displayName}</span>
                      </span>
                    ) : (
                      <button type="button" onClick={() => onOpenProfile(member.userId)} aria-haspopup="dialog"
                        className="flex min-w-0 cursor-pointer items-center gap-2 rounded text-left text-sm font-semibold hover:underline">
                        <MemberAvatar avatarId={member.avatarId} size={30} />
                        <span className="wrap-anywhere">{member.displayName}</span>
                      </button>
                    )}
                    <div className="flex items-center gap-1.5">
                      {host && <span title={lobbyLabels.host} className="text-warning">
                        <Crown size={15} aria-hidden="true" /><span className="sr-only">{lobbyLabels.host}</span>
                      </span>}
                      {reviewing ? <IdleIndicator label={labels.reviewingMatch} />
                        : member.isIdle && member.isConnected && <span className="text-xs text-muted" title={t('memberIdle')}>…</span>}
                      {team && !reviewing && !host && member.isConnected && <span title={readyLabel}
                        className={`grid size-6 place-items-center rounded-full ${member.isReady ? 'bg-positive-surface text-positive' : 'bg-surface text-muted'}`}>
                        {member.isReady ? <Check size={14} aria-hidden="true" /> : <Circle size={10} aria-hidden="true" />}
                        <span className="sr-only">{readyLabel}</span>
                      </span>}
                      {team && own && <button
                        type="button"
                        disabled={disabled}
                        aria-pressed={member.wantsSpymaster}
                        aria-label={labels.volunteer}
                        title={labels.volunteer}
                        className={`inline-flex h-11 min-w-11 cursor-pointer items-center justify-center gap-0.5 rounded-full border px-1.5 hover:brightness-95 disabled:cursor-not-allowed disabled:opacity-50 ${member.wantsSpymaster ? `${colors.border} ${colors.accent}` : 'border-line bg-surface text-muted'}`}
                        onClick={() => onAction({ action: 'volunteer', wantsSpymaster: !member.wantsSpymaster })}
                      >
                        <HatGlasses size={16} aria-hidden="true" />
                        {member.wantsSpymaster && <Check size={12} aria-hidden="true" />}
                      </button>}
                      {team && !reviewing && !own && member.wantsSpymaster && <span title={labels.volunteered}
                        className={`inline-flex h-8 items-center gap-0.5 rounded-full px-1.5 ${colors.accent}`}>
                        <HatGlasses size={16} aria-hidden="true" /><Check size={12} aria-hidden="true" />
                        <span className="sr-only">{labels.volunteered}</span>
                      </span>}
                    </div>
                    {!member.isConnected && <span className="col-span-2 text-xs text-muted">{lobbyLabels.reconnecting}</span>}
                  </li>
                )
              })}
            </ul>
            {team && members.length < capacity && (!player || ownTeam) && (
              <div className="mx-3 mb-3 flex min-h-10 items-center gap-2 rounded-lg border border-dashed border-line px-3 text-sm text-muted">
                <Plus size={16} aria-hidden="true" />{labels.openSlot}
              </div>
            )}
            {player && (team === null || (!ownTeam && members.length < capacity)) && (
              <button
                type="button"
                className={`mx-3 mb-3 inline-flex min-h-11 shrink-0 cursor-pointer items-center justify-center gap-2 rounded-lg border px-3 py-1.5 text-sm font-semibold enabled:hover:brightness-95 disabled:cursor-default disabled:opacity-60 ${team ? 'border-dashed' : ''} ${colors.border} ${colors.accent}`}
                disabled={disabled}
                onClick={() => onAction({ action: 'team', team: joinRandom ? 'random' : team })}
              >
                {team && <Plus size={16} aria-hidden="true" />}
                {joinRandom && <Shuffle size={16} aria-hidden="true" />}
                {team ? labels.joinTeam[team] : joinRandom ? labels.joinRandomTeam : labels.returnToWaiting}
              </button>
            )}
          </section>
        )
      })}
    </div>
  )
}
