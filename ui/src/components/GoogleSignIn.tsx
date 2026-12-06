import { useEffect, useRef, useState } from 'react'
import { getGoogleClientId } from '../api/authApi'
import { translations } from '../i18n/translations'
import type { Language } from '../i18n/translations'

type CredentialCallback = (result: { credential: string }) => void

type GoogleIdentity = {
  initialize(options: {
    client_id: string
    callback: CredentialCallback
    auto_select: boolean
    use_fedcm_for_button: boolean
  }): void
  renderButton(container: HTMLElement, options: {
    theme: 'outline' | 'filled_black'
    size: 'large'
    text: 'continue_with'
    locale: Language
    width: number
  }): void
}

type GoogleWindow = Window & { google?: { accounts: { id: GoogleIdentity } } }

let sdkPromise: Promise<GoogleIdentity> | undefined
let initializedClientId: string | undefined
let receiveCredential: CredentialCallback | undefined

function loadGoogleIdentity(): Promise<GoogleIdentity> {
  const loaded = (window as GoogleWindow).google?.accounts.id
  if (loaded) return Promise.resolve(loaded)

  sdkPromise ??= new Promise<GoogleIdentity>((resolve, reject) => {
    const script = document.createElement('script')
    script.src = 'https://accounts.google.com/gsi/client'
    script.async = true
    script.onload = () => {
      const identity = (window as GoogleWindow).google?.accounts.id
      if (identity) resolve(identity)
      else reject(new Error('Google Identity Services is unavailable.'))
    }
    script.onerror = () => {
      script.remove()
      reject(new Error('Google Identity Services failed to load.'))
    }
    document.head.append(script)
  }).catch((error) => {
    sdkPromise = undefined
    throw error
  })
  return sdkPromise
}

export function GoogleSignIn({ language, darkMode, disabled, onCredential }: {
  language: Language
  darkMode: boolean
  disabled: boolean
  onCredential: (credential: string) => void
}) {
  const [clientId, setClientId] = useState<string | null>(null)
  const [failed, setFailed] = useState(false)
  const container = useRef<HTMLDivElement>(null)
  const onCredentialRef = useRef(onCredential)

  useEffect(() => {
    onCredentialRef.current = onCredential
  }, [onCredential])

  useEffect(() => {
    const controller = new AbortController()
    void getGoogleClientId(controller.signal).then((id) => {
      if (!controller.signal.aborted) setClientId(id)
    }).catch(() => {
      if (!controller.signal.aborted) setFailed(true)
    })
    return () => controller.abort()
  }, [])

  useEffect(() => {
    const element = container.current
    if (!clientId || !element) return
    let cancelled = false
    const callback: CredentialCallback = ({ credential }) => onCredentialRef.current(credential)

    void loadGoogleIdentity().then((identity) => {
      if (cancelled) return
      if (initializedClientId !== clientId) {
        identity.initialize({
          client_id: clientId,
          auto_select: false,
          use_fedcm_for_button: true,
          callback: (result) => receiveCredential?.(result),
        })
        initializedClientId = clientId
      }
      receiveCredential = callback
      identity.renderButton(element, {
        theme: darkMode ? 'filled_black' : 'outline',
        size: 'large',
        text: 'continue_with',
        locale: language,
        width: Math.min(element.clientWidth, 400),
      })
    }).catch(() => {
      if (!cancelled) setFailed(true)
    })

    return () => {
      cancelled = true
      if (receiveCredential === callback) receiveCredential = undefined
      element.replaceChildren()
    }
  }, [clientId, darkMode, language])

  if (failed) return <p className="google-status" role="status">{translations[language].googleUnavailable}</p>
  if (!clientId) return null
  return <div className="google-signin" ref={container} inert={disabled} />
}
