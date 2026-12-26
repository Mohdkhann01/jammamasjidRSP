import { check, userName } from '../domain/accounts.js'
import { credentials, digest, random, safeUser, verify } from '../utils/auth.js'
import { requireAdmin } from '../middleware/security.js'
import { limit } from '../middleware/rateLimit.js'
const oneHour = 3600000

export function authRoutes(app, db, { cookie, options }) {
  const users = db.collection('users'),
    sessions = db.collection('sessions')
  let busy = 0
  async function checkPassword(u, p) {
    check(busy < 2, 'Please wait and try again.', 429)
    busy++
    try {
      return await verify(u, p)
    } finally {
      busy--
    }
  }
  app.post('/api/login', async (req, res) => {
    await limit(db, 'login', req.ip, 15)
    const name = userName(req.body.name)
    await limit(db, 'login-user', name, 12)
    const u = await users.findOne({ _id: name })
    check((await checkPassword(u, req.body.password)) && u?.active, 'Username or password is incorrect.', 401)
    if (req.sessionId) await sessions.deleteOne({ _id: req.sessionId })
    const token = random()
    await sessions.insertOne({
      _id: digest(token),
      name,
      version: u.version,
      expireAt: new Date(Date.now() + 8 * oneHour),
    })
    res.cookie(cookie, token, { ...options, maxAge: 8 * oneHour }).json(safeUser(u))
  })
  app.post('/api/logout', async (req, res) => {
    if (req.sessionId) await sessions.deleteOne({ _id: req.sessionId })
    res.clearCookie(cookie, options).json({ ok: true })
  })
  app.post('/api/password', requireAdmin, async (req, res) => {
    await limit(db, 'password', req.user._id, 6)
    check(await checkPassword(req.user, req.body.current), 'Current password is incorrect.', 403)
    const changes = await credentials(req.body.password)
    await users.updateOne({ _id: req.user._id, version: req.user.version }, { $set: changes })
    await sessions.deleteMany({ name: req.user._id })
    res.clearCookie(cookie, options).json({ ok: true })
  })
  app.get('/api/users', requireAdmin, async (_req, res) =>
    res.json((await users.find({}).toArray()).map(safeUser))
  )
  app.post('/api/users', requireAdmin, async (req, res) => {
    await limit(db, 'manage', req.user._id, 15)
    const name = userName(req.body.name)
    if (typeof req.body.active === 'boolean') {
      const result = await users.updateOne(
        { _id: name, role: 'viewer' },
        { $set: { active: req.body.active, version: random(16) } }
      )
      check(result.matchedCount, 'Unknown viewer account.', 404)
      await sessions.deleteMany({ name })
    } else {
      const c = await credentials(req.body.password)
      await users.insertOne({ _id: name, role: 'viewer', active: true, ...c })
    }
    res.json({ ok: true })
  })
}
