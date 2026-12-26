import { CalendarDays } from 'lucide-react'
import { t, today } from '@/utils/display.js'
import { Select } from '@/components/Controls.jsx'

export function periodRange(period) {
  const day = today(),
    year = day.slice(0, 4),
    month = day.slice(0, 7)
  const prev = new Date(day + 'T12:00:00Z')
  prev.setUTCDate(0)
  if (period === 'today') return { from: day, to: day }
  if (period === 'current') return { from: month + '-01', to: day }
  if (period === 'previous')
    return { from: prev.toISOString().slice(0, 7) + '-01', to: prev.toISOString().slice(0, 10) }
  if (period === 'year') return { from: year + '-01-01', to: day }
  if (period === 'fy')
    return { from: Number(year) - (Number(day.slice(5, 7)) < 4 ? 1 : 0) + '-04-01', to: day }
  return {}
}
export function Period({ range, setRange }) {
  return (
    <div className="period">
      <Select
        icon={CalendarDays}
        value={range.period}
        onChange={(e) => {
          const p = e.target.value
          setRange({ period: p, ...periodRange(p) })
        }}
        aria-label={t('Time period', 'समय अवधि')}
      >
        <option value="all">{t('All time', 'अब तक')}</option>
        <option value="today">{t('Today', 'आज')}</option>
        <option value="current">{t('This month', 'इस महीने')}</option>
        <option value="previous">{t('Last month', 'पिछले महीने')}</option>
        <option value="year">{t('This year', 'इस साल')}</option>
        <option value="fy">{t('Financial year', 'वित्तीय वर्ष')}</option>
        <option value="custom">{t('Custom dates', 'तारीख चुनें')}</option>
      </Select>
    </div>
  )
}
export function CustomDates({ range, setRange }) {
  if (range.period !== 'custom') return null
  return (
    <div className="date-row">
      <label>
        {t('From', 'से')}
        <input
          type="date"
          max={range.to || today()}
          value={range.from || ''}
          onChange={(e) => setRange({ ...range, from: e.target.value })}
        />
      </label>
      <label>
        {t('To', 'तक')}
        <input
          type="date"
          min={range.from}
          max={today()}
          value={range.to || ''}
          onChange={(e) => setRange({ ...range, to: e.target.value })}
        />
      </label>
    </div>
  )
}
