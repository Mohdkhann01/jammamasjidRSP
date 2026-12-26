import { useState } from 'react'
import { Download, FileX, MessageCircle, Printer, Share2 } from 'lucide-react'
import { api } from '@/api/client.js'
import { t, nameOf, money, dateText } from '@/utils/display.js'
import { saveBlob } from '@/utils/downloads.js'
import { Modal, Notice } from '@/components/Controls.jsx'

export function Receipt({ entry, close, download, user, changed = () => {} }) {
  const [e, setEntry] = useState(entry),
    [busy, setBusy] = useState(false),
    [error, showError] = useState(''),
    [cancel, toggle] = useState(false)
  const income = e.type === 'income',
    voided = e.status === 'void'
  const title = income ? t('Income receipt', 'आमदनी की रसीद') : t('Expense voucher', 'खर्च का वाउचर')
  const rows = [
    [t('Account', 'खाता'), nameOf(e.fund)],
    [income ? t('Received from', 'किससे मिला') : t('Paid to', 'किसको दिया'), e.party],
    [t('Purpose', 'उद्देश्य'), e.purpose],
    [t('Payment method', 'भुगतान का तरीका'), e.mode],
    [t('Reference', 'संदर्भ'), e.ref],
  ]
  const message = [
    e.org[e.fund] + ' · ' + e.org.village,
    title + ' ' + e.id,
    dateText(e.when) + ' ' + e.when.slice(11) + ' IST',
    ...rows.slice(0, 4).map(([l, v]) => l + ' — ' + v),
    t('Amount', 'राशि') + ' ' + money(e.paise),
  ].join('\n')
  async function perform(task) {
    setBusy(true)
    showError('')
    try {
      await task()
    } catch (err) {
      showError(err.message)
    } finally {
      setBusy(false)
    }
  }
  const fetchPdf = () => api(download ? 'payments/receipt' : 'entries/' + e.id + '/pdf', download)
  const pdf = () => perform(async () => saveBlob(await fetchPdf(), e.id + '.pdf'))
  const share = () =>
    perform(async () => {
      const file = new File([await fetchPdf()], e.id + '.pdf', { type: 'application/pdf' })
      if (!navigator.canShare?.({ files: [file] })) {
        saveBlob(file, file.name)
        return
      }
      try {
        await navigator.share({ files: [file], title: e.id })
      } catch (err) {
        if (err.name !== 'AbortError') throw err
      }
    })
  const act = (path, payload) =>
    perform(async () => {
      const updated = await api('entries/' + e.id + '/' + path, payload)
      setEntry(updated)
      changed()
      toggle(false)
    })
  return (
    <Modal title={title} close={close}>
      <div className={'paper ' + e.fund}>
        <img src={e.fund === 'masjid' ? '/mark.svg' : '/book.svg'} width="44" height="44" alt="" />
        <h3>{e.org[e.fund]}</h3>
        {e.fund === 'madrasa' && <small>{e.org.masjid}</small>}
        <p>{e.org.village}</p>
        <div className="line">
          <strong>{e.id}</strong>
          <span>
            {dateText(e.when)} · {e.when.slice(11)} IST
          </span>
        </div>
        <div className={'amount ' + (voided ? 'void' : '')}>
          {e.test && <small>{t('TEST RECORD', 'टेस्ट रिकॉर्ड')}</small>}
          {voided && <small>{t('VOID', 'रद्द')}</small>}
          {money(e.paise)}
        </div>
        <dl>
          {rows
            .filter((x) => x[1])
            .map(([l, v]) => (
              <div key={l}>
                <dt>{l}</dt>
                <dd>{v}</dd>
              </div>
            ))}
        </dl>
        <small>
          <a href={'/verify.html#' + e.id} className="link">
            {t('Verify ID', 'आईडी जाँचें')}
          </a>{' '}
          · {title} · {t('Indian rupees', 'भारतीय रुपये')}
        </small>
      </div>
      {user && (
        <div className="meta">
          <p>
            {t('Recorded by', 'दर्ज किया')} {e.by}
            {e.phone ? ' · +91 ' + e.phone : ''}
          </p>
          {e.note && <p>{e.note}</p>}
          {voided && (
            <p>
              {t('Voided by', 'रद्द किया')} {e.voidBy} · {e.voidReason}
            </p>
          )}
        </div>
      )}
      <Notice error>{error}</Notice>
      <div className="controls">
        {
          <button type="button" className="btn primary" onClick={pdf} disabled={busy}>
            <Download />
            PDF
          </button>
        }
        <button className="btn outline" onClick={() => window.print()}>
          <Printer />
          {t('Print', 'प्रिंट')}
        </button>
        {!voided && navigator.canShare && (
          <button className="btn outline" onClick={share} disabled={busy}>
            <Share2 />
            {t('Share PDF', 'PDF शेयर करें')}
          </button>
        )}
        {!voided && e.phone && e.consent && !e.test && (
          <a
            className="btn outline"
            href={'https://wa.me/91' + e.phone + '?text=' + encodeURIComponent(message)}
            target="_blank"
            rel="noopener noreferrer"
          >
            <MessageCircle />
            {t('Open WhatsApp', 'WhatsApp खोलें')}
          </a>
        )}
        {user?.role === 'admin' && !voided && e.mode !== 'Razorpay' && (
          <button className="btn soft-red" onClick={() => toggle(!cancel)}>
            <FileX />
            {t('Void', 'रद्द करें')}
          </button>
        )}
      </div>
      {!voided && e.phone && e.consent && !e.test && (
        <Notice>{t('Download PDF first, then open WhatsApp. Attach the downloaded receipt and press Send yourself. No message is sent automatically.', 'पहले PDF डाउनलोड करें, फिर WhatsApp खोलें और रसीद अटैच करके खुद भेजें।')}</Notice>
      )}
      {!voided && user && e.phone && !e.consent && (
        <Notice>{t('Recipient consent was not recorded. Obtain permission before sharing the receipt.', 'रसीद भेजने से पहले प्राप्तकर्ता की अनुमति लें।')}</Notice>
      )}
      {cancel && (
        <form
          className="stack-sm dangerbox"
          onSubmit={(ev) => {
            ev.preventDefault()
            act('void', { reason: new FormData(ev.currentTarget).get('reason') })
          }}
        >
          <label>
            {t('Why should this entry be excluded from totals?', 'इसे कुल रकम से क्यों हटाना है?')}
            <input name="reason" required minLength="4" maxLength="200" />
          </label>
          <p>
            {t(
              'This cannot be undone. The original stays in the ledger.',
              'यह बदलाव वापस नहीं हो सकता। पुराना रिकॉर्ड बही में रहेगा।'
            )}
          </p>
          <button className="btn red" disabled={busy}>
            {t('Confirm void', 'रद्द करने की पुष्टि करें')}
          </button>
        </form>
      )}
    </Modal>
  )
}
