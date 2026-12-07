import { useEffect, useState } from 'react'
import { createGameSocket } from './gameSocket'

export type GameConnection = 'connecting' | 'connected' | 'reconnecting' | 'slow' | 'unavailable'

const SLOW_CONNECTION_MS = 5_000
const CONNECTION_DEADLINE_MS = 120_000

export function useGameConnection(gameId: string) {
  const [socket] = useState(() => createGameSocket(gameId))
  const [connection, setConnection] = useState<GameConnection>('connecting')

  useEffect(() => {
    const onConnect = () => setConnection('connected')
    const onDisconnect = () => setConnection(socket.active ? 'reconnecting' : 'unavailable')
    const onConnectError = () => {
      if (!socket.active) setConnection('unavailable')
    }

    socket.on('connect', onConnect)
    socket.on('disconnect', onDisconnect)
    socket.on('connect_error', onConnectError)
    socket.connect()
    return () => {
      socket.off('connect', onConnect)
      socket.off('disconnect', onDisconnect)
      socket.off('connect_error', onConnectError)
      socket.disconnect()
    }
  }, [socket])

  useEffect(() => {
    if (connection !== 'connecting' && connection !== 'reconnecting') return
    const timer = window.setTimeout(() => {
      setConnection((current) => current === connection ? 'slow' : current)
    }, SLOW_CONNECTION_MS)
    return () => window.clearTimeout(timer)
  }, [connection])

  const isTrying = connection !== 'connected' && connection !== 'unavailable'
  useEffect(() => {
    if (!isTrying) return
    const timer = window.setTimeout(() => {
      if (socket.connected) return
      socket.disconnect()
      setConnection('unavailable')
    }, CONNECTION_DEADLINE_MS)
    return () => window.clearTimeout(timer)
  }, [isTrying, socket])

  function retryConnection() {
    setConnection('connecting')
    socket.disconnect().connect()
  }

  return { socket, connection, retryConnection }
}
