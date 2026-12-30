// Never store sheet data, session responses or organizer pages.
self.addEventListener('install',event=>event.waitUntil(self.skipWaiting()))
self.addEventListener('activate',event=>event.waitUntil(self.clients.claim()))
self.addEventListener('fetch',event=>{
 if(event.request.mode==='navigate'){
  event.respondWith(fetch(event.request).catch(()=>new Response(`<!doctype html><meta name=viewport content="width=device-width,initial-scale=1"><title>Pitch In</title><body style="font:18px system-ui;background:#fffdf5;color:#155b46;padding:10%"><h1>Pitch In</h1><p>You’re offline. Reconnect to view sheets or save changes.</p><button style="font:inherit;padding:12px" onclick="location.reload()">Try again</button>`,{headers:{'Content-Type':'text/html;charset=utf-8'}})))
 }
})
