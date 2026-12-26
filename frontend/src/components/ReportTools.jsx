import { useState, useEffect } from 'react'
import { Download, FileDown } from 'lucide-react'
import { api } from '@/api/client.js'
import { page, isStaff, t, url, today, monthText } from '@/utils/display.js'
import { saveBlob } from '@/utils/downloads.js'
import { Notice, Select } from '@/components/Controls.jsx'

export function CSVButton({ data, range, fund, kind, disabled }) {
  const [busy, setBusy] = useState(false),
    [error, fail] = useState('')
  if (!data.user) return null
  async function save() {
    setBusy(true)
    fail('')
    try {
      const query = new URLSearchParams({ kind, from: range.from || '', to: range.to || '', fund })
      saveBlob(await api('report/csv?' + query), fund + '-' + kind + '.csv')
    } catch (e) {
      if (e.status === 401) location.assign(url('login') + '?next=' + page)
      else fail(e.message)
    } finally {
      setBusy(false)
    }
  }
  return (
    <>
      <button
        className="btn outline compact"
        disabled={disabled || busy}
        onClick={save}
        title={t('Download all rows in this report', 'रिपोर्ट की सभी पंक्तियाँ डाउनलोड करें')}
      >
        <Download />
        CSV
      </button>
      <Notice error>{error}</Notice>
    </>
  )
}
function reportMonths(months) {
  const date = new Date(today().slice(0, 7) + '-01T12:00:00Z')
  const recent = Array.from({ length: 12 }, () => {
    const ym = date.toISOString().slice(0, 7)
    date.setUTCMonth(date.getUTCMonth() - 1)
    return ym
  })
  return [...new Set([...recent, ...months.map((m) => m.month)])].sort().reverse()
}
export function ReportTools({ data, fund = 'all', type = '', range = {} }) {
  const [month, choose] = useState(''),
    [busy, wait] = useState(false),
    [error, fail] = useState('')
  useEffect(() => choose(''), [range, fund])
  if (!Object.keys(data.report[fund] || {}).length) return null
  if (!data.user)
    return (
      <div className="reporttools">
        <div className="controls">
          <a className="btn outline compact" href={url('login') + '?next=' + page}>
            <FileDown />
            {t('Log in to download PDF or CSV', 'PDF या CSV डाउनलोड के लिए लॉग इन करें')}
          </a>
        </div>
      </div>
    )
  async function download() {
    wait(true)
    fail('')
    try {
      let from = range.from || '',
        to = range.to || ''
      if (month) {
        from = month + '-01'
        const date = new Date(from + 'T12:00:00Z')
        date.setUTCMonth(date.getUTCMonth() + 1, 0)
        to = date.toISOString().slice(0, 10)
      }
      const path = (isStaff ? 'staff/' : '') + 'report/pdf?' + new URLSearchParams({ from, to, fund, type })
      saveBlob(
        await api(path),
        ['SJM', fund, type, month || [from, to].filter(Boolean).join('_') || 'total']
          .filter(Boolean)
          .join('-') + '.pdf'
      )
    } catch (e) {
      if (e.status === 401) location.assign(url('login') + '?next=' + page)
      else fail(e.message)
    } finally {
      wait(false)
    }
  }
  return (
    <div className="reporttools">
      <div className="controls">
        {(isStaff || data.showMonths) && (
          <Select
            value={month}
            aria-label={t('PDF month', 'PDF महीना')}
            onChange={(e) => choose(e.target.value)}
          >
            <option value="">
              {range.period === 'all' ? t('Total report', 'कुल रिपोर्ट') : t('Selected dates', 'चुनी तारीखें')}
            </option>
            {reportMonths(data.report.months).map((m) => (
              <option key={m} value={m}>
                {monthText(m)}
              </option>
            ))}
          </Select>
        )}
        <button className="btn outline compact" disabled={busy} onClick={download}>
          <FileDown />
          {busy ? t('Creating…', 'बन रही है…') : t('Download PDF', 'PDF डाउनलोड')}
        </button>
      </div>
      <Notice error>{error}</Notice>
    </div>
  )
}
