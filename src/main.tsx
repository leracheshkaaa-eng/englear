import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App'
import './index.css'
import './lib/theme'
import { initI18n } from './i18n'
import { inject } from '@vercel/analytics'
import { rememberSource } from './lib/config'
import { initPwa } from './lib/pwa'
import { inTelegram, startTelegram, telegramReady } from './lib/tma'

// Whiteboard fonts are served by this site (see excalidrawFonts in vite.config.ts), not by a public CDN.
;(window as unknown as { EXCALIDRAW_ASSET_PATH: string }).EXCALIDRAW_ASSET_PATH = '/excalidraw/'

// Visit counts and referrers in the Vercel dashboard (no cookies). Does nothing in local dev.
inject()
rememberSource()
if (!inTelegram) initPwa()

// After a new deploy an open tab may ask for code files that no longer exist: reload once to get the new ones.
window.addEventListener('vite:preloadError', (e) => {
  try {
    if (sessionStorage.getItem('englean.reloadedAfterDeploy')) return
    sessionStorage.setItem('englean.reloadedAfterDeploy', '1')
  } catch {
    /* no storage: reload anyway */
  }
  e.preventDefault()
  location.reload()
})

// Load the interface language before the first render, so no text flashes in the wrong language.
// Inside Telegram (Mini App) the person is also signed in first, so the app opens on their own dashboard.
Promise.allSettled([initI18n(), startTelegram()]).finally(() => {
  ReactDOM.createRoot(document.getElementById('root')!).render(
    <React.StrictMode>
      <App />
    </React.StrictMode>,
  )
  telegramReady()
})
