// Lowercasing İ produces an i followed by a combining dot.
const usernamePattern = /^(?:i\u0307|[\p{L}\p{Nd}]){4,16}$/u
const displayNamePattern = /^[\p{L}\p{Nd}][\p{L}\p{Nd} _'-]*$/u
const emailPattern = /^[a-z0-9!#$%&'*+/=?^_`{|}~-]+(?:\.[a-z0-9!#$%&'*+/=?^_`{|}~-]+)*@(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/i

export function isValidUsername(value) {
  return usernamePattern.test(value)
}

export function isValidDisplayName(value) {
  const length = [...value].length
  return length >= 2 && length <= 24 && displayNamePattern.test(value)
    && !value.endsWith(' ') && !value.includes('  ')
}

export function isValidPassword(value) {
  const length = [...value].length
  return length >= 8 && length <= 24
}

export function isValidEmail(value) {
  const email = value.trim()
  return email.length <= 254 && email.indexOf('@') <= 64 && emailPattern.test(email)
}
