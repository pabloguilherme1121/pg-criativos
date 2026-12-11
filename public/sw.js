const key='pg-vitrine-v3-1'
const pages=['/','/style.css','/site.js','/install.js','/extras.js','/01.html','/app.webmanifest','/icon192.png','/icon512.png',...['01','24','26','27'].map(id=>'/galeria/'+id+'.svg')]
self.addEventListener('install',e=>e.waitUntil(caches.open(key).then(c=>c.addAll(pages)).then(()=>self.skipWaiting())))
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('pg-vitrine-')&&k!==key).map(k=>caches.delete(k)))).then(()=>self.clients.claim())))
self.addEventListener('fetch',e=>{
 const u=new URL(e.request.url)
 if(e.request.method!=='GET'||u.origin!==location.origin||u.search||!pages.includes(u.pathname))return
 e.respondWith(fetch(e.request).then(async r=>{if(r.ok&&!r.redirected){const c=await caches.open(key);await c.put(e.request,r.clone())}return r}).catch(()=>caches.match(e.request)))
})
