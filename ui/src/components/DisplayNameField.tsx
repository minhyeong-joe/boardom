import type { authErrorMessage } from '../api/authApi'
import { translations } from '../i18n/translations'
import type { Language } from '../i18n/translations'
import { getDisplayNameChecks } from '../validation/authValidation'

type DisplayNameFieldProps = {
  id: string
  language: Language
  value: string
  onChange: (value: string) => void
  disabled: boolean
  error: ReturnType<typeof authErrorMessage> | 'displayNameRequired' | null
}

export function DisplayNameField({ id, language, value, onChange, disabled, error }: DisplayNameFieldProps) {
  const messages = translations[language]
  const checks = getDisplayNameChecks(value)
  const requirements = [
    [messages.displayNameLength, checks.validLength],
    [messages.displayNameCharacters, checks.allowedCharacters],
    [messages.displayNameStart, checks.startsWithLetterOrNumber],
    [messages.displayNameTrailingSpace, checks.noTrailingSpace],
    [messages.displayNameConsecutiveSpaces, checks.noConsecutiveSpaces],
  ] as const

  return (
    <>
      <label htmlFor={id}>{messages.displayName}</label>
      <input id={id} name="displayName" autoComplete="nickname" value={value} required disabled={disabled}
        aria-invalid={error === 'invalidDisplayName' || error === 'displayNameRequired' || error === 'displayNameTaken'}
        aria-describedby={`${id}-hint ${id}-requirements${error ? ` ${id}-error` : ''}`}
        onChange={(event) => onChange(event.currentTarget.value)} />
      <p id={`${id}-hint`} className="field-hint">{messages.displayNameHint}</p>
      <ul id={`${id}-requirements`} className="name-requirements field-hint" role="list">
        {requirements.map(([label, passed]) => (
          <li key={label}>
            <span aria-hidden="true" className="requirement-marker"
              data-status={value ? (passed ? 'passed' : 'failed') : undefined}>
              {value ? (passed ? '✓' : '✕') : '•'}
            </span>
            <span>{label}{value && (
              <span className="sr-only">{' '}{passed ? messages.requirementMet : messages.requirementUnmet}</span>
            )}</span>
          </li>
        ))}
      </ul>
      {error && <p id={`${id}-error`} className="form-error" role="alert">{messages[error]}</p>}
    </>
  )
}
