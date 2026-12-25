import { createContext, useContext } from 'react'
export type Notice = {
  payload?: {start?:string; end?:string; reason?: string; first_day?: string; last_day?: string}
  id:string; kind:string; read_at:string|null; created_at:string; rental_id:string|null
  title:string; renter_name:string; owner_name:string; status:string; starts_at:string
  ends_at:string; agreed_total_kzt:number; listing_id:string
}
export const InboxContext=createContext({notes:[] as Notice[], live:false, revision:0, refresh:()=>{}})
export const useInbox=()=>useContext(InboxContext)
export const rentalDates=(start:string,end:string)=>[start,end].map(value=>value.slice(0,10).split('-').reverse().join('.')).join(' → ')

