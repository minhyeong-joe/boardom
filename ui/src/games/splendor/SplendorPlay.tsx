import { GameConnectionStatus } from '../../components/GameConnectionStatus'
import { Outlet, useMatch } from 'react-router'
import type { SessionUser } from '../../api/authApi'
import type { Language } from '../../i18n/translations'
import { useGameConnection } from '../../realtime/useGameConnection'
import { SPLENDOR_GAME_ID, SPLENDOR_ROOM_PATH } from './playContext'
import './room.css'

export default function SplendorPlay({ user, language, accountPageOpen }: {
  user: SessionUser
  language: Language
  accountPageOpen: boolean
}) {
  const { socket, connection, retryConnection } = useGameConnection(SPLENDOR_GAME_ID)
  const room = useMatch(`${SPLENDOR_ROOM_PATH}/:roomId`)
  return (
    <section className={room ? 'splendor-room-shell min-w-0' : 'game-detail min-w-0'} hidden={accountPageOpen}>
      <GameConnectionStatus connection={connection} language={language} onRetry={retryConnection} />
      <Outlet context={{ socket, connection, language, user }} />
    </section>
  )
}
