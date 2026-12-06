import { io } from 'socket.io-client'
import { getSocketTicket } from '../api/authApi'

export function createGameSocket(gameId: string) {
  const origin = import.meta.env.VITE_SOCKET_URL || window.location.origin
  let attempt = 0
  const socket = io(new URL(`/${encodeURIComponent(gameId)}`, origin).href, {
    autoConnect: false,
    reconnectionDelay: 1_000,
    reconnectionDelayMax: 10_000,
    randomizationFactor: 0.3,
    auth(send) {
      const connection = ++attempt
      const engine = socket.io.engine
      const sendForCurrentConnection = (auth: { ticket?: string }) => {
        if (connection === attempt && socket.active && socket.io.engine === engine && engine.readyState === 'open') {
          send(auth)
        }
      }
      void getSocketTicket().then(
        (ticket) => sendForCurrentConnection({ ticket }),
        () => sendForCurrentConnection({}),
      )
    },
  })
  return socket
}
