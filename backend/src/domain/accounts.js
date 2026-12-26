// Validate accounting data and determine what each public report may contain.
export const defaults = {
  masjid: 'Sunni Jama Masjid',
  madrasa: 'Madrasa',
  village: 'Ruaza Saifan Patti',
  showIncome: true,
  showExpense: true,
  showBalance: true,
  showFunds: true,
  showMonths: true,
  showActivity: true,
  showRentals: true,
  showNames: true,
  takeDonations: false,
}
export const funds = ['masjid', 'madrasa']
export const types = ['income', 'expense']
export const modes = ['Cash', 'UPI', 'Bank transfer', 'Cheque', 'Other']
export const purposes = {
  masjid: {
    income: ['Donation', 'Chanda', 'Shop Rent', 'Zakat', 'Friday collection', 'Sadaqah', 'Construction', 'Other'],
    expense: ['Electricity', 'Water', 'Imam salary', 'Maintenance', 'Construction', 'Other'],
  },
  madrasa: {
    income: ['Donation', 'Chanda', 'Shop Rent', 'Zakat', 'Sadaqah', 'Education fund', 'Books', 'Student support', 'Other'],
    expense: ['Teacher salary', 'Books', 'Student support', 'Electricity', 'Maintenance', 'Other'],
  },
}
export function check(ok, message = 'Check the form fields.', status = 400) {
  if (!ok) throw Object.assign(new Error(message), { status, expose: true })
}
export function clean(value, max = 100, required = false, label = 'Field') {
  const s = typeof value === 'string' ? value.trim() : ''
  check(
    (!required || s.length) && s.length <= max && !/[\p{Cc}\p{Cs}\u202a-\u202e\u2066-\u2069]/u.test(s),
    label + ' is required or invalid (up to ' + max + ' characters).'
  )
  return s
}
export function parseSettings(input) {
  const s = {}
  for (const k of ['masjid', 'madrasa', 'village']) s[k] = clean(input[k], 60, true, k)
  for (const k of Object.keys(defaults).filter((k) => typeof defaults[k] === 'boolean')) {
    check(typeof input[k] === 'boolean')
    s[k] = input[k]
  }
  s.showBalance = s.showBalance && s.showIncome && s.showExpense
  return s
}
export function localTime(value = Date.now()) {
  return new Date(+new Date(value) + 19800000).toISOString().slice(0, 16)
}
export function amountPaise(raw) {
  check(
    typeof raw === 'string' && /^\d{1,9}(\.\d{1,2})?$/.test(raw),
    'Enter an amount with up to two decimal places.'
  )
  const [r, p = ''] = raw.split('.')
  const n = Number(r) * 100 + Number(p.padEnd(2, '0'))
  check(n >= 100 && n <= 1000000000, 'Enter ₹1 to ₹1,00,00,000.')
  return n
}
export function dayValid(s) {
  return (
    typeof s === 'string' &&
    /^(19|20)\d\d-\d\d-\d\d$/.test(s) &&
    Number.isFinite(Date.parse(s)) &&
    new Date(s).toISOString().slice(0, 10) === s
  )
}
export function parseEntry(input, online = false) {
  const { fund, amount } = input
  const type = online ? 'income' : input.type
  check(funds.includes(fund) && types.includes(type), 'Select an account and entry type.')
  const party = clean(input.party, 75, true, type === 'income' ? 'Donor or source' : 'Payee')
  const phone = clean(input.phone, 18)
    .replace(/[ ()-]/g, '')
    .replace(/^(?:\+91|91)(?=\d{10}$)/, '')
  const consent = input.consent === true
  check(
    (!phone && !consent && !online) || /^[6-9]\d{9}$/.test(phone),
    'Enter a valid 10-digit Indian mobile number.'
  )
  const purpose = clean(input.purpose, 90, true, 'Purpose')
  if (online) check(purposes[fund].income.includes(purpose), 'Choose a listed purpose.')
  const mode = online ? 'Razorpay' : input.mode
  check(online || modes.includes(mode), 'Choose a payment method.')
  const ref = online ? '' : clean(input.ref, 65, !['Cash', 'Other'].includes(mode), 'Reference')
  const when = online ? localTime() : input.when
  check(
    typeof when === 'string' &&
      when.length === 16 &&
      dayValid(when.slice(0, 10)) &&
      /^T([01]\d|2[0-3]):[0-5]\d$/.test(when.slice(10)) &&
      when <= localTime(Date.now() + 60000),
    'Use a valid date and time in India, up to the current minute.'
  )
  return {
    fund,
    type,
    party,
    phone,
    consent,
    mode,
    ref,
    purpose,
    when,
    paise: amountPaise(amount),
    anonymous: input.anonymous === true || input.anonymous === 'on',
    note: online ? '' : clean(input.note, 300),
  }
}
export function dateRange(q) {
  const start = q.from || '',
    end = q.to || ''
  check(
    (!start || dayValid(start)) && (!end || dayValid(end)) && (!end || !start || start <= end),
    'Check the date range.'
  )
  return { start, end }
}
// Only return approved aggregates, never source records or hidden values.
export function totals(rows, s, staff = false) {
  const zero = () => ({ income: 0, expense: 0 })
  const all = zero(),
    byFund = { masjid: zero(), madrasa: zero() },
    months = new Map()
  for (const row of rows) {
    if (row.status && row.status !== 'posted') continue
    const { fund, type, paise } = row,
      month = row.when.slice(0, 7)
    if (!months.has(month)) months.set(month, { all: zero(), masjid: zero(), madrasa: zero() })
    for (const target of [all, byFund[fund], months.get(month).all, months.get(month)[fund]]) {
      target[type] += paise
      check(Number.isSafeInteger(target[type]), 'Amount exceeds supported range.', 500)
    }
  }
  const income = staff || s.showIncome,
    expense = staff || s.showExpense
  const visible = (x) => ({
    ...(income ? { income: x.income } : {}),
    ...(expense ? { expense: x.expense } : {}),
    ...((staff || s.showBalance) && income && expense ? { balance: x.income - x.expense } : {}),
  })
  const section = (x) =>
    staff || s.showFunds ? { masjid: visible(x.masjid), madrasa: visible(x.madrasa) } : {}
  const series =
    (staff || s.showMonths) && (income || expense)
      ? Array.from(months)
          .sort(([a], [b]) => b.localeCompare(a))
          .filter(([, x]) => (income && x.all.income) || (expense && x.all.expense))
          .map(([month, x]) => ({ month, all: visible(x.all), ...section(x) }))
      : []
  return { all: visible(all), ...section(byFund), months: series }
}
export function identity(s) {
  return { masjid: s.masjid, madrasa: s.madrasa, village: s.village }
}
export function userName(x) {
  const n = clean(x, 40, true, 'Username').toLowerCase()
  check(
    /^[a-z0-9][a-z0-9._-]{2,39}$/.test(n),
    'Use 3–40 letters, digits, dots, underscores or hyphens for the username.'
  )
  return n
}
export function validPassword(x) {
  check(
    typeof x === 'string' && x.trim().length >= 12 && x.length <= 128,
    'Use a password of 12–128 characters.'
  )
  return x
}
export function publicEntry(e, s) {
  return {
    fund: e.fund,
    type: e.type,
    when: e.when,
    party: s.showNames && !e.anonymous ? e.party : '—',
    paise: e.paise,
    purpose: e.originalId ? 'Razorpay refund' : e.purpose,
    mode: e.mode,
  }
}
export function verification(e) {
  check(e, 'No matching receipt. Check the complete ID.', 404)
  const { id, fund, type, party, paise, when, status, org, test } = e
  return { id, fund, type, party, paise, when, status, org, test: !!test }
}
export function allowActivity(s) {
  return !!(s.showActivity && s.showMonths && s.showFunds && (s.showExpense || s.showIncome))
}
export const allowedTypes = (s) => types.filter((k) => (k === 'income' ? s.showIncome : s.showExpense))

