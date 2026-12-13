// EngLean service worker: makes the site installable as an app (home screen, dock) and shows a friendly page
// when there is no connection. It caches nothing: every page and file comes from the network, so a new
// deploy is always picked up at once.
const OFFLINE = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>EngLean</title><style>body{margin:0;min-height:100vh;display:grid;place-items:center;background:#f6efe6;color:#3b2a5c;font:16px/1.5 system-ui,sans-serif;text-align:center;padding:24px}
@media (prefers-color-scheme:dark){body{background:#17131d;color:#eee}}button{margin-top:16px;border:0;border-radius:999px;background:#5b3fa6;color:#fff;padding:12px 24px;font:600 16px system-ui}</style></head>
<body><div><div style="font-size:48px">🦊</div><h1 style="font-size:22px;margin:8px 0">No internet connection</h1>
<p>Нет подключения к интернету · Немає з'єднання</p><button onclick="location.reload()">↻</button></div></body></html>`

self.addEventListener('install', () => self.skipWaiting())
self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    if (self.registration.navigationPreload) await self.registration.navigationPreload.enable()
    await self.clients.claim()
  })())
})
self.addEventListener('fetch', (e) => {
  if (e.request.mode !== 'navigate') return
  e.respondWith((async () => {
    try {
      return (await e.preloadResponse) || (await fetch(e.request))
    } catch {
      return new Response(OFFLINE, { headers: { 'Content-Type': 'text/html; charset=utf-8' } })
    }
  })())
})
