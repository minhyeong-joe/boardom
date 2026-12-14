import { Check } from 'lucide-react'
import { avatars } from '../data/avatars'
import { translations } from '../i18n/translations'
import type { Language } from '../i18n/translations'

type AvatarPickerProps = {
  language: Language
  label?: string
  value: string
  disabled: boolean
  onChange: (value: string) => void
}

export function AvatarPicker({ language, label, value, disabled, onChange }: AvatarPickerProps) {
  const messages = translations[language]

  return (
    <fieldset className="profile-avatar-fieldset" disabled={disabled}>
      <legend className={label ? undefined : 'sr-only'}>{label ?? messages.avatar}</legend>
      <div className="profile-avatar-grid">
        {avatars.map((avatar, index) => (
          <label className="profile-avatar-option" key={avatar.id}>
            <input className="sr-only" type="radio" name="avatar" value={avatar.id}
              checked={avatar.id === value} onChange={() => onChange(avatar.id)} />
            <span className="sr-only">{messages.avatar} {index + 1}</span>
            <img className="profile-avatar" src={avatar.image} alt="" width="64" height="64" loading="lazy" />
            {avatar.id === value && <Check className="profile-avatar-check" size={16} aria-hidden="true" />}
          </label>
        ))}
      </div>
    </fieldset>
  )
}
