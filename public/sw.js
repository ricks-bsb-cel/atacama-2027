const C='viagem-mxqv5c8m7w4yb',CORE=['./','manifest.webmanifest','icon-192.png','icon-512.png','apple-touch-icon.png'];
const FONT_CSS='https://fonts.googleapis.com/css2?family=Space+Grotesk:wght@400;500;600;700&display=swap';
// instala já com tudo, inclusive as fontes, para abrir sem internet desde a segunda vez
self.addEventListener('install',e=>{e.waitUntil(caches.open(C).then(async c=>{await c.addAll(CORE);
  try{const r=await fetch(FONT_CSS,{mode:'cors'});if(r.ok){await c.put(FONT_CSS,r.clone());const css=await r.text();
    await Promise.all([...css.matchAll(/url\((https:[^)]+)\)/g)].map(m=>fetch(m[1],{mode:'cors'}).then(f=>f.ok&&c.put(m[1],f)).catch(()=>{})))}}catch(_){}
}).then(()=>self.skipWaiting()))});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k.startsWith('viagem-')&&k!==C).map(k=>caches.delete(k)))).then(()=>self.clients.claim()))});
const put=(r,res)=>{if(res&&(res.ok||res.type==='opaque')){const cp=res.clone();caches.open(C).then(c=>c.put(r,cp))}return res};
self.addEventListener('fetch',e=>{const r=e.request;if(r.method!=='GET')return;const u=new URL(r.url);
  if(u.searchParams.has('vgcheck'))return;
  // a base de dados vem sempre da internet (a página guarda a própria cópia); só as fotos ficam no cache
  if(u.origin===location.origin&&u.pathname.startsWith('/api/')&&!u.pathname.startsWith('/api/img/'))return;
  if(r.mode==='navigate'&&u.origin===location.origin){
    // abre na hora com o que está guardado; em paralelo busca a versão nova e avisa a página se mudou
    e.respondWith(caches.match('./').then(cached=>{
      const net=fetch(r,{cache:'no-cache'}).then(async res=>{if(res.ok&&res.type==='basic'){await caches.open(C).then(c=>c.put('./',res.clone()));
}return res});
      if(cached){e.waitUntil(net.catch(()=>{}));return cached}
      return net.catch(()=>Response.error())}));return}
  if(u.origin===location.origin||/(^|\.)(fonts\.googleapis|fonts\.gstatic)\.com$/.test(u.hostname)){
    e.respondWith(caches.match(r).then(m=>{const net=fetch(r).then(res=>put(r,res)).catch(()=>m);if(m){e.waitUntil(net);return m}return net}))}});
