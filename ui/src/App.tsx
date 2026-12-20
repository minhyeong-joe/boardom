import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react'
import { BrowserRouter, matchPath, Navigate, Outlet, Route, Routes, useLocation, useNavigate } from 'react-router'
import { CODENAMES_GAME_ID } from '../../shared/codenames-room.mjs'
import { COUP_GAME_ID } from '../../shared/coup-room.mjs'
import { SECRET_HITLER_GAME_ID } from '../../shared/secret-hitler-room.mjs'
import { CODENAMES_LOBBY_PATH, CODENAMES_ROOM_PATH } from './games/codenames/playContext'
import { COUP_HOW_TO_PLAY_PATH, COUP_LOBBY_PATH, COUP_PATH, COUP_PREVIEW_PATH, COUP_ROOM_PATH } from './games/coup/paths'
import { CoupHowToPlayDialog } from './games/coup/CoupHowToPlayDialog'
import { EXPLODING_KITTENS_GAME_ID } from '../../shared/exploding-kittens-room.mjs'
import {
  EXPLODING_KITTENS_CARDS_PATH, EXPLODING_KITTENS_LOBBY_PATH, EXPLODING_KITTENS_PATH, EXPLODING_KITTENS_ROOM_PATH,
  EXPLODING_KITTENS_RULES_PATH,
} from './games/exploding-kittens/paths'
import { SECRET_HITLER_LOBBY_PATH, SECRET_HITLER_ROOM_PATH } from './games/secret-hitler/paths'
import { GameConnectionStatus } from './components/GameConnectionStatus'
import { Toaster, toast } from 'sonner'
import { AuthError, authErrorMessage, getSession, logout, markAvatarSeen } from './api/authApi'
import type { SessionUser } from './api/authApi'
import { AuthScreen } from './pages/AuthScreen'
import { GameCatalog } from './pages/GameCatalog'
import { SiteHeader } from './components/SiteHeader'
import { FriendsProvider } from './components/friends/FriendsProvider'
import { DisplayNameSetup } from './pages/DisplayNameSetup'
import { ProfileScreen } from './pages/ProfileScreen'
import { translations } from './i18n/translations'
import { LanguageContext } from './i18n/languageContext'
import type { Language } from './i18n/translations'
import { VALE_GAME_ID, VALE_LOBBY_PATH, VALE_ROOM_PATH } from './games/vale-of-eternity/playContext'
import { SPLENDOR_GAME_ID, SPLENDOR_LOBBY_PATH, SPLENDOR_ROOM_PATH } from './games/splendor/playContext'
import { inviteLobbyHash, readRoomInvite } from './realtime/roomInvite'
import { useRoomSession } from './realtime/useRoomSession'
import { useRoomChatSound } from './realtime/useRoomChatSound'
import './styles/App.css'

const ValePlay = lazy(() => import('./games/vale-of-eternity/ValePlay'))
const ValeLobby = lazy(() => import('./games/vale-of-eternity/routes/lobby'))
const ValeGameRoom = lazy(() => import('./games/vale-of-eternity/routes/gameRoom'))
const SplendorPlay = lazy(() => import('./games/splendor/SplendorPlay'))
const SplendorLobby = lazy(() => import('./games/splendor/SplendorLobby'))
const SplendorRoom = lazy(() => import('./games/splendor/SplendorRoom'))
const CodenamesLobby = lazy(() => import('./games/codenames/CodenamesLobby'))
const CodenamesWaitingRoom = lazy(() => import('./games/codenames/CodenamesWaitingRoom'))
const SecretHitlerLobby = lazy(() => import('./games/secret-hitler/SecretHitlerLobby'))
const SecretHitlerRoom = lazy(() => import('./games/secret-hitler/SecretHitlerRoom'))
const CoupLobby = lazy(() => import('./games/coup/CoupLobby'))
const CoupRoom = lazy(() => import('./games/coup/CoupRoom'))
const CoupPreview = import.meta.env.DEV ? lazy(() => import('./games/coup/CoupPreview')) : null
const ExplodingKittensLobby = lazy(() => import('./games/exploding-kittens/Lobby'))
const ExplodingKittensRoom = lazy(() => import('./games/exploding-kittens/Room'))
const ExplodingKittensResourcePage = lazy(() => import('./games/exploding-kittens/Resources'))
const MatchHistory = lazy(() => import('./pages/MatchHistory'))

function App() {
  return <BrowserRouter><AppShell /></BrowserRouter>
}

