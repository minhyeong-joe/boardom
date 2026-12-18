import { useEffect, useEffectEvent, useLayoutEffect, useRef, useState, type FormEvent, type PointerEvent, type RefObject } from 'react'
import { Bell, Check, ChevronLeft, History, List, Plus, UserRoundX, X } from 'lucide-react'
import { Link, useLocation, useNavigate } from 'react-router'
import { FRIEND_LIMIT } from '../../../../shared/friend-limit.mjs'
import type { FriendIdentity } from '../../../../shared/friends'
import { friendLimitError } from '../../api/friendsApi'
import sentSound from '../../assets/audio/message-sent.wav'
import { games } from '../../data/games'
import { friendsText } from '../../i18n/friendsText'
import { translateRoom } from '../../i18n/roomText'
import { translations, type Language } from '../../i18n/translations'
import type { CurrentRoom } from '../../realtime/useRoomSession'
import { friendRoomPath } from '../../realtime/roomInvite'
import { GameRoomDockPinButton } from '../GameRoomDock'
import { MemberAvatar } from '../MemberAvatar'
import { NotificationBadge } from '../NotificationBadge'
import type { FriendsState } from './FriendsProvider'
import { useDirectConversation } from './useDirectConversation'

const iconButton = 'grid size-9 shrink-0 cursor-pointer place-items-center rounded-lg border border-line hover:bg-surface'
const removeIconButton = 'grid size-9 shrink-0 place-items-center rounded-lg bg-danger-fill text-white enabled:hover:bg-danger-fill-hover'
const selectStyle = 'rounded-lg border border-line bg-field px-2 py-1 text-ink'
const statuses = {
  inGame: 'bg-info',
  waiting: 'bg-warning',
  online: 'bg-positive',
  offline: 'bg-muted',
}
const presenceOrder = ['inGame', 'waiting', 'online', 'offline']

function gameTitle(id: string, language: Language) {
  return games.find((game) => game.id === id)?.title[language] ?? id
}

function friendStatus(friend: FriendIdentity, language: Language) {
  const status = friendsText[language][friend.status]
  return friend.gameId ? `${status} · ${gameTitle(friend.gameId, language)}` : status
}

