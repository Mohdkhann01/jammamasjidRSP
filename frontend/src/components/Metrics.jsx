import { TrendingDown, TrendingUp, Wallet } from 'lucide-react'
import { t, money } from '@/utils/display.js'
import { Notice } from '@/components/Controls.jsx'

export function Metrics({ values, period = 'all' }) {
  if (!values || !Object.keys(values).length)
    return (
      <Notice>
        {t(
          'The committee has not published totals for this account.',
          'समिति ने इस खाते के आँकड़े प्रकाशित नहीं किए हैं।'
        )}
      </Notice>
    )
  const names = {
    income: t('Total income', 'कुल आमदनी'),
    expense: t('Total expenses', 'कुल खर्च'),
    balance: period === 'all' ? t('Current balance', 'कुल शेष') : t('Net change', 'शुद्ध बदलाव'),
  }
  return (
    <div className="metrics">
      {['income', 'expense', 'balance']
        .filter((k) => values[k] !== undefined)
        .map((k) => {
          const Icon = { income: TrendingUp, expense: TrendingDown, balance: Wallet }[k]
          return (
            <div key={k} className={'metric ' + k}>
              <span className="metric-icon">
                <Icon size={27} />
              </span>
              <div>
                <span>{names[k]}</span>
                <strong className={money(values[k]).length > 8 ? 'smallamount' : ''}>
                  {money(values[k])}
                </strong>
              </div>
            </div>
          )
        })}
    </div>
  )
}
