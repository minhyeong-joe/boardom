import { useEffect, useRef, useState } from 'react'
import type { MouseEvent } from 'react'
import { ArrowRight, ChevronDown, DoorOpen, History, LogOut, Moon, Sun, UserRound } from 'lucide-react'
import { Link, matchPath, useLocation } from 'react-router'
import type { authErrorMessage } from '../api/authApi'
import { translations } from '../i18n/translations'
import type { Language } from '../i18n/translations'
import { getAvatar } from '../data/avatars'
import { games } from '../data/games'
import type { CurrentRoom } from '../realtime/useRoomSession'
import logo from '../assets/logo.png'

type AccountProps = {
  language: Language
  activeRoomPath?: string
  displayName?: string | null
  avatarId?: string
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

function AccountMenu({ language, displayName, avatarId, onLogout, loggingOut, logoutError, activeRoomPath }: AccountProps & {
  displayName: string
}) {
  const { pathname, state } = useLocation()
  const [open, setOpen] = useState(false)
  const account = useRef<HTMLDivElement>(null)
  const trigger = useRef<HTMLButtonElement>(null)
  const messages = translations[language]
  const switchingRoomAccountPages = !!activeRoomPath && pathname !== activeRoomPath
  const returnToRoom = activeRoomPath === pathname || state?.roomPath === activeRoomPath

  useEffect(() => {
    if (!open) return

    function closeOnOutsidePress(event: PointerEvent) {
      if (event.target instanceof Node && !account.current?.contains(event.target)) setOpen(false)
    }

    document.addEventListener('pointerdown', closeOnOutsidePress)
    return () => document.removeEventListener('pointerdown', closeOnOutsidePress)
  }, [open])

  return (
    <div
      className="header-account"
      ref={account}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false)
      }}
      onKeyDown={(event) => {
        if (event.key === 'Escape' && open) {
          event.stopPropagation()
          setOpen(false)
          trigger.current?.focus()
        }
      }}
    >
      <button
        className="account-toggle"
        type="button"
        ref={trigger}
        aria-expanded={open}
        aria-controls="header-account-options"
        aria-label={`${displayName} · ${messages.accountMenu}`}
        onClick={() => setOpen((wasOpen) => !wasOpen)}
      >
        <span>{displayName}</span>
        <img src={getAvatar(avatarId).image} alt="" width="36" height="36" />
        <ChevronDown size={16} aria-hidden="true" />
      </button>
      <div className="account-options" id="header-account-options" hidden={!open}>
        <ul>
          {[
            { to: '/profile', label: messages.profile, Icon: UserRound },
            { to: '/match-history', label: messages.matchHistory, Icon: History },
          ].map(({ to, label, Icon }) => (
            <li key={to}>
              <Link
                to={to}
                replace={switchingRoomAccountPages}
                state={{ returnToPrevious: true, roomPath: returnToRoom ? activeRoomPath : undefined }}
                aria-current={pathname === to ? 'page' : undefined}
                onClick={(event) => {
                  setOpen(false)
                  if (!isSameTabClick(event)) return
                  if (pathname === to) {
                    event.preventDefault()
                    trigger.current?.focus()
                  }
                }}
              ><Icon size={16} aria-hidden="true" />{label}</Link>
            </li>
          ))}
          <li>
            <button className="account-logout" type="button" aria-disabled={loggingOut} onClick={onLogout}>
              <LogOut size={16} aria-hidden="true" />{loggingOut ? messages.working : messages.logout}
            </button>
          </li>
        </ul>
        {logoutError && <p className="form-error" role="alert">{messages[logoutError]}</p>}
      </div>
    </div>
  )
}

export function SiteHeader({ home, currentRoom: activeRoom, displayName, darkMode, onToggleTheme, ...accountProps }: HeaderProps) {
  const { pathname } = useLocation()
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
        {displayName && <AccountMenu key={pathname} displayName={displayName} {...accountProps} />}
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
