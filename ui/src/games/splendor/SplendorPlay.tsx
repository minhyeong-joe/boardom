import { GameConnectionStatus } from '../../components/GameConnectionStatus'
import { Outlet, useMatch } from 'react-router'
import type { SessionUser } from '../../api/authApi'
import type { Language } from '../../i18n/translations'
import type { useGameConnection } from '../../realtime/useGameConnection'
import { SPLENDOR_ROOM_PATH } from './playContext'
import './room.css'

export default function SplendorPlay({ user, language, accountPageOpen, game }: {
  user: SessionUser
  language: Language
  accountPageOpen: boolean
  game: ReturnType<typeof useGameConnection>
}) {
  const { socket, connection, retryConnection } = game
  const room = useMatch(`${SPLENDOR_ROOM_PATH}/:roomId`)
  return (
    <section className={room ? 'splendor-room-shell min-w-0' : 'game-detail min-w-0'} hidden={accountPageOpen}>
      <GameConnectionStatus connection={connection} language={language} onRetry={retryConnection} />
      <Outlet context={{ socket, connection, language, user }} />
    </section>
  )
}
