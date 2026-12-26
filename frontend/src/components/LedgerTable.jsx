import { useState, useEffect } from 'react'
import { Download, ReceiptText, Search } from 'lucide-react'
import { api } from '@/api/client.js'
import { funds, types, t, nameOf, kindOf, url, money, dateText } from '@/utils/display.js'
import { saveBlob } from '@/utils/downloads.js'
import { useData } from '@/hooks/useData.js'
import { Notice, Select } from '@/components/Controls.jsx'
import { Receipt } from '@/components/Receipt.jsx'
import { EntryForm } from '@/components/EntryForm.jsx'

export function LedgerTable({
  fund = '',
  type = '',
  range,
  data,
  refresh,
  adding = false,
  closeForm,
  compact = false,
}) {
  const [text, search] = useState(''),
    [filter, setFilter] = useState({ fund, type, status: '', search: '' }),
    [current, go] = useState(1)
  const [revision, change] = useState(0),
    [receipt, show] = useState(null),
    [error, fail] = useState('')
  const query = new URLSearchParams({ ...filter, from: range.from || '', to: range.to || '' })
  const result = useData('entries?' + query + '&page=' + current, revision)
  const update = (values) => {
    setFilter((prev) => ({ ...prev, ...values }))
    go(1)
  }
  const changed = () => {
    change((n) => n + 1)
    refresh()
  }
  const showReceipt = (e) => {
    closeForm?.()
    show(e)
    changed()
  }
  const items = result.data?.items || []
  const download = async () => {
    try {
      saveBlob(await api('export?' + query), 'SJM-ledger.csv')
    } catch (e) {
      fail(e.message)
    }
  }
  useEffect(() => {
    go(1)
  }, [range])
  useEffect(() => {
    const timer = setTimeout(() => update({ search: text.trim() }), 300)
    return () => clearTimeout(timer)
  }, [text])
  return (
    <section className="panel monthly ledger">
      <div className="line">
        <h3>{compact ? t('Recent entries', 'हाल की एंट्री') : t('Transaction ledger', 'लेन-देन की बही')}</h3>
        {compact ? (
          <a className="link" href={url('receipts')}>
            {t('View all', 'सभी देखें')}
          </a>
        ) : (
          <button onClick={download} className="btn outline compact" disabled={!items.length}>
            <Download />
            CSV
          </button>
        )}
      </div>
      {!compact && (
        <div className="filters">
          <div className="input-icon">
            <Search size={17} />
            <input
              type="search"
              maxLength={80}
              placeholder={t('Name, receipt, mobile or purpose', 'नाम, रसीद, फोन या उद्देश्य')}
              aria-label="Search ledger"
              value={text}
              onChange={(e) => search(e.target.value)}
            />
          </div>
          {!fund && (
            <Select
              aria-label="Account"
              value={filter.fund}
              onChange={(e) => update({ fund: e.target.value })}
            >
              <option value="">{t('All accounts', 'सभी खाते')}</option>
              {funds.map((f) => (
                <option key={f} value={f}>
                  {nameOf(f)}
                </option>
              ))}
            </Select>
          )}
          {!type && (
            <Select aria-label="Type" value={filter.type} onChange={(e) => update({ type: e.target.value })}>
              <option value="">{t('All types', 'सभी प्रकार')}</option>
              {types.map((k) => (
                <option key={k} value={k}>
                  {kindOf(k)}
                </option>
              ))}
            </Select>
          )}
          <Select
            aria-label="Status"
            value={filter.status}
            onChange={(e) => update({ status: e.target.value })}
          >
            <option value="">{t('All statuses', 'सभी स्थिति')}</option>
            <option value="posted">{t('Recorded', 'दर्ज')}</option>
            <option value="void">{t('Voided', 'रद्द')}</option>
          </Select>
        </div>
      )}
      <Notice error>{error || result.error}</Notice>
      {items.length ? (
        <div className="table-frame">
          <table>
            <thead>
              <tr>
                {[
                  t('Date', 'तारीख'),
                  t('Receipt / voucher', 'रसीद / वाउचर'),
                  t('Name / source', 'नाम / स्रोत'),
                  t('Purpose', 'उद्देश्य'),
                  t('Method', 'तरीका'),
                  t('Amount', 'राशि'),
                  t('Details', 'विवरण'),
                ].map((h) => (
                  <th key={h}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {items.slice(0, compact ? 5 : 15).map((e) => (
                <tr key={e.id} className={e.status === 'void' ? 'void' : ''}>
                  <td>
                    {dateText(e.when)}
                    <small>{e.when.slice(11)} IST</small>
                  </td>
                  <td>
                    <button className="link" onClick={() => show(e)}>
                      {e.id}
                    </button>
                    <small>
                      {nameOf(e.fund)} · {e.status === 'void' ? t('Voided', 'रद्द') : kindOf(e.type)}
                    </small>
                  </td>
                  <td>{e.party}</td>
                  <td>{e.purpose}</td>
                  <td>{e.mode}</td>
                  <td className={'num ' + e.type}>
                    {e.type === 'income' ? '+' : '−'}
                    {money(e.paise)}
                  </td>
                  <td>
                    <button className="iconbtn" title={t('View receipt', 'रसीद देखें')} onClick={() => show(e)}>
                      <ReceiptText size={19} />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        !result.error && (
          <div className="empty">
            <ReceiptText />
            <strong>
              {result.loading
                ? t('Loading…', 'लोड हो रहा है…')
                : t('No matching entries', 'कोई एंट्री नहीं मिली')}
            </strong>
            <p>
              {t(
                'Recorded transactions for the selected period will appear here.',
                'चुनी गई अवधि के लेन-देन यहाँ दिखेंगे।'
              )}
            </p>
          </div>
        )
      )}
      {!compact && result.data?.count > 15 && (
        <div className="line pages">
          <button className="btn outline compact" disabled={current === 1} onClick={() => go(current - 1)}>
            {t('Previous', 'पिछला')}
          </button>
          <span>
            {current} / {Math.ceil(result.data.count / 15)}
          </span>
          <button
            className="btn outline compact"
            disabled={current * 15 >= result.data.count}
            onClick={() => go(current + 1)}
          >
            {t('Next', 'अगला')}
          </button>
        </div>
      )}
      {adding && <EntryForm fund={fund} type={type} close={closeForm} saved={showReceipt} data={data} />}
      {receipt && (
        <Receipt
          entry={receipt}
          user={data.user}
          close={() => show(null)}
          whatsapp={data.whatsapp}
          changed={changed}
        />
      )}
    </section>
  )
}
