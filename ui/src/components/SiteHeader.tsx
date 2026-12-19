import { useEffect, useRef, useState } from 'react'
import type { MouseEvent, PointerEvent as ReactPointerEvent } from 'react'
import { ArrowRight, ChevronDown, DoorOpen, History, LogOut, Moon, Sun, UserRound, UsersRound, type LucideIcon } from 'lucide-react'
import { Link, matchPath, useLocation } from 'react-router'
import type { authErrorMessage } from '../api/authApi'
import { translations } from '../i18n/translations'
import { friendsText } from '../i18n/friendsText'
import type { Language } from '../i18n/translations'
import { getAvatar } from '../data/avatars'
import { games } from '../data/games'
import type { CurrentRoom } from '../realtime/useRoomSession'
import { AvatarPreviewButton } from './AvatarPreviewButton'
import { FriendsPanel } from './friends/FriendsPanel'
import { NotificationBadge } from './NotificationBadge'
import { useFriends } from './friends/friendsContext'
import { useAvatarPreview } from './useAvatarPreview'
import logo from '../assets/logo.png'

type AccountProps = {
  language: Language
  activeRoomPath?: string
  displayName?: string | null
  avatarId?: string
  newAvatarCount: number
  onLogout: () => void
  loggingOut: boolean
  logoutError: ReturnType<typeof authErrorMessage> | null
}

type HeaderProps = AccountProps & {
  currentRoom: CurrentRoom | null
  home: string
  darkMode: boolean
  onToggleTheme: () => void
}

function isSameTabClick(event: MouseEvent<HTMLAnchorElement>) {
  return !event.defaultPrevented && event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey
}

const FRIENDS_PANEL_ID = 'header-friends-panel'
const FRIENDS_SIDE_PANEL = '(min-width: 40rem)'

