import { ZoomIn } from 'lucide-react'
import { translations, type Language } from '../i18n/translations'

export function AvatarPreviewButton({ language, onClick, className, avatarLabel }: {
  language: Language
  onClick: () => void
  className: string
  avatarLabel?: string
}) {
  const action = translations[language].viewAvatar
  const label = avatarLabel ? `${action} · ${avatarLabel}` : action
  return <button type="button" aria-label={label} aria-haspopup="dialog" onClick={onClick}
    className={`absolute hidden size-7 cursor-zoom-in place-items-center rounded-full border border-line bg-paper text-ink shadow-sm [@media(any-pointer:coarse)]:grid ${className}`}>
    <ZoomIn size={15} aria-hidden="true" />
  </button>
}
