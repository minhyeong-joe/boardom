import { Check, LockKeyhole } from 'lucide-react'
import type { RefObject } from 'react'
import { achievementAvatar } from '../../../shared/avatars.mjs'
import { avatars } from '../data/avatars'
import { avatarText } from '../i18n/avatarText'
import { translations } from '../i18n/translations'
import type { Language } from '../i18n/translations'
import { AvatarPreviewButton } from './AvatarPreviewButton'
import { useAvatarPreview } from './useAvatarPreview'

type AvatarPickerProps = {
  language: Language
  label?: string
  value: string
  disabled: boolean
  unlocked?: readonly string[]
  newAvatars?: readonly string[]
  onAvatarSeen?: (id: string) => void
  previewContainer?: RefObject<HTMLElement | null>
  onChange: (value: string) => void
}

export function AvatarPicker({ language, label, value, disabled, unlocked, newAvatars, onAvatarSeen, previewContainer, onChange }: AvatarPickerProps) {
  const messages = translations[language]
  const isChikoritaOwner = unlocked?.includes(achievementAvatar.chikorita) ?? false
  const hiddenAvatar = isChikoritaOwner ? achievementAvatar.defeatedChikorita : achievementAvatar.chikorita

  return (
    <fieldset className="profile-avatar-fieldset" disabled={disabled}>
      <legend className={label ? undefined : 'sr-only'}>{label ?? messages.avatar}</legend>
      <div className="profile-avatar-grid">
        {avatars.map((avatar, index) => avatar.id !== hiddenAvatar && (
          <AvatarOption key={avatar.id} avatar={avatar} index={index} language={language} selected={avatar.id === value}
            locked={!!avatar.achievement && !unlocked?.includes(avatar.id)} unseen={newAvatars?.includes(avatar.id) ?? false}
            onAvatarSeen={onAvatarSeen} previewContainer={previewContainer} onChange={onChange} />
        ))}
      </div>
    </fieldset>
  )
}

function AvatarOption({ avatar, index, language, selected, locked, unseen, onAvatarSeen, previewContainer, onChange }: {
  avatar: (typeof avatars)[number]
  index: number
  language: Language
  selected: boolean
  locked: boolean
  unseen: boolean
} & Pick<AvatarPickerProps, 'onAvatarSeen' | 'previewContainer' | 'onChange'>) {
  const messages = translations[language]
  const preview = useAvatarPreview({ avatar, language, container: previewContainer })
  const text = avatar.achievement && avatarText[language][avatar.achievement]
  const avatarLabel = text?.earned ?? `${messages.avatar} ${index + 1}`
  const markSeen = unseen ? () => onAvatarSeen?.(avatar.id) : undefined
  const image = <img className="profile-avatar" src={avatar.image} alt="" width="64" height="64" loading="lazy" />

  return (
    <>
      {locked ? (
        <span className="profile-avatar-option" role="img" tabIndex={0} aria-label={messages.lockedAvatar}
          aria-describedby={preview.descriptionId} aria-disabled="true" {...preview.hover} {...preview.focus}>
          <span className="relative overflow-hidden rounded-full">
            {image}
            <span className="absolute inset-0 grid place-items-center bg-black/55 text-white" aria-hidden="true">
              <LockKeyhole size={20} />
            </span>
          </span>
        </span>
      ) : (
        <div className="relative">
          <label className="profile-avatar-option" {...preview.hover} {...preview.focus}
            onPointerEnter={(event) => {
              preview.hover.onPointerEnter(event)
              if (event.pointerType !== 'touch') markSeen?.()
            }}
            onFocus={(event) => {
              preview.focus.onFocus(event)
              if (event.target.matches(':focus-visible')) markSeen?.()
            }}
            onClick={markSeen}>
            <input className="sr-only" type="radio" name="avatar" value={avatar.id}
              aria-describedby={preview.descriptionId} checked={selected} onChange={() => onChange(avatar.id)} />
            <span className="sr-only">
              {avatarLabel}{unseen && ` · ${messages.newAvatars(1)}`}
            </span>
            {image}
            {unseen && <span aria-hidden="true" className="pointer-events-none absolute top-0 right-0 size-3 rounded-full bg-danger-fill ring-2 ring-paper" />}
            {selected && <Check className="profile-avatar-check" size={16} aria-hidden="true" />}
          </label>
          <AvatarPreviewButton language={language} avatarLabel={avatarLabel} onClick={() => { markSeen?.(); preview.open() }} className="-bottom-1 -start-1" />
        </div>
      )}
      {preview.content}
    </>
  )
}
