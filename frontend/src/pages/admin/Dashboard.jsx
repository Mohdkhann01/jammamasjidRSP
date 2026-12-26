import { t } from '@/utils/display.js'
import { Period, CustomDates } from '@/components/Period.jsx'
import { Metrics } from '@/components/Metrics.jsx'
import { FundCards } from '@/components/FundCards.jsx'
import { LedgerTable } from '@/components/LedgerTable.jsx'
import { ReportTools } from '@/components/ReportTools.jsx'

export function Dashboard({ data, range, setRange, refresh }) {
  return (
    <main className="wrap">
      <div className="line titlebox">
        <div>
          <h1>{t('Committee dashboard', 'समिति डैशबोर्ड')}</h1>
          <p>
            {data.org.masjid} · {data.org.village}
          </p>
        </div>
        <Period {...{ range, setRange }} />
      </div>
      <CustomDates {...{ range, setRange }} />
      <Metrics values={data.report.all} period={range.period} />
      <div className="line section-head ledger-head">
        <h2>{t('Manage accounts', 'खातों का प्रबंधन')}</h2>
      </div>
      <FundCards report={data.report} period={range.period} manage />
      <ReportTools {...{ data, range }} />
      <LedgerTable data={data} refresh={refresh} range={range} compact />
    </main>
  )
}
