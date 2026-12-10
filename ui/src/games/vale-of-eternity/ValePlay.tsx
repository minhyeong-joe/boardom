import { GameConnectionStatus } from '../../components/GameConnectionStatus'
import { Suspense, useMemo } from 'react'
import { Outlet, useMatch } from 'react-router'
import type { SessionUser } from '../../api/authApi'
import { getAvatar } from '../../data/avatars'
import { translations } from '../../i18n/translations'
import type { Language } from '../../i18n/translations'
import type { useGameConnection } from '../../realtime/useGameConnection'
import { ValeLanguageContext } from './i18n'
import { VALE_ROOM_PATH, ValePlayContext } from './playContext'
import './game-ui.css'
import './sprites.css'
import './reference.css'
import './play.css'

export default function ValePlay({ user, language, accountPageOpen, game }: {
  user: SessionUser
  language: Language
  accountPageOpen: boolean
  game: ReturnType<typeof useGameConnection>
}) {
  const { socket, connection, retryConnection } = game
  const room = useMatch(`${VALE_ROOM_PATH}/:roomId`)

  const member = useMemo(() => ({
    userId: user.id, displayName: user.displayName ?? user.username, avatarId: getAvatar(user.avatarId).id,
  }), [user])
  const messages = translations[language]

  return (
    <ValeLanguageContext.Provider value={language}>
      <ValePlayContext.Provider value={{ socket, member, connection }}>
        <section className={accountPageOpen ? 'contents' : room ? 'vale-play' : 'game-lobby'}>
          {!accountPageOpen && (
            <GameConnectionStatus connection={connection} language={language} onRetry={retryConnection} />
          )}
          <Suspense fallback={accountPageOpen ? null : <p role="status">{messages.loading}</p>}>
            <Outlet />
          </Suspense>
        </section>
      </ValePlayContext.Provider>
    </ValeLanguageContext.Provider>
  )
}
