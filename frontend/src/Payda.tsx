import {CheckCircle2, Plus, Sparkles} from 'lucide-react'
import {l} from './market'
import type {RentalHistoryItem} from './features/rentals/types'
import './payda.css'

export function ClubCard({design}:{design:number}){
  return <div className={'payda-card art-'+design} aria-label="Пайда Club" role="img">
    <div className="card-pattern"><i/><i/><i/><i/></div>
    <strong>Пайда Club</strong>
    <div className="card-chip"/>
    <span>ArendaHub</span>
    <div className="card-mark"/>
    <div className="card-flower">✿</div>
  </div>
}

export function Payda({design,onDesign,active,join,rentals}:{design:number;onDesign:(n:number)=>void;active:boolean;join:()=>void;rentals:RentalHistoryItem[]}){
  const earned=rentals.filter(r=>r.bonus)
  const balance=earned.reduce((sum,r)=>sum+(r.bonus??0),0)
  return <section className="payda-panel">
    <div className="payda-preview">
      <ClubCard design={design}/>
      <div className="design-picker" role="group" aria-label={l('Дизайн карты','Карта дизайны','Card design')}>
        {[l('Коралл','Маржан','Coral'),l('Сирень','Күлгін','Lilac'),l('Мята','Жалбыз','Mint')].map((name,i)=>
          <button key={name} title={name} aria-label={name} aria-pressed={design===i} onClick={()=>onDesign(i)}/>
        )}
      </div>
    </div>
    <div>
      <h2>Пайда Club</h2>
      {active && <div className="payda-balance" role="status"><CheckCircle2 size={17}/>{l('Карта активна','Карта белсенді','Active card')} · {l('Баланс','Баланс','Balance')} <b>{balance.toLocaleString()} ✦</b></div>}
      <p>{l('За каждые 100 ₸ аренды начисляем 1 бонус. Залог не учитывается.','Әр 100 ₸ жалдау ақысына 1 бонус беріледі. Кепілақы есептелмейді.','Earn 1 point for every ₸100 of rent. Deposits are excluded.')}</p>
      {!active ? <button onClick={join}><Plus size={17}/>{l('Добавить карту','Картаны қосу','Add card')}</button> :
        <details><summary><Sparkles size={16}/>{l('История бонусов','Бонус тарихы','Points history')}</summary>
          {!earned.length && <p>{l('Здесь появятся бонусы за новые аренды.','Жаңа тапсырыстардың бонустары осында көрінеді.','Points from new rentals will appear here.')}</p>}
          {earned.map(r=><p key={r.id}>{r.productName} · +{r.bonus} ✦</p>)}
        </details>}
      <small>{l('Демо-карта. Бонусами пока нельзя оплатить аренду.','Демо карта. Әзірше бонустармен төлеу мүмкін емес.','Demo card. Points cannot yet be redeemed.')}</small>
    </div>
  </section>
}
