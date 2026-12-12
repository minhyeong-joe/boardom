import { useEffect, useRef, useState, type FormEvent, type PointerEvent } from 'react'
import { Bell, ChevronLeft, History, List, Plus } from 'lucide-react'
import { Link, useLocation } from 'react-router'
import { games } from '../../data/games'
import { friendsText } from '../../i18n/friendsText'
import { translateRoom } from '../../i18n/roomText'
import { translations, type Language } from '../../i18n/translations'
import type { CurrentRoom } from '../../realtime/useRoomSession'
import { MemberAvatar } from '../MemberAvatar'
import type { FriendsPreview } from './FriendsPreviewProvider'
import { presenceOrder, type PreviewFriend } from './friendsPreviewData'

const iconButton = 'grid size-9 shrink-0 cursor-pointer place-items-center rounded-lg border border-line hover:bg-surface'
const selectStyle = 'rounded-lg border border-line bg-field px-2 py-1 text-ink'
const statuses = {
  inGame: 'bg-info',
  waiting: 'bg-warning',
  online: 'bg-positive',
  offline: 'bg-muted',
  unknown: 'bg-muted',
}

export function FriendsBadge({ count, className = '' }: { count: number; className?: string }) {
  if (!count) return null
  return (
    <span aria-hidden="true" className={`inline-grid min-h-5 min-w-5 shrink-0 place-items-center rounded-full bg-danger-fill px-1 text-[0.68rem] leading-none font-bold whitespace-nowrap text-white ${className}`}>
      {count > 99 ? '99+' : count}
    </span>
  )
}

function gameTitle(id: string, language: Language) {
  return games.find((game) => game.id === id)?.title[language] ?? id
}

function friendStatus(friend: PreviewFriend, language: Language) {
  const status = friendsText[language][friend.status]
  return friend.gameId ? `${status} · ${gameTitle(friend.gameId, language)}` : status
}

