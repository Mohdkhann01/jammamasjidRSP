import { useState } from 'react'
import {
  Languages,
  LayoutDashboard,
  LockKeyhole,
  LogOut,
  MapPin,
  Menu,
  Package,
  ReceiptText,
  Settings,
  ShieldCheck,
  X,
} from 'lucide-react'
import { api } from '@/api/client.js'
import { defaults, page, isStaff, hindi, t, titles, url } from '@/utils/display.js'
import { Notice } from '@/components/Controls.jsx'

export function Brand({ org = defaults }) {
  return (
    <a href="/" className="brand">
      <img src="/mark.svg" width="47" height="47" alt="" />
      <span>
        <strong>{hindi && org.masjid === defaults.masjid ? 'सुन्नी जामा मस्जिद' : org.masjid}</strong>
        <small>
          <MapPin size={13} />
          {hindi && org.village === defaults.village ? 'रुआज़ा सैफ़ान पट्टी' : org.village}
        </small>
      </span>
    </a>
  )
}
export function Header({ data }) {
  const [mobile, setMobile] = useState(false),
    [error, setError] = useState('')
  const logout = async () => {
    try {
      await api('logout', {})
      location.href = '/'
    } catch (e) {
      setError(e.message)
    }
  }
  const menu = ['index', 'masjid', 'madrasa', 'reports', 'verify']
  return (
    <>
      <header>
        <div className="wrap header-inner">
          <Brand org={data?.org} />
          <nav aria-label="Public" className={mobile ? 'open' : ''}>
            {menu.map((key) => (
              <a key={key} href={url(key)} aria-current={page === key ? 'page' : undefined}>
                {titles[key]}
              </a>
            ))}
            <a className="mobile-only" href={url('donate')}>
              {titles.donate}
            </a>
            <a
              className="mobile-only"
              href={url(data?.user?.role === 'viewer' ? 'reports' : data?.user ? 'admin' : 'login')}
            >
              {data?.user?.role === 'viewer' ? titles.reports : data?.user ? titles.admin : titles.login}
            </a>
          </nav>
          <div className="utilities">
            <button
              className="lang"
              title={t('Switch to Hindi', 'Switch to English')}
              onClick={() => {
                localStorage.setItem('sjm-language', t('hi', 'en'))
                location.reload()
              }}
            >
              <Languages size={19} />
              {t('हिन्दी', 'English')}
            </button>
            {isStaff || data?.user?.role === 'viewer' ? (
              <button className="btn outline" aria-label={t('Sign out', 'लॉग आउट')} onClick={logout}>
                <LogOut />
                {t('Sign out', 'लॉग आउट')}
              </button>
            ) : (
              <a
                className="btn primary login-link"
                href={url(data?.user?.role === 'viewer' ? 'reports' : data?.user ? 'admin' : 'login')}
              >
                {data?.user ? <LayoutDashboard /> : <LockKeyhole />}
                {data?.user?.role === 'viewer' ? titles.reports : data?.user ? titles.admin : titles.login}
              </a>
            )}
            <button
              aria-expanded={mobile}
              aria-label={t('Menu', 'मेन्यू')}
              className="iconbtn mobile-only"
              onClick={() => setMobile(!mobile)}
            >
              {mobile ? <X /> : <Menu />}
            </button>
          </div>
        </div>
      </header>
      {isStaff && data?.user && (
        <div className="subnav">
          <nav className="wrap" aria-label="Committee">
            {['admin', 'receipts', 'masjid-rentals', 'settings'].map((k, i) => {
              const Icon = [LayoutDashboard, ReceiptText, Package, Settings][i]
              return (
                <a
                  key={k}
                  href={url(k)}
                  aria-current={
                    page === k || (k === 'masjid-rentals' && page === 'madrasa-rentals') ? 'page' : undefined
                  }
                >
                  <Icon size={17} />
                  {titles[k]}
                </a>
              )
            })}
            <span>{data.user.name}</span>
          </nav>
        </div>
      )}
      <Notice error>{error}</Notice>
      {data?.test && (
        <div className="previewbar">
          {t('Razorpay test mode · No real payments', 'टेस्ट मोड · असली भुगतान नहीं')}
        </div>
      )}
    </>
  )
}
export function Footer({ data }) {
  return (
    <footer>
      <div className="wrap line">
        <Brand org={data?.org} />
        <span>{t('Accounts in INR · India Standard Time', 'खाते भारतीय रुपये में · भारतीय समय')}</span>
        <a href={url(data?.user?.role === 'viewer' ? 'reports' : data?.user ? 'admin' : 'login')}>
          <ShieldCheck size={18} />
          {data?.user?.role === 'viewer' ? titles.reports : data?.user ? titles.admin : titles.login}
        </a>
      </div>
    </footer>
  )
}
