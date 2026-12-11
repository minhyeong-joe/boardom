import { SPLENDOR_MAX_SCORES } from '../../../../shared/splendor-room.mjs'
import { RoomSettingsDialog, type RoomSettingsDialogProps } from '../../components/RoomSettingsDialog'
import { translations } from '../../i18n/translations'
import { splendorLobbyText } from './i18n'
import { useSplendorPlay } from './playContext'

type Props = Omit<RoomSettingsDialogProps, 't' | 'firstPlayerOptions' | 'minimumPlayersLabel' | 'maxScoreOptions'>

export function SplendorRoomSettingsDialog(props: Props) {
  const { language } = useSplendorPlay()
  const labels = splendorLobbyText[language]

  return (
    <RoomSettingsDialog
      {...props}
      t={(key) => key === 'cancel' ? translations[language].cancel : labels[key]}
      minimumPlayersLabel={labels.minimumRoomPlayers}
      maxScoreOptions={{ label: labels.maxScore, values: SPLENDOR_MAX_SCORES }}
      firstPlayerOptions={(['rotating', 'randomized', 'loser-first'] as const).map((value) => ({
        value, label: labels.firstPlayerModes[value], description: labels.firstPlayerDescriptions[value],
      }))}
    />
  )
}
