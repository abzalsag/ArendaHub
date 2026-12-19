import { useEffect, useState, useCallback } from 'react'

type CalendarData = {today:string; busy:{start:string;end:string}[]}

export function overlaps(data:CalendarData, start:string, end:string){
  if(!start) return false
  return data.busy.some(period => start < period.end && (
    end > start ? end > period.start : start >= period.start
  ))
}

export function useAvailability(id:string){
  const [calendar,setCalendar]=useState<CalendarData>()
  const [failed,setFailed]=useState(false)
  const [revision,update]=useState(0)
  const refresh=useCallback(()=>update(n=>n+1),[])
  useEffect(()=>{
    const path='/api/v1/listings/'+encodeURIComponent(id)+'/availability'
    let socket:WebSocket
    let stopped=false
    let retry=0
    let request:AbortController | undefined
    async function load(){
      if(stopped) return
      request?.abort()
      const current=new AbortController()
      request=current
      try{
        const response=await fetch(path,{cache:'no-store',signal:current.signal})
        if(!response.ok) throw Error()
        const result:CalendarData=await response.json()
        if(!current.signal.aborted){
          setCalendar(result)
          setFailed(false)
        }
      }catch{
        if(!current.signal.aborted) setFailed(true)
      }
    }
    function connect(){
      socket=new WebSocket((location.protocol==='https:'?'wss://':'ws://')+location.host+path+'/ws')
      socket.onmessage=load
      socket.onclose=()=>{
        if(!stopped) retry=window.setTimeout(connect,4000)
      }
    }
    void load()
    connect()
    window.addEventListener('focus',load)
    // Also refresh on date rollover and recover from a missed event.
    const poll=window.setInterval(()=>{if(!document.hidden)void load()},30000)
    return ()=>{
      stopped=true
      request?.abort()
      socket.close()
      clearTimeout(retry)
      clearInterval(poll)
      window.removeEventListener('focus',load)
    }
  },[id,revision])
  return {calendar,failed,refresh}
}