// The export accepts only sanitized published rows. Contact, receipt and account details never go to viewers.
export function publishedCSV(data, q) {
  const fund = q.fund || 'all'
  check(['all', ...funds].includes(fund))
  const selected = (x) => fund === 'all' || x.fund === fund
  const money = (p) => (p / 100).toFixed(2)
  let rows
  if (q.kind === 'monthly') {
    const keys = Object.keys(data[fund] || {})
    check(keys.length, 'These figures are private.', 403)
    rows = [
      ['Month', ...keys.map((k) => (k === 'balance' ? 'Net change INR' : k + ' INR'))],
      ...data.months
        .filter((m) => keys.some((k) => m[fund][k] !== 0))
        .map((m) => [m.month, ...keys.map((k) => money(m[fund][k]))]),
    ]
  } else {
    check(data.visible, 'These records are private.', 403)
    const inventory = Object.entries(data.rentals)
      .flatMap(([fund, items]) => items.map((i) => ({ ...i, fund })))
      .filter(selected)
    if (q.kind === 'entries') {
      rows = [
        ['Date IST', 'Fund', 'Type', 'Name', 'Purpose', 'Method', 'Amount INR'],
        ...data.items
          .filter(selected)
          .map((e) => [e.when, e.fund, e.type, e.party, e.purpose, e.mode, money(e.paise)]),
      ]
    } else if (q.kind === 'stock') {
      rows = [
        ['Fund', 'Item', 'Stock', 'Available', 'Rate INR', 'Basis'],
        ...inventory.map((i) => [
          i.fund,
          i.name,
          i.stock,
          i.active ? i.available : 0,
          money(i.rate),
          i.basis,
        ]),
      ]
    } else {
      check(q.kind === 'rentals')
      rows = [
        [
          'Fund',
          'Borrower',
          'Item',
          'Qty',
          'Issued',
          'Due date',
          'Returned',
          'Rate INR',
          'Basis',
          'Charge INR',
          'Paid INR',
          'Due INR',
        ],
        ...inventory.flatMap((i) =>
          i.loans.map((l) => [
            i.fund,
            l.party,
            l.item,
            l.qty,
            l.start,
            l.due,
            l.returned,
            money(l.rate),
            l.basis,
            money(l.charge),
            money(l.paid),
            money(l.outstanding),
          ])
        ),
      ]
    }
  }
  const cell = (v) =>
    '"' +
    String(v ?? '')
      .replace(/^\s*[=+@-]/, (x) => "'" + x)
      .replaceAll('"', '""') +
    '"'
  return '\uFEFF' + rows.map((r) => r.map(cell).join(',')).join('\r\n')
}
