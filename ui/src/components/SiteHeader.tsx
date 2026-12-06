import { useEffect, useRef, useState } from 'react'
import type { MouseEvent, RefObject } from 'react'
import { ChevronDown, History, LogOut, Moon, Sun, UserRound } from 'lucide-react'
import { Link, useLocation } from 'react-router'
import type { authErrorMessage } from '../api/authApi'
import { translations } from '../i18n/translations'
import type { Language } from '../i18n/translations'
import { getAvatar } from '../data/avatars'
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
  roomNavigationGuardRef: RefObject<((destination: string) => void) | null>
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

export function SiteHeader({ home, roomNavigationGuardRef, displayName, darkMode, onToggleTheme, ...accountProps }: HeaderProps) {
  const { pathname } = useLocation()
  const messages = translations[accountProps.language]
  const ThemeIcon = darkMode ? Sun : Moon

  return (
    <header className="site-header flex items-center justify-between gap-4 bg-paper">
      <Link className="header-logo" to={home} onClick={(event) => {
        const guard = roomNavigationGuardRef.current
        if (!guard || !isSameTabClick(event)) return
        event.preventDefault()
        guard(home)
      }}><img src={logo} alt="Boardom" /></Link>
      <div className="flex min-w-0 items-center gap-2">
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
