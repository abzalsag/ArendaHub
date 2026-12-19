export const stores = [
  'Bella Donna',
  'Pascal',
  'Shredder.kz',
  'AlmatyGo',
  'OLX Kazakhstan',
  'Kaspi Объявления',
  'Garderob.kz',
  'Market.kz',
]
export const boards = [
  'rEvent',
  'hh.kz',
  'Kaspi Job',
  'Halyk Jumys',
  'Enbek.kz',
]
export const descriptions = [
  'Ювелирные украшения',
  'Телефоны и ноутбуки',
  'Горы и зимний спорт',
  'Каршеринг и самокаты',
  'Камеры и звук',
  'Техника',
  'Аксессуары',
  'Досуг',
]
export const lang = () => localStorage.getItem('hub.lang') || 'ru'
export const l = (ru: string, kk: string, en: string) =>
  lang() === 'kk' ? kk : lang() === 'en' ? en : ru
export type Contact = { id: string; name: string; subject: string }
export function contact(c: Contact) {
  window.dispatchEvent(new CustomEvent('hub-chat', { detail: c }))
}
