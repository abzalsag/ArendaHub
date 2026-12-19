import { useEffect, useState } from 'react'
import { Camera, ChevronLeft, ChevronRight, MapPin, X } from 'lucide-react'
import { lazy, Suspense } from 'react'
import { api } from './catalogSession'
import { preparePhoto } from './photo'
import { categories as names } from './products'
import './rentalPage.css'
const PickupMap = lazy(() => import('./PickupMap'))

type Category = {id:number; name:string; slug?:string}
export function Publish({categories,onPublished}:{categories:Category[];onPublished:(id:string)=>void}) {
  const [step,show]=useState(0)
  const [files,storeFiles]=useState<File[]>([])
  const [urls,preview]=useState<string[]>([])
  const [busy,lock]=useState(false)
  const [error,warn]=useState('')
  const [title,name]=useState('')
  const [city,locate]=useState('')
  const [pin,mark]=useState('')
  const [pickup,meet]=useState('')
  const [price,charge]=useState('')
  const [created,remember]=useState('')
  const [next,advance]=useState(1)
  function photos(nextFiles: File[]) {
    storeFiles(nextFiles)
    preview(nextFiles.map(file => URL.createObjectURL(file)))
  }
  useEffect(() => () => urls.forEach(url => URL.revokeObjectURL(url)), [urls])
  async function publish(form:HTMLFormElement) {
    if(busy) return
    lock(true); warn('')
    let id=created
    try {
      if(!id) {
        const fields=new FormData(form)
        const listing={...Object.fromEntries(fields),price_per_day:Number(price),deposit:Number(fields.get('deposit')),category_id:Number(fields.get('category_id'))}
        const data=new FormData()
        data.append('listing',JSON.stringify(listing))
        if(files[0])data.append('photo',await preparePhoto(files[0]))
        const row=await api<{id:string}>('listings','POST',files.length?data:listing)
        id=row.id
        remember(id)
      }
      for(let i=next;i<files.length;i++){
        await api('listings/'+id+'/images','POST',await preparePhoto(files[i]))
        advance(i+1)
      }
      onPublished(id)
    } catch(e) {
      warn(id?'Объявление уже опубликовано. Не все фото загружены. Повторите загрузку или откройте объявление.':e instanceof Error?e.message:'Ошибка публикации')
      lock(false)
    }
  }
  return <form className="publish" onSubmit={e=>{
    e.preventDefault()
    if(step===0){
      if(title.trim().length<3 || !String(new FormData(e.currentTarget).get('description')).trim()){
        warn('Введите название от трёх символов и описание');return
      }
      warn('');show(1);window.scrollTo(0,0);return
    }
    if(!city.trim() || !pickup.trim()){warn('Укажите город и место встречи');return}
    if(!pin){warn('Поставьте точку выдачи на карте');return}
    void publish(e.currentTarget)
  }}>
    <div className="pub-main">
      <div className="pub-steps"><b aria-current={step===0}>1 · Вещь и фото</b><b aria-current={step===1}>2 · Цена и выдача</b></div>
      <fieldset hidden={step!==0}>
        <label className="pub-drop"><Camera size={28}/><b>Снять или выбрать фото</b><small>До 10 фото. Нажмите на снимок, чтобы сделать его главным.</small>
          <input type="file" accept="image/*" multiple onChange={e=>{
            const added=Array.from(e.target.files || [])
            e.target.value=''
            if(added.length+files.length>10){warn('Можно добавить до 10 фото');return}
            warn(''); photos([...files,...added])
          }}/>
        </label>
        <div className="pub-photos">{urls.map((url,i)=><div key={url}>
          <button type="button" title="Сделать главным" onClick={()=>photos([files[i],...files.filter((_,j)=>j!==i)])}><img src={url} alt={'Фото '+(i+1)}/></button>
          <button type="button" aria-label="Удалить фото" onClick={()=>photos(files.filter((_,j)=>j!==i))}><X size={14}/></button>
        </div>)}</div>
        <label>Что сдаёте?<input pattern=".*\S.*" name="title" required minLength={3} maxLength={120} value={title} onChange={e=>name(e.target.value)} placeholder="Например, камера Canon EOS R50"/></label>
        <label>Категория<select required name="category_id" defaultValue=""><option value="" disabled>Выберите категорию</option>
          {categories.map(c=><option key={c.id} value={c.id}>{names[c.slug || ''] || c.name}</option>)}</select></label>
        <label>Описание<textarea required name="description" maxLength={2000} rows={4} placeholder="В каком состоянии вещь? Что входит в комплект?"/></label>
      </fieldset>
      <fieldset hidden={step!==1} disabled={step===0 || !!created}>
        <div className="pub-pair">
          <label>Цена за сутки, ₸<input required min={1} max={10000000} type="number" name="price_per_day" placeholder="5 000" value={price} onChange={e=>charge(e.target.value)}/></label>
          <label>Залог, ₸<input type="number" name="deposit" min={0} max={10000000} defaultValue={0}/></label>
        </div>
        <label>Город<input required name="city" maxLength={100} placeholder="Алматы" value={city} onChange={e=>{locate(e.target.value);mark('')}}/></label>
        <label>Публичное место встречи<input name="pickup" required maxLength={160} placeholder="Например, ТРЦ Mega, главный вход" value={pickup} onChange={e=>meet(e.target.value)}/></label>
        <small>Это место увидят все. Не указывайте номер квартиры или личные данные.</small>
        {step===1 && <Suspense fallback={<p>Загрузка карты…</p>}><PickupMap city={city} pin={pin} mark={mark}/></Suspense>}
        {city && pickup && <a href={'https://yandex.kz/maps/?text='+encodeURIComponent(city+', '+pickup+', Казахстан')} target="_blank" rel="noreferrer">Проверить адрес на карте ↗</a>}
      </fieldset>
      {error && <p role="alert">{error}</p>}
      <footer>
        {step===1 && !created && <button type="button" disabled={busy} onClick={()=>show(0)}><ChevronLeft size={17}/>Назад</button>}
        {created && !busy && <button type="button" onClick={()=>onPublished(created)}>Открыть объявление</button>}
        <button className="rp-action" disabled={busy}>{busy?'Загружаем…':created?'Повторить загрузку':step?'Опубликовать':'Далее'}<ChevronRight size={17}/></button>
      </footer>
    </div>
    <aside><small>Так увидят в каталоге</small>
      <div>{urls.length?<img src={urls[0]} alt="Главное фото"/>:<Camera size={42}/>}</div>
      <b>{price?Number(price).toLocaleString('ru-RU')+' ₸ / сутки':'Цена за сутки'}</b>
      <h2>{title || 'Название вещи'}</h2><span><MapPin size={16}/>{city || 'Город'}</span>
    </aside>
  </form>
}
