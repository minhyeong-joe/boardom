import { GameBanner } from './GameBanner'
import { translations, type Language } from '../i18n/translations'

export function HowToPlayBanner({ language, title, banner, imagePosition }: {
  language: Language
  title: string
  banner?: string
  imagePosition?: string
}) {
  return (
    <GameBanner
      variant="rules"
      title={title}
      heading={translations[language].howToPlay}
      banner={banner}
      imagePosition={imagePosition}
    />
  )
}
