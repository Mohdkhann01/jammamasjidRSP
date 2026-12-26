import { funds, t, nameOf, kindOf, url, money } from '@/utils/display.js'
import { FundIcon } from '@/components/Controls.jsx'

function FundCard({ fund, values, period, manage }) {
  return (
    <article className="fund-card panel">
      <div className="line">
        <h3 className="icon-heading">
          <span className="icon-tile">
            <FundIcon fund={fund} size={26} />
          </span>
          {nameOf(fund)} {t('fund', 'फंड')}
        </h3>
        {!manage && (
          <a className="link" href={url(fund)}>
            {t('View details', 'विवरण देखें')}
          </a>
        )}
      </div>
      <div className="breakdown">
        {Object.entries(values).map(([k, x]) => (
          <div key={k} className={'value ' + k}>
            <span>{k === 'balance' && period !== 'all' ? t('Net change', 'शुद्ध बदलाव') : kindOf(k)}</span>
            <strong className={money(x).length > 7 ? 'long' : ''}>{money(x)}</strong>
          </div>
        ))}
      </div>
      {manage && (
        <div className="controls">
          {['income', 'expense'].map((k) => (
            <a key={k} href={url(fund + '-' + k)} className={'btn ' + (k === 'income' ? 'soft' : 'soft-red')}>
              {kindOf(k)}
            </a>
          ))}
          <a className="btn outline" href={url(fund + '-rentals')}>
            {t('Rentals', 'किराया')}
          </a>
        </div>
      )}
    </article>
  )
}
export function FundCards({ report, period, manage = false }) {
  return (
    <div className="columns">
      {funds
        .filter((f) => report[f] && Object.keys(report[f]).length)
        .map((f) => (
          <FundCard key={f} fund={f} values={report[f]} period={period} manage={manage} />
        ))}
    </div>
  )
}
