import { useContext, useRef, type RefObject } from 'react'
import { getAvatar } from '../data/avatars'
import { avatarText } from '../i18n/avatarText'
import { LanguageContext } from '../i18n/languageContext'
import { translations } from '../i18n/translations'
import { GameAssetDetails } from './GameAssetDetails'
import { useAvatarPreview } from './useAvatarPreview'

export function MemberAvatar({ avatarId, size = 32, previewName, previewContainer, hoverOnly = false }: {
  avatarId?: string
  size?: number
  previewName?: string
  previewContainer?: RefObject<HTMLElement | null>
  hoverOnly?: boolean
}) {
  const avatar = getAvatar(avatarId)
  const language = useContext(LanguageContext)
  const touchPress = useRef(false)
  const { hover, focus, descriptionId, dismiss, open, content } = useAvatarPreview({ avatar, language, container: previewContainer, decorative: hoverOnly })
  const image = (
    <img src={avatar.image} alt="" width={size} height={size} data-avatar-id={avatar.id}
      className="block shrink-0 rounded-full object-cover" />
  )
  if (previewName !== undefined) {
    return (
      <>
        {hoverOnly ? (
          <span className="inline-flex shrink-0" {...hover}>{image}</span>
        ) : (
          <button type="button" aria-label={translations[language].avatarPreview(previewName)} aria-haspopup="dialog"
            aria-describedby={descriptionId} {...hover} {...focus}
            onPointerDown={(event) => {
              touchPress.current = event.pointerType === 'touch'
              if (touchPress.current) dismiss()
            }}
            onClick={(event) => {
              if (event.detail === 0 || touchPress.current) open()
              touchPress.current = false
            }}
            className="inline-flex shrink-0 cursor-zoom-in rounded-full border-0 bg-transparent p-0 hover:ring-2 hover:ring-focus-blue/60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-blue">
            {image}
          </button>
        )}
        {content}
      </>
    )
  }
  if (!avatar.achievement) return image
  return (
    <GameAssetDetails passive language={language} label={avatarText[language][avatar.achievement].earned}>
      {image}
    </GameAssetDetails>
  )
}
