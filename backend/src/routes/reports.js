import { monthDates, monthlyPDF } from '../services/monthly.js'
import {
  localTime,
  check,
  clean,
  verification,
  allowedTypes,
  allowActivity,
  publicEntry,
  publishedCSV,
  funds,
  types,
  identity,
} from '../domain/accounts.js'
import { publicRentals, rentalView } from '../domain/rentals.js'
import { settings } from '../db/connection.js'
import { limit } from '../middleware/rateLimit.js'
import { requireAdmin } from '../middleware/security.js'
import { filters, report } from '../db/ledger.js'
import { statementPDF } from '../services/receipt.js'
import { testMode } from '../services/payments.js'

export function reportRoutes(app, db, cfg) {
  const entries = db.collection('entries')
  app.post('/api/verify', async (req, res) => {
    await limit(db, 'receipt', req.ip, 25)
    const id = clean(req.body.id, 40, true).toUpperCase()
    check(/^M[SD][RV]-\d{4}-[A-F0-9]{20}$/.test(id), 'Enter the complete receipt ID.')
    res.json(verification(await entries.findOne({ id })))
  })
  async function activity(s, query) {
    if (!allowActivity(s)) return { items: [], rentals: {}, visible: false }
    const f = filters(query, true)
    const rows = await entries
      .find({ ...f, status: 'posted', type: { $in: allowedTypes(s) } })
      .sort({ when: -1, _id: -1 })
      .project({
        fund: 1,
        type: 1,
        when: 1,
        party: 1,
        anonymous: 1,
        paise: 1,
        purpose: 1,
        mode: 1,
        originalId: 1,
      })
      .toArray()
    const rentals = {}
    if (s.showRentals && s.showIncome) {
      const items = await db.collection('inventory').find({}).toArray()
      const payments = await entries
        .find({ rentalId: { $exists: true } }, { projection: { rentalId: 1, type: 1, paise: 1, status: 1 } })
        .toArray()
      for (const fund of funds)
        rentals[fund] = publicRentals(
          rentalView(
            items.filter((i) => i.fund === fund),
            payments
          ),
          s
        )
    }
    return { items: rows.map((e) => publicEntry(e, s)), rentals, visible: true }
  }
  app.get('/api/activity', async (req, res) => {
    await limit(db, 'activity', req.ip, 160, 60000)
    res.json(await activity(await settings(db), req.query))
  })
  const signedIn = (req, _res, next) => {
    check(req.user, 'Sign in to download reports.', 401)
    check(['viewer', 'admin'].includes(req.user.role), 'Account unavailable.', 403)
    next()
  }
  app.get('/api/report/csv', signedIn, async (req, res) => {
    await limit(db, 'csv', req.user._id, 60)
    const s = await settings(db),
      q = req.query
    check(s.showMonths && (s.showFunds || !q.fund || q.fund === 'all'), 'These figures are private.', 403)
    if (q.kind === 'rentals' || q.kind === 'stock')
      check(s.showRentals && s.showIncome, 'These records are private.', 403)
    const data = q.kind === 'monthly' ? await report(db, q, s, false) : await activity(s, q)
    const out = publishedCSV(data, q)
    res
      .attachment('SJM-' + q.kind + '.csv')
      .type('text/csv')
      .send(out)
  })
  const download = (priv) => async (req, res) => {
    await limit(db, 'report', req.ip, 40)
    const s = await settings(db),
      q = req.query
    const fund = q.fund || 'all',
      type = q.type || ''
    check(['all', ...funds].includes(fund) && (!type || types.includes(type)))
    check(
      priv ||
        ((fund === 'all' || s.showFunds) &&
          (!type || allowedTypes(s).includes(type)) &&
          (s.showMonths || (!q.from && !q.to))),
      'These figures are private.',
      403
    )
    const data = await report(db, q, s, priv)
    check(Object.keys(data[fund] || {}).length, 'This report is private.', 403)
    const model = {
      org: identity(s),
      report: data,
      fund,
      type,
      from: q.from,
      to: q.to,
      test: testMode(cfg),
    }
    const closed =
      priv &&
      fund === 'all' &&
      !type &&
      q.from?.endsWith('-01') &&
      q.from.slice(0, 7) < localTime().slice(0, 7) &&
      monthDates(q.from.slice(0, 7)).to === q.to
    const buffer = closed ? await monthlyPDF(db, model) : await statementPDF(model)
    res
      .attachment('SJM-' + fund + '-report.pdf')
      .type('application/pdf')
      .send(buffer)
  }
  app.get('/api/report/pdf', signedIn, download(false))
  app.get('/api/staff/report/pdf', requireAdmin, download(true))
}