function AccountMenu({ language, displayName, avatarId, newAvatarCount, onLogout, loggingOut, logoutError, activeRoomPath, currentRoom }: AccountProps & {
  displayName: string
  currentRoom: CurrentRoom | null
}) {
  const { pathname, search, state, key } = useLocation()
  const friends = useFriends()
  const [returningFromFriendHistory] = useState(() => friends?.historyOrigin?.locationKey === key)
  const setHistoryOrigin = friends?.setHistoryOrigin
  const [open, setOpen] = useState(returningFromFriendHistory && !friends?.pinned)
  const [friendsOpen, setFriendsOpen] = useState(returningFromFriendHistory)
  const [addingFriend, setAddingFriend] = useState(false)
  const account = useRef<HTMLDivElement>(null)
  const trigger = useRef<HTMLButtonElement>(null)
  const friendsTrigger = useRef<HTMLButtonElement>(null)
  const closeTimer = useRef<number>(undefined)
  const openedWithMouse = useRef(false)
  const pinned = friends?.pinned ?? false
  const showFriends = pinned || (open && friendsOpen)
  const friendLabels = friendsText[language]
  const unreadLabel = friends?.unreadCount ? ` · ${friendLabels.newItems(friends.unreadCount)}` : ''
  const messages = translations[language]
  const avatar = getAvatar(avatarId)
  const preview = useAvatarPreview({ avatar, language, container: account })
  const avatarUnreadLabel = newAvatarCount ? ` · ${messages.newAvatars(newAvatarCount)}` : ''
  const accountUnreadCount = (friends?.unreadCount ?? 0) + newAvatarCount
  const switchingRoomAccountPages = !!activeRoomPath && pathname !== activeRoomPath
  const returnToRoom = activeRoomPath === pathname || state?.roomPath === activeRoomPath

  useEffect(() => {
    if (returningFromFriendHistory) {
      setHistoryOrigin?.((current) => current?.locationKey === key ? undefined : current)
    }
  }, [key, returningFromFriendHistory, setHistoryOrigin])

  function cancelFriendsClose() {
    window.clearTimeout(closeTimer.current)
  }

  function closeAccount() {
    cancelFriendsClose()
    setOpen(false)
    setFriendsOpen(false)
    if (!pinned) setAddingFriend(false)
  }

  function openFriendsOnHover(event: ReactPointerEvent) {
    if (pinned || event.pointerType !== 'mouse' || !window.matchMedia(FRIENDS_SIDE_PANEL).matches) return
    cancelFriendsClose()
    openedWithMouse.current = true
    setFriendsOpen(true)
  }

  function leaveFriends(event: ReactPointerEvent) {
    if (pinned || event.pointerType !== 'mouse' || !openedWithMouse.current || addingFriend) return
    cancelFriendsClose()
    // Allow the pointer to cross the gap between the two panels.
    closeTimer.current = window.setTimeout(() => {
      if (!account.current?.querySelector(`#${FRIENDS_PANEL_ID} dialog[open]`)) setFriendsOpen(false)
    }, 130)
  }

  function hoverOtherOption(event: ReactPointerEvent) {
    if (pinned || event.pointerType !== 'mouse' || addingFriend || !window.matchMedia(FRIENDS_SIDE_PANEL).matches) return
    cancelFriendsClose()
    setFriendsOpen(false)
  }

  function changeAddFriend(opening: boolean) {
    cancelFriendsClose()
    setAddingFriend(opening)
  }

  function togglePin() {
    cancelFriendsClose()
    friends?.setPinned(!pinned)
    setFriendsOpen(open)
    openedWithMouse.current = window.matchMedia(FRIENDS_SIDE_PANEL).matches
      && !!account.current?.querySelector(`#${FRIENDS_PANEL_ID}:hover`)
    if (pinned && !open) {
      setAddingFriend(false)
      trigger.current?.focus()
    }
  }

  function accountLink(to: string, label: string, Icon: LucideIcon, count = 0) {
    const isCurrentPage = pathname === to
      && (to !== '/match-history' || !new URLSearchParams(search).has('player'))
    return (
      <li onPointerEnter={hoverOtherOption}>
        <Link
          to={to}
          replace={switchingRoomAccountPages}
          state={{ returnToPrevious: true, roomPath: returnToRoom ? activeRoomPath : undefined }}
          aria-current={isCurrentPage ? 'page' : undefined}
          aria-label={count ? `${label} · ${messages.newAvatars(count)}` : undefined}
          onClick={(event) => {
            closeAccount()
            if (isSameTabClick(event) && isCurrentPage) {
              event.preventDefault()
              trigger.current?.focus()
            }
          }}
        >
          <Icon size={16} aria-hidden="true" />
          <span className="flex-1">{label}</span>
          <NotificationBadge count={count} />
        </Link>
      </li>
    )
  }

  useEffect(() => {
    if (!open) return

    function closeOnOutsidePress(event: PointerEvent) {
      if (event.target instanceof Node && !account.current?.contains(event.target)) {
        window.clearTimeout(closeTimer.current)
        setOpen(false)
        setFriendsOpen(false)
        if (!pinned) setAddingFriend(false)
      }
    }

    document.addEventListener('pointerdown', closeOnOutsidePress)
    return () => {
      document.removeEventListener('pointerdown', closeOnOutsidePress)
      window.clearTimeout(closeTimer.current)
    }
  }, [open, pinned])

  return (
    <div
      className="header-account"
      ref={account}
      onPointerEnter={() => { if (pinned) cancelFriendsClose() }}
      onPointerLeave={(event) => {
        if (!pinned || !open || event.pointerType !== 'mouse') return
        cancelFriendsClose()
        closeTimer.current = window.setTimeout(() => {
          if (!account.current?.querySelector('dialog[open]')) closeAccount()
        }, 130)
      }}
      onBlur={(event) => {
        if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget)) closeAccount()
      }}
      onKeyDown={(event) => {
        if (event.key !== 'Escape' || !open || !event.currentTarget.contains(event.target as Node)) return
        event.stopPropagation()
        if (!pinned && friendsOpen && event.target !== trigger.current) {
          cancelFriendsClose()
          setFriendsOpen(false)
          friendsTrigger.current?.focus()
        } else {
          closeAccount()
          trigger.current?.focus()
        }
      }}
    >
      <button
        className="account-toggle"
        type="button"
        ref={trigger}
        aria-expanded={open}
        onPointerEnter={hoverOtherOption}
        aria-controls="header-account-options"
        aria-label={`${displayName} · ${messages.accountMenu}${unreadLabel}${avatarUnreadLabel}`}
        aria-describedby={preview.descriptionId}
        {...preview.focus}
        onClick={() => {
          preview.dismiss()
          if (open) closeAccount()
          else {
            setOpen(true)
            void friends?.refreshFriends()
          }
        }}
      >
        <span className="account-display-name">{displayName}</span>
        <span className="relative shrink-0" {...preview.hover}>
          <img src={avatar.image} alt="" width="36" height="36" />
          <NotificationBadge count={accountUnreadCount} className="absolute -top-1 -right-1.5 ring-2 ring-paper" />
        </span>
        <ChevronDown size={16} aria-hidden="true" />
      </button>
      <AvatarPreviewButton language={language} onClick={preview.open} className="-bottom-1 end-7" />
      {preview.content}
      <div className="account-dropdowns" hidden={!open && !showFriends}>
        <div className="account-options" id="header-account-options" hidden={!open}>
          <ul>
            {accountLink('/profile', messages.profile, UserRound, newAvatarCount)}
            {friends && (
              <li onPointerEnter={openFriendsOnHover} onPointerLeave={leaveFriends}>
                <button ref={friendsTrigger} type="button"
                  aria-label={`${friendLabels.friends}${unreadLabel}`}
                  aria-controls={showFriends ? FRIENDS_PANEL_ID : undefined} aria-expanded={showFriends}
                  onPointerDown={(event) => {
                    openedWithMouse.current = event.pointerType === 'mouse' && window.matchMedia(FRIENDS_SIDE_PANEL).matches
                  }}
                  onClick={(event) => {
                    cancelFriendsClose()
                    setFriendsOpen(true)
                    if (event.detail === 0) {
                      openedWithMouse.current = false
                      requestAnimationFrame(() => {
                        account.current?.querySelector<HTMLButtonElement>(`#${FRIENDS_PANEL_ID} button`)?.focus()
                      })
                    }
                  }}>
                  <UsersRound size={16} aria-hidden="true" />
                  <span className="flex-1">{friendLabels.friends}</span>
                  <NotificationBadge count={friends.unreadCount} />
                </button>
              </li>
            )}
            {accountLink('/match-history', messages.matchHistory, History)}
            <li onPointerEnter={hoverOtherOption}>
              <button className="account-logout" type="button" aria-disabled={loggingOut} onClick={onLogout}>
                <LogOut size={16} aria-hidden="true" />{loggingOut ? messages.working : messages.logout}
              </button>
            </li>
          </ul>
          {logoutError && <p className="form-error" role="alert">{messages[logoutError]}</p>}
        </div>
        {showFriends && friends && (
          <FriendsPanel id={FRIENDS_PANEL_ID} friends={friends} language={language} currentRoom={currentRoom}
            adding={addingFriend} onAddingChange={changeAddFriend} onTogglePin={togglePin}
            onPointerEnter={cancelFriendsClose} onPointerLeave={leaveFriends} />
        )}
      </div>
    </div>
  )
}

