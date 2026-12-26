import { useState, useRef } from 'react'
import { FileText } from 'lucide-react'
import { api } from '@/api/client.js'
import { funds, types, localTime, t, nameOf, kindOf } from '@/utils/display.js'
import { Modal, Notice, Select, Consent } from '@/components/Controls.jsx'

export function EntryForm({ fund, type, close, saved, data }) {
  const [f, setF] = useState(fund || 'masjid'),
    [k, setK] = useState(type || 'income'),
    [mode, setMode] = useState('Cash')
  const [consent, agree] = useState(false),
    [busy, setBusy] = useState(false),
    [error, fail] = useState('')
  const id = useRef(crypto.randomUUID()),
    when = useRef(localTime())
  const income = k === 'income'
  async function submit(ev) {
    ev.preventDefault()
    if (busy) return
    setBusy(true)
    fail('')
    try {
      const body = {
        ...Object.fromEntries(new FormData(ev.currentTarget)),
        type: k,
        fund: f,
        mode,
        consent,
        requestId: id.current,
      }
      saved(await api('entries', body))
    } catch (err) {
      fail(err.message)
      setBusy(false)
    }
  }
  return (
    <Modal
      title={nameOf(f) + ' · ' + kindOf(k)}
      close={() => {
        if (!busy) close()
      }}
      wide
    >
      <form onSubmit={submit} className="stack">
        {!fund && (
          <div className="columns">
            <label>
              {t('Account', 'खाता')}
              <Select value={f} onChange={(e) => setF(e.target.value)}>
                {funds.map((x) => (
                  <option key={x} value={x}>
                    {nameOf(x)}
                  </option>
                ))}
              </Select>
            </label>
            <label>
              {t('Type', 'प्रकार')}
              <Select value={k} onChange={(e) => setK(e.target.value)}>
                {types.map((x) => (
                  <option key={x} value={x}>
                    {kindOf(x)}
                  </option>
                ))}
              </Select>
            </label>
          </div>
        )}
        <div className="columns">
          <label>
            {t('Amount (₹)', 'राशि (₹)')}
            <input
              autoFocus
              type="number"
              name="amount"
              step="0.01"
              min="1"
              max="10000000"
              inputMode="decimal"
              required
              placeholder="0.00"
            />
          </label>
          <label>
            {t('Date & time (IST)', 'दिनांक और समय (IST)')}
            <input
              type="datetime-local"
              name="when"
              defaultValue={when.current}
              max={localTime(Date.now() + 60000)}
              required
            />
          </label>
          <label>
            {income
              ? t('Received from / source', 'किससे मिला / स्रोत')
              : t('Paid to / vendor', 'किसको दिया / विक्रेता')}
            <input name="party" required maxLength={75} />
          </label>
          <label>
            {t('Mobile number', 'मोबाइल नंबर')}
            {!consent && t(' (optional)', ' (वैकल्पिक)')}
            <input name="phone" required={consent} type="tel" maxLength={18} placeholder="+91" />
          </label>
          <label>
            {t('Purpose', 'वजह')}
            <input
              name="purpose"
              required
              list="purposes"
              maxLength={90}
              placeholder={t('Choose or type a reason', 'कारण चुनें या लिखें')}
            />
            <datalist id="purposes">
              {data.formOptions.purposes[f][k].map((x) => (
                <option key={x} value={x} />
              ))}
            </datalist>
          </label>
          <label>
            {t('Payment method', 'भुगतान का तरीका')}
            <Select value={mode} onChange={(e) => setMode(e.target.value)}>
              {data.formOptions.modes.map((x) => (
                <option key={x}>{x}</option>
              ))}
            </Select>
          </label>
        </div>
        <label>
          {t('UTR / cheque / bill reference', 'UTR / चेक / बिल का नंबर')}
          {['Cash', 'Other'].includes(mode) && t(' (optional)', ' (वैकल्पिक)')}
          <input name="ref" required={!['Cash', 'Other'].includes(mode)} maxLength={65} />
        </label>
        <label>
          {t('Internal note (optional)', 'निजी टिप्पणी (वैकल्पिक)')}
          <input name="note" maxLength={300} />
        </label>
        <label className="check-row">
          <input type="checkbox" name="anonymous" />
          {t('Hide the name in public lists', 'सार्वजनिक सूची में नाम छुपाएँ')}
        </label>
        <Consent checked={consent} onChange={agree} />
        {consent && (
          <Notice>
            {t('Saving creates a receipt. Download the PDF, open WhatsApp and attach it manually. Nothing is sent automatically.', 'सेव करने पर रसीद बनेगी। PDF डाउनलोड करके WhatsApp पर खुद भेजें।')}
          </Notice>
        )}
        <Notice error>{error}</Notice>
        <button className={'btn ' + (income ? 'primary' : 'red')} disabled={busy}>
          <FileText />
          {busy
            ? t('Saving…', 'सेव हो रहा है…')
            : income
              ? t('Save & create receipt', 'सेव करें और रसीद बनाएँ')
              : t('Save & create voucher', 'सेव करें और वाउचर बनाएँ')}
        </button>
      </form>
    </Modal>
  )
}
