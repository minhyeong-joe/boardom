// Lowercasing İ produces an i followed by a combining dot.
const usernamePattern = /^(?:i\u0307|[\p{L}\p{Nd}]){4,16}$/u
const displayNameCharacters = /^[\p{L}\p{Nd} _'-]+$/u
const displayNameStart = /^[\p{L}\p{Nd}]/u
const emailPattern = /^[a-z0-9!#$%&'*+/=?^_`{|}~-]+(?:\.[a-z0-9!#$%&'*+/=?^_`{|}~-]+)*@(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/i

export function isValidUsername(value: string) {
  return usernamePattern.test(value)
}

export function getDisplayNameChecks(value: string) {
  const length = [...value].length
  return {
    validLength: length >= 2 && length <= 24,
    allowedCharacters: displayNameCharacters.test(value),
    startsWithLetterOrNumber: displayNameStart.test(value),
    noTrailingSpace: !value.endsWith(' '),
    noConsecutiveSpaces: !value.includes('  '),
  }
}

export function isValidPassword(value: string) {
  const length = [...value].length
  return length >= 8 && length <= 24
}

export function isValidEmail(value: string) {
  const email = value.trim()
  return email.length <= 254 && email.indexOf('@') <= 64 && emailPattern.test(email)
}
