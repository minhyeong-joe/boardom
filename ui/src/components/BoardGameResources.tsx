import { BookOpen } from 'lucide-react'
import type { ReactNode } from 'react'
import type { Game } from '../data/games'
import { translations, type Language } from '../i18n/translations'
import { GameResourceBar } from './GameResourceBar'
import type { RoomActions } from './RoomActionsMenu'

export function BoardGameResources({
  game, language, closeLabel, lobbyTitle, lobby, roomActions, imagePosition, bannerClassName, dialogClassName,
  renderRulebook,
}: {
  game: Game | undefined
  language: Language
  closeLabel: string
  lobbyTitle: string
  lobby: boolean
  roomActions?: RoomActions
  imagePosition?: string
  bannerClassName?: string
  dialogClassName?: string
  renderRulebook: (url: string) => ReactNode
}) {
  if (!game?.rulebook) return null
  const messages = translations[language]

  return (
    <GameResourceBar
      closeLabel={closeLabel}
      roomActions={roomActions}
      loadingLabel={messages.loading}
      dialogClassName={dialogClassName}
      lobby={lobby ? {
        backTo: '/catalog',
        backLabel: messages.backToCatalog,
        gameTitle: game.title[language],
        lobbyTitle,
        banner: game.banner,
        imagePosition,
        bannerClassName,
      } : undefined}
      resource={{ label: messages.howToPlay, icon: BookOpen, content: renderRulebook(game.rulebook.url) }}
    />
  )
}
