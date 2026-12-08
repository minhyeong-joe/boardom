import { RoomSettingsDialog, type RoomSettingsDialogProps } from '../../components/RoomSettingsDialog'
import { translations } from '../../i18n/translations'
import { splendorLobbyText } from './i18n'
import { useSplendorPlay } from './playContext'

type Props = Omit<RoomSettingsDialogProps, 't' | 'firstPlayerOptions' | 'minimumPlayersLabel'>

export function SplendorRoomSettingsDialog(props: Props) {
  const { language } = useSplendorPlay()
  const labels = splendorLobbyText[language]

  return (
    <RoomSettingsDialog
      {...props}
      t={(key) => key === 'cancel' ? translations[language].cancel : labels[key]}
      minimumPlayersLabel={labels.minimumRoomPlayers}
      firstPlayerOptions={(['rotating', 'randomized', 'loser-first'] as const).map((value) => ({
        value, label: labels.firstPlayerModes[value], description: labels.firstPlayerDescriptions[value],
      }))}
    />
  )
}
