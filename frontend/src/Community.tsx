import {useState} from 'react'
import {ArrowRight, ChevronDown, Search} from 'lucide-react'
import {l} from './market'
import './community.css'

function Home(){
  return <a className="community-home" href="./"><img src="/hub.svg" alt=""/>ArendaHub</a>
}

export function Help(){
  const [q,setQ]=useState('')
  const [tab,setTab]=useState(0)
  const topics=[
    [l('Частые вопросы','Жиі қойылатын сұрақтар','Common questions'),
      [l('Как арендовать вещь?','Затты қалай жалға аламын?','How do I rent an item?'),l('Откройте товар, выберите даты и способ оплаты. После подтверждения демозаказ появится в разделе «Мои аренды».','Тауарды ашып, мерзім мен төлем тәсілін таңдаңыз. Растаған соң демотапсырыс жалға алған заттар тізімінде көрінеді.','Open a listing, select dates and a payment method, then confirm. The demo booking appears in My rentals.')],
      [l('Как найти товар в своём городе?','Өз қаламда затты қалай табамын?','How do I search by city?'),l('Выберите город рядом со строкой поиска. Введите название и нажмите «Найти».','Іздеу жолағынан қаланы таңдаңыз. Тауар атауын жазып, «Іздеу» батырмасын басыңыз.','Choose a city next to the search field, enter an item and press Search.')]],
    [l('Каталог и магазины','Каталог және дүкендер','Catalog and stores'),
      [l('Как сравнить цены?','Бағаларды қалай салыстырамын?','How do I compare prices?'),l('Внутри категории задайте максимальную цену за сутки и выберите «Сначала дешевле».','Санат ішінде тәуліктік баға шегін қойып, «Алдымен арзан» ретін таңдаңыз.','Open a category, enter the maximum daily rate and sort by lowest price.')],
      [l('Где найти другие площадки?','Басқа платформалар қайда?','Where are other platforms?'),l('Под категориями нажмите на карточку с восемью логотипами. Выберите магазин. Все предложения вымышлены.','Санаттар астындағы сегіз логотипі бар карточканы басып, дүкен таңдаңыз. Барлық ұсыныс ойдан шығарылған.','Select the card with eight logos below the categories and pick a store. These are fictional listings.')]],
    [l('Оплата и залог','Төлем және кепілақы','Payment and deposit'),
      [l('Спишутся ли деньги?','Ақша шегеріле ме?','Will I be charged?'),l('Нет. Оплата и бронь демонстрационные. Сервис не списывает деньги и не резервирует вещь.','Жоқ. Төлем мен брондау демо режимінде. Ақша алынбайды, зат сақталмайды.','No. Checkout is a demo. It neither charges you nor reserves an item.')],
      [l('Как рассчитывается стоимость?','Құны қалай есептеледі?','How is the total calculated?'),l('Цена за сутки умножается на число дней без дня возврата. Залог указан отдельно.','Тәуліктік баға күн санына көбейтіледі. Қайтару күні есептелмейді. Кепілақы бөлек көрсетіледі.','Multiply the daily rate by the number of days, excluding the return day. The deposit is separate.')]],
    [l('Профиль','Профиль','Profile'),
      [l('Где мои аренды?','Жалға алған заттарым қайда?','Where are my rentals?'),l('Откройте «Мой профиль» и выберите «Мои аренды». История хранится в этом браузере.','Профильдегі жалға алған заттар бөлімін ашыңыз. Тарих осы браузерде сақталады.','Open My profile and choose My rentals. History is stored in this browser.')],
      [l('Как сохранить товар?','Тауарды қалай сақтаймын?','How do I save a listing?'),l('Нажмите сердечко на карточке. Товар появится в «Избранном» вашего профиля.','Карточкадағы жүрекшені басыңыз. Тауар профильдегі таңдаулыларға қосылады.','Press the heart on a listing to add it to your profile’s Favorites.')]],
    [l('Общение','Байланыс','Contact'),
      [l('Как написать владельцу?','Иесіне қалай жазамын?','How can I message an owner?'),l('В карточке товара нажмите «Сообщение». Чат отвечает автоматически, звонок имитируется.','Тауар бетінен хабарлама батырмасын басыңыз. Чат автоматты түрде жауап береді, қоңырау демо режимінде.','Select Message on the listing. Chat replies are automatic and calls are simulated.')]],
    ['Jarvis',[l('Что спросить у Джарвиса?','Джарвистен не сұраймын?','What can I ask Jarvis?'),l('Укажите товар и бюджет, например «Canon до 5000». Не отправляйте в чат пароли и данные карты.','Зат пен баға шегін жазыңыз. Мысалы, «Canon 5000 теңгеге дейін». Құпиясөз бен карта деректерін жібермеңіз.','Try “Canon under 5000”. Keep passwords and card details out of chat.')]],
    [l('Работа','Жұмыс','Jobs'),[l('Где найти стажировку?','Тағылымдаманы қайдан табамын?','How do I find internships?'),l('Откройте «Работа и подработка» в каталоге. Выберите rEvent и фильтр «Стажировка». Вакансии демонстрационные.','Каталогтағы жұмыс бөлімін ашып, rEvent пен «Тағылымдама» сүзгісін таңдаңыз. Вакансиялар демонстрациялық.','Open Jobs in the catalog, choose rEvent and filter by Internship. These are sample openings.')]],
    ['#bizbirgemiz',[l('Как поддержать проект?','Жобаға қалай көмектесемін?','How do I support a project?'),l('Откройте #bizbirgemiz, выберите проект и сумму. Подтверждение сохраняется только в браузере. Деньги не переводятся.','Жоба мен соманы таңдаңыз. Растау осы браузерде ғана сақталады. Ақша аударылмайды.','Open #bizbirgemiz, pick a project and an amount. Confirmation stays in your browser. No money is transferred.')]]
  ] as [string,...[string,string][]][]
  const results=topics.flatMap(([title,...questions],i)=>{
    if(tab===1 && i>3 || tab===2 && i<4) return []
    const found=questions.filter(pair=>[title,...pair].join(' ').toLowerCase().includes(q.trim().toLowerCase()))
    return found.length ? [<section key={title}><h2>{title}</h2>{found.map(([question,answer])=><details key={question}><summary>{question}<ChevronDown size={15}/></summary><p>{answer}</p></details>)}</section>] : []
  })
  return <main className="help-page">
    <div className="community-bar"><Home/><a href="?page=bizbirgemiz">#bizbirgemiz</a></div>
    <div className="help-tabs">{[l('Все темы','Барлық тақырып','All topics'),l('Аренда','Жалға алу','Rentals'),l('Сервисы','Қызметтер','Services')].map((name,i)=><button key={name} aria-pressed={tab===i} onClick={()=>setTab(i)}>{name}</button>)}</div>
    <h1>{l('Чем вам помочь?','Сізге қалай көмектесеміз?','How can we help?')}</h1>
    <form onSubmit={e=>{e.preventDefault();document.getElementById('answers')?.scrollIntoView({block:'nearest'})}}>
      <Search size={21}/><input type="search" aria-label={l('Поиск','Іздеу','Search')} placeholder={l('Например, оплата или залог','Мысалы, төлем немесе кепілақы','Try payment or deposit')} value={q} onChange={e=>setQ(e.target.value)}/>
      <button>{l('Найти','Іздеу','Search')}</button>
    </form>
    <div id="answers">{results.length ? results : <button onClick={()=>{setQ('');setTab(0)}}>{l('Ничего не найдено. Показать все темы','Нәтиже жоқ. Барлығын көрсету','No results. Show all topics')}</button>}</div>
  </main>
}

