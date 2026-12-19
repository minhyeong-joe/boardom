import { lazy } from 'react'
import { COUP_FIRST_PLAYER_MODES, COUP_GAME_ID, COUP_PACES, COUP_PLAYER_COUNTS } from '../../../../shared/coup-room.mjs'
import { BoardGameResources } from '../../components/BoardGameResources'
import { MultiplayerLobby } from '../../components/MultiplayerLobby'
import type { RoomActions } from '../../components/RoomActionsMenu'
import { games } from '../../data/games'
import { roomLobbyText } from '../../i18n/roomLobbyText'
import { coupBannerLayout } from './assets'
import { coupFirstPlayerOptions, coupRoomError, coupRoomText } from './i18n'
import { COUP_ROOM_PATH } from './paths'
import { useCoupPlay } from './playContext'

const CoupHowToPlay = lazy(() => import('./CoupHowToPlay'))
const game = games.find(({ id }) => id === COUP_GAME_ID)

export function CoupResources({ lobby = false, roomActions }: { lobby?: boolean; roomActions?: RoomActions }) {
  const { language } = useCoupPlay()
  const labels = roomLobbyText[language]
  return <BoardGameResources game={game} language={language} closeLabel={labels.close} lobbyTitle={labels.lobby}
    lobby={lobby} roomActions={roomActions} imagePosition={coupBannerLayout.imagePosition} bannerClassName={coupBannerLayout.className}
    renderRulebook={() => <CoupHowToPlay language={language} />} />
}

export default function CoupLobby() {
  const { socket, connection, user, language } = useCoupPlay()
  const text = coupRoomText[language]

  return (
    <MultiplayerLobby
      socket={socket} connection={connection} language={language} displayName={user.displayName ?? user.username}
      roomPath={COUP_ROOM_PATH} labels={{ ...roomLobbyText[language], firstPlayerMode: text.firstPlayerMode, firstPlayerModeHelp: text.firstPlayerModeHelp }}
      roomError={(code) => coupRoomError(language, code)} defaultFirstPlayerMode={COUP_FIRST_PLAYER_MODES[0]}
      firstPlayerOptions={coupFirstPlayerOptions(language)} playerCounts={COUP_PLAYER_COUNTS} supportsSeatOrder
      paceOptions={COUP_PACES} paceHelp={text.paceHelp} showReturnToRoom resources={<CoupResources lobby />}
    />
  )
}
