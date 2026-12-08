import { BookOpen } from 'lucide-react'
import type { ReactNode } from 'react'
import type { Game } from '../data/games'
import { translations, type Language } from '../i18n/translations'
import { GameResourceBar, type GameResource } from './GameResourceBar'

export function BoardGameResources({
  game, language, closeLabel, lobbyTitle, lobby, imagePosition, dialogClassName,
  renderRulebook, extraResources = [],
}: {
  game: Game | undefined
  language: Language
  closeLabel: string
  lobbyTitle: string
  lobby: boolean
  imagePosition?: string
  dialogClassName?: string
  renderRulebook: (url: string) => ReactNode
  extraResources?: GameResource[]
}) {
  if (!game?.rulebook) return null
  const messages = translations[language]

  return (
    <GameResourceBar
      closeLabel={closeLabel}
      loadingLabel={messages.loading}
      dialogClassName={dialogClassName}
      lobby={lobby ? {
        backTo: `/catalog/${game.id}`,
        backLabel: messages.backToGame,
        gameTitle: game.title[language],
        lobbyTitle,
        banner: game.banner,
        imagePosition,
      } : undefined}
      resources={[
        { id: 'rules', label: messages.howToPlay, icon: BookOpen, content: renderRulebook(game.rulebook.url) },
        ...extraResources,
      ]}
    />
  )
}
