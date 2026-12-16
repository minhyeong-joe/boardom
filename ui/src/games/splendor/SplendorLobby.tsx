import { SPLENDOR_MAX_SCORES, SPLENDOR_PACES } from '../../../../shared/splendor-room.mjs'
import { MultiplayerLobby } from '../../components/MultiplayerLobby'
import { splendorLobbyText, splendorPaceHelp, splendorRoomError } from './i18n'
import { SplendorGameResources } from './SplendorGameResources'
import { SPLENDOR_ROOM_PATH, useSplendorPlay } from './playContext'

export default function SplendorLobby() {
  const { socket, user, language, connection } = useSplendorPlay()
  const labels = splendorLobbyText[language]
  return (
    <MultiplayerLobby
      socket={socket}
      language={language}
      connection={connection}
      displayName={user.displayName ?? user.username}
      roomPath={SPLENDOR_ROOM_PATH}
      labels={labels}
      roomError={(code) => splendorRoomError(language, code)}
      defaultFirstPlayerMode="rotating"
      supportsSeatOrder
      paceOptions={SPLENDOR_PACES}
      paceHelp={splendorPaceHelp[language]}
      maxScoreOptions={{ label: labels.maxScore, values: SPLENDOR_MAX_SCORES }}
      firstPlayerOptions={(['rotating', 'randomized', 'loser-first'] as const).map((value) => ({
        value, label: labels.firstPlayerModes[value], description: labels.firstPlayerDescriptions[value],
      }))}
      resources={<SplendorGameResources lobby />}
    />
  )
}
