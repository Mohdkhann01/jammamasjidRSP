import { promisify } from 'node:util'
import { scrypt, timingSafeEqual, createHash, randomBytes, createHmac } from 'node:crypto'
import { validPassword } from '../domain/accounts.js'
export const random = (n = 32) => randomBytes(n).toString('hex')
export const digest = (text) => createHash('sha256').update(text).digest('hex')
export const hmac = (key, text) => createHmac('sha256', key).update(text).digest('hex')
export const equal = (a, b) =>
  typeof b === 'string' && /^[a-f0-9]{64}$/.test(b) && timingSafeEqual(Buffer.from(a), Buffer.from(b))
const stretch = promisify(scrypt)
async function derive(pass, salt) {
  return (await stretch(pass, salt, 32, { N: 2 ** 17, r: 8, p: 1, maxmem: 192 * 1024 * 1024 })).toString(
    'hex'
  )
}
export async function credentials(pass) {
  const salt = random(16)
  return { salt, hash: await derive(validPassword(pass), salt), version: random(16) }
}
export async function verify(user, pass) {
  if (typeof pass !== 'string' || pass.length > 128) return false
  return equal(await derive(pass, user?.salt || random(16)), user?.hash)
}
export const safeUser = ({ _id, role, active }) => ({ name: _id, role, active })