function mergeAvatarProgress(current: SessionUser, updated: SessionUser) {
  return {
    avatarUnlocks: [...new Set([...(current.avatarUnlocks ?? []), ...(updated.avatarUnlocks ?? [])])],
    seenAvatars: [...new Set([...(current.seenAvatars ?? []), ...(updated.seenAvatars ?? [])])],
  }
}

function AppShell() {
  const location = useLocation()
  const navigate = useNavigate()
  const [darkMode, setDarkMode] = useState(() => document.documentElement.dataset.theme === 'dark')
  const [language, setLanguage] = useState<Language>(() => (
    localStorage.getItem('boardom_language') === 'ko' ? 'ko' : 'en'
  ))
  const [user, setUser] = useState<SessionUser | null>()
  const markingSeen = useRef(new Set<string>())
  const [pendingSeen, setPendingSeen] = useState<ReadonlySet<string>>(() => new Set())
  const onAvatarUnlocks = useCallback((accountId: string, ids: string[]) => {
    setUser((current) => current?.id === accountId ? {
      ...current, avatarUnlocks: [...new Set([...(current.avatarUnlocks ?? []), ...ids])],
    } : current)
  }, [])
  const onAvatarSeen = useCallback((accountId: string, id: string) => {
    setUser((current) => current?.id === accountId ? {
      ...current, seenAvatars: [...new Set([...(current.seenAvatars ?? []), id])],
    } : current)
  }, [])
  const [loadFailed, setLoadFailed] = useState(false)
  const [sessionAttempt, setSessionAttempt] = useState(0)
  const [loggingOut, setLoggingOut] = useState(false)
  const [logoutError, setLogoutError] = useState<ReturnType<typeof authErrorMessage> | null>(null)
  const messages = translations[language]
  const newAvatars = user?.avatarUnlocks?.filter((id) => !user.seenAvatars?.includes(id) && !pendingSeen.has(`${user.id}:${id}`)) ?? []

  function viewAvatar(id: string) {
    if (!user || !newAvatars.includes(id)) return
    const account = user.id
    const key = `${account}:${id}`
    const pending = markingSeen.current
    if (pending.has(key)) return
    pending.add(key)
    setPendingSeen(new Set(pending))
    void markAvatarSeen(id).then(() => onAvatarSeen(account, id)).catch((error: unknown) => {
      toast.error(messages[authErrorMessage(error)])
    }).finally(() => {
      pending.delete(key)
      setPendingSeen(new Set(pending))
    })
  }
  const displayName = user?.displayName
  const accountId = displayName ? user?.id : undefined
  const roomChatSound = useRoomChatSound()
  const onCatalog = matchPath('/catalog', location.pathname) !== null
  const onCoupPreview = CoupPreview !== null && matchPath(COUP_PREVIEW_PATH, location.pathname) !== null
  const onExplodingKittensResource = [EXPLODING_KITTENS_RULES_PATH, EXPLODING_KITTENS_CARDS_PATH]
    .some(path => matchPath(path, location.pathname) !== null)
  const onCoupGuide = matchPath(COUP_HOW_TO_PLAY_PATH, location.pathname) !== null
  const vale = useRoomSession(VALE_GAME_ID, VALE_ROOM_PATH, accountId, location.pathname, roomChatSound, onCatalog, language)
  const splendor = useRoomSession(SPLENDOR_GAME_ID, SPLENDOR_ROOM_PATH, accountId, location.pathname, roomChatSound, onCatalog, language)
  const codenames = useRoomSession(CODENAMES_GAME_ID, CODENAMES_ROOM_PATH, accountId, location.pathname, roomChatSound, onCatalog, language)
  const coup = useRoomSession(COUP_GAME_ID, COUP_ROOM_PATH, accountId, location.pathname, roomChatSound, onCatalog, language)
  const kittens = useRoomSession(EXPLODING_KITTENS_GAME_ID, EXPLODING_KITTENS_ROOM_PATH, accountId, location.pathname, roomChatSound, onCatalog, language)
  const secretHitler = useRoomSession(SECRET_HITLER_GAME_ID, SECRET_HITLER_ROOM_PATH, accountId, location.pathname, roomChatSound, onCatalog, language)
  const activeUsersByGame = {
    [VALE_GAME_ID]: vale.activeUsers,
    [SPLENDOR_GAME_ID]: splendor.activeUsers,
    [CODENAMES_GAME_ID]: codenames.activeUsers,
    [COUP_GAME_ID]: coup.activeUsers,
    [EXPLODING_KITTENS_GAME_ID]: kittens.activeUsers,
    [SECRET_HITLER_GAME_ID]: secretHitler.activeUsers,
  }
  const currentRoom = vale.currentRoom ?? splendor.currentRoom ?? codenames.currentRoom ?? secretHitler.currentRoom ?? coup.currentRoom ?? kittens.currentRoom
  const home = user ? (displayName ? '/catalog' : '/setup-display-name') : '/'
  const catalogRedirect = <Navigate to={home} replace />
  const catalogScreen = displayName ? <GameCatalog language={language} activeUsersByGame={activeUsersByGame} /> : catalogRedirect
  const onProfilePage = matchPath('/profile', location.pathname) !== null
  const onAccountPage = onProfilePage || matchPath('/match-history', location.pathname) !== null
  const [lastRoomLocation, setLastRoomLocation] = useState<typeof location | null>(null)
  // Keep the room route mounted underneath the account page until we leave either view.
  const onRoomPage = [VALE_ROOM_PATH, SPLENDOR_ROOM_PATH, CODENAMES_ROOM_PATH, SECRET_HITLER_ROOM_PATH, COUP_ROOM_PATH, EXPLODING_KITTENS_ROOM_PATH].some((path) =>
    matchPath(`${path}/:roomId`, location.pathname) !== null)
  const roomLocation = !displayName ? null
    : onRoomPage ? location
    : onAccountPage ? lastRoomLocation : null
  if (roomLocation !== lastRoomLocation) setLastRoomLocation(roomLocation)
  const accountPageOpen = onAccountPage && roomLocation !== null
  const roomPath = onAccountPage ? currentRoom?.path ?? roomLocation?.pathname : undefined
  const historyScreen = user && displayName ? (
    <Suspense fallback={<p role="status">{messages.historyLoading}</p>}>
      <MatchHistory key={user.id} language={language} roomPath={roomPath} />
    </Suspense>
  ) : catalogRedirect
  const profileScreen = user ? (
    <ProfileScreen
      key={user.id}
      user={user}
      language={language}
      home={home}
      roomPath={roomPath}
      loggingOut={loggingOut}
      newAvatars={newAvatars}
      onAvatarSeen={viewAvatar}
      onAvatarRefresh={(updated) => setUser((current) => current?.id === updated.id
        ? { ...current, ...mergeAvatarProgress(current, updated) } : current)}
      onUpdate={(updated) => setUser((current) => current?.id === updated.id
        ? { ...updated, ...mergeAvatarProgress(current, updated) } : current)}
      onSessionEnd={() => setUser((current) => current?.id === user.id ? null : current)}
    />
  ) : <Navigate to="/" replace />
  const accountRoutes = (
    <>
      <Route path="/match-history" element={historyScreen} />
      <Route path="/profile" element={profileScreen} />
    </>
  )

  useEffect(() => {
    document.documentElement.lang = language
    localStorage.setItem('boardom_language', language)
  }, [language])

  useEffect(() => {
    const controller = new AbortController()
    void getSession(controller.signal).then((sessionUser) => {
      if (!controller.signal.aborted) setUser(sessionUser)
    }).catch(() => {
      if (!controller.signal.aborted) setLoadFailed(true)
    })
    return () => controller.abort()
  }, [sessionAttempt])

  async function onSignedIn() {
    const sessionUser = await getSession()
    if (!sessionUser) throw new AuthError('sessionUnavailable')
    setUser(sessionUser)
  }

  function toggleTheme() {
    const theme = darkMode ? 'light' : 'dark'
    document.documentElement.dataset.theme = theme
    setDarkMode(theme === 'dark')
    try {
      localStorage.setItem('boardom_theme', theme)
    } catch {
      // The toggle still works when browser storage is unavailable.
    }
  }

  async function onLogout() {
    if (loggingOut) return
    setLoggingOut(true)
    setLogoutError(null)
    try {
      await logout()
      setUser(null)
    } catch (error) {
      setLogoutError(authErrorMessage(error))
    } finally {
      setLoggingOut(false)
    }
  }

  const signInScreen = <AuthScreen language={language} darkMode={darkMode} onSignedIn={onSignedIn} />
  const displayNameScreen = user && !displayName ? (
    <DisplayNameSetup
      language={language} initialAvatarId={user.avatarId} avatarUnlocks={user.avatarUnlocks}
      newAvatars={newAvatars} onAvatarSeen={viewAvatar} onComplete={setUser} onLogout={onLogout}
      loggingOut={loggingOut} logoutError={logoutError}
    />
  ) : catalogRedirect
  const lobbyPaths = [VALE_LOBBY_PATH, SPLENDOR_LOBBY_PATH, CODENAMES_LOBBY_PATH, SECRET_HITLER_LOBBY_PATH, COUP_LOBBY_PATH, EXPLODING_KITTENS_LOBBY_PATH]
  const followingInvite = lobbyPaths.some((path) =>
    matchPath(path, location.pathname) !== null) && !!readRoomInvite(location.hash)
  const gameRouteFallback = followingInvite ? (user ? displayNameScreen : signInScreen) : catalogRedirect
  const inviteParams = matchPath('/invite/:gameId/:roomId', location.pathname)?.params
  const inviteLobby = lobbyPaths.find((path) => path === `/${inviteParams?.gameId}/lobby`)

  return (
    <LanguageContext value={language}>
    <FriendsProvider key={user?.id} accountId={accountId} displayName={displayName} onAvatarUnlocks={onAvatarUnlocks} onAvatarSeen={onAvatarSeen}>
      <div className="app-shell">
        <SiteHeader
          home={home}
          darkMode={darkMode}
          onToggleTheme={toggleTheme}
          currentRoom={currentRoom}
          activeRoomPath={roomLocation?.pathname}
          displayName={displayName ?? user?.username}
          avatarId={user?.avatarId}
          newAvatarCount={newAvatars.length}
          language={language}
          onLogout={onLogout}
          loggingOut={loggingOut}
          logoutError={logoutError}
        />

        <main className="page-content grid place-items-center p-4">
          {user === undefined && !onCoupPreview && !onCoupGuide && !onExplodingKittensResource ? (
            <div className="panel session-panel">
              {loadFailed ? (
                <>
                  <p className="form-error" role="alert">{messages.authRequestFailed}</p>
                  <button className="primary-button" type="button" onClick={() => {
                    setLoadFailed(false)
                    setSessionAttempt((attempt) => attempt + 1)
                  }}>{messages.retry}</button>
                </>
              ) : <p role="status">{messages.loading}</p>}
            </div>
          ) : (
            <Routes location={roomLocation ?? location}>
              <Route path="/invite/:gameId/:roomId" element={inviteLobby && inviteParams?.roomId ? (
                <Navigate replace to={{ pathname: inviteLobby, hash: inviteLobbyHash(inviteParams.roomId, location.hash) }} />
              ) : catalogRedirect} />
              <Route path="/" element={user
                ? <Navigate to={home} replace />
                : signInScreen}
              />
              <Route path="/setup-display-name" element={displayNameScreen} />
              <Route path="/catalog" element={catalogScreen} />
              {accountRoutes}
              <Route path="/vale-of-eternity" element={user && displayName ? (
                <Suspense fallback={<p role="status">{messages.loading}</p>}>
                  <ValePlay key={user.id} user={user} language={language} accountPageOpen={accountPageOpen} game={vale.game} />
                </Suspense>
              ) : gameRouteFallback}>
                <Route index element={<Navigate to="lobby" replace />} />
                <Route path="lobby" element={<ValeLobby />} />
                <Route path="game-room/:roomId" element={<ValeGameRoom accountPageOpen={accountPageOpen} chatActivity={vale.chatActivity} />} />
              </Route>
              <Route path={`/${SPLENDOR_GAME_ID}`} element={user && displayName ? (
                <Suspense fallback={<p role="status">{messages.loading}</p>}>
                  <SplendorPlay key={user.id} user={user} language={language} accountPageOpen={accountPageOpen} game={splendor.game} />
                </Suspense>
              ) : gameRouteFallback}>
                <Route index element={<Navigate to="lobby" replace />} />
                <Route path="lobby" element={<SplendorLobby />} />
                <Route path="game-room/:roomId" element={<SplendorRoom accountPageOpen={accountPageOpen} chatActivity={splendor.chatActivity} />} />
              </Route>
              <Route path={`/${CODENAMES_GAME_ID}`} element={user && displayName ? (
                <section className={onRoomPage || accountPageOpen ? 'codenames-room-shell w-full min-w-0' : 'game-detail min-w-0'} hidden={accountPageOpen}>
                  <GameConnectionStatus connection={codenames.game.connection} language={language} onRetry={codenames.game.retryConnection} />
                  <Suspense fallback={<p role="status">{messages.loading}</p>}>
                    <Outlet context={{ socket: codenames.game.socket, connection: codenames.game.connection, language, user }} />
                  </Suspense>
                </section>
              ) : gameRouteFallback}>
                <Route index element={<Navigate to="lobby" replace />} />
                <Route path="lobby" element={<CodenamesLobby />} />
                <Route path="game-room/:roomId" element={<CodenamesWaitingRoom accountPageOpen={accountPageOpen} chatActivity={codenames.chatActivity} />} />
              </Route>
              <Route path={`/${SECRET_HITLER_GAME_ID}`} element={user && displayName ? (
                <section className={onRoomPage || accountPageOpen ? 'secret-hitler-room-shell w-full min-w-0' : 'game-detail min-w-0'} hidden={accountPageOpen}>
                  <GameConnectionStatus connection={secretHitler.game.connection} language={language} onRetry={secretHitler.game.retryConnection} />
                  <Suspense fallback={<p role="status">{messages.loading}</p>}>
                    <Outlet context={{ socket: secretHitler.game.socket, connection: secretHitler.game.connection, language, user }} />
                  </Suspense>
                </section>
              ) : gameRouteFallback}>
                <Route index element={<Navigate to="lobby" replace />} />
                <Route path="lobby" element={<SecretHitlerLobby />} />
                <Route path="game-room/:roomId" element={<SecretHitlerRoom accountPageOpen={accountPageOpen} chatActivity={secretHitler.chatActivity} />} />
              </Route>
              {CoupPreview && <Route path={COUP_PREVIEW_PATH} element={
                <Suspense fallback={<p role="status">{messages.loading}</p>}>
                  <CoupPreview language={language} showCatalogLink={!!displayName} />
                </Suspense>
              } />}
              <Route path={EXPLODING_KITTENS_PATH} element={user && displayName ? (
                <section className={onRoomPage || accountPageOpen ? 'exploding-kittens-room-shell w-full min-w-0' : 'game-detail min-w-0'} hidden={accountPageOpen}>
                  <GameConnectionStatus connection={kittens.game.connection} language={language} onRetry={kittens.game.retryConnection} />
                  <Suspense fallback={<p role="status">{messages.loading}</p>}>
                    <Outlet context={{ socket: kittens.game.socket, connection: kittens.game.connection, language, user }} />
                  </Suspense>
                </section>
              ) : gameRouteFallback}>
                <Route index element={<Navigate to="lobby" replace />} />
                <Route path="lobby" element={<ExplodingKittensLobby />} />
                <Route path="game-room/:roomId" element={<ExplodingKittensRoom accountPageOpen={accountPageOpen} chatActivity={kittens.chatActivity} />} />
              </Route>
              <Route path={EXPLODING_KITTENS_RULES_PATH} element={<Suspense fallback={<p role="status">{messages.loading}</p>}>
                <ExplodingKittensResourcePage language={language} resource="rules" signedIn={!!displayName} />
              </Suspense>} />
              <Route path={EXPLODING_KITTENS_CARDS_PATH} element={<Suspense fallback={<p role="status">{messages.loading}</p>}>
                <ExplodingKittensResourcePage language={language} resource="cards" signedIn={!!displayName} />
              </Suspense>} />
              <Route path={COUP_PATH} element={user && displayName ? (
                <section className={onRoomPage || accountPageOpen ? 'coup-room-shell w-full min-w-0' : 'game-detail min-w-0'} hidden={accountPageOpen}>
                  <GameConnectionStatus connection={coup.game.connection} language={language} onRetry={coup.game.retryConnection} />
                  <Suspense fallback={<p role="status">{messages.loading}</p>}>
                    <Outlet context={{ socket: coup.game.socket, connection: coup.game.connection, language, user }} />
                  </Suspense>
                </section>
              ) : gameRouteFallback}>
                <Route index element={<Navigate to="lobby" replace />} />
                <Route path="lobby" element={<CoupLobby />} />
                <Route path="game-room/:roomId" element={<CoupRoom accountPageOpen={accountPageOpen} chatActivity={coup.chatActivity} />} />
              </Route>
              <Route path={COUP_HOW_TO_PLAY_PATH} element={<>
                {displayName ? catalogScreen : user ? displayNameScreen : signInScreen}
                <CoupHowToPlayDialog language={language} onClose={() => navigate(home, { replace: true })} />
              </>} />
              <Route path="*" element={<Navigate to={home} replace />} />
            </Routes>
          )}
          {accountPageOpen && <Routes>{accountRoutes}</Routes>}
        </main>
        <footer className="site-footer">
          <div className="language-switch" role="group" aria-label={messages.language}>
            <button type="button" lang="en" aria-pressed={language === 'en'} onClick={() => setLanguage('en')}>
              English
            </button>
            <button type="button" lang="ko" aria-pressed={language === 'ko'} onClick={() => setLanguage('ko')}>
              한국어
            </button>
          </div>
        </footer>
      </div>
      <Toaster position="top-left" richColors duration={1500} theme={darkMode ? 'dark' : 'light'} />
    </FriendsProvider>
    </LanguageContext>
  )
}

export default App
