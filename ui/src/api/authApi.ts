export type SessionUser = {
  id: string
  username: string
  displayName: string | null
  email: string
  provider: 'Boardom' | 'Google'
  createdAt: string
  lastSignIn: string | null
}

type Credentials = { username: string; password: string }

const authErrors = [
  'accountExists',
  'invalidCredentials',
  'invalidRegistration',
  'invalidEmail',
  'invalidPassword',
  'rateLimited',
  'sessionUnavailable',
  'googleUnavailable',
  'googleSignInFailed',
  'googleAccountConflict',
  'forbiddenOrigin',
  'invalidUsername',
  'invalidDisplayName',
  'displayNameAlreadySet',
] as const

type AuthErrorCode = 'authRequestFailed' | typeof authErrors[number]

export class AuthError extends Error {
  readonly code: AuthErrorCode

  constructor(code: AuthErrorCode) {
    super(code)
    this.code = code
  }
}

export function authErrorMessage(error: unknown): AuthErrorCode {
  return error instanceof AuthError ? error.code : 'authRequestFailed'
}

async function request(endpoint: string, options?: RequestInit) {
  const response = await fetch(`/api/auth/${endpoint}`, options)
  if (!response.ok) {
    const failure = await response.json().catch(() => null)
    const code = authErrors.find((knownCode) => knownCode === failure?.error)
    throw new AuthError(code ?? 'authRequestFailed')
  }
  return response
}

function post(endpoint: string, body?: object) {
  return request(endpoint, {
    method: 'POST',
    headers: body ? { 'Content-Type': 'application/json' } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  })
}

export async function signUp(details: Credentials & { email: string }): Promise<SessionUser> {
  const response = await post('signup', details)
  const { user } = await response.json()
  return user
}

export async function signIn(credentials: Credentials) {
  await post('signin', credentials)
}

export async function getGoogleClientId(signal: AbortSignal): Promise<string | null> {
  const response = await request('google/config', { signal })
  const { clientId } = await response.json()
  return clientId
}

export async function signInWithGoogle(credential: string) {
  await post('google', { credential })
}

export async function getSession(signal?: AbortSignal): Promise<SessionUser | null> {
  const response = await request('session', { signal })
  const { user } = await response.json()
  return user
}

export async function setUpDisplayName(displayName: string): Promise<SessionUser> {
  const response = await post('setup-display-name', { displayName })
  const { user } = await response.json()
  return user
}

export async function logout() {
  await post('logout')
}
