import GiftBadge from './GiftBadge'
import { festivalItems, festivalName } from './festival'
import { t } from './translate'
import { Logo, Stores } from './Marketplace'
import { stores, l } from './market'
import { Hero, Like, Product } from './Shop'
import type { RentalHistoryItem } from './features/rentals/types'
import { ArrowRight, Search, ChevronDown } from 'lucide-react'
import { useState, useEffect, useId, useRef } from 'react'
import { listingPhoto, details, categories, type Item } from './products'
import './catalog.css'
import {sectionFor, sectionLabel} from './sections'
import './department.css'

// Coordinates in the transparent 4 × 3 category artwork.
const tiles = [
  ['transport',0,0], ['electronics',1,0], ['sports',2,0], ['kitchen',3,0],
  ['tools',0,1], ['books',1,1], ['clothing',2,1], ['jewelry',3,1],
  ['other',0,2], ['jobs',1,2],
] as const

export default function Catalog({
  recent, onView, jobs,
  favorites,
  only,
  toggle,
  pay,
  history,
  openClub, club,
  auto,
  all,
}: {
  recent: string[]
  onView: (id:string) => void
  jobs: () => void
  favorites: string[]
  only: boolean
  toggle: (id: string) => void
  pay: (r: RentalHistoryItem) => void
  history: () => void
  openClub: () => void
  club: boolean
  auto: boolean
  all: () => void
}) {
  const [selected, select] = useState<Item | null>(null)
  function open(i: Item) {
    if (!selected) remember()
    else if (!window.history.state?.product) {
      window.history.replaceState({catalog:session,product:selected.id,direct:true}, '', '/?product='+selected.id)
    }
    window.history.pushState({catalog: session, product: i.id}, '', '/?product=' + i.id)
    onView(i.id)
    select(i)
    window.scrollTo(0, 0)
  }
  const [items, setItems] = useState<Item[]>([])
  const [status, setStatus] = useState('Загрузка…')
  const [query, setQuery] = useState('')
  const [city, setCity] = useState('')
  const [store, pick] = useState('')
  const [external, setExternal] = useState(false)
  const [category, changeCategory] = useState('')
  const [section, setSection] = useState('')
  const [max, setMax] = useState('')
  const [sort, setSort] = useState('')
  const inside = !!category && !external && !only
  const [selection, setSelection] = useState('')
  const [free,setFree]=useState(false)
  const [total,setTotal]=useState<number|null>(null)
  const [cities,setCities]=useState<string[]>([])
  const [page,setPage]=useState(0)
  const [retry,reload]=useState(0)
  const localCache=useRef<{items:Item[];at:number}|null>(null)
  const legacy=useRef(false)
  const special=!!(category || selection || external || only)
  const filters=JSON.stringify([query,city,max,sort,free,category,section,selection,only,external,store])
  const [previous,setPrevious]=useState(filters)
  if(previous!==filters){setPrevious(filters);setPage(0)}
  useEffect(()=>{
    const controller=new AbortController()
    const {signal}=controller
    async function load(){
      setStatus('Загрузка…')
      const requested=new URLSearchParams(location.search).get('product')
      const normalize=(i:Item)=>i.city==='Almaty'?{...i,city:'Алматы'}:i
      if(!special && !legacy.current){
        const params=new URLSearchParams({q:query.trim(),city,max,sort,free:free?'1':'0',offset:String(page*24)})
        const response=await fetch('/api/v1/catalog?'+params,{signal})
        if(response.ok){
          const data=await response.json()
          const rows:Item[]=data.items.map(normalize)
          if(requested){
            let product=rows.find(i=>i.id===requested)
            if(!product){
              const detail=await fetch('/api/v1/listings/'+encodeURIComponent(requested),{signal})
              if(detail.ok) product=normalize(await detail.json())
            }
            if(product)select(product)
            else {setStatus('Объявление недоступно');return}
          }
          setCities([...new Set<string>((data.cities??[]).map((c:string)=>c==='Almaty'?'Алматы':c))])
          setTotal(data.total)
          setItems(rows)
          setStatus('')
          return
        }
        if(response.status!==404)throw Error()
        legacy.current=true
      }
      // Collections, demo favorites and translated subcategories use local metadata.
      setTotal(null)
      if(!requested && localCache.current && Date.now()-localCache.current.at<30000){
        setItems(localCache.current.items)
        setStatus('')
        return
      }
      const rows: Item[] = []
      while (true) {
        const response = await fetch(
          '/api/v1/listings?limit=50&offset=' + rows.length,
          { signal: controller.signal },
        )
        if (!response.ok) throw Error()
        const data = await response.json()
        if (!Array.isArray(data.items)) throw Error()
        rows.push(...data.items)
        if (!data.items.length || rows.length >= data.total) break
      }
      const normalized = rows.map((i) => ({
          ...i,
          city: i.city === 'Almaty' ? 'Алматы' : i.city,
        }))
      localCache.current={items:normalized,at:Date.now()}
      setItems(normalized)
      const target = normalized.find(i => i.id === requested)
      if (target) select(target)
      setStatus(requested && !target ? 'Объявление недоступно' : '')
    }
    const timer=setTimeout(()=>load().catch(()=>{
      if(!signal.aborted){setItems([]);setTotal(null);setStatus('Не удалось загрузить каталог')}
    }),query?250:0)
    return ()=>{clearTimeout(timer);controller.abort()}
  },[special,query,city,max,sort,free,page,retry])
  const session = useId()
  function remember(){
    window.history.replaceState({catalog:session,category,section,max,sort,query,city,free,page,external,selection,store,top:window.scrollY},'')
  }
  useEffect(()=>{
    function restore(event:PopStateEvent){
      const state=event.state
      if (state?.catalog!==session) return
      if(state.product){
        select(items.find(i=>i.id===state.product) ?? null)
        return
      }
      select(null)
      changeCategory(state.category)
      setSection(state.section)
      setMax(state.max)
      setSort(state.sort)
      setQuery(state.query)
      setCity(state.city)
      setExternal(!!state.external)
      pick(state.store||'')
      setSelection(state.selection||'')
      setFree(!!state.free)
      setPage(state.page||0)
      requestAnimationFrame(()=>window.scrollTo(0,state.top))
    }
    window.addEventListener('popstate',restore)
    return ()=>window.removeEventListener('popstate',restore)
  },[session,items])
  function setCategory(slug:string){
    if (slug && !only && !external && slug !== category) {
      remember()
      window.history.pushState({catalog:session,category:slug,section:'',max:'',sort:'',query:'',city:'',top:0},'')
    }
    changeCategory(slug)
    setSection('')
    setMax('')
    setSort('')
  }
  function drill(name:string){
    if(name && name!==section){
      remember()
      window.history.pushState({catalog:session,category,section:name,max:'',sort:'',query,city,top:0},'')
    }
    setSection(name)
    setMax('')
    setSort('')
    window.scrollTo(0,0)
  }
  function choose(value: string) {
    setExternal(false)
    pick('')
    setQuery('')
    setCity('')
    setCategory('')
    setSelection(value)
    document.getElementById('results')?.scrollIntoView({ behavior: 'smooth' })
  }
  const platformTitle = l('Товары с других платформ','Басқа платформалардағы тауарлар','Items from other platforms')
  function platforms(show:boolean){
    if(show) {
      remember()
      window.history.pushState({catalog:session,external:true,category:'',section:'',max:'',sort:'',query:'',city:'',top:0},'')
    }
    setExternal(show)
    pick('')
    setSelection('')
    setCategory('')
    setCity('')
    setQuery('')
    window.scrollTo(0,0)
  }
  if (selected)
    return (
      <Product
        key={selected.id}
        item={selected}
        items={items}
        open={open}
        active={favorites.includes(selected.id)}
        toggle={() => toggle(selected.id)}
        back={() => window.history.state?.catalog === session && !window.history.state?.direct && window.history.state?.product ? window.history.back() : location.assign('/')}
        pay={pay}
        club={club}
        history={history}
      />
    )
  const matches = total!==null ? items : items.filter(
    (i) =>
      (only
        ? favorites.includes(i.id)
        : external
          ? i.id.startsWith('ae500000-') &&
            stores.includes(i.owner.full_name) &&
            (!store || i.owner.full_name === store)
          : !i.id.startsWith('ae500000-')) &&
      (!selection ||
        (selection === 'festival'
          ? festivalItems.has(i.title)
          : /Canon|Watch|Гитара|JBL|Switch|Sony|Air|Кофемашина/.test(
              i.title,
            ))) &&
      (!category || i.category.slug === category) &&
      (!city || city === i.city) &&
      [
        t(i.title),
        t(i.description),
        i.title,
        i.description,
        i.owner.full_name,
        categories[i.category.slug],
        ...Object.values(details[i.title]?.[1] ?? {}),
      ]
        .join(' ')
        .toLowerCase()
        .includes(query.trim().toLowerCase()),
  )
  const labelOf = (key:string) => sectionLabel(category,key)
  const pool = inside ? items.filter(i=> !i.id.startsWith('ae500000-') && i.category.slug === category) : []
  const groups = new Map<string,Item[]>()
  for (const item of pool) {
    const key = sectionFor(category,item.title)
    if (!groups.has(key)) groups.set(key,[])
    groups.get(key)!.push(item)
  }
  const viewed = recent.map(id=>items.find(i=>i.id===id)).filter((i):i is Item=>!!i).slice(0,3)
  const shown = matches.filter(i=>(!free || !i.deposit) && (!section || sectionFor(category,i.title)===section) && (!max || i.price_per_day<=Number(max)))
  if(sort) shown.sort((a,b)=>(a.price_per_day-b.price_per_day)*(sort==='asc'?1:-1))
  const resultCount=total??shown.length
  const visible=total===null ? shown.slice(page*24,(page+1)*24) : shown
  const clear = () => {setFree(false);setMax('');setCity('');setQuery('');setSort('')}
  return (
    <main className="mx-auto max-w-7xl px-5 pb-16 pt-6">
      {only ? (
        <div className="flex justify-between">
          <h1 className="text-3xl font-bold">{t('Избранное')}</h1>
          <button onClick={all}>{t('В каталог →')}</button>
        </div>
      ) : null}
      <section id="offers" className="catalog-search">
        {
          <form onSubmit={(event) => {event.preventDefault(); document.getElementById('results')?.scrollIntoView({behavior: 'smooth'})}} className="flex flex-wrap items-center gap-2 rounded-2xl bg-white p-2 pl-4 text-slate-800 shadow-sm">
            <Search size={20} className="text-indigo-600" />
            <input
              type="search"
              aria-label={t('Поиск')}
              className="min-w-0 flex-1 p-3"
              placeholder={t('Название, описание или владелец')}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
            <select
              className="rounded-xl bg-[#f3f6fc] px-4 py-3"
              aria-label={t('Категория')}
              value={category}
              onChange={(e) => {setCategory(e.target.value); setSelection('')}}
            >
              <option value="">{t('Все категории')}</option>
              {Object.entries(categories)
                .filter(([slug]) =>
                  total!==null || items.some(
                    (i) =>
                      i.category.slug === slug &&
                      (only
                        ? favorites.includes(i.id)
                        : external
                          ? i.id.startsWith('ae500000-') &&
                            (!store || store === i.owner.full_name)
                          : !i.id.startsWith('ae500000-')),
                  ),
                )
                .map(([k, v]) => (
                  <option key={k} value={k}>
                    {t(v)}
                  </option>
                ))}
            </select>
            <select
              aria-label={t('Город')}
              className="rounded-xl bg-[#f3f6fc] px-5 py-3"
              value={city}
              onChange={(e) => setCity(e.target.value)}
            >
              <option value="">{t('Все города')}</option>
              {(total!==null ? cities : [...new Set(items.map((i) => i.city))])
                .filter(Boolean)
                .map((c) => (
                  <option key={c}>{c}</option>
                ))}
            </select>
            <button type="submit" className="rounded-xl bg-indigo-600 px-5 py-3 font-semibold text-white">{l('Найти','Іздеу','Search')}</button>
          </form>
        }
      </section>
      {!only && !inside && !external && (
        <>
          <Hero auto={auto} choose={choose} openClub={openClub} club={club} />
          <nav className="category-showcase" aria-label={t('Все категории')}>
            {tiles.map(([slug, col, row]) => (
              <button type="button" key={slug} aria-pressed={category === slug && !external}
                onClick={() => {
                  if (slug === 'jobs') return jobs()
                  setExternal(false)
                  pick('')
                  setSelection('')
                  setQuery('')
                  setCategory(slug)
                  setCity('')
                  window.scrollTo(0,0)
                }}>
                <span>{slug === 'jobs' ? l('Работа и подработка', 'Жұмыс және қосымша табыс', 'Jobs and internships') : t(categories[slug])}</span>
                <i aria-hidden="true" className="category-art"
                  style={{backgroundPosition: (col * 100 / 3) + '% ' + [0,48.5,97][row] + '%'}} />
              </button>
            ))}
            <button type="button" className="other-platforms" onClick={()=>platforms(true)}>
              <strong>{platformTitle}</strong>
              <div className="platform-marks" aria-hidden="true">
                {stores.map(name=><Logo key={name} name={name} />)}
              </div>
              <ArrowRight size={22} aria-hidden="true" />
            </button>
          </nav>
        </>
      )}
      {inside && (
        <section className="department">
          <nav>
            <button onClick={()=>{clear();setCategory('')}}>{t('Каталог')}</button>
            <span>›</span>
            <button onClick={()=>drill('')}>{t(categories[category])}</button>
            {section && <> <span>›</span> {labelOf(section)}</>}
          </nav>
          <h1>{section ? labelOf(section) : t(categories[category])} <small>{section ? shown.length : pool.length}</small></h1>
          {!section && <>
            <div className="dep-tiles">
              {[...groups].map(([label,rows])=>
                <button key={label} onClick={()=>drill(label)}>
                  <span>{labelOf(label)}</span>
                  <small>{rows.length}</small>
                  <div aria-hidden="true">{listingPhoto(rows[0])}</div>
                </button>
              )}
            </div>
            <div className="dep-info">
              <section>
                <h2>{l('По разделам','Бөлімдер бойынша','Browse by section')}</h2>
                <div className="dep-index">
                  {[...groups].map(([label,rows])=>
                    <button key={label} onClick={()=>drill(label)}>
                      {labelOf(label)}<small>{l('от','бастап','from')} {Math.min(...rows.map(i=>i.price_per_day)).toLocaleString('ru')} ₸ {t('/ сутки')}</small>
                    </button>
                  )}
                </div>
              </section>
              <section>
                <h2>{viewed.length ? l('Вы смотрели','Сіз қараған тауарлар','Recently viewed') : l('Из этой категории','Осы санаттан','In this category')}</h2>
                {(viewed.length ? viewed : pool.slice(0,2)).map(i=>
                  <button key={i.id} className="recent-item" onClick={()=>open(i)}>
                    <div>{listingPhoto(i)}</div>
                    <span>{t(i.title)}<small>{i.price_per_day.toLocaleString('ru')} ₸ {t('/ сутки')} · {i.city}</small></span>
                  </button>
                )}
              </section>
            </div>
          </>}
        </section>
      )}
      <div className={section ? 'dep-columns' : ''}>
      {section && <aside className="dep-side">
        <button onClick={()=>drill('')}>‹ {t(categories[category])}</button>
        {[...groups].map(([name,rows])=><button key={name} aria-pressed={name===section} onClick={()=>drill(name)}>{labelOf(name)} · {rows.length}</button>)}
      </aside>}
      <div className="min-w-0">
      {<div className="dep-controls ah-filters">
        <label><input type="checkbox" checked={free} onChange={e=>setFree(e.target.checked)}/>{l("Без залога","Кепілақысыз","No deposit")}</label>
        <label>{l('Цена до','Ең жоғары баға','Max price')} ₸
          <input type="number" min="1" max="10000000" placeholder="10 000" value={max} onChange={e=>setMax(e.target.validity.valid?e.target.value:"")}/>
        </label>
        <select aria-label={l('Сортировка','Сұрыптау','Sort')} value={sort} onChange={e=>setSort(e.target.value)}>
          <option value="">{l('По умолчанию','Әдепкі рет','Default order')}</option>
          <option value="asc">{l('Сначала дешевле','Алдымен арзан','Lowest price')}</option>
          <option value="desc">{l('Сначала дороже','Алдымен қымбат','Highest price')}</option>
        </select>
        <button onClick={clear}>{l('Сбросить','Тазарту','Reset')}</button>
      </div>}
      <div id="results" className="scroll-mt-5 flow-root">
      {category && !inside && (
        <button className="mt-5 rounded-full bg-indigo-100 px-4 py-2 font-semibold text-indigo-800"
          onClick={() => setCategory('')}>{t(categories[category])} ×</button>
      )}
      </div>
      {external && <section className="department">
        <nav><button onClick={()=>platforms(false)}>{t('Каталог')}</button> › {platformTitle}</nav>
        <h1>{platformTitle} <small>{shown.length}</small></h1>
      </section>}
      {selection && !external && (
        <button
          className="mb-3 rounded-full bg-indigo-100 px-4 py-2 cursor-pointer"
          onClick={() => setSelection('')}
        >
          {selection === 'festival' ? festivalName() : t('Идеи подарков')} ×
        </button>
      )}

      {external && (
        <Stores
          store={store}
          pick={(v) => {
            pick(v)
            setCity('')
            setCategory('')
            setQuery('')
          }}
        />
      )}
      <div className="ah-status" role="status">
        {status ? t(status) : resultCount ? [store,l('Найдено','Табылды','Results'),resultCount].join(' ') : t('Ничего не найдено')}
        {status && status!=='Загрузка…' && <button onClick={()=>{legacy.current=false;reload(r=>r+1)}}>{l('Повторить','Қайталау','Retry')}</button>}
        {!status&&!shown.length&&<button onClick={()=>{clear();setCategory('');setSelection('')}}>{l('Сбросить фильтры','Сүзгілерді тазарту','Reset filters')}</button>}
      </div>
      <div className={section ? 'department-list' : 'grid items-stretch gap-5 sm:grid-cols-2 lg:grid-cols-4'}>
        {!status && visible.map((i) => (
          <article
            key={i.id}
            className="listing relative flex flex-col gap-2 rounded-3xl bg-white p-5 shadow-sm"
            onClick={(e) => {
              if (!(e.target as HTMLElement).closest('button,details')) open(i)
            }}
          >
            <Like
              active={favorites.includes(i.id)}
              toggle={() => toggle(i.id)}
            />
            <GiftBadge title={i.title} />
            <div className="rental-photo">{listingPhoto(i)}</div>
            <span className="text-sm text-slate-500">
              {i.city} · {i.owner.full_name}
            </span>
            <h3 className="text-lg font-bold">
              <button className="text-left" onClick={() => open(i)}>
                {t(i.title)}
              </button>
            </h3>
            <p className="mb-auto text-sm">{t(i.description)}</p>
            <details className="group text-sm">
              <summary className="flex items-center gap-1 cursor-pointer font-medium text-indigo-700">
                {t('Характеристики')}{' '}
                <ChevronDown size={16} className="group-open:rotate-180" />
              </summary>
              <dl className="mt-2 space-y-1">
                {Object.entries({
                  Категория: categories[i.category.slug] || i.category.name,
                  ...details[i.title]?.[1],
                }).map(([k, v]) => (
                  <div key={k} className="flex justify-between gap-2">
                    <dt className="text-slate-500">{t(k)}</dt>
                    <dd>{t(v)}</dd>
                  </div>
                ))}
              </dl>
            </details>
            <strong className="mt-3 text-xl">
              {i.price_per_day.toLocaleString('ru')} ₸ {t('/ сутки')}
            </strong>
            <span className="text-sm text-slate-500">
              {t('Залог')} {i.deposit.toLocaleString('ru')} ₸
            </span>
            <button
              className="mt-2 cursor-pointer rounded-xl bg-indigo-50 p-3 font-semibold text-[#363bcc] hover:bg-indigo-100"
              onClick={() => open(i)}
            >
              {t('Выбрать даты →')}{' '}
            </button>
          </article>
        ))}
      </div>
      {!status && resultCount>24 && <nav className="ah-pages" aria-label={l('Страницы','Беттер','Pages')}>
        <button disabled={!page} onClick={()=>{setPage(page-1);document.getElementById('results')?.scrollIntoView()}}>← {l('Назад','Артқа','Back')}</button>
        <span>{page+1} / {Math.ceil(resultCount/24)}</span>
        <button disabled={(page+1)*24>=resultCount} onClick={()=>{setPage(page+1);document.getElementById('results')?.scrollIntoView()}}>{l('Далее','Келесі','Next')} →</button>
      </nav>}
      </div>
      </div>
    </main>
  )
}
