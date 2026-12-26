import 'dotenv/config'
import { createInterface } from 'node:readline/promises'
import { Writable } from 'node:stream'
import { credentials } from '../src/utils/auth.js'
import { openDb, dbError } from '../src/db/connection.js'
import { check, userName } from '../src/domain/accounts.js'

export async function manage(reset) {
  const env = process.env
  let client,
    rl,
    mute = false
  try {
    const conn = await openDb(env.MONGODB_URI, env.DB_NAME)
    client = conn.client
    const db = conn.db,
      users = db.collection('users')
    if (!reset && (await users.findOne({ role: 'admin', active: true }))) {
      console.log('An admin already exists. Use npm run reset-password for account recovery.')
      return
    }
    const out = new Writable({
      write(chunk, _enc, done) {
        if (!mute) process.stdout.write(chunk)
        done()
      },
    })
    rl = createInterface({ input: process.stdin, output: out, terminal: !!process.stdin.isTTY })
    const name = userName(env.SETUP_USERNAME || (await rl.question('Username (3–40 Latin characters) > ')))
    const secret = async (prompt) => {
      process.stdout.write(prompt)
      mute = true
      const value = await rl.question('')
      mute = false
      console.log()
      return value
    }
    const pass = env.SETUP_PASSWORD || (await secret('New password (12+ characters, hidden) > '))
    if (!env.SETUP_PASSWORD) check(pass === (await secret('Confirm password > ')), 'Passwords do not match.')
    const c = await credentials(pass)
    if (reset) {
      const res = await users.updateOne({ _id: name }, { $set: c })
      check(res.matchedCount, 'User not found.')
      await db.collection('sessions').deleteMany({ name })
      console.log('Password changed. Existing logins are invalid.')
    } else {
      await users.insertOne({ _id: name, role: 'admin', active: true, ...c })
      console.log('Administrator created. You can now sign in.')
    }
  } catch (e) {
    console.error(
      e.expose ? e.message : dbError(e)
    )
    process.exitCode = 1
  } finally {
    rl?.close()
    if (client) await client.close()
  }
}
