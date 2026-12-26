import { dateRange, check, totals, types, funds, clean } from '../domain/accounts.js'
import { random } from '../utils/auth.js'
export function filters(q, onlyDates = false) {
  const f = {},
    { start, end } = dateRange(q)
  if (start || end)
    f.when = { ...(start ? { $gte: start + 'T00:00' } : {}), ...(end ? { $lte: end + 'T23:59' } : {}) }
  if (onlyDates) return f
  for (const [k, values] of Object.entries({ fund: funds, type: types, status: ['posted', 'void'] })) {
    if (q[k]) {
      check(values.includes(q[k]))
      f[k] = q[k]
    }
  }
  if (q.search) {
    const rx = new RegExp(clean(q.search, 80, true, 'Search').replace(/[.*+?^{}$()|[\]\\]/g, '\\$&'), 'i')
    f.$or = ['party', 'ref', 'id', 'phone', 'purpose', 'mode'].map((k) => ({ [k]: rx }))
  }
  return f
}
export async function report(db, q, cfg, staff) {
  const rows = await db
    .collection('entries')
    .aggregate([
      { $match: { ...filters(q, true), status: 'posted' } },
      {
        $group: {
          _id: { when: { $substrBytes: ['$when', 0, 7] }, fund: '$fund', type: '$type' },
          paise: { $sum: '$paise' },
        },
      },
      { $project: { _id: 0, when: '$_id.when', type: '$_id.type', fund: '$_id.fund', paise: 1 } },
    ])
    .toArray()
  return totals(rows, cfg, staff)
}
export const entryView = ({ _id, key, ...e }) => e
export async function postEntry(db, entry, key, who, org, extras = {}) {
  const prefix = (entry.fund === 'masjid' ? 'MS' : 'MD') + (entry.type === 'income' ? 'R' : 'V')
  const id = prefix + '-' + entry.when.slice(0, 4) + '-' + random(10).toUpperCase()
  const doc = {
    ...entry,
    id,
    key,
    org,
    by: who,
    createdAt: new Date(),
    status: 'posted',
    delivery: entry.consent ? 'manual' : 'off',
    ...extras,
  }
  const col = db.collection('entries')
  try {
    await col.insertOne(doc)
    return { doc, fresh: true }
  } catch (e) {
    if (e.code !== 11000) throw e
    const old = await col.findOne({ key })
    check(
      old &&
        old.by === who &&
        old.paise === entry.paise &&
        old.fund === entry.fund &&
        old.type === entry.type &&
        old.ref === entry.ref &&
        old.party === entry.party &&
        old.purpose === entry.purpose &&
        old.phone === entry.phone &&
        old.mode === entry.mode &&
        old.consent === entry.consent &&
        !!old.anonymous === !!entry.anonymous &&
        old.note === entry.note &&
        (entry.mode === 'Razorpay' || old.when === entry.when),
      'This request was already used. Check your ledger.',
      409
    )
    return { doc: old, fresh: false }
  }
}
