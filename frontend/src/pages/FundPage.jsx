import { useState } from 'react'
import { ChartNoAxesCombined, FileText, Printer } from 'lucide-react'
import { funds, page, t, nameOf, kindOf, money, monthText } from '@/utils/display.js'
import { Notice, FundIcon, Select } from '@/components/Controls.jsx'
import { Period, CustomDates } from '@/components/Period.jsx'
import { Metrics } from '@/components/Metrics.jsx'
import { DonateButton } from '@/components/Actions.jsx'
import { FundCards } from '@/components/FundCards.jsx'
import { CSVButton, ReportTools } from '@/components/ReportTools.jsx'
import { PublicRecords } from '@/components/PublicRecords.jsx'

function Monthly({ data, fund = 'all', reportPage = false, range = {} }) {
  const months = data.report.months.filter((m) => m[fund] && Object.values(m[fund]).some((n) => n !== 0))
  const keys = Object.keys(data.report[fund] || {})
  if (!keys.length || data.showMonths === false)
    return reportPage ? (
      <Notice>{t('Monthly figures are currently private.', 'महीने के आँकड़े अभी निजी हैं।')}</Notice>
    ) : null
  const header = [
    t('Month', 'महीना'),
    ...keys.map((k) => (k === 'balance' ? t('Net change', 'शुद्ध बदलाव') : kindOf(k))),
  ]
  return (
    <section className="panel monthly">
      <div className="line">
        <h3>{t('Monthly summary', 'महीने का सारांश')}</h3>
        {data.user && (
          <div className="controls">
            <button className="btn outline compact" onClick={() => window.print()}>
              <Printer />
              {t('Print', 'प्रिंट')}
            </button>
            <CSVButton {...{ data, range, fund }} kind="monthly" disabled={!months.length} />
          </div>
        )}
      </div>
      {months.length ? (
        <div className="table-frame">
          <table>
            <thead>
              <tr>
                {header.map((h) => (
                  <th key={h}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {months.map((r) => (
                <tr key={r.month}>
                  <td>{monthText(r.month)}</td>
                  {keys.map((k) => (
                    <td className={'num ' + k} key={k}>
                      {money(r[fund][k])}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="empty">
          <ChartNoAxesCombined />
          <strong>{t('No published activity in this period', 'इस अवधि में कोई लेन-देन प्रकाशित नहीं हुआ')}</strong>
          <p>
            {t(
              'Monthly totals will appear here when entries are recorded and published.',
              'प्रकाशित लेन-देन का मासिक हिसाब यहाँ दिखेगा।'
            )}
          </p>
        </div>
      )}
    </section>
  )
}
export function FundPage({ data, range, setRange }) {
  const reportPage = page === 'reports'
  const [chosen, choose] = useState('all')
  const fund = reportPage ? (data.report[chosen] ? chosen : 'all') : page
  return (
    <main className="wrap">
      <div className="titlebox line">
        <div className="titlegroup">
          <span className="icon-tile">{reportPage ? <FileText /> : <FundIcon fund={fund} size={32} />}</span>
          <div>
            <h1>
              {reportPage ? t('Financial reports', 'वित्तीय रिपोर्ट') : nameOf(fund) + ' ' + t('fund', 'फंड')}
            </h1>
            <p>
              {reportPage
                ? data.org.masjid + ' · ' + data.org.village
                : data.org[fund] + ' · ' + data.org.village}
            </p>
          </div>
        </div>
        {!reportPage && <DonateButton fund={fund} />}
      </div>
      <div className="line section-head">
        <h2>{t('Financial overview', 'वित्तीय विवरण')}</h2>
        <div className="controls">
          {reportPage && data.report.masjid && (
            <Select value={fund} onChange={(e) => choose(e.target.value)} aria-label={t('Account', 'खाता')}>
              <option value="all">{t('Both funds', 'दोनों फंड')}</option>
              {funds.map((f) => (
                <option value={f} key={f}>
                  {nameOf(f)}
                </option>
              ))}
            </Select>
          )}
          {data.showMonths && <Period {...{ range, setRange }} />}
        </div>
      </div>
      {data.showMonths && <CustomDates {...{ range, setRange }} />}
      <Metrics values={data.report[fund]} period={range.period} />
      <ReportTools {...{ data, range, fund }} />
      <Monthly range={range} data={data} fund={fund} reportPage={reportPage} />
      {reportPage && fund === 'all' && <FundCards report={data.report} period={range.period} />}
      <PublicRecords {...{ fund, data, range }} />
    </main>
  )
}
