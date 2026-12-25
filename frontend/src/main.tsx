import Admin from './Admin'
import { restoreProfile } from './catalogSession'
import { RentalInbox } from './RentalInbox'
import Account from './Account'
import { lang } from './market'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import './refresh.css'

document.documentElement.lang = lang()
window.addEventListener('pageshow', (event) => {
  if (event.persisted) location.reload()
})
const root = createRoot(document.getElementById('root')!)
restoreProfile().then(() => root.render(
  <StrictMode>
    <RentalInbox>{new URLSearchParams(location.search).has('account') ? <Account /> : new URLSearchParams(location.search).has("admin") ? <Admin/> : <App />}</RentalInbox>
  </StrictMode>,
)).catch(() => root.render(
  <main className="ah-account"><article>
    <h2>Не удалось загрузить профиль</h2>
    <button onClick={() => location.reload()}>Повторить</button>
  </article></main>
))
