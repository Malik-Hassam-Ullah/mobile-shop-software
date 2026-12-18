const name='mobile-retail-shell-1'
self.addEventListener('install',e=>e.waitUntil(caches.open(name).then(c=>c.addAll(['/offline.html','/icon.svg','/manifest.webmanifest']))))
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(names=>Promise.all(names.filter(k=>k.startsWith('mobile-retail-shell-')&&k!==name).map(k=>caches.delete(k))))))
self.addEventListener('fetch',e=>{
 const r=e.request,url=new URL(r.url)
 if(url.origin!==self.location.origin||r.method!=='GET'||url.pathname.startsWith('/api'))return
 if(r.mode==='navigate')e.respondWith(fetch(r).catch(()=>caches.match('/offline.html')))
 else if(url.pathname.startsWith('/assets/')&&['script','style','font'].includes(r.destination)){
 e.respondWith(caches.open(name).then(async c=>{
 const hit=await c.match(r)
 if(hit)return hit
 const reply=await fetch(r)
 if(reply.ok)await c.put(r,reply.clone())
 return reply
 }))
 }
})
