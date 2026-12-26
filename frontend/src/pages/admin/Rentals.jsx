import { useState } from 'react'
import { Clock3, Download, IndianRupee, Package, Pencil, Plus, RefreshCw, RotateCcw } from 'lucide-react'
import { api } from '@/api/client.js'
import { funds, page, t, nameOf, url, money, today, dateText } from '@/utils/display.js'
import { csv } from '@/utils/downloads.js'
import { useData } from '@/hooks/useData.js'
import { Notice, FundIcon, Select } from '@/components/Controls.jsx'
import { Receipt } from '@/components/Receipt.jsx'
import { RentalForm } from '@/components/RentalForm.jsx'

const fund = page.split('-')[0]
const actions = {
  add: t('Add item', 'सामान जोड़ें'),
  edit: t('Edit item', 'सामान बदलें'),
  issue: t('Issue on rent', 'किराये पर दें'),
  pay: t('Collect rent', 'किराया जमा करें'),
  return: t('Record return', 'वापसी दर्ज करें'),
  extend: t('Change due date', 'वापसी की तारीख बदलें'),
  cancel: t('Cancel rental', 'किराया रद्द करें'),
}
const state = (l) =>
  l.cancelled
    ? t('Cancelled', 'रद्द')
    : l.returned
      ? t('Returned', 'लौटाया')
      : l.late
        ? t('Overdue', 'देरी')
        : l.due === today()
          ? t('Due today', 'आज वापसी')
          : t('On rent', 'किराये पर')
