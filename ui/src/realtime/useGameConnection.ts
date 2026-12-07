import { useEffect, useState } from 'react'
import { createGameSocket } from './gameSocket'

export type GameConnection = 'connecting' | 'connected' | 'unavailable'

export function useGameConnection(gameId: string) {
  const [socket] = useState(() => createGameSocket(gameId))
  const [connection, setConnection] = useState<GameConnection>('connecting')

  useEffect(() => {
    const onConnect = () => setConnection('connected')
    const onDisconnect = () => setConnection(socket.active ? 'connecting' : 'unavailable')
    socket.on('connect', onConnect)
    socket.on('disconnect', onDisconnect)
    socket.on('connect_error', onDisconnect)
    socket.connect()
    return () => {
      socket.off('connect', onConnect)
      socket.off('disconnect', onDisconnect)
      socket.off('connect_error', onDisconnect)
      socket.disconnect()
    }
  }, [socket])

  function retryConnection() {
    setConnection('connecting')
    socket.connect()
  }

  return { socket, connection, retryConnection }
}
