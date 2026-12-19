import { lazy } from 'react'
import { GameResourceDialog } from '../../components/GameResourceDialog'
import { translateRoom } from '../../i18n/roomText'
import { translations, type Language } from '../../i18n/translations'

const CoupHowToPlay = lazy(() => import('./CoupHowToPlay'))

export function CoupHowToPlayDialog({ language, onClose }: { language: Language; onClose: () => void }) {
  const messages = translations[language]

  return (
    <GameResourceDialog title={messages.howToPlay} closeLabel={translateRoom(language, 'close')}
      loadingLabel={messages.loading} onClose={onClose}>
      <CoupHowToPlay language={language} />
    </GameResourceDialog>
  )
}
