const C='viagem-mxp43vhnmay7i',CORE=['./','manifest.webmanifest','icon-192.png','icon-512.png','apple-touch-icon.png'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(C).then(c=>c.addAll(CORE)).then(()=>self.skipWaiting()))});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k.startsWith('viagem-')&&k!==C).map(k=>caches.delete(k)))).then(()=>self.clients.claim()))});
const put=(r,res)=>{if(res&&(res.ok||res.type==='opaque')){const cp=res.clone();caches.open(C).then(c=>c.put(r,cp))}return res};
self.addEventListener('fetch',e=>{const r=e.request;if(r.method!=='GET')return;const u=new URL(r.url);
  if(r.mode==='navigate'&&u.origin===location.origin){
    e.respondWith(new Promise(ok=>{let done=false;const fb=()=>caches.match('./').then(m=>{if(!done&&m){done=true;ok(m)}});
      const t=setTimeout(fb,4000);
      fetch(r).then(res=>{clearTimeout(t);if(res.ok)put('./',res);if(!done){done=true;ok(res)}}).catch(()=>{clearTimeout(t);caches.match('./').then(m=>{if(!done){done=true;ok(m||Response.error())}})})}));return}
  if(u.origin===location.origin||/(^|\.)(fonts\.googleapis|fonts\.gstatic)\.com$/.test(u.hostname)){
    e.respondWith(caches.match(r).then(m=>{const net=fetch(r).then(res=>put(r,res)).catch(()=>m);return m||net}))}});
