import { useState, useEffect, useRef } from 'react'
import { BookOpen, ChevronDown, Eye, EyeOff, Info, X } from 'lucide-react'
import { t } from '@/utils/display.js'

export function Modal({ title, close, children, wide = false }) {
  const r = useRef(null)
  useEffect(() => {
    const node = r.current
    node.showModal()
    const old = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      node.close()
      document.body.style.overflow = old
    }
  }, [])
  return (
    <dialog
      className={wide ? 'wide-dialog' : ''}
      ref={r}
      aria-label={title}
      onCancel={close}
      onClick={(e) => {
        if (e.target === r.current) close()
      }}
    >
      <div className="modal-inner">
        <div className="line modal-head">
          <h2>{title}</h2>
          <button type="button" onClick={close} className="iconbtn" aria-label={t('Close', 'बंद करें')}>
            <X />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  )
}
export function Notice({ children, error = false, positive = false }) {
  if (!children) return null
  return (
    <div
      role={error ? 'alert' : 'status'}
      className={'notice ' + (error ? 'error' : positive ? 'positive' : '')}
    >
      <Info size={18} />
      <div>{children}</div>
    </div>
  )
}
export function Secret({ name, label, login = false }) {
  const [show, toggle] = useState(false)
  return (
    <label>
      {label}
      <span className="input-icon password">
        <input
          type={show ? 'text' : 'password'}
          minLength={login ? 1 : 12}
          name={name}
          autoComplete={login ? 'current-password' : 'new-password'}
          maxLength="128"
          required
        />
        <button
          type="button"
          className="iconbtn"
          aria-label={show ? t('Hide password', 'पासवर्ड छुपाएँ') : t('Show password', 'पासवर्ड दिखाएँ')}
          onClick={() => toggle(!show)}
        >
          {show ? <EyeOff size={18} /> : <Eye size={18} />}
        </button>
      </span>
    </label>
  )
}
export function FundIcon({ fund, size = 27 }) {
  return fund === 'masjid' ? (
    <img src="/mark.svg" width={size} height={size} alt="" />
  ) : (
    <BookOpen size={size} strokeWidth={1.8} />
  )
}
export function Select({ icon: Icon, children, ...props }) {
  return (
    <span className={'select ' + (Icon ? 'has-icon' : '')}>
      {Icon && <Icon className="left" size={18} />}
      <select {...props}>{children}</select>
      <ChevronDown size={16} className="right" />
    </span>
  )
}
export function Consent({ checked, onChange }) {
  return (
    <label className="check-row">
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      <span>
        {t(
          'The recipient agrees to receive this receipt on WhatsApp.',
          'प्राप्तकर्ता ने WhatsApp पर रसीद लेने की अनुमति दी है।'
        )}
      </span>
    </label>
  )
}
