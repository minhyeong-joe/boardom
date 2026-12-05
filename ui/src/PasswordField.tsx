import { useState } from 'react'
import type { ComponentProps } from 'react'
import { Eye, EyeOff } from 'lucide-react'

type PasswordFieldProps = Omit<ComponentProps<'input'>, 'type'> & {
  id: string
  showLabel: string
  hideLabel: string
}

export function PasswordField({ showLabel, hideLabel, ...input }: PasswordFieldProps) {
  const [visible, setVisible] = useState(false)
  const Icon = visible ? EyeOff : Eye

  return (
    <div className="password-field">
      <input {...input} type={visible ? 'text' : 'password'} spellCheck={false} autoCapitalize="none" />
      <button
        className="password-visibility"
        type="button"
        aria-label={visible ? hideLabel : showLabel}
        aria-controls={input.id}
        disabled={input.disabled}
        onClick={() => setVisible((previous) => !previous)}
      >
        <Icon size={19} aria-hidden="true" />
      </button>
    </div>
  )
}
