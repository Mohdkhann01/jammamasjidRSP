import PDFDocument from 'pdfkit'
import QRCode from 'qrcode'
import { toBytes } from 'pdfkit/output'
import { localTime } from '../domain/accounts.js'
const dark = '#162e28',
  muted = '#547069'
const label = {
  masjid: 'Masjid',
  madrasa: 'Madrasa',
  all: 'Combined',
  income: 'Income',
  expense: 'Expenses',
  balance: 'Net change',
}
const money = (n) =>
  '₹' + (n / 100).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
export const fontNames = {
  regular: 'NotoSans-Regular',
  bold: 'NotoSans-Bold',
  hi: 'NotoSansDevanagari-Regular',
  ur: 'NotoNaskhArabic-Regular',
}
function sheet(fonts, title, author) {
  const pdf = new PDFDocument({ size: 'A4', margin: 0, font: null, info: { Title: title, Author: author } })
  const bytes = toBytes(pdf)
  for (const [k, src] of Object.entries(fonts)) pdf.registerFont(k, src)
  const line = (txt, x, y, size = 12, col = dark, b = false, w = 465, align = 'left') => {
    const face = /[\u0900-\u097F]/.test(txt)
      ? 'hi'
      : /[\u0600-\u06ff]/.test(txt)
        ? 'ur'
        : b
          ? 'bold'
          : 'regular'
    pdf.font(face).fontSize(size)
    while (pdf.widthOfString(txt) > w && size > 8) pdf.fontSize(--size)
    pdf.fillColor(col).text(txt, x, y, { width: w, align, lineGap: 1 })
  }
  const rule = (y) => pdf.moveTo(57, y).lineTo(538, y).lineWidth(0.7).strokeColor('#d2e1db').stroke()
  return { pdf, bytes, line, rule }
}
function symbol(pdf, school, color, x, y, scale) {
  pdf.save().translate(x, y).scale(scale)
  if (school) {
    pdf
      .path(
        'M5 12 Q15 10 28 18 V48 Q17 40 5 42 Z M55 12 Q45 10 32 18 V48 Q43 40 55 42 Z M30 1 L32 7 L37 9 L32 11 L30 16 L28 11 L23 9 L28 7 Z'
      )
      .fill(color)
    pdf.path('M1 16 V47 Q18 45 30 54 Q42 45 59 47 V16').lineWidth(2).stroke(color)
  } else {
    pdf
      .path(
        'M30 12 C26 20 8 21 15 36 H45 C52 21 34 20 30 12 Z M15 38 H45 V53 H36 V47 C36 43 30 40 30 40 C30 40 24 43 24 47 V53 H15 Z M5 53 V30 L3 26 H13 L11 30 V53 Z M4 24 Q3 18 8 14 Q13 18 12 24 Z M49 53 V30 L47 26 H57 L55 30 V53 Z M48 24 Q47 18 52 14 Q57 18 56 24 Z M2 55 H58 V57 H2 Z M31 1 C22 3 26 15 35 9 C28 10 27 4 31 1Z'
      )
      .fill(color)
  }
  pdf.restore()
}
function qr(pdf, text, x, y, size) {
  const matrix = QRCode.create(text, { errorCorrectionLevel: 'M' }).modules,
    step = size / matrix.size
  for (let r = 0; r < matrix.size; r++)
    for (let c = 0; c < matrix.size; c++)
      if (matrix.get(r, c)) pdf.rect(x + c * step, y + r * step, step + 0.03, step + 0.03)
  pdf.fill('#102821')
  pdf.link(x, y, size, size, text)
}
export function renderReceipt(fonts, e, base) {
  const { pdf, bytes, line, rule } = sheet(fonts, e.id, e.org.masjid)
  const school = e.fund === 'madrasa',
    income = e.type === 'income',
    bad = e.status === 'void'
  const color = school ? '#13546a' : '#036346',
    accent = school ? '#c79037' : '#68be95',
    soft = school ? '#eff7fa' : '#ecf8f1'
  pdf.roundedRect(30, 30, 535, 780, 14).lineWidth(1).stroke('#c8e0d5')
  if (school) {
    pdf.roundedRect(42, 42, 511, 119, 9).fill(soft)
    pdf.roundedRect(42, 42, 6, 119, 3).fill(accent)
    symbol(pdf, true, color, 67, 71, 1)
    line(e.org.madrasa, 145, 56, 24, color, true, 383)
    line(e.org.masjid, 145, 94, 12, dark, false, 387)
    line(e.org.village, 145, 119, 11, muted, false, 387)
  } else {
    pdf.roundedRect(42, 42, 511, 119, 9).fill(color)
    symbol(pdf, false, '#d8f5e6', 282, 49, 0.53)
    line(e.org.masjid, 55, 82, 23, '#ffffff', true, 485, 'center')
    line(e.org.village, 55, 120, 12, '#eaffee', false, 485, 'center')
  }
  line(
    (bad ? 'VOID   /   ' : '') +
      (e.test ? 'TEST   /   ' : '') +
      label[e.fund].toUpperCase() +
      (income ? '   •   INCOME RECEIPT' : '   •   EXPENSE VOUCHER'),
    57,
    181,
    12,
    bad ? '#ba2538' : color,
    true
  )
  line(e.id, 57, 207, 11, dark, true, 280)
  line(e.when.replace('T', ' ') + ' IST', 340, 207, 11, muted, false, 198, 'right')
  pdf.roundedRect(56, 244, 483, 82, 8).fill(soft)
  line(income ? 'Amount received' : 'Amount paid', 73, 255, 10, muted)
  line(money(e.paise), 73, 274, 23, bad ? '#b02637' : color, true, 426)
  pdf.save().opacity(0.058)
  symbol(pdf, school, color, 173, 383, 4.2)
  pdf.restore()
  const rows = [
    [income ? 'Received from' : 'Paid to', e.party],
    ['Purpose', e.purpose],
    ['Payment method', e.mode],
    ['Reference', e.ref || '—'],
    ['Issued by', e.mode === 'Razorpay' ? 'Online payments office' : label[e.fund] + ' accounts committee'],
    ['Status', bad ? 'Void • excluded from totals' : e.test ? 'Test • no real payment' : 'Recorded'],
  ]
  rows.forEach(([k, v], idx) => {
    const y = 350 + 51 * idx
    line(k, 57, y, 10, muted, false, 126)
    line(v, 184, y, 12, dark, true, 354)
    rule(y + 34)
  })
  const link = (base || 'http://localhost:5000').replace(/\/$/, '') + '/verify.html'
  qr(pdf, link + '#' + e.id, 64, 683, 84)
  line('Verify this record', 174, 682, 13, color, true)
  line('Scan the code or enter the complete ID at', 174, 709, 10, muted)
  line(link, 174, 729, 10, dark, true, 355)
  line('Keep this ID private. It reveals the name, date and amount.', 174, 751, 9, muted, false, 355)
  pdf.roundedRect(58, 786, 479, 3, 1.4).fill(accent)
  pdf.end()
  return bytes
}
export function renderStatement(
  fonts,
  { org, report, fund = 'all', type = '', from = '', to = '', test = false }
) {
  const { pdf, bytes, line, rule } = sheet(fonts, 'Financial statement', org.masjid)
  const green = '#075e46'
  const keys = Object.keys(report[fund]).filter((k) => !type || k === type)
  const width = 349 / keys.length
  const issued = localTime().replace('T', ' ') + ' IST'
  let page = 0
  function header() {
    if (page++) pdf.addPage()
    pdf.roundedRect(36, 34, 523, 111, 10).fill(green)
    symbol(pdf, fund === 'madrasa', '#fff', 55, 57, 0.95)
    line(org.masjid, 129, 52, 20, 'white', true, 410)
    line(org.village, 129, 86, 11, '#e5faef', false, 410)
    line(
      (test ? 'TEST   •   ' : '') + label[fund] + '   /   ' + (label[type] || 'Income & expenses'),
      129,
      111,
      11,
      'white',
      true,
      408
    )
    line(
      from || to ? (from || 'First record') + '   to   ' + (to || 'today') : 'All recorded dates',
      55,
      163,
      12,
      green,
      true,
      275
    )
    line('Generated ' + issued, 329, 164, 9, muted, false, 210, 'right')
    rule(775)
    line('Indian rupees    •    Voided records excluded', 56, 786, 9, muted)
    line('Page ' + page, 437, 786, 9, muted, false, 101, 'right')
  }
  function row(name, values, y, head = false) {
    if (head) pdf.roundedRect(49, y - 7, 497, 32, 5).fill('#eaf6ef')
    line(name, 57, y, 10, head ? green : dark, true, 128)
    keys.forEach((k, i) =>
      line(
        values ? money(values[k]) : label[k],
        186 + i * width,
        y,
        10,
        head ? green : k === 'expense' ? '#ac3540' : dark,
        head,
        width,
        'right'
      )
    )
    if (!head) rule(y + 23)
  }
  header()
  row('Fund', null, 211, true)
  let y = 248
  for (const k of fund === 'all' ? ['masjid', 'madrasa', 'all'] : [fund]) {
    if (!report[k]) continue
    row(k === 'all' ? 'Grand total' : org[k], report[k], y, k === 'all')
    y += 38
  }
  if (report.months.length) {
    const months = () => {
      line('Monthly totals', 55, y, 14, green, true)
      y += 40
      row('Month', null, y, true)
      y += 32
    }
    y += 13
    months()
    for (const m of report.months) {
      if (!m[fund] || !keys.some((k) => m[fund][k] !== 0)) continue
      if (y > 737) {
        header()
        y = 203
        months()
      }
      row(
        new Intl.DateTimeFormat('en-IN', { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(
          new Date(m.month + '-01')
        ),
        m[fund],
        y
      )
      y += 32
    }
  }
  pdf.end()
  return bytes
}
