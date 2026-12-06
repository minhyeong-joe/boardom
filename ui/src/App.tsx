import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router'
import { Toaster } from 'sonner'
import { AuthError, authErrorMessage, getSession, logout } from './api/authApi'
import type { SessionUser } from './api/authApi'
import { AuthScreen } from './pages/AuthScreen'
import { GameCatalog, GameDetail } from './pages/GameCatalog'
import { SiteHeader } from './components/SiteHeader'
import { DisplayNameSetup } from './pages/DisplayNameSetup'
import { ProfileScreen } from './pages/ProfileScreen'
import { translations } from './i18n/translations'
import type { Language } from './i18n/translations'
import './styles/App.css'

const ValePlay = lazy(() => import('./games/vale-of-eternity/ValePlay'))
const ValeLobby = lazy(() => import('./games/vale-of-eternity/routes/lobby'))
const ValeGameRoom = lazy(() => import('./games/vale-of-eternity/routes/gameRoom'))
const MatchHistory = lazy(() => import('./pages/MatchHistory'))

function App() {
  const [darkMode, setDarkMode] = useState(() => document.documentElement.dataset.theme === 'dark')
  const [language, setLanguage] = useState<Language>(() => (
    localStorage.getItem('boardom_language') === 'ko' ? 'ko' : 'en'
  ))
  const [user, setUser] = useState<SessionUser | null>()
  const [loadFailed, setLoadFailed] = useState(false)
  const [sessionAttempt, setSessionAttempt] = useState(0)
  const [loggingOut, setLoggingOut] = useState(false)
  const [logoutError, setLogoutError] = useState<ReturnType<typeof authErrorMessage> | null>(null)
  const roomNavigationGuardRef = useRef<((destination: string) => void) | null>(null)
  const messages = translations[language]
  const displayName = user?.displayName
  const home = user ? (displayName ? '/catalog' : '/setup-display-name') : '/'
  const catalogRedirect = <Navigate to={home} replace />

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

  return (
    <BrowserRouter>
      <div className="app-shell">
        <SiteHeader
          home={home}
          darkMode={darkMode}
          onToggleTheme={toggleTheme}
          roomNavigationGuardRef={roomNavigationGuardRef}
          displayName={displayName ?? user?.username}
          avatarId={user?.avatarId}
          language={language}
          onLogout={onLogout}
          loggingOut={loggingOut}
          logoutError={logoutError}
        />

        <main className="page-content grid place-items-center p-4">
          {user === undefined ? (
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
            <Routes>
              <Route path="/" element={user
                ? <Navigate to={home} replace />
                : <AuthScreen language={language} darkMode={darkMode} onSignedIn={onSignedIn} />}
              />
              <Route path="/setup-display-name" element={user && !displayName ? (
                <DisplayNameSetup
                  language={language} onComplete={setUser} onLogout={onLogout}
                  loggingOut={loggingOut} logoutError={logoutError}
                />
              ) : <Navigate to={home} replace />}
              />
              <Route path="/catalog" element={displayName ? <GameCatalog language={language} /> : catalogRedirect} />
              <Route path="/match-history" element={user && displayName ? (
                <Suspense fallback={<p role="status">{messages.historyLoading}</p>}>
                  <MatchHistory key={user.id} language={language} />
                </Suspense>
              ) : catalogRedirect} />
              <Route path="/profile" element={user ? (
                <ProfileScreen
                  key={user.id}
                  user={user}
                  language={language}
                  home={home}
                  loggingOut={loggingOut}
                  onUpdate={(updated) => setUser((current) => current?.id === updated.id ? updated : current)}
                  onSessionEnd={() => setUser((current) => current?.id === user.id ? null : current)}
                />
              ) : <Navigate to="/" replace />} />
              <Route path="/catalog/:gameId" element={displayName ? <GameDetail language={language} /> : catalogRedirect} />
              <Route path="/catalog/:gameId/rules" element={displayName ? <GameDetail language={language} view="rules" /> : catalogRedirect} />
              <Route path="/catalog/:gameId/room" element={displayName ? <GameDetail language={language} view="room" /> : catalogRedirect} />
              <Route path="/vale-of-eternity" element={user && displayName ? (
                <Suspense fallback={<p role="status">{messages.loading}</p>}>
                  <ValePlay key={user.id} user={user} language={language} />
                </Suspense>
              ) : catalogRedirect}>
                <Route index element={<Navigate to="lobby" replace />} />
                <Route path="lobby" element={<ValeLobby />} />
                <Route path="game-room/:roomId" element={<ValeGameRoom roomNavigationGuardRef={roomNavigationGuardRef} />} />
              </Route>
              <Route path="*" element={<Navigate to={home} replace />} />
            </Routes>
          )}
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
    </BrowserRouter>
  )
}

export default App
