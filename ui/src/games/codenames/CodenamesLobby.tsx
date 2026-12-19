import { BookOpen } from 'lucide-react'
import { lazy } from 'react'
import { CODENAMES_FIRST_TURNS, CODENAMES_GAME_ID, CODENAMES_PACES, CODENAMES_PLAYER_COUNTS } from '../../../../shared/codenames-room.mjs'
import { GameResourceBar } from '../../components/GameResourceBar'
import type { RoomActions } from '../../components/RoomActionsMenu'
import { MultiplayerLobby } from '../../components/MultiplayerLobby'
import { games } from '../../data/games'
import { roomLobbyText } from '../../i18n/roomLobbyText'
import { translations } from '../../i18n/translations'
import { codenamesLobbyText, codenamesPaceHelp, codenamesRoomError, codenamesWordListOptions } from './i18n'
import { CODENAMES_ROOM_PATH, useCodenamesPlay } from './playContext'

const game = games.find(({ id }) => id === CODENAMES_GAME_ID)
const RuleBook = lazy(() => import('./CodenamesHowToPlay')
  .then(({ CodenamesRuleBookContent }) => ({ default: CodenamesRuleBookContent })))

export function CodenamesResources({ lobby = false, roomActions }: { lobby?: boolean; roomActions?: RoomActions }) {
  const { language } = useCodenamesPlay()
  const messages = translations[language]
  return (
    <GameResourceBar
      closeLabel={roomLobbyText[language].close}
      loadingLabel={messages.loading}
      roomActions={roomActions}
      lobby={lobby && game ? {
        backTo: '/catalog',
        backLabel: messages.backToCatalog,
        lobbyTitle: roomLobbyText[language].lobby,
        gameTitle: game.title[language],
        banner: game.banner,
      } : undefined}
      resource={{ label: messages.howToPlay, icon: BookOpen, content: <RuleBook language={language} /> }}
    />
  )
}

export default function CodenamesLobby() {
  const { socket, user, language, connection } = useCodenamesPlay()
  const labels = codenamesLobbyText[language]
  return (
    <MultiplayerLobby
      socket={socket}
      connection={connection}
      language={language}
      displayName={user.displayName ?? user.username}
      roomPath={CODENAMES_ROOM_PATH}
      labels={{ ...roomLobbyText[language], ...labels }}
      roomError={(code) => codenamesRoomError(language, code)}
      defaultFirstPlayerMode="randomized"
      firstPlayerOptions={CODENAMES_FIRST_TURNS.map((value) => ({ value, ...labels.firstTurns[value] }))}
      playerCounts={CODENAMES_PLAYER_COUNTS}
      playerCountDropdown
      spectatorRolesLabel={labels.spectatorRoles}
      paceOptions={CODENAMES_PACES}
      paceHelp={codenamesPaceHelp[language]}
      wordList={{ label: labels.wordList, options: codenamesWordListOptions }}
      resources={<CodenamesResources lobby />}
    />
  )
}
