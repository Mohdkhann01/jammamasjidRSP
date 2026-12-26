import { check, identity, localTime, parseEntry } from '../domain/accounts.js'
import { equal, hmac, random } from '../utils/auth.js'
import { limit } from '../middleware/rateLimit.js'
import { postEntry } from '../db/ledger.js'
import { settings } from '../db/connection.js'
import { bill } from '../domain/rentals.js'
import { queuePdf } from './whatsapp.js'

export const razorReady = (c) =>
  !!(
    /^rzp_(live|test)_[\da-zA-Z]+$/.test(c.RAZORPAY_KEY_ID || '') &&
    c.RAZORPAY_KEY_SECRET &&
    c.RAZORPAY_WEBHOOK_SECRET
  )
export const testMode = (c) => c.RAZORPAY_KEY_ID?.startsWith('rzp_test_') || false
const validId = (s, prefix) =>
  typeof s === 'string' && new RegExp('^' + prefix + '_[A-Za-z0-9]{4,60}$').test(s)
const receiptFields = ({ id, org, fund, type, party, when, mode, ref, purpose, paise, status, test }) => ({
  id,
  org,
  fund,
  type,
  party,
  when,
  mode,
  ref,
  purpose,
  paise,
  status,
  test,
})
export function payments(db, cfg, fetcher = fetch) {
  const orders = db.collection('orders')
  const entries = db.collection('entries')
  const enabled = razorReady(cfg)
  const test = testMode(cfg)
  if (enabled && test && !db.databaseName.endsWith('_test'))
    throw Error('Test keys require a separate database ending in _test.')
  if (enabled && !test && db.databaseName.endsWith('_test'))
    throw Error('Remove live keys from test databases.')
  const requireRazor = () => check(enabled, 'Online donations are unavailable.', 503)
  async function remote(path, body) {
    requireRazor()
    const auth = Buffer.from(cfg.RAZORPAY_KEY_ID + ':' + cfg.RAZORPAY_KEY_SECRET).toString('base64')
    let res
    try {
      res = await fetcher('https://api.razorpay.com/v1/' + path, {
        method: body ? 'POST' : 'GET',
        headers: { Authorization: 'Basic ' + auth, 'Content-Type': 'application/json' },
        body: body ? JSON.stringify(body) : undefined,
        signal: AbortSignal.timeout(10000),
      })
    } catch {
      check(false, 'Payment service unavailable. Check payment status before retrying.', 502)
    }
    check(res.ok, 'Could not confirm the payment with Razorpay.', 502)
    return res.json()
  }
  async function record(order, p) {
    check(
      order &&
        validId(p?.id, 'pay') &&
        p.order_id === order._id &&
        p.amount === order.input.paise &&
        p.currency === 'INR',
      'Payment does not match this order.',
      409
    )
    check(
      ['captured', 'refunded'].includes(p.status) && p.captured === true,
      'Awaiting capture. Do not pay again. Contact the committee with the payment ID.',
      409
    )
    const when = localTime(p.created_at ? Number(p.created_at) * 1000 : Date.now())
    const result = await postEntry(
      db,
      { ...order.input, when, ref: p.id },
      'order:' + order._id,
      'Razorpay',
      order.org,
      { orderId: order._id, paymentId: p.id, test, ...order.rental }
    )
    if (order.rental)
      await db
        .collection('inventory')
        .updateOne(
          { _id: order.rental.itemId, 'loans.hold.key': order.hold },
          { $unset: { 'loans.$.hold': '' }, $inc: { version: 1 } }
        )
    await orders.updateOne({ _id: order._id }, { $set: { paymentId: p.id }, $unset: { expireAt: '' } })
    if (result.fresh) queuePdf(db, result.doc, cfg, fetcher)
    return result.doc
  }
  async function create(req, res) {
    requireRazor()
    await limit(db, 'order', req.ip, 15)
    const s = await settings(db)
    check(s.takeDonations, 'Online donations are paused.', 403)
    const input = parseEntry(req.body, true)
    const rid = req.body.rentalId
    let rental, hold
    if (rid !== undefined) {
      check(
        typeof rid === 'string' &&
          /^[a-f0-9-]{36}$/i.test(rid) &&
          s.showRentals &&
          s.showIncome &&
          s.showFunds &&
          s.showActivity &&
          s.showMonths
      )
      const c = db.collection('inventory')
      const it = await c.findOne({ fund: input.fund, 'loans.id': rid })
      const loan = it?.loans.find((l) => l.id === rid)
      check(loan && !loan.cancelled && !it.pending, 'Rental unavailable.', 409)
      const rows = await entries.find({ rentalId: rid }).toArray()
      check(input.paise <= bill(loan, rows).outstanding, 'Payment exceeds outstanding rent.', 409)
      hold = random(16)
      const lock = await c.updateOne(
        {
          _id: it._id,
          version: it.version,
          loans: {
            $elemMatch: {
              id: rid,
              $or: [{ hold: { $exists: false } }, { 'hold.until': { $lt: new Date() } }],
            },
          },
        },
        {
          $set: { 'loans.$.hold': { key: hold, until: new Date(Date.now() + 300000) } },
          $inc: { version: 1 },
        }
      )
      check(
        lock.modifiedCount,
        'Checkout already in progress. Wait five minutes and recheck your balance.',
        409
      )
      rental = { itemId: it._id, rentalId: rid }
      input.purpose = 'Rent • ' + loan.item + ' × ' + loan.qty
    }
    let o
    try {
      o = await remote('orders', { amount: input.paise, currency: 'INR', receipt: 'rc_' + random(14) })
    } catch (error) {
      if (rental)
        await db
          .collection('inventory')
          .updateOne(
            { _id: rental.itemId, 'loans.hold.key': hold },
            { $unset: { 'loans.$.hold': '' }, $inc: { version: 1 } }
          )
      throw error
    }
    check(
      validId(o?.id, 'order') && o.amount === input.paise && o.currency === 'INR',
      'Invalid payment order.',
      502
    )
    const token = random()
    await orders.insertOne({
      _id: o.id,
      input,
      ...(rental ? { rental, hold } : {}),
      token,
      org: identity(s),
      createdAt: new Date(),
      expireAt: new Date(Date.now() + 30 * 86400000),
    })
    res.json({ orderId: o.id, amount: o.amount, keyId: cfg.RAZORPAY_KEY_ID, token })
  }
  async function verify(req, res) {
    requireRazor()
    await limit(db, 'verify', req.ip, 40)
    const { razorpay_order_id: id, razorpay_payment_id: payment, razorpay_signature: sig, token } = req.body
    check(validId(id, 'order') && validId(payment, 'pay'), 'Invalid payment reference.')
    const o = await orders.findOne({ _id: id })
    check(
      o && equal(o.token, token) && equal(hmac(cfg.RAZORPAY_KEY_SECRET, o._id + '|' + payment), sig),
      'Could not authenticate payment.',
      403
    )
    const p = await remote('payments/' + payment)
    check(p.id === payment, 'Unexpected payment reference.', 409)
    const doc = await record(o, p)
    res.json(receiptFields(doc))
  }
  async function webhook(req, res) {
    requireRazor()
    check(
      Buffer.isBuffer(req.body) &&
        equal(hmac(cfg.RAZORPAY_WEBHOOK_SECRET, req.body), req.get('x-razorpay-signature')),
      'Invalid webhook signature.',
      403
    )
    const event = JSON.parse(req.body.toString('utf8'))
    const p = event.payload?.payment?.entity
    if (['payment.captured', 'order.paid'].includes(event.event) && validId(p?.order_id, 'order')) {
      const order = await orders.findOne({ _id: p.order_id })
      if (order) await record(order, p)
    }
    if (event.event === 'refund.processed') {
      const r = event.payload?.refund?.entity
      check(
        validId(r?.id, 'rfnd') &&
          validId(r.payment_id, 'pay') &&
          r.status === 'processed' &&
          r.currency === 'INR' &&
          Number.isSafeInteger(r.amount) &&
          r.amount > 0
      )
      let original = await entries.findOne({ paymentId: r.payment_id })
      if (!original) {
        const payment = await remote('payments/' + r.payment_id)
        check(payment.id === r.payment_id && validId(payment.order_id, 'order'))
        const order = await orders.findOne({ _id: payment.order_id })
        if (!order) return res.sendStatus(204)
        original = await record(order, payment)
      }
      check(r.amount <= original.paise)
      await postEntry(
        db,
        {
          fund: original.fund,
          type: 'expense',
          party: original.party,
          anonymous: !!original.anonymous,
          phone: '',
          consent: false,
          mode: 'Razorpay',
          ref: r.id,
          purpose: 'Refund for ' + original.id,
          when: localTime((r.created_at || event.created_at) * 1000 || Date.now()),
          paise: r.amount,
          note: 'Processed refund',
        },
        'refund:' + r.id,
        'Razorpay',
        original.org,
        {
          originalId: original.id,
          test,
          ...(original.rentalId ? { rentalId: original.rentalId, itemId: original.itemId } : {}),
        }
      )
    }
    res.sendStatus(204)
  }
  async function receipt(req, res, next) {
    const { id, token } = req.body
    check(validId(id, 'order'))
    const o = await orders.findOne({ _id: id })
    check(o && equal(o.token, token), 'Invalid receipt request.', 403)
    check(Date.now() - o.createdAt.getTime() < 86400000, 'Please ask the committee for a copy.', 403)
    req.receipt = await entries.findOne({ orderId: id })
    next()
  }
  return { create, verify, webhook, receipt }
}
