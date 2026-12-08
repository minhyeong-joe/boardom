import { useEffect, useState } from 'react'
import { createGameSocket } from './gameSocket'

export type GameConnection = 'connecting' | 'connected' | 'reconnecting' | 'slow' | 'unavailable' | 'sessionUnavailable'

const SLOW_CONNECTION_MS = 5_000
const CONNECTION_DEADLINE_MS = 120_000

export function useGameConnection(gameId: string) {
  const [connection, setConnection] = useState<GameConnection>('connecting')
  const [socket] = useState(() => createGameSocket(gameId, (code) => {
    setConnection(code === 'sessionUnavailable' ? 'sessionUnavailable' : 'unavailable')
  }))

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

  const isTrying = connection === 'connecting' || connection === 'reconnecting' || connection === 'slow'
  useEffect(() => {
    if (!isTrying) return
    const timer = window.setTimeout(() => {
      if (socket.connected || !socket.active) return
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
