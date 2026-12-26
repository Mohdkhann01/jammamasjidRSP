import { FileText, HandHeart } from 'lucide-react'
import { t, titles, url } from '@/utils/display.js'

export function DonateButton({ fund }) {
  return (
    <a className="btn primary" href={url('donate') + (fund ? '?fund=' + fund : '')}>
      <HandHeart />
      {titles.donate}
    </a>
  )
}
export function ReportsButton() {
  return (
    <a className="btn outline" href={url('reports')}>
      <FileText />
      {t('View reports', 'रिपोर्ट देखें')}
    </a>
  )
}
