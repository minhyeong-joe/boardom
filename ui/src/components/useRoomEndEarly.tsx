import { useEffect, useRef, useState } from 'react'
import { toast } from 'sonner'
import type { Socket } from 'socket.io-client'
import type { RoomVoteState } from '../../../shared/room-votes.mjs'
import { RoomVoteDialog, VoteButtons, VoteCountdown } from './RoomVoteDialog'
import { roomLobbyText } from '../i18n/roomLobbyText'
import { endEarlyVoteMessages, translateRoom, type RoomTextKey } from '../i18n/roomText'
import type { Language } from '../i18n/translations'
import { ChatEvents, RoomEvents, type ChatEntryPayload } from '../realtime/roomEvents'

type Ballot = NonNullable<RoomVoteState['vote']> & { roomId: string; deadline: number }

export function useRoomEndEarly({ socket, language, roomId, eligible, ready, blocked, question, passedMessage }: {
  socket: Socket; language: Language; roomId?: string; eligible: boolean; ready: boolean; blocked: boolean
  question: string; passedMessage?: string
}) {
  const t = (key: RoomTextKey) => translateRoom(language, key)
  const [promptRoom, setPromptRoom] = useState<string>()
  const [ballot, setBallot] = useState<Ballot>()
  const [dismissed, setDismissed] = useState<string>()
  const [pending, setPending] = useState(false)
  const submitting = useRef(false)
  const vote = ballot?.roomId === roomId ? ballot : undefined

  useEffect(() => {
    function receive({ roomId: voteRoomId, vote }: RoomVoteState) {
      if (voteRoomId !== roomId || (vote && vote.kind !== 'end-early')) return
      setBallot(vote ? { ...vote, roomId: voteRoomId, deadline: performance.now() + vote.remainingMs } : undefined)
      setPromptRoom(undefined)
    }
    function started({ roomId: voteRoomId }: { roomId: string }) {
      if (voteRoomId === roomId) toast.info(translateRoom(language, 'endEarlyVoteStarted'), { position: 'top-right' })
    }
    function finished({ roomId: voteRoomId, entry }: ChatEntryPayload) {
      if (voteRoomId !== roomId || entry.kind !== 'end-early-vote') return
      const message = entry.outcome === 'passed' && passedMessage ? passedMessage : translateRoom(language, endEarlyVoteMessages[entry.outcome])
      toast.info(message, { position: 'top-right' })
    }
    function reset() {
      setBallot(undefined)
      setPromptRoom(undefined)
      setDismissed(undefined)
    }
    socket.on(RoomEvents.VOTE_STATE, receive)
    socket.on(RoomEvents.END_EARLY_VOTE_STARTED, started)
    socket.on(ChatEvents.ENTRY, finished)
    socket.on('disconnect', reset)
    return () => {
      socket.off(RoomEvents.VOTE_STATE, receive)
      socket.off(RoomEvents.END_EARLY_VOTE_STARTED, started)
      socket.off(ChatEvents.ENTRY, finished)
      socket.off('disconnect', reset)
    }
  }, [passedMessage, language, roomId, socket])

  async function submit(choice?: { voteId: string; yes: boolean }) {
    if (!roomId || !eligible || !ready || !socket.connected || submitting.current) return
    submitting.current = true
    setPending(true)
    try {
      const result: { ok: boolean; code?: string } = await socket.timeout(5_000).emitWithAck(
        choice ? RoomEvents.VOTE_CAST : RoomEvents.VOTE_START,
        choice ? { roomId, ...choice } : { roomId, kind: 'end-early' },
      )
      if (!result.ok) toast.error(t(result.code === 'VOTE_ACTIVE' ? 'voteActive' : 'voteUnavailable'), { position: 'top-right' })
    } catch {
      toast.error(roomLobbyText[language].roomRequestTimeout, { position: 'top-right' })
    } finally {
      submitting.current = false
      setPending(false)
    }
  }

  const onEndEarly = eligible && ready && !pending && !vote?.hasVoted ? () => {
    if (vote) setDismissed(undefined)
    else setPromptRoom(roomId)
  } : undefined
  const activeBallot = eligible && vote && !vote.hasVoted && vote.id !== dismissed ? vote : undefined
  const showingPrompt = eligible && roomId && promptRoom === roomId && !vote
  const closePrompt = () => { if (!submitting.current) setPromptRoom(undefined) }

  return {
    onEndEarly,
    waiting: eligible && !!vote?.hasVoted,
    dialogs: (
      <>
        {showingPrompt && <RoomVoteDialog title={t('endEarly')} description={question} blocked={blocked} onDismiss={closePrompt}>
          <div className="mt-4 grid grid-cols-2 gap-2">
            <button type="button" className="primary-button" disabled={!ready || pending} onClick={() => void submit()}>{t('startVote')}</button>
            <button type="button" autoFocus className="secondary-button" disabled={pending} onClick={closePrompt}>{t('cancel')}</button>
          </div>
        </RoomVoteDialog>}
        {activeBallot && <RoomVoteDialog key={activeBallot.id} title={t('endEarly')} description={question}
          blocked={blocked} onDismiss={() => { if (!submitting.current) setDismissed(activeBallot.id) }}>
          <div className="mt-4"><VoteCountdown deadline={activeBallot.deadline} label={t('voteTimeRemaining')} /></div>
          <VoteButtons yesLabel={t('voteYes')} noLabel={t('voteNo')} disabled={!ready || pending}
            onVote={(yes) => void submit({ voteId: activeBallot.id, yes })} />
        </RoomVoteDialog>}
      </>
    ),
  }
}
