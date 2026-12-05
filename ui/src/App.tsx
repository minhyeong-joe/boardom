import { useEffect, useState } from 'react'
import { BrowserRouter, Link, Navigate, Route, Routes } from 'react-router'
import { AuthError, authErrorMessage, getSession, logout } from './authApi'
import type { SessionUser } from './authApi'
import { AuthScreen } from './AuthScreen'
import { UsernameSetup } from './UsernameSetup'
import { translations } from './i18n'
import type { Language } from './i18n'
import logo from './assets/logo.png'
import './App.css'

function App() {
  const [language, setLanguage] = useState<Language>(() => (
    localStorage.getItem('boardom_language') === 'ko' ? 'ko' : 'en'
  ))
  const [user, setUser] = useState<SessionUser | null>()
  const [loadFailed, setLoadFailed] = useState(false)
  const [sessionAttempt, setSessionAttempt] = useState(0)
  const [loggingOut, setLoggingOut] = useState(false)
  const [logoutError, setLogoutError] = useState<ReturnType<typeof authErrorMessage> | null>(null)
  const messages = translations[language]
  const home = user ? (user.username ? '/catalog' : '/setup-username') : '/'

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
        {user && (
          <header className="site-header">
            <Link className="header-logo" to={home}><img src={logo} alt="Boardom" /></Link>
          </header>
        )}

        <main className="page-content">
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
                : <AuthScreen language={language} onSignedIn={onSignedIn} />}
              />
              <Route path="/setup-username" element={user && !user.username ? (
                <UsernameSetup
                  language={language} onComplete={setUser} onLogout={onLogout}
                  loggingOut={loggingOut} logoutError={logoutError}
                />
              ) : <Navigate to={home} replace />}
              />
              <Route path="/catalog" element={user?.username ? (
                <section className="panel session-panel" aria-labelledby="catalog-title">
                  <h1 id="catalog-title">{messages.catalog}</h1>
                  <p>{messages.signedInAs} <strong>{user.username}</strong></p>
                  {logoutError && <p className="form-error" role="alert">{messages[logoutError]}</p>}
                  <button className="danger-button" type="button" disabled={loggingOut} onClick={onLogout}>
                    {loggingOut ? messages.working : messages.logout}
                  </button>
                </section>
              ) : <Navigate to={home} replace />}
              />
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
    </BrowserRouter>
  )
}

export default App
