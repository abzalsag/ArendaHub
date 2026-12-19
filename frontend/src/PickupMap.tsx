import { useEffect, useRef } from 'react'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import './pickup.css'

const centers:Record<string,[number,number]>={
  'алматы':[43.247,76.924],almaty:[43.247,76.924],
  'астана':[51.133,71.43],astana:[51.133,71.43],
  'шымкент':[42.32,69.59],shymkent:[42.32,69.59],
  'атырау':[47.106,51.914],atyrau:[47.106,51.914],
  'караганда':[49.8,73.09],'қарағанды':[49.8,73.09],karaganda:[49.8,73.09],
  'актобе':[50.28,57.17],'ақтөбе':[50.28,57.17],'актау':[43.65,51.16],
  'павлодар':[52.29,76.96],'костанай':[53.21,63.62],'тараз':[42.9,71.37],
  'семей':[50.41,80.23],'туркестан':[43.3,68.26],'түркістан':[43.3,68.26],
}
type Props={city:string;pin:string;mark?:(value:string)=>void}
const markerIcon=L.divIcon({className:'pickup-marker',html:'<i></i>',iconSize:[30,38],iconAnchor:[15,36]})
export default function PickupMap({city,pin,mark}:Props){
  const box=useRef<HTMLDivElement>(null)
  const map=useRef<L.Map|null>(null)
  const key=city.trim().toLowerCase()
  const editable=!!mark
  useEffect(()=>{
    const el=box.current!
    const view=L.map(el,{scrollWheelZoom:false,worldCopyJump:true})
    map.current=view
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{
      maxZoom:19,attribution:'&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a>',
    }).addTo(view)
    if(mark)view.on('click',e=>{
      const p=e.latlng.wrap()
      mark(p.lat.toFixed(6)+','+p.lng.toFixed(6))
    })
    const size=new ResizeObserver(()=>view.invalidateSize())
    size.observe(el)
    return ()=>{size.disconnect();view.remove();map.current=null}
  },[mark])
  useEffect(()=>{
    const view=map.current!
    if(!pin){view.setView(centers[key]||[48,67],centers[key]?12:5);return}
    const [lat,lng]=pin.split(',').map(Number)
    const point=L.latLng(lat,lng)
    view.setView(point,editable && view.getZoom()?Math.max(15,view.getZoom()):16)
    const marker=L.marker(point,{icon:markerIcon,draggable:editable,title:'Место выдачи'}).addTo(view)
    marker.on('dragend',()=>{
      const p=marker.getLatLng().wrap()
      mark?.(p.lat.toFixed(6)+','+p.lng.toFixed(6))
    })
    return ()=>{marker.remove()}
  },[pin,key,mark,editable])
  const coord=pin.split(',').reverse().join(',')
  return <div className="pickup-block">
    {editable && <><strong>Точка выдачи</strong>
      <small>Нажмите на карту или перетащите метку к месту встречи. Точка будет видна всем.</small>
      <input type="hidden" name="pin" value={pin}/></>}
    <div className="pickup-map" ref={box} aria-label="Карта места выдачи"/>
    {pin && <><small>{pin.replace(',',', ')}</small>
      <a href={'https://yandex.kz/maps/?ll='+coord+'&pt='+coord+',pm2rdm&z=17'} target="_blank" rel="noreferrer">Открыть точку в Яндекс Картах ↗</a></>}
  </div>
}

