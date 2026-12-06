import { useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { authErrorMessage, signIn, signInWithGoogle, signUp } from '../api/authApi'
import { isValidEmail, isValidPassword, isValidUsername } from '../validation/authValidation'
import { GoogleSignIn } from '../components/GoogleSignIn'
import { PasswordField } from '../components/PasswordField'
import { translations } from '../i18n/translations'
import type { Language } from '../i18n/translations'

type Mode = 'signin' | 'signup'
type Field = 'username' | 'email' | 'password' | 'confirmation'
type Feedback =
  | { field: Field; message: 'usernameRequired' | 'invalidUsername' | 'invalidEmail' | 'passwordRequired'
    | 'invalidPassword' | 'confirmPasswordRequired' | 'passwordMismatch' }
  | { message: 'signUpComplete' | ReturnType<typeof authErrorMessage>; error?: boolean }

export function AuthScreen({ language, darkMode, onSignedIn }: {
  language: Language
  darkMode: boolean
  onSignedIn: () => Promise<void>
}) {
  const [mode, setMode] = useState<Mode>('signin')
  const [feedback, setFeedback] = useState<Feedback | null>(null)
  const [registeredUsername, setRegisteredUsername] = useState('')
  const [pending, setPending] = useState(false)
  const authInProgress = useRef(false)
  const messages = translations[language]
  const signingUp = mode === 'signup'

  function switchMode(nextMode: Mode) {
    if (nextMode === mode) return
    setFeedback(null)
    setMode(nextMode)
  }

  async function authenticate(action: () => Promise<void>) {
    if (authInProgress.current) return
    authInProgress.current = true
    setPending(true)
    setFeedback(null)
    try {
      await action()
    } catch (error) {
      setFeedback({ message: authErrorMessage(error), error: true })
    } finally {
      authInProgress.current = false
      setPending(false)
    }
  }

  function onGoogleCredential(credential: string) {
    void authenticate(async () => {
      await signInWithGoogle(credential)
      await onSignedIn()
    })
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (pending) return
    const form = event.currentTarget
    const username = form.querySelector<HTMLInputElement>('#username')
    const email = form.querySelector<HTMLInputElement>('#email')
    const password = form.querySelector<HTMLInputElement>('#password')
    const confirmation = form.querySelector<HTMLInputElement>('#confirm-password')

    if (username && (!username.value.trim() || (signingUp && !isValidUsername(username.value)))) {
      setFeedback({ field: 'username', message: username.value.trim() ? 'invalidUsername' : 'usernameRequired' })
      username.focus()
    } else if (email && !isValidEmail(email.value)) {
      setFeedback({ field: 'email', message: 'invalidEmail' })
      email.focus()
    } else if (password && (!password.value || (signingUp && !isValidPassword(password.value)))) {
      setFeedback({ field: 'password', message: password.value ? 'invalidPassword' : 'passwordRequired' })
      password.focus()
    } else if (confirmation && (!confirmation.value || confirmation.value !== password?.value)) {
      setFeedback({ field: 'confirmation', message: confirmation.value ? 'passwordMismatch' : 'confirmPasswordRequired' })
      confirmation.focus()
    } else if (username && password) {
      const credentials = { username: username.value, password: password.value }
      void authenticate(async () => {
        if (signingUp && email) {
          const user = await signUp({ ...credentials, email: email.value })
          setRegisteredUsername(user.username)
          setMode('signin')
          setFeedback({ message: 'signUpComplete' })
        } else {
          await signIn(credentials)
          await onSignedIn()
        }
      })
    }
  }

  const invalidField = feedback && 'field' in feedback ? feedback.field : null
  const isError = invalidField || (feedback && 'error' in feedback && feedback.error)
  const action = signingUp ? messages.signUp : messages.signIn

  return (
    <section className="panel" aria-labelledby="page-title">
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
          autoCapitalize="none" spellCheck={false}
          maxLength={signingUp ? undefined : 64}
          defaultValue={signingUp ? '' : registeredUsername}
          disabled={pending}
          aria-invalid={invalidField === 'username'}
          aria-describedby={invalidField === 'username' ? 'form-feedback' : signingUp ? 'username-hint' : undefined}
        />
        {signingUp && <p id="username-hint" className="field-hint">{messages.usernameHint}</p>}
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
        <PasswordField
          id="password" name="password"
          autoComplete={signingUp ? 'new-password' : 'current-password'}
          showLabel={messages.showPassword}
          hideLabel={messages.hidePassword}
          required
          minLength={signingUp ? 8 : undefined}
          maxLength={signingUp ? undefined : 128}
          disabled={pending}
          aria-invalid={invalidField === 'password'}
          aria-describedby={invalidField === 'password' ? 'form-feedback' : signingUp ? 'password-hint' : undefined}
        />
        {signingUp && <p id="password-hint" className="field-hint">{messages.passwordHint}</p>}
        {signingUp && (
          <>
            <label htmlFor="confirm-password">{messages.confirmPassword}</label>
            <PasswordField
              id="confirm-password" name="confirm-password"
              autoComplete="new-password"
              showLabel={messages.showConfirmPassword}
              hideLabel={messages.hideConfirmPassword}
              required
              disabled={pending}
              aria-invalid={invalidField === 'confirmation'}
              aria-describedby={invalidField === 'confirmation' ? 'form-feedback' : undefined}
            />
          </>
        )}
        {feedback && (
          <p id="form-feedback" className={isError ? 'form-error' : 'form-status'} role={isError ? 'alert' : 'status'}>
            {messages[feedback.message]}
          </p>
        )}
        <button className="primary-button" type="submit" disabled={pending}>{pending ? messages.working : action}</button>
      </form>
      <GoogleSignIn language={language} darkMode={darkMode} disabled={pending} onCredential={onGoogleCredential} />
    </section>
  )
}
