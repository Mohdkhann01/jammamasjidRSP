import { funds, identity, check } from '../domain/accounts.js'
import { changeRental, rentalView } from '../domain/rentals.js'
import { settings } from '../db/connection.js'
import { limit } from '../middleware/rateLimit.js'
import { requireAdmin } from '../middleware/security.js'
import { entryView, postEntry } from '../db/ledger.js'
import { safeUser } from '../utils/auth.js'
import { queuePdf } from '../services/whatsapp.js'

export function rentalRoutes(app, db, cfg, fetcher) {
  const items = db.collection('inventory'),
    ledger = db.collection('entries')
  // A single atomic item update reserves stock or a payment. A pending posting
  // survives a restart and its unique key prevents duplicate income on replay.
  async function complete(it) {
    const p = it?.pending
    if (!p) return null
    const { doc, fresh } = await postEntry(db, p.payment, 'rent:' + p.requestId, p.by, p.org, {
      test: p.test,
      rentalId: p.rentalId,
      itemId: it._id,
    })
    if (fresh) queuePdf(db, doc, cfg, fetcher)
    await items.updateOne({ _id: it._id, 'pending.requestId': p.requestId }, { $unset: { pending: '' } })
    return entryView(doc)
  }
  async function recover(fund) {
    for await (const item of items.find({ ...fund, pending: { $exists: true } })) await complete(item)
  }
  app.get('/api/rentals', requireAdmin, async (req, res) => {
    const fund = req.query.fund
    check(funds.includes(fund))
    await recover({ fund })
    const docs = await items.find({ fund }).sort({ name: 1 }).toArray()
    const rows = await ledger
      .find(
        { fund, rentalId: { $exists: true } },
        { projection: { id: 1, rentalId: 1, type: 1, when: 1, paise: 1, status: 1 } }
      )
      .toArray()
    res.json(rentalView(docs, rows))
  })
  app.post('/api/rentals', requireAdmin, async (req, res) => {
    await limit(db, 'rent', req.user._id, 200)
    const b = req.body
    check(typeof b.requestId === 'string' && /^[a-f0-9-]{36}$/i.test(b.requestId))
    const user = safeUser(req.user)
    if (b.action === 'add') {
      const { item } = changeRental(null, [], b, user)
      await items.insertOne(item)
      return res.status(201).json({ ok: true })
    }
    check(typeof b.itemId === 'string' && b.itemId.length === 36)
    const current = await items.findOne({ _id: b.itemId })
    if (current?.pending) {
      await complete(current)
      delete current.pending
    }
    if (b.action === 'pay') {
      const prior = await ledger.findOne({ key: 'rent:' + b.requestId })
      if (prior) {
        check(
          prior.rentalId === b.loanId && prior.by === user.name && prior.itemId === b.itemId,
          'Payment request already used.',
          409
        )
        return res.json({ entry: entryView(prior) })
      }
    }
    const hold = current?.loans.find((l) => l.id === b.loanId)?.hold
    check(
      !hold || hold.until < new Date(),
      'Online checkout in progress. Recheck the register in five minutes.',
      409
    )
    const payments = await ledger.find({ itemId: b.itemId, status: 'posted' }).toArray()
    const { item, payment, loan } = changeRental(current, payments, b, user)
    if (payment)
      item.pending = {
        payment,
        by: user.name,
        requestId: b.requestId,
        rentalId: loan.id,
        org: identity(await settings(db)),
        test: false,
      }
    const result = await items.replaceOne(
      { _id: b.itemId, version: current.version, pending: { $exists: false } },
      item
    )
    check(result.modifiedCount, 'Someone just changed the item. Refresh the register before retrying.', 409)
    res.json({ ok: true, entry: await complete(item) })
  })
  return () => recover({})
}
