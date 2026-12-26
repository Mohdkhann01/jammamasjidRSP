export const defaults = {
  masjid: 'Sunni Jama Masjid',
  madrasa: 'Madrasa',
  village: 'Ruaza Saifan Patti',
}
export const funds = ['masjid', 'madrasa']
export const types = ['income', 'expense']
export function localTime(value = Date.now()) {
  return new Date(+new Date(value) + 19800000).toISOString().slice(0, 16)
}
export const page = document.body.dataset.page
export const isStaff = ['admin', 'receipts', 'settings'].includes(page) || page.includes('-')
export const hindi = localStorage.getItem('sjm-language') === 'hi'
document.documentElement.lang = hindi ? 'hi' : 'en'
export const t = (en, hi) => (hindi ? hi : en)
export const nameOf = (f) => (f === 'masjid' ? t('Masjid', 'मस्जिद') : t('Madrasa', 'मदरसा'))
export const kindOf = (k) =>
  k === 'income' ? t('Income', 'आमदनी') : k === 'expense' ? t('Expenses', 'खर्च') : t('Balance', 'शेष')
export const titles = {
  index: t('Overview', 'होम'),
  masjid: nameOf('masjid'),
  madrasa: nameOf('madrasa'),
  'masjid-rentals': t('Rentals', 'किराया'),
  verify: t('Verify receipt', 'रसीद जाँचें'),
  reports: t('Reports', 'रिपोर्ट'),
  donate: t('Donate now', 'दान करें'),
  login: t('Login', 'लॉग इन'),
  admin: t('Dashboard', 'डैशबोर्ड'),
  receipts: t('Receipts', 'रसीदें'),
  settings: t('Settings', 'सेटिंग्स'),
}
export const url = (key) => (key === 'index' ? '/' : '/' + key + '.html')
export const money = (paise) =>
  new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: paise % 100 ? 2 : 0,
    maximumFractionDigits: 2,
  }).format(paise / 100)
export const today = () => localTime().slice(0, 10)
export const dateText = (value) =>
  new Intl.DateTimeFormat(t('en-IN', 'hi-IN'), { day: 'numeric', month: 'short', year: 'numeric' }).format(
    new Date(value.slice(0, 10) + 'T12:00')
  )
export const monthText = (m) =>
  new Intl.DateTimeFormat(t('en-IN', 'hi-IN'), { month: 'long', year: 'numeric' }).format(
    new Date(m + '-01T12:00')
  )