export function FriendsPanel({ id, friends, language, currentRoom, initialFriendId, adding, onAddingChange, onPointerEnter, onPointerLeave }: {
  id: string
  friends: FriendsPreview
  language: Language
  currentRoom: CurrentRoom | null
  initialFriendId?: string
  adding: boolean
  onAddingChange: (opening: boolean) => void
  onPointerEnter: () => void
  onPointerLeave: (event: PointerEvent<HTMLElement>) => void
}) {
  const text = friendsText[language]
  const [view, setView] = useState<'friends' | 'requests'>('friends')
  const [selected, setSelected] = useState(initialFriendId)
  const [returning, setReturning] = useState(false)
  const [feedback, setFeedback] = useState('')
  const [requestFailed, setRequestFailed] = useState(false)
  const [responding, setResponding] = useState(false)
  const panel = useRef<HTMLElement>(null)
  const addButton = useRef<HTMLButtonElement>(null)
  const viewButton = useRef<HTMLButtonElement>(null)
  const swipe = useRef<{ x: number; y: number; pointerId: number; friendId?: string }>(undefined)
  const showingRequests = view === 'requests'
  const friend = friends.friends.find(({ userId }) => userId === selected)
  const formatDate = new Intl.DateTimeFormat(language, { dateStyle: 'medium', timeStyle: 'short' })
  const sortedFriends = [...friends.friends].sort((a, b) => {
    const byName = a.displayName.localeCompare(b.displayName, language)
    if (friends.sort === 'name') return byName
    if (friends.sort === 'message') {
      return Number(!!friends.unread[b.userId]) - Number(!!friends.unread[a.userId])
        || (friends.conversations[b.userId]?.at(-1)?.sentAt ?? 0) - (friends.conversations[a.userId]?.at(-1)?.sentAt ?? 0)
        || byName
    }
    return presenceOrder.indexOf(a.status) - presenceOrder.indexOf(b.status) || byName
  })

  function openConversation(friendId: string) {
    if (adding) onAddingChange(false)
    setReturning(false)
    setSelected(friendId)
    friends.markConversationRead(friendId)
  }

  function backToFriends() {
    setReturning(true)
    setSelected(undefined)
    const selector = `[data-friend-id="${CSS.escape(selected ?? '')}"]`
    requestAnimationFrame(() => panel.current?.querySelector<HTMLElement>(selector)?.focus())
  }

  async function respond(request: FriendsPreview['requests'][number], accepted: boolean) {
    setResponding(true)
    setRequestFailed(false)
    setFeedback('')
    try {
      await friends.finishRequest(request, accepted)
      if (accepted) setFeedback(text.requestAccepted[request.kind])
      viewButton.current?.focus()
    } catch {
      setRequestFailed(true)
    } finally {
      setResponding(false)
    }
  }

  function startSwipe(event: PointerEvent<HTMLElement>) {
    if (event.pointerType !== 'touch' || !(event.target instanceof Element) || showingRequests) return
    const row = event.target.closest<HTMLButtonElement>('[data-friend-id]')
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
        <FriendConversation friend={friend} friends={friends} language={language} currentRoom={currentRoom}
          titleId={`${id}-title`} onBack={backToFriends} />
      ) : (
        <div className="flex min-h-0 flex-1 flex-col" data-friends-slide={returning ? 'back' : undefined}>
          <div className="shrink-0 border-b border-line px-3 py-2.5">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 id={`${id}-title`} className="font-semibold">{showingRequests ? text.requests : text.friends}</h2>
                <p className="text-xs text-muted">{text.includesSamples}</p>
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
                    setRequestFailed(false)
                    if (!showingRequests) friends.markRequestsSeen()
                    setView(showingRequests ? 'friends' : 'requests')
                  }}
                >
                  {showingRequests ? <List size={18} aria-hidden="true" /> : <Bell size={18} aria-hidden="true" />}
                  {!showingRequests && <FriendsBadge count={friends.requestCount} className="absolute -top-1.5 -right-1.5 ring-2 ring-paper" />}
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
              {requestFailed && <p className="pb-2 text-sm text-danger-red" role="alert">{text.requestFailed}</p>}
              {!friends.requests.length && <p className="py-2 text-sm text-muted">{text.noRequests}</p>}
              <ul role="list" className="grid list-none gap-2">
                {friends.requests.map((request) => (
                  <li key={request.id} className="rounded-lg border border-line bg-paper p-3">
                    <div className="flex items-start gap-2">
                      <MemberAvatar avatarId={request.sender.avatarId} size={32} />
                      <div className="min-w-0">
                        <p className="text-sm font-medium">{request.kind === 'friend'
                          ? text.friendRequestTitle(request.sender.displayName)
                          : text.roomRequestTitle(request.sender.displayName, gameTitle(request.gameId, language))}</p>
                        <time className="mt-0.5 block text-xs text-muted" dateTime={new Date(request.sentAt).toISOString()}>{formatDate.format(request.sentAt)}</time>
                      </div>
                    </div>
                    <div className="mt-2 flex flex-wrap gap-2">
                      <button type="button" className="primary-button" disabled={responding} onClick={() => void respond(request, true)}>
                        {request.kind === 'room' ? text.joinRoom : text.accept}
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
                {sortedFriends.map((member) => {
                  const status = friendStatus(member, language)
                  const unread = friends.unread[member.userId] ?? 0
                  return (
                    <li key={member.userId}>
                      <button type="button" data-friend-id={member.userId}
                        aria-label={unread ? `${member.displayName}, ${status}, ${text.unreadMessages(unread)}` : undefined}
                        className="flex w-full cursor-pointer touch-pan-y touch-pinch-zoom items-center gap-2 rounded-lg px-2 py-1.5 text-start hover:bg-surface"
                        onClick={() => openConversation(member.userId)}>
                        <MemberAvatar avatarId={member.avatarId} size={36} />
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-sm font-semibold">{member.displayName}</span>
                          <span className="flex items-center gap-1.5 text-xs text-muted">
                            <span aria-hidden="true" className={`size-2 shrink-0 rounded-full ${statuses[member.status]}`} />
                            <span className="truncate" title={status}>{status}</span>
                          </span>
                        </span>
                        <FriendsBadge count={unread} />
                      </button>
                    </li>
                  )
                })}
              </ul>
              <div className="border-t border-line px-3 py-2">
                <label className="flex items-center justify-between gap-2 text-sm text-muted">
                  {text.appearAs}
                  <select value={friends.hidden ? 'offline' : 'online'} onChange={(event) => friends.setHidden(event.target.value === 'offline')}
                    className={selectStyle}>
                    <option value="online">{text.online}</option>
                    <option value="offline">{text.offline}</option>
                  </select>
                </label>
                <details className="mt-2 text-xs text-muted">
                  <summary className="cursor-pointer">{text.previewEvents}</summary>
                  <div className="mt-2 flex flex-wrap gap-2">
                    <button type="button" className="secondary-button" onClick={() => friends.previewIncomingMessage(text.sampleIncoming)}>{text.receiveMessage}</button>
                    <button type="button" className="secondary-button" disabled={!friends.canPreviewRequest} onClick={friends.previewIncomingRequest}>{text.receiveRequest}</button>
                  </div>
                </details>
              </div>
            </>
          )}
        </div>
      )}
    </section>
  )
}

