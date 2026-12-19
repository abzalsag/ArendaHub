import { createPortal } from 'react-dom'
import { useRef, useState } from 'react'
import { Check, X, Volume2, VolumeX } from 'lucide-react'
import { l } from './market'
import './advent.css'

const days: [number,string,string,string][] = [
  [0,'Отправьте близкому новогоднюю открытку','Жақыныңызға мерекелік ашықхат жіберіңіз','Send a holiday card'],
  [1,'Посчитайте ёлки по дороге домой','Үйге дейінгі шыршаларды санаңыз','Count the fir trees on your way home'],
  [2,'Смастерите ёлочную игрушку','Шыршаға ойыншық жасаңыз','Make a tree ornament'],
  [3,'Выучите зимнее стихотворение','Қыс туралы өлең жаттаңыз','Learn a winter poem'],
  [7,'Украсьте окно бумажными узорами','Терезені қағаз өрнекпен безендіріңіз','Decorate a window with paper shapes'],
  [4,'Испеките имбирное печенье','Зімбірлі печенье пісіріңіз','Bake gingerbread cookies'],
  [5,'Сделайте праздничный венок','Мерекелік гүлтәж жасаңыз','Make a holiday wreath'],
  [1,'Нарядите ёлку вместе с друзьями','Достарыңызбен шырша безендіріңіз','Decorate a tree with friends'],
  [7,'Вырежьте снежинку из бумаги','Қағаздан қар ұлпасын қиыңыз','Cut out a paper snowflake'],
  [8,'Зажгите дома гирлянду','Үйдегі мерекелік шамдарды жағыңыз','Turn on the fairy lights'],
  [14,'Спойте любимую новогоднюю песню','Сүйікті мерекелік әніңізді айтыңыз','Sing a holiday song'],
  [6,'Сделайте доброе дело','Бір жақсылық жасаңыз','Do a good deed'],
  [0,'Напишите письмо себе в 2027 год','2027 жылғы өзіңізге хат жазыңыз','Write a letter to your 2027 self'],
  [10,'Приготовьте горячее какао','Ыстық какао дайындаңыз','Make hot cocoa'],
  [9,'Придумайте праздничный костюм','Мерекелік киім ойластырыңыз','Plan a festive outfit'],
  [3,'Загадайте желание под звёздами','Жұлдыздарға қарап тілек тілеңіз','Make a wish under the stars'],
  [11,'Покатайтесь на санках','Шана тебіңіз','Go sledding'],
  [14,'Посмотрите зимний мультфильм','Қыс туралы мультфильм көріңіз','Watch a winter cartoon'],
  [15,'Вспомните лучший день года','Жылдың ең жақсы күнін еске алыңыз','Recall your best day this year'],
  [13,'Слепите снеговика или нарисуйте его','Аққала жасаңыз немесе суретін салыңыз','Build or draw a snowman'],
  [12,'Придумайте новогоднюю сказку','Жаңа жыл туралы ертегі құрастырыңыз','Invent a holiday story'],
  [7,'Сделайте снежного ангела','Қарға періште бейнесін салыңыз','Make a snow angel'],
  [1,'Нарисуйте десять разных ёлок','Он түрлі шырша салыңыз','Draw ten different fir trees'],
  [2,'Выберите семейное фото года','Жылдың отбасылық фотосын таңдаңыз','Pick a family photo of the year'],
  [9,'Устройте домашний спектакль','Үйде қойылым ұйымдастырыңыз','Put on a play at home'],
  [8,'Прогуляйтесь по праздничному городу','Мерекелік қаланы аралаңыз','Take a walk to see the lights'],
  [6,'Упакуйте подарок своими руками','Сыйлықты өзіңіз ораңыз','Wrap a present'],
  [5,'Составьте плейлист для праздника','Мерекелік әндер тізімін жасаңыз','Make a holiday playlist'],
  [4,'Устройте пикник у ёлки','Шырша жанында пикник жасаңыз','Have a picnic by the tree'],
  [15,'Сделайте общее фото с близкими','Жақындарыңызбен бірге суретке түсіңіз','Take a group photo with loved ones'],
  [3,'Вместе встретьте Новый год!','Жаңа жылды бірге қарсы алыңыз!','Welcome the New Year together!'],
]

