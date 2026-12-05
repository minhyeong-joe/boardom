import { randomUUID } from 'node:crypto'
import { performance } from 'node:perf_hooks'

export function logAuthEvent(res, level, event, details = {}) {
  console[level](JSON.stringify({
    time: new Date().toISOString(),
    level,
    event,
    requestId: res.locals.authRequestId,
    ...details,
  }))
}

export function logAuthRequest(req, res, next) {
  const start = performance.now()
  const basePath = req.baseUrl
  res.locals.authRequestId = randomUUID()

  res.once('finish', () => {
    const status = res.statusCode
    logAuthEvent(res, status >= 500 ? 'error' : status >= 400 ? 'warn' : 'info', 'auth.request', {
      method: req.method,
      endpoint: basePath + (req.route?.path ?? ''),
      status,
      durationMs: Math.round(performance.now() - start),
      outcome: res.locals.authOutcome,
    })
  })

  next()
}

export function sendAuthError(res, status, error) {
  res.locals.authOutcome = error
  return res.status(status).json({ error })
}
