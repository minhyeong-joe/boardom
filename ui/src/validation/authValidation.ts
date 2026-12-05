const usernamePattern = /^[\p{L}\p{Nd}_-]{4,16}$/u
const emailPattern = /^[a-z0-9!#$%&'*+/=?^_`{|}~-]+(?:\.[a-z0-9!#$%&'*+/=?^_`{|}~-]+)*@(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/i

export function isValidUsername(value: string) {
  return usernamePattern.test(value.trim())
}

export function isValidPassword(value: string) {
  const length = [...value].length
  return length >= 8 && length <= 24
}

export function isValidEmail(value: string) {
  const email = value.trim()
  return email.length <= 254 && email.indexOf('@') <= 64 && emailPattern.test(email)
}