function AddFriendForm({ id, friends, language }: { id: string; friends: FriendsPreview; language: Language }) {
  const input = useRef<HTMLInputElement>(null)
  const text = friendsText[language]
  const common = translations[language]
  const [status, setStatus] = useState<Awaited<ReturnType<FriendsPreview['requestByName']>>>()
  const [sending, setSending] = useState(false)
  const feedback = status === 'sent' ? text.requestSent
    : status === 'accepted' ? text.alreadyFriends
    : status === 'pending' ? text.requestPending
    : status === 'self' ? text.cannotAddSelf
    : status === 'ambiguous' ? text.ambiguousName
    : status === 'missing' ? text.nameNotFound : undefined

  useEffect(() => { input.current?.focus() }, [])

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const name = String(new FormData(event.currentTarget).get('displayName') ?? '').trim()
    if (!name || sending) return
    setSending(true)
    setStatus(await friends.requestByName(name))
    setSending(false)
  }

  return (
    <form id={id} className="mt-2" onSubmit={submit}>
      <div className="flex items-stretch gap-2">
        <input ref={input} name="displayName" required maxLength={24} autoComplete="off" readOnly={sending}
          aria-label={common.displayName} placeholder={common.displayName} aria-describedby={`${id}-hint`}
          onChange={() => setStatus(undefined)} className="min-h-9 min-w-0 flex-1 rounded-lg border border-field-line bg-field px-2.5 text-sm" />
        <button type="submit" className="primary-button uppercase"
          disabled={sending || status === 'sent' || status === 'pending' || status === 'accepted'}>{text.add}</button>
      </div>
      <p id={`${id}-hint`} className="mt-1 text-xs text-muted">{text.enterDisplayName}</p>
      {feedback && <p className="mt-1 text-xs text-muted" role="status">{feedback}</p>}
      {status === 'failed' && <p className="mt-1 text-xs text-danger-red" role="alert">{text.requestFailed}</p>}
    </form>
  )
}

