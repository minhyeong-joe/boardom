import { GameConnectionStatus } from '../../components/GameConnectionStatus'
import { Suspense, useMemo } from 'react'
import { Outlet } from 'react-router'
import type { SessionUser } from '../../api/authApi'
import { getAvatar } from '../../data/avatars'
import { translations } from '../../i18n/translations'
import type { Language } from '../../i18n/translations'
import { useGameConnection } from '../../realtime/useGameConnection'
import { ValeLanguageContext } from './i18n'
import { VALE_GAME_ID, ValePlayContext } from './playContext'
import './game-ui.css'
import './sprites.css'
import './reference.css'
import './play.css'

export default function ValePlay({ user, language, accountPageOpen }: {
  user: SessionUser
  language: Language
  accountPageOpen: boolean
}) {
  const { socket, connection, retryConnection } = useGameConnection(VALE_GAME_ID)

  const member = useMemo(() => ({
    userId: user.id, displayName: user.displayName ?? user.username, avatarId: getAvatar(user.avatarId).id,
  }), [user])
  const messages = translations[language]

  return (
    <ValeLanguageContext.Provider value={language}>
      <ValePlayContext.Provider value={{ socket, member, connection }}>
        <section className={accountPageOpen ? 'contents' : 'vale-play'}>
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
