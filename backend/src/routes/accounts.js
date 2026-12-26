import { check, identity, parseSettings, modes, purposes } from '../domain/accounts.js'
import { settings } from '../db/connection.js'
import { report } from '../db/ledger.js'
import { safeUser } from '../utils/auth.js'
import { requireAdmin } from '../middleware/security.js'
import { limit } from '../middleware/rateLimit.js'
import { razorReady, testMode } from '../services/payments.js'
import { waEnabled } from '../services/whatsapp.js'

export function accountRoutes(app, db, cfg) {
  const status = (s) => ({
    donations: s.takeDonations && razorReady(cfg),
    test: testMode(cfg),
    paymentsReady: razorReady(cfg),
    whatsapp: waEnabled(cfg),
  })
  const summary = (privateData) => async (req, res) => {
    const s = await settings(db)
    const result = await report(db, privateData || s.showMonths ? req.query : {}, s, privateData)
    res.json({
      org: identity(s),
      formOptions: { modes, purposes },
      user: req.user ? safeUser(req.user) : null,
      report: result,
      ...(privateData
        ? { ...status(s), settings: s }
        : { donations: status(s).donations, test: status(s).test, showMonths: s.showMonths }),
    })
  }
  app.get(
    '/api/public',
    async (req, _res, next) => {
      await limit(db, 'public', req.ip, 600, 60000)
      next()
    },
    summary(false)
  )
  app.get('/api/staff', requireAdmin, summary(true))
  app.post('/api/settings', requireAdmin, async (req, res) => {
    const s = parseSettings(req.body)
    check(
      !s.takeDonations || razorReady(cfg),
      'Configure Razorpay in the server environment before enabling donations.'
    )
    await db
      .collection('config')
      .updateOne({ _id: 'settings' }, { $set: { ...s, updatedBy: req.user._id, updatedAt: new Date() } })
    res.json(s)
  })
}