function FriendConversation({ friend, friends, language, currentRoom, titleId, onBack }: {
  friend: PreviewFriend
  friends: FriendsPreview
  language: Language
  currentRoom: CurrentRoom | null
  titleId: string
  onBack: () => void
}) {
  const text = friendsText[language]
  const common = translations[language]
  const location = useLocation()
  const [draft, setDraft] = useState('')
  const [roomFull, setRoomFull] = useState(false)
  const log = useRef<HTMLOListElement>(null)
  const composer = useRef<HTMLInputElement>(null)
  const conversation = friends.conversations[friend.userId]
  const invited = !!currentRoom && friends.invitations.includes(`${currentRoom.path}:${friend.userId}`)
  const joinPending = friends.joins.includes(friend.userId)
  const dateFormat = new Intl.DateTimeFormat(language, { month: 'short', day: 'numeric', year: 'numeric' })
  const timeFormat = new Intl.DateTimeFormat(language, { hour: 'numeric', minute: '2-digit', hour12: true })

  function messageTime(sentAt: number) {
    const time = timeFormat.format(sentAt)
    return `${language === 'en' ? time.replace(/\s/g, '') : time} • ${dateFormat.format(sentAt)}`
  }

  useEffect(() => {
    const list = log.current
    if (list) list.scrollTop = list.scrollHeight
  }, [conversation])

  useEffect(() => {
    composer.current?.focus({ preventScroll: true })
  }, [])

  function send(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!draft.trim()) return
    friends.sendMessage(friend.userId, draft.trim())
    setDraft('')
    composer.current?.focus()
  }

  return (
    <div className="flex min-h-0 flex-1 touch-pan-y touch-pinch-zoom flex-col" data-friends-slide="next">
      <header className="flex shrink-0 items-center gap-2 border-b border-line px-3 py-2.5">
        <button type="button" className={iconButton} aria-label={text.backToFriends}
          title={text.backToFriends} onClick={onBack}><ChevronLeft size={18} aria-hidden="true" /></button>
        <MemberAvatar avatarId={friend.avatarId} size={36} />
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
        <button type="button" className="secondary-button" disabled={!currentRoom || invited}
          title={!currentRoom ? text.inviteNeedsRoom : undefined}
          onClick={() => { if (currentRoom) friends.invite(friend.userId, currentRoom.path) }}>
          {invited ? text.inviteSent : text.invite}
        </button>
        {friend.roomJoin && (
          <button type="button" className="secondary-button" disabled={joinPending} onClick={() => {
            setRoomFull(friend.roomJoin === 'full')
            friends.requestJoin(friend)
          }}>{joinPending ? text.requestPending : text.join}</button>
        )}
      </div>
      {roomFull && <p className="px-3 pt-2 text-sm text-danger-red" role="alert">{text.roomFull}</p>}
      {joinPending && <p className="px-3 pt-2 text-sm text-muted" role="status">{text.joinPending}</p>}
      <ol ref={log} role="log" aria-label={text.directMessage(friend.displayName)} tabIndex={0}
        className="mt-2.5 flex min-h-0 flex-1 list-none touch-pan-y touch-pinch-zoom flex-col gap-2 overflow-y-auto overscroll-contain border-y border-line bg-canvas px-3 py-2.5">
        {!conversation?.length && <li className="text-sm text-muted">{text.emptyConversation}</li>}
        {conversation?.map((message) => (
          <li key={message.id} className={`max-w-[90%] rounded-lg border px-2.5 py-1.5 ${message.mine ? 'self-end border-positive-line bg-positive-surface' : 'self-start border-line bg-paper'}`}>
            <p className="wrap-anywhere text-sm whitespace-pre-wrap">{typeof message.text === 'string' ? message.text : message.text[language]}</p>
            <time className="mt-0.5 block text-xs text-muted" dateTime={new Date(message.sentAt).toISOString()}>{messageTime(message.sentAt)}</time>
          </li>
        ))}
      </ol>
      <form className="flex shrink-0 items-stretch gap-2 p-2.5" onSubmit={send}>
        <input ref={composer} name="friend-message" aria-label={translateRoom(language, 'chatMessage')}
          placeholder={translateRoom(language, 'chatMessage')} value={draft} maxLength={500}
          onChange={(event) => setDraft(event.target.value)} className="min-h-10 min-w-0 flex-1 rounded-lg border border-field-line bg-field px-2.5" />
        <button type="submit" className="primary-button" disabled={!draft.trim()}>{translateRoom(language, 'chatSend')}</button>
      </form>
      {!friend.userId.startsWith('sample:') && <p className="px-2.5 pb-2 text-xs text-muted">{text.localChat}</p>}
    </div>
  )
}
