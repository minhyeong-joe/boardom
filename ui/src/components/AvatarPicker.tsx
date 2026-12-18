import { Check, LockKeyhole } from 'lucide-react'
import { achievementAvatar } from '../../../shared/avatars.mjs'
import { avatars } from '../data/avatars'
import { avatarText } from '../i18n/avatarText'
import { translations } from '../i18n/translations'
import type { Language } from '../i18n/translations'
import { GameAssetDetails } from './GameAssetDetails'

type AvatarPickerProps = {
  language: Language
  label?: string
  value: string
  disabled: boolean
  unlocked?: readonly string[]
  newAvatars?: readonly string[]
  onAvatarSeen?: (id: string) => void
  onChange: (value: string) => void
}

export function AvatarPicker({ language, label, value, disabled, unlocked, newAvatars, onAvatarSeen, onChange }: AvatarPickerProps) {
  const messages = translations[language]
  const isChikoritaOwner = unlocked?.includes(achievementAvatar.chikorita) ?? false
  const hiddenAvatar = isChikoritaOwner ? achievementAvatar.defeatedChikorita : achievementAvatar.chikorita

  return (
    <fieldset className="profile-avatar-fieldset" disabled={disabled}>
      <legend className={label ? undefined : 'sr-only'}>{label ?? messages.avatar}</legend>
      <div className="profile-avatar-grid">
        {avatars.map((avatar, index) => {
          if (avatar.id === hiddenAvatar) return null
          const text = avatar.achievement && avatarText[language][avatar.achievement]
          const image = <img className="profile-avatar" src={avatar.image} alt="" width="64" height="64" loading="lazy" />
          if (text && !unlocked?.includes(avatar.id)) {
            return (
              <GameAssetDetails key={avatar.id} language={language} label={messages.lockedAvatar}
                details={<p className="mt-1">{text.requirement}</p>} wrapperClassName="profile-avatar-option">
                <span className="relative overflow-hidden rounded-full">
                  {image}
                  <span className="absolute inset-0 grid place-items-center bg-black/55 text-white" aria-hidden="true">
                    <LockKeyhole size={20} />
                  </span>
                </span>
              </GameAssetDetails>
            )
          }
          const unseen = newAvatars?.includes(avatar.id)
          const markSeen = unseen ? () => onAvatarSeen?.(avatar.id) : undefined
          return (
            <label className="profile-avatar-option" key={avatar.id} title={text?.requirement}
              onPointerEnter={(event) => { if (event.pointerType !== 'touch') markSeen?.() }}
              onFocus={(event) => { if (event.target.matches(':focus-visible')) markSeen?.() }}
              onClick={markSeen}>
              <input className="sr-only" type="radio" name="avatar" value={avatar.id}
                checked={avatar.id === value} onChange={() => onChange(avatar.id)} />
              <span className="sr-only">
                {text?.earned ?? `${messages.avatar} ${index + 1}`}{unseen && ` · ${messages.newAvatars(1)}`}
              </span>
              {image}
              {unseen && <span aria-hidden="true" className="pointer-events-none absolute top-0 right-0 size-3 rounded-full bg-danger-fill ring-2 ring-paper" />}
              {avatar.id === value && <Check className="profile-avatar-check" size={16} aria-hidden="true" />}
            </label>
          )
        })}
      </div>
    </fieldset>
  )
}
