const key='pg-vitrine-v5-0'
const pages=['/linha3/documentos.html','/linha3/radar.html','/linha3/app.js','/linha3/layout.css',"/linha2/base.css","/linha2/fluxo.js","/linha2/qr.js","/linha2/fretecerto.html","/linha2/garantias.html","/linha2/contratos.html","/linha2/inspecao-qr.html","/linha2/entregas.html","/linha2/manutencao-recorrente.html","/fabrica/agendasmart/app.js","/fabrica/agendasmart/style.css","/fabrica/agendasmart/index.html","/fabrica/servicopro/app.js","/fabrica/servicopro/style.css","/fabrica/servicopro/index.html","/fabrica/orcapro/style.css","/fabrica/orcapro/app.mjs","/fabrica/orcapro/core.mjs","/fabrica/orcapro/index.html","/fabrica/pedidoexpress/app.js","/fabrica/pedidoexpress/style.css","/fabrica/pedidoexpress/index.html","/fabrica/tecos/styles.css","/fabrica/tecos/app.mjs","/fabrica/tecos/flow.mjs","/fabrica/tecos/index.html","/fabrica/higieniza/app.js","/fabrica/higieniza/style.css","/fabrica/higieniza/index.html",'/','/style.css','/site.js','/install.js','/extras.js','/01.html','/app.webmanifest','/icon192.png','/icon512.png',...['01','24','26','27'].map(id=>'/galeria/'+id+'.svg')]
self.addEventListener('install',e=>e.waitUntil(caches.open(key).then(c=>c.addAll(pages)).then(()=>self.skipWaiting())))
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('pg-vitrine-')&&k!==key).map(k=>caches.delete(k)))).then(()=>self.clients.claim())))
self.addEventListener('fetch',e=>{
 const u=new URL(e.request.url)
 if(e.request.method!=='GET'||u.origin!==location.origin||u.search||!pages.includes(u.pathname))return
 e.respondWith(fetch(e.request).then(async r=>{if(r.ok&&!r.redirected){const c=await caches.open(key);await c.put(e.request,r.clone())}return r}).catch(()=>caches.match(e.request)))
})
