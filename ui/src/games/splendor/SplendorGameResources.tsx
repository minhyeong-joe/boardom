import { BookOpen } from 'lucide-react'
import { lazy } from 'react'
import { GameResourceBar } from '../../components/GameResourceBar'
import { games } from '../../data/games'
import { translations } from '../../i18n/translations'
import { splendorLobbyText } from './i18n'
import { SPLENDOR_GAME_ID, useSplendorPlay } from './playContext'

const RuleBookContent = lazy(() => import('./SplendorHowToPlay')
  .then(({ SplendorRuleBookContent }) => ({ default: SplendorRuleBookContent })))
const game = games.find(({ id }) => id === SPLENDOR_GAME_ID)

export function SplendorGameResources({ lobby = false }: { lobby?: boolean }) {
  const { language } = useSplendorPlay()
  const messages = translations[language]
  const labels = splendorLobbyText[language]
  if (!game?.rulebook) return null

  return (
    <GameResourceBar
      closeLabel={labels.close}
      loadingLabel={messages.loading}
      lobby={lobby ? {
        backTo: `/catalog/${game.id}`,
        backLabel: messages.backToGame,
        gameTitle: game.title[language],
        lobbyTitle: labels.lobby,
        banner: game.banner,
        imagePosition: 'object-bottom sm:object-[center_70%]',
      } : undefined}
      resources={[{
        id: 'rules', label: messages.howToPlay, icon: BookOpen,
        content: <RuleBookContent language={language} rulebookUrl={game.rulebook.url} />,
      }]}
    />
  )
}
