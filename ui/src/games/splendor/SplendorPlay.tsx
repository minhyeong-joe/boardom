import { Outlet, useMatch } from 'react-router'
import type { SessionUser } from '../../api/authApi'
import { translations, type Language } from '../../i18n/translations'
import { useGameConnection } from '../../realtime/useGameConnection'
import { splendorLobbyText } from './i18n'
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
      {connection === 'unavailable' && (
        <div className="mb-3 flex flex-wrap items-center gap-3 rounded-lg border border-line bg-paper p-3">
          <p role="alert" className="m-0">{splendorLobbyText[language].connectionUnavailable}</p>
          <button type="button" className="secondary-button" onClick={retryConnection}>
            {translations[language].retry}
          </button>
        </div>
      )}
      <Outlet context={{ socket, connection, language, user }} />
    </section>
  )
}
