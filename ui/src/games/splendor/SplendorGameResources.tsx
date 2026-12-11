import { lazy } from 'react'
import { BoardGameResources } from '../../components/BoardGameResources'
import type { RoomActions } from '../../components/RoomActionsMenu'
import { games } from '../../data/games'
import { splendorLobbyText } from './i18n'
import { SPLENDOR_GAME_ID, useSplendorPlay } from './playContext'

const RuleBookContent = lazy(() => import('./SplendorHowToPlay')
  .then(({ SplendorRuleBookContent }) => ({ default: SplendorRuleBookContent })))
const game = games.find(({ id }) => id === SPLENDOR_GAME_ID)

export function SplendorGameResources({ lobby = false, roomActions }: { lobby?: boolean; roomActions?: RoomActions }) {
  const { language } = useSplendorPlay()
  const labels = splendorLobbyText[language]
  return (
    <BoardGameResources
      game={game}
      language={language}
      closeLabel={labels.close}
      lobbyTitle={labels.lobby}
      lobby={lobby}
      roomActions={roomActions}
      imagePosition="object-bottom sm:object-[center_70%]"
      renderRulebook={(url) => <RuleBookContent language={language} rulebookUrl={url} />}
    />
  )
}
