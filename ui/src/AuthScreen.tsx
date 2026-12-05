import { useState } from 'react'
import type { FormEvent } from 'react'
import { authErrorMessage, signIn, signUp } from './authApi'
import { translations } from './i18n'
import type { Language } from './i18n'
import logo from './assets/logo.png'

type Mode = 'signin' | 'signup'
type Field = 'username' | 'email' | 'password'
type Feedback =
  | { field: Field; message: 'usernameRequired' | 'invalidEmail' | 'passwordRequired' | 'passwordTooShort' }
  | { message: 'signUpComplete' | ReturnType<typeof authErrorMessage>; error?: boolean }

export function AuthScreen({ language, onSignedIn }: {
  language: Language
  onSignedIn: () => Promise<void>
}) {
  const [mode, setMode] = useState<Mode>('signin')
  const [feedback, setFeedback] = useState<Feedback | null>(null)
  const [registeredUsername, setRegisteredUsername] = useState('')
  const [pending, setPending] = useState(false)
  const messages = translations[language]
  const signingUp = mode === 'signup'

  function switchMode(nextMode: Mode) {
    if (nextMode === mode) return
    setFeedback(null)
    setMode(nextMode)
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (pending) return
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
    } else if (username && password) {
      setPending(true)
      setFeedback(null)
      try {
        const credentials = { username: username.value, password: password.value }
        if (signingUp && email) {
          const user = await signUp({ ...credentials, email: email.value })
          setRegisteredUsername(user.username)
          setMode('signin')
          setFeedback({ message: 'signUpComplete' })
        } else {
          await signIn(credentials)
          await onSignedIn()
        }
      } catch (error) {
        setFeedback({ message: authErrorMessage(error), error: true })
      } finally {
        setPending(false)
      }
    }
  }

  const invalidField = feedback && 'field' in feedback ? feedback.field : null
  const isError = invalidField || (feedback && 'error' in feedback && feedback.error)
  const action = signingUp ? messages.signUp : messages.signIn

  return (
    <section className="panel" aria-labelledby="page-title">
      <img className="login-logo" src={logo} alt="Boardom" />
      <h1 id="page-title">{signingUp ? messages.createAccount : messages.signIn}</h1>
      <div className="mode-switch" role="group" aria-label={messages.accountAction}>
        <button type="button" disabled={pending} aria-pressed={!signingUp} onClick={() => switchMode('signin')}>
          {messages.signIn}
        </button>
        <button type="button" disabled={pending} aria-pressed={signingUp} onClick={() => switchMode('signup')}>
          {messages.signUp}
        </button>
      </div>

      <form key={mode} aria-busy={pending} onSubmit={submit} onChange={() => setFeedback(null)} noValidate>
        <label htmlFor="username">{messages.username}</label>
        <input
          id="username" name="username" type="text" autoComplete="username" required
          maxLength={64}
          defaultValue={signingUp ? '' : registeredUsername}
          disabled={pending}
          aria-invalid={invalidField === 'username'}
          aria-describedby={invalidField === 'username' ? 'form-feedback' : undefined}
        />
        {signingUp && (
          <>
            <label htmlFor="email">{messages.email}</label>
            <input
              id="email" name="email" type="email" autoComplete="email" required
              maxLength={254}
              disabled={pending}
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
          maxLength={128}
          disabled={pending}
          aria-invalid={invalidField === 'password'}
          aria-describedby={invalidField === 'password' ? 'form-feedback' : signingUp ? 'password-hint' : undefined}
        />
        {signingUp && <p id="password-hint" className="field-hint">{messages.passwordHint}</p>}
        {feedback && (
          <p id="form-feedback" className={isError ? 'form-error' : 'form-status'} role={isError ? 'alert' : 'status'}>
            {messages[feedback.message]}
          </p>
        )}
        <button className="primary-button" type="submit" disabled={pending}>{pending ? messages.working : action}</button>
      </form>
    </section>
  )
}
