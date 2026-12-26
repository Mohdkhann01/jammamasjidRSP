import { useState } from 'react'
import { Plus, ReceiptText } from 'lucide-react'
import { funds, types, page, t, nameOf, kindOf, url } from '@/utils/display.js'
import { FundIcon } from '@/components/Controls.jsx'
import { Period, CustomDates } from '@/components/Period.jsx'
import { Metrics } from '@/components/Metrics.jsx'
import { LedgerTable } from '@/components/LedgerTable.jsx'
import { ReportTools } from '@/components/ReportTools.jsx'

export function Ledger({ data, refresh, range, setRange }) {
  const [account, direction] = page.split('-')
  const fund = page === 'receipts' ? '' : account,
    type = direction || ''
  const [adding, add] = useState(false)
  const prefix = fund ? nameOf(fund) + ' ' + kindOf(type) : t('Receipts & vouchers', 'रसीदें और वाउचर')
  return (
    <main className="wrap">
      <div className="line titlebox">
        <div className="titlegroup">
          <span className="icon-tile">{fund ? <FundIcon fund={fund} /> : <ReceiptText />}</span>
          <div>
            <h1>{prefix}</h1>
            <p>
              {fund ? data.org[fund] : data.org.masjid} · {data.org.village}
            </p>
          </div>
        </div>
        <button className={'btn ' + (type === 'expense' ? 'red' : 'primary')} onClick={() => add(true)}>
          <Plus />
          {type === 'income'
            ? t('Add income', 'आमदनी जोड़ें')
            : type === 'expense'
              ? t('Add expense', 'खर्च जोड़ें')
              : t('New entry', 'नई एंट्री')}
        </button>
      </div>
      <div className="line account-tabs">
        <div className="tabs">
          {funds.flatMap((f) =>
            types.map((k) => (
              <a key={f + k} className={k === type && f === fund ? 'sel' : ''} href={url(f + '-' + k)}>
                {nameOf(f)} {kindOf(k)}
              </a>
            ))
          )}
        </div>
        <Period {...{ range, setRange }} />
      </div>
      <CustomDates {...{ range, setRange }} />
      {fund && <Metrics values={data.report[fund]} period={range.period} />}
      <div className="line">
        {fund && (
          <a className="btn outline compact" href={url(fund + '-rentals')}>
            {nameOf(fund)} {t('rentals', 'किराया')}
          </a>
        )}
        <ReportTools {...{ data, range, type }} fund={fund || 'all'} />
      </div>
      <LedgerTable {...{ data, refresh, fund, type, range, adding }} closeForm={() => add(false)} />
    </main>
  )
}