export function FriendsPanel({ id, friends, language, currentRoom, adding, onAddingChange, onTogglePin, onPointerEnter, onPointerLeave }: {
  id: string
  friends: FriendsState
  language: Language
  currentRoom: CurrentRoom | null
  adding: boolean
  onAddingChange: (opening: boolean) => void
  onTogglePin: () => void
  onPointerEnter: () => void
  onPointerLeave: (event: PointerEvent<HTMLElement>) => void
}) {
  const text = friendsText[language]
  const common = translations[language]
  const [returning, setReturning] = useState(false)
  const [feedback, setFeedback] = useState('')
  const [requestError, setRequestError] = useState<ReturnType<typeof friendLimitError> | 'requestFailed'>()
  const [responding, setResponding] = useState(false)
  const [changingVisibility, setChangingVisibility] = useState(false)
  const [visibilityFailed, setVisibilityFailed] = useState(false)
  const navigate = useNavigate()
  const panel = useRef<HTMLElement>(null)
  const addButton = useRef<HTMLButtonElement>(null)
  const viewButton = useRef<HTMLButtonElement>(null)
  const swipe = useRef<{ x: number; y: number; pointerId: number; friendId?: string }>(undefined)
  const { view, setView } = friends
  const showingRequests = view.kind === 'requests'
  const selected = view.kind === 'conversation' ? view.friendId : undefined
  const unseenRequests = friends.requests.filter(({ seen }) => !seen).map(({ id }) => id).join(',')
  const friend = friends.friends.find(({ userId }) => userId === selected)
  const formatDate = new Intl.DateTimeFormat(language, { dateStyle: 'medium', timeStyle: 'short' })
  const sortedFriends = [...friends.friends].sort((a, b) => {
    const byName = a.displayName.localeCompare(b.displayName, language)
    if (friends.sort === 'name') return byName
    if (friends.sort === 'message') {
      return Number(!!b.unread) - Number(!!a.unread)
        || (b.lastMessageAt ?? 0) - (a.lastMessageAt ?? 0)
        || byName
    }
    return presenceOrder.indexOf(a.status) - presenceOrder.indexOf(b.status) || byName
  })

  const markVisibleRequests = useEffectEvent(() => {
    void friends.markRequestsSeen().catch(() => setRequestError('requestFailed'))
  })

  useEffect(() => {
    if (showingRequests && unseenRequests) markVisibleRequests()
  }, [showingRequests, unseenRequests])

  function openConversation(friendId: string) {
    if (adding) onAddingChange(false)
    setReturning(false)
    setView({ kind: 'conversation', friendId })
  }

  function backToFriends() {
    setReturning(true)
    setView((current) => current.kind === 'conversation' && current.friendId === selected ? { kind: 'friends' } : current)
    const selector = `[data-friend-id="${CSS.escape(selected ?? '')}"] > [data-friend-conversation]`
    requestAnimationFrame(() => {
      const target = panel.current?.querySelector<HTMLElement>(selector) ?? addButton.current
      target?.focus()
    })
  }

  async function respond(request: FriendsState['requests'][number], accepted: boolean) {
    setResponding(true)
    setRequestError(undefined)
    setFeedback('')
    try {
      const admission = await friends.finishRequest(request, accepted)
      if (admission) void navigate(friendRoomPath(admission))
      else if (accepted) setFeedback(text.requestAccepted[request.kind])
      viewButton.current?.focus()
    } catch (error) {
      setRequestError(friendLimitError(error) ?? 'requestFailed')
    } finally {
      setResponding(false)
    }
  }

  const listStatus = friends.loadState === 'loading'
    ? <p className="px-2 py-2 text-sm text-muted" role="status">{common.loading}</p>
    : friends.loadState === 'failed'
      ? <div className="px-2 py-2 text-sm text-danger-red" role="status">{text.listFailed}{' '}
        <button type="button" className="underline" onClick={() => void friends.refreshFriends()}>{common.retry}</button>
      </div>
      : null

  async function changeVisibility(hidden: boolean) {
    setChangingVisibility(true)
    setVisibilityFailed(false)
    try {
      await friends.setHidden(hidden)
    } catch {
      setVisibilityFailed(true)
    } finally {
      setChangingVisibility(false)
    }
  }

  function startSwipe(event: PointerEvent<HTMLElement>) {
    if (event.pointerType !== 'touch' || !(event.target instanceof Element) || showingRequests || event.target.closest('dialog')) return
    const row = event.target.closest<HTMLElement>('[data-friend-id]')
    if (!row && (!friend || event.target.closest('button, input, select, textarea, a'))) return
    swipe.current = { x: event.clientX, y: event.clientY, pointerId: event.pointerId, friendId: row?.dataset.friendId }
  }

  function finishSwipe(event: PointerEvent<HTMLElement>) {
    const start = swipe.current
    if (start?.pointerId !== event.pointerId) return
    swipe.current = undefined
    const dx = event.clientX - start.x
    if (Math.abs(dx) < 48 || Math.abs(dx) <= Math.abs(event.clientY - start.y) * 1.3) return
    if (dx > 0 && start.friendId) openConversation(start.friendId)
    else if (dx < 0 && friend) backToFriends()
  }

  return (
    <section ref={panel} id={id} aria-labelledby={`${id}-title`} tabIndex={-1}
      className="friends-panel room-ui flex min-h-0 flex-col overflow-clip rounded-xl border border-line bg-paper text-ink shadow-lg"
      onPointerEnter={onPointerEnter} onPointerLeave={onPointerLeave}
      onPointerDown={startSwipe} onPointerUp={finishSwipe} onPointerCancel={() => { swipe.current = undefined }}
      onKeyDown={(event) => {
        if (event.key !== 'Escape') return
        if (adding && !showingRequests && !friend) {
          event.stopPropagation()
          onAddingChange(false)
          addButton.current?.focus()
        } else if (friend) {
          event.stopPropagation()
          backToFriends()
        }
      }}>
      {friend ? (
        <FriendConversation key={friend.userId} friend={friend} friends={friends} language={language} currentRoom={currentRoom}
          titleId={`${id}-title`} onBack={backToFriends} previewContainer={panel} />
      ) : (
        <div className="flex min-h-0 flex-1 flex-col" data-friends-slide={returning ? 'back' : undefined}>
          <div className="shrink-0 border-b border-line px-3 py-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex min-w-0 items-center gap-2">
                <GameRoomDockPinButton language={language} pin={{ pinned: friends.pinned, togglePin: onTogglePin }} compact />
                <h2 id={`${id}-title`} className="font-semibold">
                  {showingRequests ? text.requests : text.friends}
                  {!showingRequests && friends.loadState === 'ready' && (
                    <span className="text-sm font-normal text-muted">{` ${friends.friends.length}/${FRIEND_LIMIT}`}</span>
                  )}
                </h2>
              </div>
              <div className="flex gap-2">
                {!showingRequests && (
                  <button ref={addButton} type="button" className={iconButton} aria-label={text.addFriend} title={text.addFriend}
                    aria-expanded={adding} aria-controls={adding ? `${id}-add` : undefined} onClick={() => onAddingChange(!adding)}>
                    <Plus size={18} aria-hidden="true" />
                  </button>
                )}
                <button
                  ref={viewButton}
                  type="button"
                  className={`${iconButton} relative`}
                  aria-label={showingRequests ? text.backToFriends : friends.requestCount ? `${text.requests} · ${text.newRequests(friends.requestCount)}` : text.requests}
                  title={showingRequests ? text.backToFriends : text.requests}
                  onClick={() => {
                    if (adding) onAddingChange(false)
                    setReturning(false)
                    setFeedback('')
                    setRequestError(undefined)
                    setView({ kind: showingRequests ? 'friends' : 'requests' })
                  }}
                >
                  {showingRequests ? <List size={18} aria-hidden="true" /> : <Bell size={18} aria-hidden="true" />}
                  {!showingRequests && <NotificationBadge count={friends.requestCount} className="absolute -top-1.5 -right-1.5 ring-2 ring-paper" />}
                </button>
              </div>
            </div>
            {!showingRequests && adding && <AddFriendForm id={`${id}-add`} friends={friends} language={language} />}
            {!showingRequests && (
              <label className="mt-2 flex items-center justify-between gap-2 text-sm text-muted">
                {text.sortBy}
                <select value={friends.sort} onChange={(event) => {
                  const sort = event.target.value
                  if (sort === 'status' || sort === 'name' || sort === 'message') friends.setSort(sort)
                }} className={selectStyle}>
                  <option value="status">{text.status}</option>
                  <option value="name">{text.name}</option>
                  <option value="message">{text.message}</option>
                </select>
              </label>
            )}
          </div>
          {showingRequests ? (
            <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain bg-canvas px-3 py-2.5">
              {feedback && <p className="pb-2 text-sm text-positive" role="status">{feedback}</p>}
              {requestError && <p className="pb-2 text-sm text-danger-red" role="alert">{text[requestError]}</p>}
              {listStatus ?? (!friends.requests.length && <p className="py-2 text-sm text-muted">{text.noRequests}</p>)}
              <ul role="list" className="grid list-none gap-2">
                {friends.requests.map((request) => (
                  <li key={request.id} className="rounded-lg border border-line bg-paper p-3">
                    <div className="flex items-start gap-2">
                      <MemberAvatar avatarId={request.sender.avatarId} size={32} previewName={request.sender.displayName} previewContainer={panel} />
                      <div className="min-w-0">
                        <p className="text-sm font-medium">{request.kind === 'friend'
                          ? text.friendRequestTitle(request.sender.displayName)
                          : request.kind === 'join' && request.state === 'pending'
                            ? text.joinRequestTitle(request.sender.displayName)
                            : request.kind === 'join' && request.state === 'approved'
                              ? text.joinApprovedTitle(request.sender.displayName, gameTitle(request.gameId, language))
                              : text.roomRequestTitle(request.sender.displayName, gameTitle(request.gameId, language))}</p>
                        <time className="mt-0.5 block text-xs text-muted" dateTime={new Date(request.sentAt).toISOString()}>{formatDate.format(request.sentAt)}</time>
                      </div>
                    </div>
                    <div className="mt-2 flex flex-wrap gap-2">
                      <button type="button" className="primary-button" disabled={responding} onClick={() => void respond(request, true)}>
                        {request.kind === 'friend' || (request.kind === 'join' && request.state === 'pending') ? text.accept : text.joinRoom}
                      </button>
                      <button type="button" className="secondary-button" disabled={responding} onClick={() => void respond(request, false)}>
                        {text.decline}
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          ) : (
            <>
              <ul role="list" className="min-h-0 flex-1 list-none overflow-y-auto overscroll-contain p-1.5">
                {listStatus ? <li>{listStatus}</li> : !sortedFriends.length && (
                  <li className="px-2 py-2 text-sm text-muted">{text.noFriends}</li>
                )}
                {sortedFriends.map((member) => {
                  const status = friendStatus(member, language)
                  const { unread } = member
                  return (
                    <li key={member.userId} data-friend-id={member.userId}
                      className="flex touch-pan-y touch-pinch-zoom items-center gap-2 rounded-lg px-2 hover:bg-surface focus-within:bg-surface">
                      <MemberAvatar avatarId={member.avatarId} size={40} previewName={member.displayName} previewContainer={panel} />
                      <button type="button" data-friend-conversation
                        aria-label={unread ? `${member.displayName}, ${status}, ${text.unreadMessages(unread)}` : undefined}
                        className="flex min-w-0 flex-1 cursor-pointer items-center gap-2 rounded-lg py-1.5 text-start"
                        onClick={() => openConversation(member.userId)}>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-sm font-semibold">{member.displayName}</span>
                          <span className="flex items-center gap-1.5 text-xs text-muted">
                            <span aria-hidden="true" className={`size-2 shrink-0 rounded-full ${statuses[member.status]}`} />
                            <span className="truncate" title={status}>{status}</span>
                          </span>
                        </span>
                        <NotificationBadge count={unread} />
                      </button>
                    </li>
                  )
                })}
              </ul>
              <div className="border-t border-line px-3 py-2">
                <label className="flex items-center justify-between gap-2 text-sm text-muted">
                  {text.appearAs}
                  <select value={friends.hidden ? 'offline' : 'online'} disabled={changingVisibility}
                    onChange={(event) => void changeVisibility(event.target.value === 'offline')}
                    className={selectStyle}>
                    <option value="online">{text.online}</option>
                    <option value="offline">{text.offline}</option>
                  </select>
                </label>
                {visibilityFailed && <p className="pt-1 text-xs text-danger-red" role="alert">{text.visibilityFailed}</p>}
              </div>
            </>
          )}
        </div>
      )}
    </section>
  )
}

function AddFriendForm({ id, friends, language }: { id: string; friends: FriendsState; language: Language }) {
  const input = useRef<HTMLInputElement>(null)
  const text = friendsText[language]
  const common = translations[language]
  const [name, setName] = useState('')
  const [status, setStatus] = useState<Awaited<ReturnType<FriendsState['requestByName']>>>()
  const [notice, setNotice] = useState<'sent' | 'missing'>()
  const [sending, setSending] = useState(false)
  const requestError = status === 'friendLimitReached' || status === 'otherFriendLimitReached' ? status
    : status === 'failed' ? 'requestFailed' : undefined
  const feedback = status === 'accepted' ? text.alreadyFriends
    : status === 'pending' ? text.requestPending
    : status === 'self' ? text.cannotAddSelf
    : status === 'ambiguous' ? text.ambiguousName
    : undefined

  useEffect(() => { input.current?.focus() }, [])

  useEffect(() => {
    if (!notice) return
    const timer = window.setTimeout(() => setNotice(undefined), 3_000)
    return () => window.clearTimeout(timer)
  }, [notice])

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const requestedName = name.trim()
    if (!requestedName || sending) return
    setNotice(undefined)
    setStatus(undefined)
    setSending(true)
    const result = await friends.requestByName(requestedName)
    setSending(false)
    setStatus(result)
    if (result === 'sent') {
      setName('')
      setNotice('sent')
      input.current?.focus()
    } else if (result === 'missing') {
      setNotice('missing')
      input.current?.focus()
    }
  }

  return (
    <form id={id} className="mt-2" onSubmit={submit}>
      <div className="flex items-stretch gap-2">
        <input ref={input} name="displayName" required maxLength={24} autoComplete="off" readOnly={sending} value={name}
          aria-label={common.displayName} placeholder={common.displayName} aria-invalid={status === 'missing'}
          aria-describedby={notice === 'missing' ? `${id}-notice` : undefined}
          onChange={(event) => {
            setName(event.target.value)
            setStatus(undefined)
            if (notice === 'missing') setNotice(undefined)
          }} className="min-h-9 min-w-0 flex-1 rounded-lg border border-field-line bg-field px-2.5 text-sm aria-invalid:border-danger-red" />
        <button type="submit" className="primary-button uppercase"
          disabled={sending || !name.trim() || status === 'pending' || status === 'accepted'}>{text.add}</button>
      </div>
      {notice === 'sent' && <p className="mt-1 inline-block rounded-full bg-positive-surface px-2 py-1 text-xs font-semibold text-positive" role="status">{text.requestSent}</p>}
      {notice === 'missing' && <p id={`${id}-notice`} className="mt-1 inline-block rounded-full bg-danger-fill px-2 py-1 text-xs font-semibold text-white" role="alert">{text.nameNotFound}</p>}
      {feedback && <p className="mt-1 text-xs text-muted" role="status">{feedback}</p>}
      {requestError && <p className="mt-1 text-xs text-danger-red" role="alert">{text[requestError]}</p>}
    </form>
  )
}

function FriendConversation({ friend, friends, language, currentRoom, titleId, onBack, previewContainer }: {
  friend: FriendIdentity
  friends: FriendsState
  language: Language
  currentRoom: CurrentRoom | null
  titleId: string
  onBack: () => void
  previewContainer: RefObject<HTMLElement | null>
}) {
  const text = friendsText[language]
  const common = translations[language]
  const location = useLocation()
  const direct = useDirectConversation(friend.userId,
    `${friend.lastMessageAt ?? ''}:${friends.messageUpdates[friend.userId] ?? ''}`, friends.refreshFriends)
  const [draft, setDraft] = useState('')
  const [sending, setSending] = useState(false)
  const [sendFailed, setSendFailed] = useState(false)
  const [roomActionError, setRoomActionError] = useState('')
  const [roomBusy, setRoomBusy] = useState(false)
  const [confirmingRemoval, setConfirmingRemoval] = useState(false)
  const [removing, setRemoving] = useState(false)
  const [removeFailed, setRemoveFailed] = useState(false)
  const log = useRef<HTMLOListElement>(null)
  const latestMarker = useRef<HTMLLIElement>(null)
  const composer = useRef<HTMLInputElement>(null)
  const removeButton = useRef<HTMLButtonElement>(null)
  const cancelRemovalButton = useRef<HTMLButtonElement>(null)
  const following = useRef(true)
  const priorHeight = useRef<{ height: number; top: number }>(null)
  const invited = friends.pendingRoomRequests.some(({ kind, friendId }) => kind === 'invite' && friendId === friend.userId)
  const joinPending = friends.pendingRoomRequests.some(({ kind, friendId }) => kind === 'join' && friendId === friend.userId)
  const dateFormat = new Intl.DateTimeFormat(language, { month: 'short', day: 'numeric', year: 'numeric' })
  const timeFormat = new Intl.DateTimeFormat(language, { hour: 'numeric', minute: '2-digit', hour12: true })

  function messageTime(sentAt: number) {
    const time = timeFormat.format(sentAt)
    return `${language === 'en' ? time.replace(/\s/g, '') : time} • ${dateFormat.format(sentAt)}`
  }

  const markVisibleRead = useEffectEvent(direct.markRead)
  const latestSequence = direct.messages.at(-1)?.sequence

  useLayoutEffect(() => {
    const list = log.current
    if (!list) return
    if (priorHeight.current) {
      list.scrollTop = priorHeight.current.top + list.scrollHeight - priorHeight.current.height
      priorHeight.current = null
    } else if (following.current) {
      list.scrollTop = list.scrollHeight
    }
  }, [direct.messages])

  useEffect(() => {
    const marker = latestMarker.current
    if (!marker || latestSequence === undefined) return
    let visible = false
    const onVisible = () => { if (visible) markVisibleRead() }
    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting
      onVisible()
    })
    observer.observe(marker)
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      observer.disconnect()
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [latestSequence])

  useEffect(() => {
    composer.current?.focus({ preventScroll: true })
  }, [])

  useEffect(() => {
    if (confirmingRemoval) cancelRemovalButton.current?.focus({ preventScroll: true })
  }, [confirmingRemoval])

  async function send(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const text = draft.trim()
    if (!text || sending || removing || !direct.ready) return
    setSending(true)
    setSendFailed(false)
    try {
      following.current = true
      await direct.send(text)
      void new Audio(sentSound).play().catch(() => {})
      void friends.refreshFriends()
      setDraft('')
    } catch {
      setSendFailed(true)
    } finally {
      setSending(false)
      composer.current?.focus()
    }
  }

  async function roomAction(kind: 'invite' | 'join') {
    setRoomActionError('')
    setRoomBusy(true)
    try {
      await friends.requestRoom(friend.userId, kind)
    } catch (error) {
      setRoomActionError(error instanceof Error && error.message === 'ROOM_FULL' ? text.roomFull : text.roomActionFailed)
    } finally {
      setRoomBusy(false)
    }
  }

  async function remove() {
    if (!confirmingRemoval || removing || sending || roomBusy) return
    setRemoving(true)
    setRemoveFailed(false)
    try {
      await friends.removeFriendship(friend.userId)
      onBack()
    } catch {
      setRemoveFailed(true)
      setRemoving(false)
    }
  }

  function cancelRemoval() {
    if (removing) return
    setConfirmingRemoval(false)
    setRemoveFailed(false)
    requestAnimationFrame(() => removeButton.current?.focus({ preventScroll: true }))
  }

  async function loadOlder() {
    if (!log.current || direct.loadingOlder) return
    following.current = false
    priorHeight.current = { height: log.current.scrollHeight, top: log.current.scrollTop }
    await direct.loadOlder()
    requestAnimationFrame(() => { priorHeight.current = null })
  }

  return (
    <div className="flex min-h-0 flex-1 touch-pan-y touch-pinch-zoom flex-col" data-friends-slide="next"
      onKeyDown={(event) => {
        if (confirmingRemoval && event.key === 'Escape') {
          event.stopPropagation()
          cancelRemoval()
        }
      }}>
      <header className="flex shrink-0 items-center gap-2 border-b border-line px-3 py-2.5">
        <button type="button" className={iconButton} aria-label={text.backToFriends}
          title={text.backToFriends} onClick={onBack}><ChevronLeft size={18} aria-hidden="true" /></button>
        <MemberAvatar avatarId={friend.avatarId} size={40} previewName={friend.displayName} previewContainer={previewContainer} />
        <div className="min-w-0 flex-1">
          <h2 id={titleId} className="wrap-anywhere font-semibold">{friend.displayName}</h2>
          <p className="text-xs text-muted">{friendStatus(friend, language)}</p>
        </div>
        <Link to={`/match-history?${new URLSearchParams({ player: friend.userId })}`}
          state={{ returnToPrevious: true, roomPath: currentRoom?.path }}
          className={iconButton} aria-label={common.matchHistory} title={common.matchHistory}
          onClick={(event) => {
            if (event.button === 0 && !event.metaKey && !event.ctrlKey && !event.altKey && !event.shiftKey) {
              friends.setHistoryOrigin({ locationKey: location.key, friendId: friend.userId })
            }
          }}>
          <History size={18} aria-hidden="true" />
        </Link>
      </header>
      <div className="flex shrink-0 flex-wrap gap-2 px-3 pt-2.5">
        <button type="button" className="secondary-button" disabled={!currentRoom || invited || roomBusy || removing}
          title={!currentRoom ? text.inviteNeedsRoom : undefined}
          onClick={() => void roomAction('invite')}>
          {invited ? text.inviteSent : text.invite}
        </button>
        {friend.roomJoin && (
          <button type="button" className="secondary-button" disabled={joinPending || roomBusy || removing} onClick={() => void roomAction('join')}>
            {joinPending ? text.requestPending : text.join}
          </button>
        )}
        <div className="ml-auto flex items-center gap-1">
          {confirmingRemoval ? (
            <>
              <button type="button" className={removeIconButton} aria-label={text.confirmRemoveFriend}
                title={text.confirmRemoveFriend} aria-disabled={removing || sending || roomBusy} onClick={() => void remove()}>
                <Check size={18} aria-hidden="true" />
              </button>
              <button ref={cancelRemovalButton} type="button" className={iconButton} aria-label={common.cancel}
                title={common.cancel} disabled={removing} onClick={cancelRemoval}>
                <X size={18} aria-hidden="true" />
              </button>
            </>
          ) : (
            <button ref={removeButton} type="button" className={removeIconButton} aria-label={text.removeFriend}
              title={text.removeFriend} disabled={sending || roomBusy} onClick={() => setConfirmingRemoval(true)}>
              <UserRoundX size={18} aria-hidden="true" />
            </button>
          )}
        </div>
      </div>
      {removeFailed && <p className="px-3 pt-2 text-sm text-danger-red" role="alert">{text.removeFriendFailed}</p>}
      {roomActionError && <p className="px-3 pt-2 text-sm text-danger-red" role="alert">{roomActionError}</p>}
      {joinPending && <p className="px-3 pt-2 text-sm text-muted" role="status">{text.joinPending}</p>}
      <ol ref={log} role="log" aria-label={text.directMessage(friend.displayName)} tabIndex={0}
        onScroll={(event) => {
          const list = event.currentTarget
          following.current = list.scrollHeight - list.scrollTop - list.clientHeight < 24
        }}
        className="mt-2.5 flex min-h-0 flex-1 list-none touch-pan-y touch-pinch-zoom flex-col gap-2 overflow-y-auto overscroll-contain border-y border-line bg-canvas px-3 py-2.5">
        {direct.hasOlder && (
          <li className="self-center"><button type="button" className="secondary-button" disabled={direct.loadingOlder}
            onClick={() => void loadOlder()}>{text.olderMessages}</button></li>
        )}
        {direct.loadFailed && (
          <li className="text-sm text-danger-red" role="status">
            {text.messagesFailed}{' '}
            <button type="button" className="underline" onClick={direct.retry}>{common.retry}</button>
          </li>
        )}
        {!direct.ready && !direct.loadFailed && <li className="text-sm text-muted" role="status">{common.loading}</li>}
        {direct.ready && !direct.messages.length && <li className="text-sm text-muted">{text.emptyConversation}</li>}
        {direct.messages.map((message) => (
          <li key={message.id} className={`max-w-[90%] rounded-lg border px-2.5 py-1.5 ${message.senderId === friends.accountId ? 'self-end border-positive-line bg-positive-surface' : 'self-start border-line bg-paper'}`}>
            <p className="wrap-anywhere text-sm whitespace-pre-wrap">{message.text}</p>
            <time className="mt-0.5 block text-xs text-muted" dateTime={new Date(message.sentAt).toISOString()}>{messageTime(message.sentAt)}</time>
          </li>
        ))}
        {latestSequence !== undefined && <li ref={latestMarker} aria-hidden="true" className="-mt-2 h-px shrink-0" />}
      </ol>
      {sendFailed && <p className="px-2.5 pt-1 text-xs text-danger-red" role="alert">{translateRoom(language, 'chatSendFailed')}</p>}
      <form className="flex shrink-0 items-stretch gap-2 p-2.5" onSubmit={send}>
        <input ref={composer} name="friend-message" aria-label={translateRoom(language, 'chatMessage')}
          placeholder={translateRoom(language, 'chatMessage')} value={draft} maxLength={500} readOnly={sending}
          onChange={(event) => setDraft(event.target.value)} className="min-h-10 min-w-0 flex-1 rounded-lg border border-field-line bg-field px-2.5" />
        <button type="submit" className="primary-button" disabled={!draft.trim() || sending || removing || !direct.ready}>
          {translateRoom(language, 'chatSend')}
        </button>
      </form>
    </div>
  )
}
