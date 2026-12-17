import { useContext } from 'react'
import { getAvatar } from '../data/avatars'
import { avatarText } from '../i18n/avatarText'
import { LanguageContext } from '../i18n/languageContext'
import { GameAssetDetails } from './GameAssetDetails'

export function MemberAvatar({ avatarId, size = 32 }: { avatarId?: string; size?: number }) {
  const avatar = getAvatar(avatarId)
  const language = useContext(LanguageContext)
  const image = (
    <img
      src={avatar.image}
      alt=""
      width={size}
      height={size}
      data-avatar-id={avatar.id}
      className="shrink-0 rounded-full object-cover"
    />
  )
  if (!avatar.achievement) return image
  return (
    <GameAssetDetails passive language={language} label={avatarText[language][avatar.achievement].earned}>
      {image}
    </GameAssetDetails>
  )
}
