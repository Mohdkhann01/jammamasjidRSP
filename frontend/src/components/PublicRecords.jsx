import { useState } from 'react'
import { funds, t, nameOf, kindOf, url, money, dateText } from '@/utils/display.js'
import { useData } from '@/hooks/useData.js'
import { Notice } from '@/components/Controls.jsx'
import { CSVButton } from '@/components/ReportTools.jsx'

function RecordTable({ title, headers, rows, data, range, fund, kind }) {
  const [search, find] = useState(''),
    [page, go] = useState(1)
  const listed = rows.filter((r) =>
    r.slice(0, headers.length).join(' ').toLowerCase().includes(search.toLowerCase())
  )
  const n = Math.max(1, Math.ceil(listed.length / 12)),
    current = Math.min(n, page)
  return (
    <section className="panel monthly activity">
      <div className="line">
        <h3>{title}</h3>
        <div className="controls">
          <input
            type="search"
            value={search}
            onChange={(e) => {
              find(e.target.value)
              go(1)
            }}
            placeholder={t('Search', 'खोजें')}
            aria-label={title}
          />
          <CSVButton {...{ data, range, fund, kind }} disabled={!rows.length} />
        </div>
      </div>
      {!listed.length ? (
        <p>{t('No matching records.', 'कोई रिकॉर्ड नहीं मिला।')}</p>
      ) : (
        <div className="table-frame">
          <table>
            <thead>
              <tr>
                {headers.map((k) => (
                  <th key={k}>{k}</th>
                ))}
                {listed.some((r) => r[headers.length]) && <th>{t('Payment', 'भुगतान')}</th>}
              </tr>
            </thead>
            <tbody>
              {listed.slice((current - 1) * 12, current * 12).map((r, i) => (
                <tr key={i}>
                  {r.map((cell, j) => (
                    <td key={j} data-label={headers[j] || t('Payment', 'भुगतान')}>
                      {cell}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {n > 1 && (
        <div className="line pages">
          <button className="link" onClick={() => go(current - 1)} disabled={current <= 1}>
            {t('Previous', 'पिछला')}
          </button>
          {current} / {n}
          <button className="link" disabled={current >= n} onClick={() => go(current + 1)}>
            {t('Next', 'अगला')}
          </button>
        </div>
      )}
    </section>
  )
}
export function PublicRecords({ fund, range, data }) {
  const response = useData('activity?' + new URLSearchParams({ from: range.from || '', to: range.to || '' }))
  const result = response.data
  if (response.error) return <Notice error>{response.error}</Notice>
  if (!result?.visible) return null
  const rows = result.items.filter((e) => fund === 'all' || e.fund === fund)
  const options = fund === 'all' ? funds : [fund]
  const inventories = options.flatMap((f) => (result.rentals[f] || []).map((i) => ({ ...i, fund: f })))
  const loans = inventories.flatMap((i) => i.loans.map((l) => ({ ...l, fund: i.fund })))
  return (
    <>
      <RecordTable
        title={t('Income & expense register', 'आमदनी और खर्च की बही')}
        {...{ data, range, fund }}
        kind="entries"
        headers={[
          t('Date', 'तारीख'),
          t('Fund', 'फंड'),
          t('Type', 'प्रकार'),
          t('Name', 'नाम'),
          t('Purpose', 'कारण'),
          t('Method', 'तरीका'),
          t('Amount', 'राशि'),
        ]}
        rows={rows.map((e) => [
          dateText(e.when) + ' ' + e.when.slice(11),
          nameOf(e.fund),
          kindOf(e.type),
          e.party,
          e.purpose,
          e.mode,
          money(e.paise),
        ])}
      />
      {options.some((f) => result.rentals[f]) && (
        <>
          <RecordTable
            title={t('Rental stock today', 'आज का किराये का सामान')}
            {...{ data, range, fund }}
            kind="stock"
            headers={[
              t('Fund', 'फंड'),
              t('Item', 'सामान'),
              t('Stock', 'कुल'),
              t('Available', 'उपलब्ध'),
              t('Rate', 'दर'),
            ]}
            rows={inventories.map((i) => [
              nameOf(i.fund),
              i.name,
              i.stock,
              i.active ? i.available : 0,
              money(i.rate) + (i.basis === 'day' ? t(' / day', ' / दिन') : t(' fixed', ' तय')),
            ])}
          />
          <RecordTable
            title={t('Rental register · all dates', 'किराया रजिस्टर · सभी तारीखें')}
            {...{ data, range, fund }}
            kind="rentals"
            headers={[
              t('Fund', 'फंड'),
              t('Borrower', 'किरायेदार'),
              t('Item', 'सामान'),
              t('Issued', 'जारी'),
              t('Return / due', 'वापसी'),
              t('Rent', 'किराया'),
              t('Paid', 'जमा'),
              t('Due', 'बाकी'),
            ]}
            rows={loans.map((l) => [
              nameOf(l.fund),
              l.party,
              l.item + ' × ' + l.qty,
              dateText(l.start),
              (l.returned ? t('Returned ', 'लौटाया ') : l.late ? t('Overdue ', 'देरी ') : t('Due ', 'देय ')) +
                dateText(l.returned || l.due),
              money(l.charge),
              money(l.paid),
              money(l.outstanding),
              l.outstanding > 0 && data.donations ? (
                <a className="link" href={url('donate') + '?fund=' + l.fund + '&rent=' + l.id}>
                  {t('Pay rent', 'किराया दें')}
                </a>
              ) : null,
            ])}
          />
        </>
      )}
    </>
  )
}
