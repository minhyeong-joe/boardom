import { Suspense, useEffect, useMemo, useState } from 'react'
import { Outlet } from 'react-router'
import type { SessionUser } from '../../api/authApi'
import { getAvatar } from '../../data/avatars'
import { translations } from '../../i18n/translations'
import type { Language } from '../../i18n/translations'
import { createGameSocket } from '../../realtime/gameSocket'
import { ValeLanguageContext, getText } from './i18n'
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
  const [socket] = useState(() => createGameSocket(VALE_GAME_ID))
  const [connection, setConnection] = useState<'connecting' | 'connected' | 'unavailable'>('connecting')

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

  const member = useMemo(() => ({
    userId: user.id, displayName: user.displayName ?? user.username, avatarId: getAvatar(user.avatarId).id,
  }), [user])
  const messages = translations[language]

  return (
    <ValeLanguageContext.Provider value={language}>
      <ValePlayContext.Provider value={{ socket, member, connection }}>
        <section className={accountPageOpen ? 'contents' : 'vale-play'}>
          {connection === 'unavailable' && !accountPageOpen && (
            <div className="mb-3 flex flex-wrap items-center gap-3 rounded-lg bg-paper p-3 text-ink">
              <p role="alert" className="m-0">{getText(language, 'gameConnectionUnavailable')}</p>
              <button className="secondary-button" type="button" onClick={() => {
                setConnection('connecting')
                socket.connect()
              }}>{messages.retry}</button>
            </div>
          )}
          <Suspense fallback={accountPageOpen ? null : <p role="status">{messages.loading}</p>}>
            <Outlet />
          </Suspense>
        </section>
      </ValePlayContext.Provider>
    </ValeLanguageContext.Provider>
  )
}
