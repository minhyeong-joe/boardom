import { randomBytes, scrypt, timingSafeEqual } from 'node:crypto'
import { promisify } from 'node:util'

const deriveKey = promisify(scrypt)
const options = { N: 2 ** 15, r: 8, p: 3, maxmem: 64 * 1024 * 1024 }
const encodedHash = /^[0-9a-f]{32}:[0-9a-f]{128}$/
const dummyHash = `${'0'.repeat(32)}:${'0'.repeat(128)}`

export async function hashPassword(password) {
  const salt = randomBytes(16).toString('hex')
  const hash = await deriveKey(password, salt, 64, options)
  return `${salt}:${hash.toString('hex')}`
}

export async function verifyPassword(password, storedHash) {
  const hasHash = typeof storedHash === 'string' && encodedHash.test(storedHash)
  const [salt, expected] = (hasHash ? storedHash : dummyHash).split(':')
  const actual = await deriveKey(password, salt, 64, options)
  return timingSafeEqual(actual, Buffer.from(expected, 'hex')) && hasHash
}
