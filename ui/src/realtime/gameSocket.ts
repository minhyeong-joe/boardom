import { io } from 'socket.io-client'
import { AuthError, getSocketTicket } from '../api/authApi'

export function createGameSocket(
  gameId: string,
  onAuthRejected: (code: 'sessionUnavailable' | 'forbiddenOrigin') => void,
) {
  const origin = import.meta.env.VITE_SOCKET_URL || window.location.origin
  let attempt = 0
  const socket = io(new URL(`/${encodeURIComponent(gameId)}`, origin).href, {
    autoConnect: false,
    multiplex: false,
    // Connect directly to WebSocket to avoid queuing messages during the polling upgrade.
    transports: ['websocket', 'polling'],
    tryAllTransports: true,
    reconnectionDelay: 1_000,
    reconnectionDelayMax: 10_000,
    randomizationFactor: 0.3,
    auth(send) {
      const connection = ++attempt
      const engine = socket.io.engine
      const isCurrentConnection = () =>
        connection === attempt && socket.active && socket.io.engine === engine && engine.readyState === 'open'

      void getSocketTicket().then(
        (ticket) => {
          if (isCurrentConnection()) send({ ticket })
        },
        (error: unknown) => {
          if (!isCurrentConnection()) return
          if (error instanceof AuthError && (error.code === 'sessionUnavailable' || error.code === 'forbiddenOrigin')) {
            socket.disconnect()
            onAuthRejected(error.code)
            return
          }
          // A timeout or upstream failure can happen while the service wakes up.
          // Close the transport so the Manager retries with a fresh ticket.
          engine.close()
        },
      )
    },
  })
  return socket
}
