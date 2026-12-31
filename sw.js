const CACHE='panel-financiero-v3';
const ASSETS=['./','./index.html','./app.js','./manifest.webmanifest','./icons/icon.svg',
 './assets/fonts/Manrope-400.woff2','./assets/fonts/Manrope-500.woff2','./assets/fonts/Manrope-600.woff2','./assets/fonts/Manrope-700.woff2','./assets/fonts/Manrope-800.woff2'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(CACHE).then(c=>c.addAll(ASSETS)).then(()=>self.skipWaiting()));});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim()));});
self.addEventListener('fetch',e=>{const u=new URL(e.request.url);if(u.origin!==location.origin)return;
 e.respondWith(caches.match(e.request).then(r=>r||fetch(e.request).then(res=>{const c=res.clone();caches.open(CACHE).then(x=>x.put(e.request,c));return res;}).catch(()=>caches.match('./index.html'))));});
