import { useState, useEffect } from 'react'
import { BadgeCheck, FileCheck2, Search } from 'lucide-react'
import { api } from '@/api/client.js'
import { t, nameOf, kindOf, money, dateText } from '@/utils/display.js'
import { Notice, FundIcon } from '@/components/Controls.jsx'

export function Verify() {
  const [key, setKey] = useState(location.hash.slice(1)),
    [result, set] = useState(null),
    [error, fail] = useState(''),
    [busy, wait] = useState(false)
  async function verify() {
    set(null)
    fail('')
    wait(true)
    try {
      set(await api('verify', { id: key.trim().toUpperCase() }))
    } catch (e) {
      fail(e.message)
    } finally {
      wait(false)
    }
  }
  useEffect(() => {
    if (key) verify()
  }, [])
  return (
    <main className="wrap narrow verify-page">
      <div className="titlegroup">
        <span className="icon-tile">
          <FileCheck2 />
        </span>
        <div>
          <h1>{t('Verify a receipt', 'रसीद जाँचें')}</h1>
          <p>
            {t(
              'Use the complete ID printed on a receipt or expense voucher.',
              'रसीद या खर्च के वाउचर पर लिखी पूरी आईडी दर्ज करें।'
            )}
          </p>
        </div>
      </div>
      <form
        className="stack panel"
        onSubmit={(ev) => {
          ev.preventDefault()
          verify()
        }}
      >
        <label>
          {t('Receipt or voucher ID', 'रसीद या वाउचर आईडी')}
          <input
            required
            maxLength="40"
            autoComplete="off"
            spellCheck="false"
            value={key}
            onChange={(e) => {
              setKey(e.target.value)
              set(null)
              fail('')
            }}
          />
        </label>
        <button className="btn primary" disabled={busy}>
          <Search />
          {t('Check record', 'रिकॉर्ड जाँचें')}
        </button>
        <Notice error>{error}</Notice>
        {result && (
          <div className={'paper ' + result.fund}>
            <FundIcon fund={result.fund} size={42} />
            <h3>{result.org[result.fund]}</h3>
            <p>{result.org.village}</p>
            <div className={'verify-state ' + (result.status === 'void' ? 'bad' : '')}>
              <BadgeCheck />
              {result.status === 'void'
                ? t('Voided • invalid', 'रद्द • अमान्य')
                : result.test
                  ? t('Test record only', 'केवल टेस्ट रिकॉर्ड')
                  : t('Verified record', 'सत्यापित रिकॉर्ड')}
            </div>
            <div className="amount">{money(result.paise)}</div>
            <dl>
              {[
                [t('Account', 'खाता'), nameOf(result.fund)],
                [t('Entry', 'प्रकार'), kindOf(result.type)],
                [
                  result.type === 'income' ? t('Received from', 'किससे मिला') : t('Paid to', 'किसको दिया'),
                  result.party,
                ],
                [t('Date', 'तारीख'), dateText(result.when) + ' · ' + result.when.slice(11) + ' IST'],
                ['ID', result.id],
              ].map(([a, b]) => (
                <div key={a}>
                  <dt>{a}</dt>
                  <dd>{b}</dd>
                </div>
              ))}
            </dl>
          </div>
        )}
      </form>
    </main>
  )
}
