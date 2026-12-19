import { Gift } from 'lucide-react'
import { festivalItems, festivalName } from './festival'
import { l } from './market'
import './gift-badge.css'

export default function GiftBadge({title, detail=false}:{title:string; detail?:boolean}) {
  if (!festivalItems.has(title)) return null
  const hint = l('Аренду можно подарить','Жалға алуды сыйға тартуға болады','You can gift this rental')
  return <span className={detail ? 'festival-detail' : 'festival-tag'} title={hint}>
    <Gift size={15} strokeWidth={2.4} aria-hidden="true"/>
    {festivalName()}
    {detail && ' · ' + hint}
  </span>
}
