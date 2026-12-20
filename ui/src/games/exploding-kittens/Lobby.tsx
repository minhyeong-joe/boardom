import { EXPLODING_KITTENS_FIRST_PLAYER_MODES, EXPLODING_KITTENS_PACES, EXPLODING_KITTENS_PLAYER_COUNTS } from '../../../../shared/exploding-kittens-room.mjs'
import { MultiplayerLobby } from '../../components/MultiplayerLobby'
import { roomLobbyText } from '../../i18n/roomLobbyText'
import { translateRoom } from '../../i18n/roomText'
import { kittensFirstPlayerOptions, kittensRoomError, kittensRoomText } from './i18n'
import { EXPLODING_KITTENS_ROOM_PATH } from './paths'
import { useKittensPlay } from './playContext'
import { ExplodingKittensResources } from './Resources'

export default function ExplodingKittensLobby() {
  const { socket, connection, user, language } = useKittensPlay()
  const text = kittensRoomText[language]
  return <MultiplayerLobby
    socket={socket} connection={connection} language={language} displayName={user.displayName ?? user.username}
    roomPath={EXPLODING_KITTENS_ROOM_PATH} labels={{
      ...roomLobbyText[language], firstPlayerMode: translateRoom(language, 'firstPlayerMode'), firstPlayerModeHelp: text.firstPlayerModeHelp,
    }}
    roomError={code => kittensRoomError(language, code)}
    defaultFirstPlayerMode={EXPLODING_KITTENS_FIRST_PLAYER_MODES[0]} firstPlayerOptions={kittensFirstPlayerOptions(language)}
    playerCounts={EXPLODING_KITTENS_PLAYER_COUNTS} playerCountDropdown supportsSeatOrder showReturnToRoom
    paceOptions={EXPLODING_KITTENS_PACES} paceHelp={text.paceHelp}
    resources={<ExplodingKittensResources language={language} lobby />}
  />
}
