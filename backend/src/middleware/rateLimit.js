import { check } from '../domain/accounts.js'
import { digest } from '../utils/auth.js'
// Fixed windows are shared by all app instances. Only a digest of each key is kept.
export async function limit(db, scope, value, max, ms = 600000) {
  const epoch = Math.floor(Date.now() / ms)
  const _id = digest(scope + '|' + value + '|' + epoch)
  const row = await db
    .collection('limits')
    .findOneAndUpdate(
      { _id },
      { $inc: { hits: 1 }, $setOnInsert: { expireAt: new Date((epoch + 1) * ms) } },
      { upsert: true, returnDocument: 'after' }
    )
  check(row.hits <= max, 'Too many requests. Please try again later.', 429)
}
