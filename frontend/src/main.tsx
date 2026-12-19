import Account from './Account'
import { lang } from './market'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'

document.documentElement.lang = lang()
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    {new URLSearchParams(location.search).has('account') ? <Account /> : <App />}
  </StrictMode>,
)
