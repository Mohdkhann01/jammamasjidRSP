import { useState } from 'react'
import { LockKeyhole } from 'lucide-react'
import { api } from '@/api/client.js'
import { t, titles, url } from '@/utils/display.js'
import { Notice, Secret } from '@/components/Controls.jsx'

export function Login({ data }) {
  const [busy, setBusy] = useState(false),
    [error, showError] = useState('')
  async function login(ev) {
    ev.preventDefault()
    setBusy(true)
    showError('')
    try {
      const current = await api('login', Object.fromEntries(new FormData(ev.currentTarget)))
      const dest = new URLSearchParams(location.search).get('next')
      location.replace(
        url(
          ['reports', 'masjid', 'madrasa'].includes(dest)
            ? dest
            : current.role === 'admin'
              ? 'admin'
              : 'reports'
        )
      )
    } catch (err) {
      showError(err.message)
      setBusy(false)
    }
  }
  return (
    <main className="wrap login">
      <div className="login-art" />
      <div className="login-form">
        <span className="icon-tile">
          <LockKeyhole />
        </span>
        <h1>{t('Account login', 'खाता लॉग इन')}</h1>
        <p>
          {data.org.masjid} · {data.org.village}
        </p>
        {!data.user && (
          <p>
            {t(
              'For a download login, ask the committee for a viewer account. Donations and rent payments are open to guests.',
              'रिपोर्ट डाउनलोड करने का खाता समिति से लें। दान और किराया बिना लॉग इन दे सकते हैं।'
            )}
          </p>
        )}
        {data.user ? (
          <a href={url(data.user.role === 'admin' ? 'admin' : 'reports')} className="btn primary">
            {data.user.role === 'admin' ? titles.admin : titles.reports}
          </a>
        ) : (
          <form onSubmit={login} className="stack">
            <label>
              {t('Username', 'यूज़रनेम')}
              <input name="name" autoComplete="username" minLength={3} maxLength={40} required />
            </label>
            <Secret label={t('Password', 'पासवर्ड')} name="password" login />
            <Notice error>{error}</Notice>
            <button className="btn primary" disabled={busy}>
              <LockKeyhole />
              {busy ? t('Please wait…', 'कृपया रुकें…') : t('Sign in', 'लॉग इन करें')}
            </button>
          </form>
        )}
        <a className="link" href="/">
          {t('Back to public overview', 'होम पर वापस जाएँ')}
        </a>
      </div>
    </main>
  )
}
