import { t } from '@/utils/display.js'
import { Period, CustomDates } from '@/components/Period.jsx'
import { Metrics } from '@/components/Metrics.jsx'
import { DonateButton, ReportsButton } from '@/components/Actions.jsx'
import { FundCards } from '@/components/FundCards.jsx'

export function Overview({ data, range, setRange }) {
  return (
    <main className="wrap">
      <section className="hero">
        <div className="hero-copy">
          <h1>
            {t('Masjid & Madrasa', 'मस्जिद और मदरसा')}
            <br />
            <em>{t('Community Fund', 'सामुदायिक फंड')}</em>
          </h1>
          <p>
            {t(
              'Track income, expenses and the balance of our Masjid and Madrasa in one place.',
              'हमारी मस्जिद और मदरसे की आमदनी, खर्च और बची हुई रकम एक ही जगह देखें।'
            )}
          </p>
          <div className="controls">
            <DonateButton />
            <ReportsButton />
          </div>
        </div>
      </section>
      <section className="overview">
        <div className="line section-head">
          <h2>{t('Financial overview', 'वित्तीय विवरण')}</h2>
          {data.showMonths && <Period {...{ range, setRange }} />}
        </div>
        {data.showMonths && <CustomDates {...{ range, setRange }} />}
        <Metrics values={data.report.all} period={range.period} />
      </section>
      {data.report.masjid && Object.keys(data.report.all).length > 0 && (
        <section className="break-section">
          <div className="section-head line">
            <h2>{t('Fund breakdown', 'फंड का विवरण')}</h2>
          </div>
          <FundCards report={data.report} period={range.period} />
        </section>
      )}
    </main>
  )
}
