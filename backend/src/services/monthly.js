import { identity, localTime } from '../domain/accounts.js'
import { digest } from '../utils/auth.js'
import { report } from '../db/ledger.js'
import { settings } from '../db/connection.js'
import { statementPDF } from './receipt.js'
import { testMode } from './payments.js'
export function monthDates(month) {
  const from = month + '-01'
  const d = new Date(from + 'T12:00:00Z')
  d.setUTCMonth(d.getUTCMonth() + 1, 0)
  return { from, to: d.toISOString().slice(0, 10) }
}
// Only the combined admin statement is cached. Public reports are always filtered
// using the current publication settings, including backdated corrections.
export async function monthlyPDF(db, model) {
  const _id = model.from.slice(0, 7)
  const cache = db.collection('monthlyPDFs')
  const revision = digest(JSON.stringify([model.org, model.report, model.test, model.from, model.to]))
  const old = await cache.findOne({ _id, revision })
  if (old) return Buffer.from(old.pdf.buffer)
  const pdf = await statementPDF(model)
  await cache.updateOne({ _id }, { $set: { revision, pdf, generatedAt: new Date() } }, { upsert: true })
  return pdf
}
export async function archiveMonths(db, cfg) {
  const s = await settings(db)
  const now = localTime().slice(0, 7)
  const previous = new Date(now + '-01T12:00Z')
  previous.setUTCDate(0)
  const months = new Set([previous.toISOString().slice(0, 7)])
  const result = await db
    .collection('entries')
    .aggregate([{ $match: { when: { $lt: now } } }, { $group: { _id: { $substrBytes: ['$when', 0, 7] } } }])
    .toArray()
  for (const row of result) months.add(row._id)
  for (const month of months) {
    const dates = monthDates(month)
    await monthlyPDF(db, {
      org: identity(s),
      report: await report(db, dates, s, true),
      fund: 'all',
      ...dates,
      test: testMode(cfg),
    })
  }
}
