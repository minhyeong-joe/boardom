const usernamePattern = /^[\p{L}\p{Nd}_-]{4,16}$/u
const emailPattern = /^[a-z0-9!#$%&'*+/=?^_`{|}~-]+(?:\.[a-z0-9!#$%&'*+/=?^_`{|}~-]+)*@(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/i

export function isValidUsername(value) {
  return usernamePattern.test(value.trim())
}

export function isValidPassword(value) {
  const length = [...value].length
  return length >= 8 && length <= 24
}

export function isValidEmail(value) {
  const email = value.trim()
  return email.length <= 254 && email.indexOf('@') <= 64 && emailPattern.test(email)
}
