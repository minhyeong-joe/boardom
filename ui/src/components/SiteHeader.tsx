import { useEffect, useRef, useState } from 'react'
import type { RefObject } from 'react'
import { ChevronDown, History, LogOut, UserRound } from 'lucide-react'
import { Link, useLocation } from 'react-router'
import type { authErrorMessage } from '../api/authApi'
import { translations } from '../i18n/translations'
import type { Language } from '../i18n/translations'
import { getAvatar } from '../data/avatars'
import logo from '../assets/logo.png'

type HeaderProps = {
  language: Language
  home: string
  homeNavigationGuardRef: RefObject<((destination: string) => void) | null>
  displayName?: string | null
  avatarId?: string
  onLogout: () => void
  loggingOut: boolean
  logoutError: ReturnType<typeof authErrorMessage> | null
}

function AccountMenu({ language, displayName, avatarId, onLogout, loggingOut, logoutError }: Omit<HeaderProps, 'home' | 'homeNavigationGuardRef' | 'displayName'> & {
  displayName: string
}) {
  const [open, setOpen] = useState(false)
  const account = useRef<HTMLDivElement>(null)
  const trigger = useRef<HTMLButtonElement>(null)
  const messages = translations[language]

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
          <li><Link to="/profile" onClick={() => setOpen(false)}><UserRound size={16} aria-hidden="true" />{messages.profile}</Link></li>
          <li><button type="button" disabled><History size={16} aria-hidden="true" />{messages.matchHistory}</button></li>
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

export function SiteHeader({ home, homeNavigationGuardRef, displayName, ...accountProps }: HeaderProps) {
  const { pathname } = useLocation()

  return (
    <header className="site-header flex items-center justify-between gap-4 bg-paper">
      <Link className="header-logo" to={home} onClick={(event) => {
        const guard = homeNavigationGuardRef.current
        if (!guard || event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
        event.preventDefault()
        guard(home)
      }}><img src={logo} alt="Boardom" /></Link>
      {displayName && <AccountMenu key={pathname} displayName={displayName} {...accountProps} />}
    </header>
  )
}
