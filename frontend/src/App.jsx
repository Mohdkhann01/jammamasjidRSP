import { Ledger } from '@/pages/admin/Ledger.jsx'
import { useState } from 'react'
import { page, isStaff, t } from '@/utils/display.js'
import { useData } from '@/hooks/useData.js'
import { Notice } from '@/components/Controls.jsx'
import { Header, Footer } from '@/components/Layout.jsx'
import { Overview } from '@/pages/Overview.jsx'
import { FundPage } from '@/pages/FundPage.jsx'
import { Donate } from '@/pages/Donate.jsx'
import { Verify } from '@/pages/Verify.jsx'
import { Login } from '@/pages/Login.jsx'
import { Dashboard } from '@/pages/admin/Dashboard.jsx'
import { SettingsPage } from '@/pages/admin/Settings.jsx'
import { Rentals } from '@/pages/admin/Rentals.jsx'

export function App() {
  const [range, setRange] = useState({ period: 'all' }),
    [revision, bump] = useState(0)
  const refresh = () => bump((n) => n + 1)
  const query = new URLSearchParams({ from: range.from || '', to: range.to || '' })
  const { data, error, loading } = useData((isStaff ? 'staff?' : 'public?') + query, revision)
  const Page =
    {
      index: Overview,
      verify: Verify,
      'masjid-rentals': Rentals,
      'madrasa-rentals': Rentals,
      masjid: FundPage,
      madrasa: FundPage,
      reports: FundPage,
      donate: Donate,
      login: Login,
      admin: Dashboard,
      settings: SettingsPage,
    }[page] || Ledger
  return (
    <>
      <Header data={data} />
      {error ? (
        <main className="wrap stack">
          <Notice error>{error}</Notice>
          <button
            className="btn outline"
            onClick={() => {
              setRange({ period: 'all' })
              refresh()
            }}
          >
            {t('Try again', 'फिर कोशिश करें')}
          </button>
        </main>
      ) : data ? (
        <Page {...{ data, range, setRange, refresh }} />
      ) : (
        <main aria-busy={loading} className="wrap loading">
          <img src="/mark.svg" alt={t('Loading', 'लोड हो रहा है')} width="64" />
        </main>
      )}
      <Footer data={data} />
    </>
  )
}
