import {useEffect,useState} from 'react'
import {api,catalogProfile} from './catalogSession'

type Stats={users:number;active:number;messages:number;rentals:Record<string,number>;cities:Record<string,number>}
const labels:Record<string,string>={pending:'Ожидают ответа',confirmed:'Подтверждены',completed:'Завершены',rejected:'Отклонены',cancelled:'Отменены'}
export default function Admin(){
 const [stats,setStats]=useState<Stats>()
 const [error,fail]=useState(false)
 const [version,refresh]=useState(0)
 const me=catalogProfile()
 useEffect(()=>{
   if(!me)return
   let active=true
   api<Stats>('admin/overview').then(data=>{if(active)setStats(data)}).catch(()=>{if(active)fail(true)})
   return ()=>{active=false}
 },[me,version])
 return <main className="ah-account">
 <header><a href="/">← Arenda Hub</a><h1>Обзор площадки</h1>
 {me&&<button onClick={()=>{fail(false);setStats(undefined);refresh(v=>v+1)}}>Обновить</button>}</header>
 {!me?<a href="/?account&admin">Войти как администратор</a>:error?<p role="alert">Данные недоступны. Проверьте права администратора и подключение.</p>:!stats?<p>Загрузка…</p>:<>
 <div className="ah-metrics">{Object.entries({'Пользователи':stats.users,'Активные объявления':stats.active,'Сообщения':stats.messages}).map(([name,count])=><article key={name}>{name}<h2>{count.toLocaleString()}</h2></article>)}</div>
 {([['Статусы аренды',stats.rentals],['Объявления по городам · топ 10',stats.cities]] as const).map(([title,values],i)=><article key={title}>
 <h2>{title}</h2>{!Object.keys(values).length&&<p>Пока нет данных</p>}
 {Object.entries(values).sort((a,b)=>b[1]-a[1]).map(([key,n])=><div className="ah-stat" key={key}><span>{i?key:labels[key]??key}</span><meter value={n} max={Math.max(...Object.values(values),1)}/><b>{n}</b></div>)}
 </article>)}</>}
 </main>
}