export function Together({account}:{account:string}){
  const projects=[
    ['Bilim',l('Студентам','Студенттерге','Students'),l('Ноутбуки для учёбы','Оқуға арналған ноутбуктер','Laptops for learning'),l('Помочь студентам взять технику на время экзаменов.','Емтихан кезінде студенттерге техника алуға көмектесу.','Help students borrow laptops for exam season.')],
    ['Taban',l('Животным','Жануарларға','Animals'),l('Забота о животных','Жануарларға қамқорлық','Shelter supplies'),l('Собрать корм и тёплые лежанки для приюта.','Панадағы жануарларға жем мен жылы төсеніш жинау.','Provide food and warm bedding for a shelter.')],
    ['Taza',l('Экология','Экология','Environment'),l('Чистые тропы','Таза соқпақтар','Clean trails'),l('Обеспечить волонтёров перчатками и мешками для уборки горных троп.','Тау жолдарын тазалайтын еріктілерге қолғап пен қап беру.','Equip trail cleanup volunteers with gloves and bags.')]
  ]
  const [project,select]=useState(0)
  const [amount,setAmount]=useState('1000')
  const [custom,customize]=useState(false)
  const [done,finish]=useState(false)
  const key=account+'.bizbirgemiz'
  const [history,save]=useState<{id:number;sum:number}[]>(()=>JSON.parse(localStorage.getItem(key)??'[]'))
  const valid=Number.isSafeInteger(+amount)&&+amount>0&&+amount<=1000000
  const pick=(i:number)=>{select(i);finish(false)}
  const money=(sum:number)=>sum.toLocaleString('ru')+' ₸'
  const demo=l('Демо. Деньги не списываются. Все проекты вымышлены.','Демо. Ақша алынбайды. Барлық жоба ойдан шығарылған.','Demo only. No charges. All projects are fictional.')
  return <main className="together">
    <div className="together-cover">
      <div className="community-bar"><Home/><b>#bizbirgemiz</b><a href="#projects">{l('Проекты','Жобалар','Projects')}</a><a href="?page=help">{l('Помощь','Көмек','Help')}</a></div>
      <div className="giving">
        <section>
          <h1>{l('Делаем добро','Жақсылықты','Doing good')} <em>{l('вместе','бірге','together')}</em>{l(' с Arenda Hub',' жасайық',' with Arenda Hub')}</h1>
          <p>{l('Помогайте студентам, заботьтесь о животных и берегите природу.','Студенттерге көмектесіп, жануарларға қамқор болайық, табиғатты қорғайық.','Support students, care for animals and protect nature.')}</p>
          <a href="#projects">{l('Выбрать проект','Жоба таңдау','Explore projects')} <ArrowRight size={19}/></a>
        </section>
        <form id="give" onSubmit={e=>{
          e.preventDefault()
          if(!valid || done)return
          const next=[{id:project,sum:+amount},...history].slice(0,30)
          localStorage.setItem(key,JSON.stringify(next))
          save(next);finish(true)
        }}>
          <label htmlFor="cause">{l('Кому хотите помочь?','Кімге көмектескіңіз келеді?','Who would you like to help?')}</label>
          <select id="cause" value={project} onChange={e=>pick(+e.target.value)}>{projects.map(([name,group],i)=><option key={name} value={i}>{name} · {group}</option>)}</select>
          <p>{projects[project][3]}</p>
          <h2>{l('Сумма пожертвования','Көмек сомасы','Donation amount')}</h2>
          <div className="amounts">{[500,1000,2500,0].map(n=><button type="button" key={n} aria-pressed={n?!custom&&+amount===n:custom} onClick={()=>{finish(false);customize(!n);setAmount(n?String(n):'')}}>{n?money(n):l('Своя сумма','Өз сомам','Custom')}</button>)}</div>
          {custom&&<input type="number" min="1" max="1000000" required placeholder="₸" aria-label="₸" value={amount} onChange={e=>{setAmount(e.target.value);finish(false)}}/>}
          <button className="confirm-demo" disabled={!valid||done}>{done?l('Готово','Дайын','Done'):l('Поддержать в деморежиме','Демо режимінде қолдау','Simulate donation')}</button>
          <small role="status">{done && projects[project][0]+' · '+money(+amount)+' ✓ '}{demo}</small>
        </form>
      </div>
    </div>
    <section id="projects">
      <h2>{l('Как можно помочь','Қалай көмектесуге болады','Ways to help')}</h2>
      <div>{projects.map(([name,group,title,description],i)=><article key={name}>
        <div className="cause-art" style={{backgroundPosition:(i*50)+'% center'}}/>
        <small>{name} · {group}</small><h3>{title}</h3><p>{description}</p>
        <a href="#give" onClick={()=>pick(i)}>{l('Выбрать','Таңдау','Choose')} <ArrowRight size={16}/></a>
      </article>)}</div>
      {!!history.length&&<details><summary>{l('Мои демо-пожертвования','Менің демо көмегім','My demo contributions')} · {history.length}</summary>{history.map(({id,sum},i)=><p key={i}>{projects[id][0]} · {money(sum)}</p>)}</details>}
    </section>
  </main>
}