export function Rentals({ data, refresh }) {
  const [revision, bump] = useState(0),
    [modal, edit] = useState(null),
    [record, show] = useState(null),
    [filter, pick] = useState('all'),
    [search, find] = useState(''),
    [error, fail] = useState('')
  const { data: items = [], error: problem, loading } = useData('rentals?fund=' + fund, revision)
  const all = items
    .flatMap((i) => i.loans.map((l) => ({ i, l })))
    .sort((a, b) => b.l.at.localeCompare(a.l.at))
  const current = all.filter(({ l }) => !l.returned && !l.cancelled)
  const due = all.reduce((sum, { l }) => sum + l.outstanding, 0)
  const rows = all.filter(
    ({ l }) =>
      ({
        all: true,
        active: !l.returned && !l.cancelled,
        late: l.late,
        today: l.due === today() && !l.returned && !l.cancelled,
        unpaid: l.outstanding > 0,
        returned: !!l.returned,
      })[filter] && [l.party, l.item, l.phone, l.id].join(' ').toLowerCase().includes(search.toLowerCase())
  )
  const change = () => {
    bump((v) => v + 1)
    refresh()
  }
  const start = (action, item, loan) => edit({ action, item, loan })
  function save() {
    csv(fund + '-rentals', [
      [
        'Rental',
        'Item',
        'Borrower',
        'Phone',
        'Units',
        'Rate INR',
        'Basis',
        'From',
        'Due date',
        'Returned',
        'Status',
        'Total INR',
        'Paid INR',
        'Outstanding INR',
      ],
      ...rows.map(({ l }) => [
        l.id,
        l.item,
        l.party,
        l.phone,
        l.qty,
        l.rate / 100,
        l.basis,
        l.start,
        l.due,
        l.returned,
        state(l),
        l.charge / 100,
        l.paid / 100,
        l.outstanding / 100,
      ]),
    ])
  }
  async function receipt(id) {
    try {
      const { items } = await api('entries?search=' + id)
      show(items.find((e) => e.id === id))
    } catch (e) {
      fail(e.message)
    }
  }
  return (
    <main className="wrap">
      <div className="titlebox line">
        <div className="titlegroup">
          <span className="icon-tile">
            <Package />
          </span>
          <div>
            <h1>
              {nameOf(fund)} {t('rentals', 'किराया')}
            </h1>
            <p>
              {data.org[fund]} · {dateText(today())}
            </p>
          </div>
        </div>
        <button className="btn primary" onClick={() => start('add')}>
          <Plus />
          {actions.add}
        </button>
      </div>
      <div className="line section-head">
        <div className="tabs">
          {funds.map((f) => (
            <a className={fund === f ? 'sel' : ''} key={f} href={url(f + '-rentals')}>
              <FundIcon fund={f} size={20} />
              {nameOf(f)}
            </a>
          ))}
        </div>
        <button className="btn compact outline" onClick={change}>
          <RefreshCw />
          {t('Refresh', 'अपडेट')}
        </button>
      </div>
      <Notice error>{problem || error}</Notice>
      <div className="panel line rent-totals">
        {[
          [t('On rent', 'किराये पर'), current.length],
          [t('Due today', 'आज वापसी'), current.filter((x) => x.l.due === today()).length],
          [t('Overdue', 'देरी'), current.filter((x) => x.l.late).length],
          [t('Rent outstanding', 'बाकी किराया'), money(due)],
        ].map(([k, v]) => (
          <div key={k}>
            <small>{k}</small>
            <strong>{v}</strong>
          </div>
        ))}
      </div>
      <h2 className="ledger-head section-head">{t('Inventory', 'सामान')}</h2>
      {!items.length && !loading ? (
        <div className="panel empty">
          <Package />
          <strong>{t('Add your first rental item', 'किराये का पहला सामान जोड़ें')}</strong>
          <p>
            {t(
              'Set the stock and rate, then issue it to a borrower.',
              'संख्या और किराया तय करके सामान जारी करें।'
            )}
          </p>
        </div>
      ) : (
        <div className="columns">
          {items.map((i) => (
            <section className="panel stack-sm" key={i._id}>
              <div className="line">
                <h3>{i.name}</h3>
                <button className="iconbtn" aria-label={actions.edit} onClick={() => start('edit', i)}>
                  <Pencil size={18} />
                </button>
              </div>
              <p>
                {i.available} / {i.stock} {t('available', 'उपलब्ध')} · {money(i.rate)}{' '}
                {i.basis === 'day' ? t('per day', 'प्रति दिन') : t('fixed', 'तय')}
              </p>
              <button
                className="btn soft"
                disabled={!i.active || !i.available}
                onClick={() => start('issue', i)}
              >
                {i.active ? actions.issue : t('Inactive', 'बंद')}
              </button>
            </section>
          ))}
        </div>
      )}
      <div className="line ledger-head section-head">
        <h2>{t('Rental history', 'किराये का हिसाब')}</h2>
        <button className="btn outline compact" onClick={save} disabled={!rows.length}>
          <Download />
          CSV
        </button>
      </div>
      <div className="filters rental-filter">
        <input
          type="search"
          placeholder={t('Borrower, item or phone', 'नाम, सामान या मोबाइल')}
          value={search}
          onChange={(e) => find(e.target.value)}
        />
        <Select value={filter} aria-label="Rental status" onChange={(e) => pick(e.target.value)}>
          {Object.entries({
            all: t('All rentals', 'सभी'),
            active: t('On rent', 'किराये पर'),
            today: t('Due today', 'आज वापसी'),
            late: t('Overdue', 'देरी'),
            unpaid: t('Unpaid', 'बाकी'),
            returned: t('Returned', 'लौटाया'),
          }).map(([v, k]) => (
            <option key={v} value={v}>
              {k}
            </option>
          ))}
        </Select>
      </div>
      <div className="stack">
        {!rows.length && <p>{t('No matching rentals.', 'कोई रिकॉर्ड नहीं मिला।')}</p>}
        {rows.map(({ i, l }) => (
          <article key={l.id} className="panel stack-sm">
            <div className="line">
              <h3>
                {l.party} · {l.item} × {l.qty}
              </h3>
              <strong className={l.late ? 'red-text' : ''}>{state(l)}</strong>
            </div>
            <p>
              {dateText(l.start)} · {l.returned ? t('Returned', 'वापसी') : t('Due', 'लौटाना है')}{' '}
              {dateText(l.returned || l.due)} · {money(l.rate)} × {l.qty}
              {l.basis === 'day' ? ' × ' + l.days + t(' days', ' दिन') : ''}
            </p>
            <div className="line rent-totals">
              {[
                [t('Rent', 'किराया'), l.charge],
                [t('Paid', 'जमा'), l.paid],
                [t('Outstanding', 'बाकी'), l.outstanding],
              ].map(([k, v]) => (
                <div key={k}>
                  <small>{k}</small>
                  <strong>{money(v)}</strong>
                </div>
              ))}
            </div>
            <details>
              <summary>{t('Borrower & receipts', 'किरायेदार और रसीदें')}</summary>
              <p>
                {[l.phone, l.address, l.note, l.returnNote, l.cancelled?.reason].filter(Boolean).join(' · ')}
              </p>
              <small>
                {l.by} · {l.at.replace('T', ' ')} · {l.id}
              </small>
              {l.payments.map((p) => (
                <div key={p.id}>
                  <button className="link" onClick={() => receipt(p.id)}>
                    {p.id} · {money(p.type === 'expense' ? -p.paise : p.paise)}{' '}
                    {p.status === 'void' ? t('Void', 'रद्द') : ''}
                  </button>
                </div>
              ))}
            </details>
            {!l.cancelled && (
              <div className="controls">
                {l.outstanding > 0 && (
                  <button className="btn primary compact" onClick={() => start('pay', i, l)}>
                    <IndianRupee />
                    {actions.pay}
                  </button>
                )}
                {!l.returned && (
                  <>
                    <button className="btn outline compact" onClick={() => start('return', i, l)}>
                      <RotateCcw />
                      {actions.return}
                    </button>
                    <button className="btn outline compact" onClick={() => start('extend', i, l)}>
                      <Clock3 />
                      {actions.extend}
                    </button>
                    {!l.paid && (
                      <button className="btn soft-red compact" onClick={() => start('cancel', i, l)}>
                        {actions.cancel}
                      </button>
                    )}
                  </>
                )}
              </div>
            )}
          </article>
        ))}
      </div>
      {modal && (
        <RentalForm
          fund={fund}
          actions={actions}
          {...modal}
          data={data}
          close={() => edit(null)}
          done={(entry) => {
            edit(null)
            change()
            if (entry) show(entry)
          }}
        />
      )}
      {record && (
        <Receipt
          entry={record}
          user={data.user}
          whatsapp={data.whatsapp}
          close={() => show(null)}
          changed={change}
        />
      )}
    </main>
  )
}
