import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { translations } from './i18n'
import type { Language } from './i18n'
import logo from './assets/logo.png'
import './App.css'

type Mode = 'signin' | 'signup'
type Field = 'username' | 'email' | 'password'
type Feedback =
  | { field: Field; message: 'usernameRequired' | 'invalidEmail' | 'passwordRequired' | 'passwordTooShort' }
  | { message: 'signInPreview' | 'signUpPreview' }

function App() {
  const [language, setLanguage] = useState<Language>(() => (
    localStorage.getItem('boardom_language') === 'ko' ? 'ko' : 'en'
  ))
  const [mode, setMode] = useState<Mode>('signin')
  const [feedback, setFeedback] = useState<Feedback | null>(null)
  const messages = translations[language]
  const signingUp = mode === 'signup'

  useEffect(() => {
    document.documentElement.lang = language
    localStorage.setItem('boardom_language', language)
  }, [language])

  function switchMode(nextMode: Mode) {
    if (nextMode === mode) return
    setFeedback(null)
    setMode(nextMode)
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = event.currentTarget
    const username = form.querySelector<HTMLInputElement>('#username')
    const email = form.querySelector<HTMLInputElement>('#email')
    const password = form.querySelector<HTMLInputElement>('#password')

    if (username && !username.value.trim()) {
      setFeedback({ field: 'username', message: 'usernameRequired' })
      username.focus()
    } else if (email && !email.validity.valid) {
      setFeedback({ field: 'email', message: 'invalidEmail' })
      email.focus()
    } else if (password && (!password.value || (signingUp && password.value.length < 8))) {
      setFeedback({ field: 'password', message: password.value ? 'passwordTooShort' : 'passwordRequired' })
      password.focus()
    } else {
      form.reset()
      setFeedback({ message: signingUp ? 'signUpPreview' : 'signInPreview' })
    }
  }

  const invalidField = feedback && 'field' in feedback ? feedback.field : null
  const action = signingUp ? messages.signUp : messages.signIn

  return (
    <div className="app-shell">
      <header className="site-header">
        <div className="language-switch" role="group" aria-label={messages.language}>
          <button type="button" lang="en" aria-pressed={language === 'en'} onClick={() => setLanguage('en')}>
            English
          </button>
          <button type="button" lang="ko" aria-pressed={language === 'ko'} onClick={() => setLanguage('ko')}>
            한국어
          </button>
        </div>
      </header>

      <main className="page-content">
        <section className="panel" aria-labelledby="page-title">
          <img className="login-logo" src={logo} alt="Boardom" />
          <h1 id="page-title">{signingUp ? messages.createAccount : messages.signIn}</h1>
          <div className="mode-switch" role="group" aria-label={messages.accountAction}>
            <button type="button" aria-pressed={!signingUp} onClick={() => switchMode('signin')}>
              {messages.signIn}
            </button>
            <button type="button" aria-pressed={signingUp} onClick={() => switchMode('signup')}>
              {messages.signUp}
            </button>
          </div>

          <form key={mode} onSubmit={submit} onChange={() => setFeedback(null)} noValidate>
            <label htmlFor="username">{messages.username}</label>
            <input
              id="username" name="username" type="text" autoComplete="username" required
              aria-invalid={invalidField === 'username'}
              aria-describedby={invalidField === 'username' ? 'form-feedback' : undefined}
            />
            {signingUp && (
              <>
                <label htmlFor="email">{messages.email}</label>
                <input
                  id="email" name="email" type="email" autoComplete="email" required
                  aria-invalid={invalidField === 'email'}
                  aria-describedby={invalidField === 'email' ? 'form-feedback' : undefined}
                />
              </>
            )}
            <label htmlFor="password">{messages.password}</label>
            <input
              id="password" name="password" type="password"
              autoComplete={signingUp ? 'new-password' : 'current-password'}
              required
              minLength={signingUp ? 8 : undefined}
              aria-invalid={invalidField === 'password'}
              aria-describedby={invalidField === 'password' ? 'form-feedback' : signingUp ? 'password-hint' : undefined}
            />
            {signingUp && <p id="password-hint" className="field-hint">{messages.passwordHint}</p>}
            {feedback && (
              <p id="form-feedback" className={invalidField ? 'form-error' : 'form-status'} role={invalidField ? 'alert' : 'status'}>
                {messages[feedback.message]}
              </p>
            )}
            <button className="primary-button" type="submit">{action}</button>
          </form>
        </section>
      </main>
    </div>
  )
}

export default App