export function SiteHeader({ home, currentRoom: activeRoom, displayName, darkMode, onToggleTheme, ...accountProps }: HeaderProps) {
  const { pathname, key } = useLocation()
  const currentRoom = activeRoom && !matchPath({ path: activeRoom.path, caseSensitive: true }, pathname) ? activeRoom : null
  const messages = translations[accountProps.language]
  const ThemeIcon = darkMode ? Sun : Moon
  const roomLabels = messages.currentRoom
  const gameTitle = games.find(({ id }) => id === currentRoom?.gameId)?.title[accountProps.language]
  const roomClassName = 'order-last col-span-2 flex min-w-0 items-center justify-between gap-3 rounded-xl border border-positive-line bg-positive-surface px-3 py-2 text-ink shadow-sm md:order-none md:col-span-1'
  const roomSummary = currentRoom && (
    <span className="grid min-w-0 gap-0.5">
      <span className="flex items-center gap-1.5 text-xs font-bold text-positive">
        <DoorOpen size={14} aria-hidden="true" />
        {roomLabels.label}
        <span role="status" className="inline-flex shrink-0">
          {currentRoom.unreadMessageId !== undefined && (
            <>
              <span
                key={`${currentRoom.id}:${currentRoom.unreadMessageId}`}
                className="size-2.5 rounded-full bg-amber-300 ring-2 ring-paper motion-safe:animate-[room-chat-notification_520ms_ease-out]"
                title={roomLabels.unreadChat}
                aria-hidden="true"
              />
              <span className="sr-only">{roomLabels.unreadChat}</span>
            </>
          )}
        </span>
      </span>
      <span className="truncate text-sm font-bold" title={currentRoom.name}>{currentRoom.name}</span>
      <span className="flex flex-wrap items-center gap-x-1.5 text-xs text-muted">
        <span>{gameTitle}</span>
        <span aria-hidden="true">·</span>
        <span className="inline-flex items-center gap-1.5">
          <span>{roomLabels.status[currentRoom.status]}</span>
          <span aria-hidden="true">·</span>
          <span>{roomLabels.players.replace('{current}', String(currentRoom.currentPlayers)).replace('{max}', String(currentRoom.maxPlayers))}</span>
        </span>
        {currentRoom.connection !== 'connected' && <span className="text-warning">
          {currentRoom.connection === 'unavailable' ? roomLabels.disconnected : roomLabels.reconnecting}
        </span>}
      </span>
    </span>
  )

  return (
    <header className={`site-header items-center gap-x-4 gap-y-2 bg-paper ${currentRoom
      ? 'grid grid-cols-[auto_minmax(0,1fr)] md:grid-cols-[minmax(0,1fr)_minmax(0,24rem)_minmax(0,1fr)]'
      : 'flex justify-between'}`}>
      <Link className="header-logo" to={home}><img src={logo} alt="Boardom" /></Link>
      {currentRoom && (
        <Link to={currentRoom.path} className={`${roomClassName} hover:border-positive focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-blue`}>
          {roomSummary}
          <span className="flex shrink-0 items-center gap-1 rounded-lg bg-action-green px-2 py-1.5 text-xs font-semibold text-white sm:px-3">
            {messages.backToRoom}<ArrowRight size={15} aria-hidden="true" />
          </span>
        </Link>
      )}
      <div className="flex min-w-0 items-center justify-end gap-2">
        {displayName && <AccountMenu key={key} displayName={displayName} currentRoom={activeRoom} {...accountProps} />}
        <button
          className="theme-toggle"
          type="button"
          aria-label={messages.darkMode}
          aria-pressed={darkMode}
          title={darkMode ? messages.switchToLightMode : messages.switchToDarkMode}
          onClick={onToggleTheme}
        >
          <ThemeIcon size={19} aria-hidden="true" />
        </button>
      </div>
    </header>
  )
}
