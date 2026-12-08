import { translations, type Language } from '../i18n/translations'
import type { GameConnection } from '../realtime/useGameConnection'

const statusText = {
  en: {
    connected: 'Connected to the game server.',
    connecting: 'Connecting to the game server…',
    reconnecting: 'Connection lost. Reconnecting…',
    slow: 'Still trying to connect. The game server can take a minute or longer to wake after being idle.',
    unavailable: 'Could not connect to the game server.',
    sessionUnavailable: 'Your sign-in session is no longer available. Please sign in again.',
  },
  ko: {
    connected: '게임 서버에 연결되었습니다.',
    connecting: '게임 서버에 연결 중…',
    reconnecting: '연결이 끊겼습니다. 다시 연결 중…',
    slow: '서버에 계속 연결을 시도 중입니다. 유휴 상태였던 서버가 시작되기까지 1분 이상 걸릴 수 있습니다.',
    unavailable: '게임 서버에 연결하지 못했습니다.',
    sessionUnavailable: '로그인 세션이 만료되었거나 사용할 수 없습니다. 다시 로그인해 주세요.',
  },
}

export function GameConnectionStatus({ connection, language, onRetry }: {
  connection: GameConnection
  language: Language
  onRetry: () => void
}) {
  return (
    <div className={connection === 'connected' ? 'sr-only' : 'mb-3 flex flex-wrap items-center gap-3 rounded-lg border border-line bg-paper p-3 text-ink'}>
      <p role="status" className="m-0">
        {statusText[language][connection]}
      </p>
      {connection === 'unavailable' && (
        <button type="button" className="secondary-button" onClick={onRetry}>
          {translations[language].retry}
        </button>
      )}
      {connection === 'sessionUnavailable' && (
        <a className="secondary-button" href="/">
          {translations[language].signIn}
        </a>
      )}
    </div>
  )
}
