import { amountPaise, clean, check, dayValid, localTime, parseEntry, funds } from './accounts.js'
export const calendarDay = () => localTime().slice(0, 10)
const positive = (n) => {
  check(/^\d{1,5}$/.test(String(n)) && Number(n) > 0, 'Quantity must be between 1 and 99,999.')
  return Number(n)
}
function terms(input) {
  const { basis } = input
  check(['day', 'fixed'].includes(basis), 'Choose a daily or fixed rate.')
  return { rate: amountPaise(input.rate), basis }
}
export function available(item) {
  return item.stock - item.loans.filter((l) => !l.returned && !l.cancelled).reduce((n, l) => n + l.qty, 0)
}
export function bill(loan, payments = [], end = loan.returned || calendarDay()) {
  const days =
    loan.basis === 'day'
      ? Math.max(1, 1 + Math.round((Date.parse(end) - Date.parse(loan.start)) / 86400000))
      : 1
  const charge = loan.cancelled ? 0 : loan.rate * loan.qty * days
  const paid = payments
    .filter((e) => e.rentalId === loan.id && e.status === 'posted')
    .reduce((n, e) => n + (e.type === 'expense' ? -e.paise : e.paise), 0)
  check(Number.isSafeInteger(charge), 'The total is too large.')
  return {
    days,
    charge,
    paid,
    outstanding: charge - paid,
    late: !loan.returned && !loan.cancelled && loan.due < calendarDay(),
  }
}
export function rentalView(items, entries) {
  return items.map(({ _id, name, fund, rate, basis, active, stock, loans, version }) => ({
    _id,
    name,
    fund,
    rate,
    basis,
    active,
    stock,
    version,
    available: available({ stock, loans }),
    loans: loans.map((l) => {
      const payments = entries.filter((e) => e.rentalId === l.id)
      return {
        ...l,
        ...bill(l, payments),
        payments: payments.map(({ id, when, paise, status, type }) => ({ id, when, paise, status, type })),
      }
    }),
  }))
}
// All prices are integer paise. Item edits never re-price a previous issue.
export function changeRental(current, entries, input, user) {
  const { action, fund, requestId } = input,
    admin = user.role === 'admin'
  check(funds.includes(fund) && typeof requestId === 'string' && /^[a-f0-9-]{36}$/i.test(requestId))
  check(['add', 'edit', 'issue', 'pay', 'return', 'extend', 'cancel'].includes(action))
  check(admin, 'Administrator access required.', 403)
  const stamp = { by: user.name, at: localTime() }
  if (action === 'add') {
    return {
      item: {
        _id: requestId,
        name: clean(input.name, 60, true, 'Item'),
        ...terms(input),
        stock: positive(input.stock),
        active: true,
        loans: [],
        version: 1,
        fund,
        ...stamp,
      },
    }
  }
  check(
    current && current.fund === fund && input.version === current.version,
    'This item changed. Refresh and try again.',
    409
  )
  const item = structuredClone(current)
  item.version++
  item.lastChange = stamp
  if (action === 'edit') {
    const stock = positive(input.stock)
    check(stock >= item.stock - available(item), 'Stock cannot be lower than the quantity currently out.')
    Object.assign(item, {
      name: clean(input.name, 60, true, 'Item'),
      ...terms(input),
      stock,
      active: input.active === true,
    })
    return { item }
  }
  const today = calendarDay()
  if (action === 'issue') {
    const qty = positive(input.qty),
      { start, due } = input
    check(item.active && qty <= available(item), 'Not enough items available.', 409)
    check(dayValid(start) && dayValid(due) && start <= today && due >= start, 'Check issue and due dates.')
    const phone = clean(input.phone, 18)
      .replace(/[ ()-]/g, '')
      .replace(/^(?:\+91|91)(?=\d{10}$)/, '')
    check(!phone || /^[6-9]\d{9}$/.test(phone), 'Use a valid 10-digit mobile number.')
    const newLoan = {
      id: requestId,
      item: item.name,
      qty,
      ...terms(input),
      party: clean(input.party, 75, true, 'Borrower'),
      phone,
      address: clean(input.address, 120),
      note: clean(input.note, 180),
      start,
      due,
      ...stamp,
    }
    bill(newLoan)
    check(!item.loans.some((l) => l.id === requestId), 'This issue has already been recorded.', 409)
    item.loans.unshift(newLoan)
    return { item }
  }
  const loan = item.loans.find((l) => l.id === input.loanId)
  check(loan && !loan.cancelled, 'Rental unavailable.', 409)
  const { paid, outstanding: due } = bill(loan, entries)
  if (action === 'pay') {
    const payment = parseEntry({
      ...input,
      party: loan.party,
      phone: loan.phone,
      fund,
      type: 'income',
      purpose: 'Rent • ' + loan.item + ' × ' + loan.qty,
      note: 'Rental ' + loan.id,
    })
    check(payment.when.slice(0, 10) >= loan.start, 'Payment cannot predate the issue.')
    check(payment.paise <= due, 'Amount exceeds the outstanding rent.', 409)
    return { item, payment, loan }
  }
  check(!loan.returned, 'Already returned.', 409)
  if (action === 'return') {
    const date = input.returned
    check(dayValid(date) && date >= loan.start && date <= today, 'Check the return date.')
    check(
      bill(loan, entries, date).outstanding >= 0,
      'The new total is below the rent already collected. Correct the payment first.'
    )
    Object.assign(loan, {
      returned: date,
      receivedBy: user.name,
      returnNote: clean(input.note, 180),
      returnedAt: localTime(),
    })
  } else if (action === 'extend') {
    check(dayValid(input.due) && input.due >= loan.start, 'Check due date.')
    loan.updates = [...(loan.updates || []), { ...stamp, from: loan.due, to: input.due }]
    loan.due = input.due
  } else if (action === 'cancel') {
    check(!paid, 'Void the linked payment before cancelling this rental.', 409)
    loan.cancelled = { ...stamp, reason: clean(input.reason, 160, true, 'Reason') }
  }
  return { item }
}

export function publicRentals(list, s) {
  if (!s.showRentals || !s.showFunds || !s.showIncome || !s.showMonths) return []
  return list
    .map(({ name, rate, basis, active, stock, available, loans }) => ({
      name,
      rate,
      basis,
      active,
      stock,
      available,
      loans: loans
        .filter((l) => !l.cancelled)
        .map(({ id, item, qty, start, due, returned, party, rate, basis, days, paid, charge, late }) => ({
          id,
          item,
          qty,
          start,
          due,
          returned,
          party: s.showNames ? party : '—',
          rate,
          basis,
          days,
          paid,
          charge,
          late,
          outstanding: charge - paid,
        })),
    }))
    .filter((i) => i.active || i.loans.length)
}