function Sticker({n}:{n:number}){
  return <i aria-hidden="true" className="advent-art" style={{backgroundPosition:(n%4)*100/3+'% '+Math.floor(n/4)*100/3+'%'}}/>
}

export default function Advent({account}:{account:string}){
  const ref=useRef<HTMLDialogElement>(null)
  const music = useRef<HTMLAudioElement>(null)
  const [playing, setPlaying] = useState(false)
  function playMusic(){
    const track = music.current
    if (!track) return
    void track.play().catch(() => setPlaying(false))
  }
  function stopMusic(){
    const track = music.current
    if (!track) return
    track.pause()
    track.currentTime = 0
    setPlaying(false)
  }
  const key=account+'.advent.2027'
  const [opened,save]=useState<number[]>(()=>JSON.parse(localStorage.getItem(key)??'[]'))
  const [day,setDay]=useState(0)
  const title=l('Спойлеры 2027','Спойлерлер 2027','Spoilers 2027')
  const month=l('декабря','желтоқсан','December')
  const [icon,ru,kk,en]=days[day-1]??days[0]
  function reveal(n:number){
    setDay(n)
    if(!opened.includes(n)){
      const next=[...opened,n]
      save(next)
      localStorage.setItem(key,JSON.stringify(next))
    }
  }
  return <>
    <button className="spoilers" aria-haspopup="dialog" onClick={()=>{
      setDay(0)
      ref.current?.showModal()
      playMusic()
      ref.current?.scrollTo(0,0)
    }}>{title}</button>
    {createPortal(<dialog className="advent" ref={ref} onClose={stopMusic} aria-label={title} onCancel={event=>{
      if(day){event.preventDefault();setDay(0)}
    }} onClick={e=>{if(e.target===ref.current)ref.current?.close()}}>
      <audio ref={music} src="/advent.wav" preload="none" loop
        onPlaying={()=>setPlaying(true)} onPause={()=>setPlaying(false)} />
      <div className="advent-inner">
        <button className="advent-sound"
          aria-label={playing ? l('Выключить музыку','Музыканы өшіру','Pause music') : l('Включить музыку','Музыканы қосу','Play music')}
          onClick={()=>playing ? music.current?.pause() : playMusic()}>
          {playing ? <Volume2 size={21}/> : <VolumeX size={21}/>}
        </button>
        <button className="advent-close" aria-label={l('Закрыть','Жабу','Close')} onClick={()=>ref.current?.close()}><X/></button>
        <div className="advent-top">
          <small>{l('Адвент-календарь','Адвент күнтізбесі','Advent calendar')}</small>
          <h1>{title}</h1>
          <p>{l('Откройте окошко и узнайте задание дня','Күннің тапсырмасын көру үшін ұяшықты ашыңыз','Open a door to reveal a festive activity')}</p>
          <b>{opened.length} / 31</b>
        </div>
        <div className="advent-grid" inert={day>0}>
          {days.map(([n],i)=><button className="door" key={i} aria-label={(i+1)+' '+month}
            aria-pressed={opened.includes(i+1)} onClick={()=>reveal(i+1)}>
            <strong>{i+1}</strong><Sticker n={n}/>
            {opened.includes(i+1)&&<Check size={17}/>}
          </button>)}
        </div>
        {day>0&&<div className="day-cover" onClick={()=>setDay(0)}>
          <section key={day} role="status" onClick={e=>e.stopPropagation()}>
            <Sticker n={icon}/><b>{day} {month}</b><h2>{l(ru,kk,en)}</h2>
            <button autoFocus onClick={()=>setDay(0)}>{l('К календарю','Күнтізбеге оралу','Back to calendar')}</button>
          </section>
        </div>}
      </div>
    </dialog>,document.body)}
  </>
}
