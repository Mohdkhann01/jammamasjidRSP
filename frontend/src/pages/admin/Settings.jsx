import { useState } from 'react'
import { KeyRound, Save, UserRoundPlus } from 'lucide-react'
import { api } from '@/api/client.js'
import { t, url } from '@/utils/display.js'
import { useData } from '@/hooks/useData.js'
import { Notice, Secret } from '@/components/Controls.jsx'

const options = {
  showIncome: t('Total income', 'कुल आमदनी'),
  showExpense: t('Total expenses', 'कुल खर्च'),
  showBalance: t('Balance when both totals are visible', 'दोनों कुल रकम दिखने पर शेष'),
  showFunds: t('Separate Masjid and Madrasa totals', 'मस्जिद और मदरसे का अलग-अलग हिसाब'),
  showActivity: t('Public transaction list', 'सार्वजनिक लेन-देन'),
  showRentals: t('Public rental registers', 'सार्वजनिक किराया रजिस्टर'),
  showNames: t('Show names in the public list and downloads', 'सूची और डाउनलोड में नाम दिखाएँ'),
  showMonths: t('Date filters, monthly totals and CSV download', 'तारीख फ़िल्टर, मासिक सारांश और CSV डाउनलोड'),
  takeDonations: t('Accept donations and rent through Razorpay', 'Razorpay से दान और किराया लें'),
}
function Configuration({ data, refresh }) {
  const [s, set] = useState(data.settings),
    [ok, done] = useState(false),
    [error, fail] = useState(''),
    [busy, wait] = useState(false)
  const update = (k, v) => {
    set((x) => ({
      ...x,
      [k]: v,
      ...(['showIncome', 'showExpense'].includes(k) && !v ? { showBalance: false } : {}),
    }))
    done(false)
  }
  async function save(ev) {
    ev.preventDefault()
    fail('')
    wait(true)
    try {
      set(await api('settings', s))
      done(true)
      refresh()
    } catch (e) {
      fail(e.message)
    } finally {
      wait(false)
    }
  }
  return (
    <form className="panel stack" onSubmit={save}>
      <h2>{t('Account details', 'खातों का विवरण')}</h2>
      {['masjid', 'madrasa', 'village'].map((k, i) => (
        <label key={k}>
          {[t('Masjid name', 'मस्जिद का नाम'), t('Madrasa name', 'मदरसे का नाम'), t('Village', 'गाँव')][i]}
          <input value={s[k]} maxLength={60} required onChange={(e) => update(k, e.target.value)} />
        </label>
      ))}
      <h3>{t('Public visibility', 'सार्वजनिक जानकारी')}</h3>
      <p>
        {t(
          'Lists use the date and fund settings. Mobile numbers, references and private notes stay private. An exact receipt ID can verify the payer or payee name.',
          'सूचियों के लिए तारीख और फंड के आँकड़े चालू रखें। फ़ोन, बैंक संदर्भ और निजी नोट छुपे रहेंगे। पूरी रसीद आईडी से नाम की जाँच होगी।'
        )}
      </p>
      {Object.entries(options).map(([k, label]) => (
        <label key={k} className="check-row">
          <input
            type="checkbox"
            checked={s[k]}
            disabled={
              (k === 'showBalance' && (!s.showIncome || !s.showExpense)) ||
              (k === 'takeDonations' && !data.paymentsReady)
            }
            onChange={(e) => update(k, e.target.checked)}
          />
          {label}
        </label>
      ))}
      <Notice error>{error}</Notice>
      {ok && <Notice positive>{t('Settings saved.', 'सेटिंग्स सेव हो गईं।')}</Notice>}
      <button disabled={busy} className="btn primary">
        <Save />
        {t('Save settings', 'सेटिंग्स सेव करें')}
      </button>
    </form>
  )
}
function Users() {
  const [revision, bump] = useState(0),
    [error, fail] = useState(''),
    [busy, wait] = useState(false)
  const { data, error: issue } = useData('users', revision)
  async function save(payload, form) {
    fail('')
    wait(true)
    try {
      await api('users', payload)
      bump((n) => n + 1)
      form?.reset()
    } catch (e) {
      fail(e.message)
    } finally {
      wait(false)
    }
  }
  return (
    <div className="panel stack">
      <h2>{t('Committee accounts', 'समिति सदस्य')}</h2>
      <p>
        {t(
          'Viewers can read published records, download reports and pay. Only an admin can change records or settings.',
          'दर्शक प्रकाशित हिसाब देख सकते हैं, डाउनलोड और भुगतान कर सकते हैं। बदलाव सिर्फ़ एडमिन कर सकता है।'
        )}
      </p>
      {data?.map((u) => (
        <div className="line user-row" key={u.name}>
          <strong>{u.name}</strong>
          <span>{u.role}</span>
          {u.role === 'viewer' && (
            <button
              className="link"
              disabled={busy}
              onClick={() => save({ name: u.name, active: !u.active })}
            >
              {u.active ? t('Disable', 'बंद करें') : t('Enable', 'चालू करें')}
            </button>
          )}
        </div>
      ))}
      <form
        className="stack-sm"
        onSubmit={(e) => {
          e.preventDefault()
          save(Object.fromEntries(new FormData(e.currentTarget)), e.currentTarget)
        }}
      >
        <label>
          {t('New viewer username', 'नए दर्शक का यूज़रनेम')}
          <input name="name" autoComplete="off" minLength="3" maxLength="40" required />
        </label>
        <Secret name="password" label={t('Password (12+ characters)', 'पासवर्ड (12+ अक्षर)')} />
        <Notice error>{error || issue}</Notice>
        <button className="btn outline" disabled={busy}>
          <UserRoundPlus />
          {t('Create viewer', 'दर्शक बनाएँ')}
        </button>
      </form>
    </div>
  )
}
function ChangePassword() {
  const [busy, wait] = useState(false),
    [error, fail] = useState('')
  return (
    <form
      className="panel stack"
      onSubmit={async (e) => {
        e.preventDefault()
        wait(true)
        fail('')
        try {
          await api('password', Object.fromEntries(new FormData(e.currentTarget)))
          location.replace(url('login'))
        } catch (err) {
          fail(err.message)
          wait(false)
        }
      }}
    >
      <h2>{t('Change password', 'पासवर्ड बदलें')}</h2>
      <Secret name="current" label={t('Current password', 'पुराना पासवर्ड')} login />
      <Secret name="password" label={t('New password (12+ characters)', 'नया पासवर्ड (12+ अक्षर)')} />
      <Notice error>{error}</Notice>
      <button className="btn outline" disabled={busy}>
        <KeyRound />
        {t('Update and sign out', 'बदलें और लॉग आउट करें')}
      </button>
    </form>
  )
}
export function SettingsPage({ data, refresh }) {
  const admin = data.user.role === 'admin'
  return (
    <main className="wrap">
      <div className="titlebox">
        <h1>{t('Settings', 'सेटिंग्स')}</h1>
        <p>
          {data.org.masjid} · {data.user.name}
        </p>
      </div>
      <div className="columns settings">
        {admin && (
          <div className="stack">
            <Configuration {...{ data, refresh }} />
            <div className="panel stack-sm">
              <h3>{t('Connected services', 'कनेक्टेड सेवाएँ')}</h3>
              {[
                ['Razorpay', data.paymentsReady],
              ].map(([name, ok]) => (
                <div className="line" key={name}>
                  <strong>{name}</strong>
                  <span>{ok ? t('Configured', 'सेट है') : t('Not configured', 'सेट नहीं है')}</span>
                </div>
              ))}
              <p>{t('WhatsApp: manual sharing only; no API required.', 'WhatsApp: केवल मैन्युअल शेयरिंग।')}</p>
              <p>{t('Set credentials in the server environment.', 'क्रेडेंशियल सर्वर पर सेट करें।')}</p>
            </div>
          </div>
        )}
        <div className="stack">
          {admin && <Users />}
          <ChangePassword />
        </div>
      </div>
    </main>
  )
}
