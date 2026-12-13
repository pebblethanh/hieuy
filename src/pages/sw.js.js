// Service worker, generated at build time so every deploy gets a new cache name: visitors pick
// up new versions on their next visit instead of being stuck on an old copy.
//   /_astro/*  (file names contain a content hash): cache-first, kept forever
//   pages and /phrases.json: network-first, cached copy when offline
//   /audio/*: left to the browser's own cache (clips never change; media requests use ranges)
const BUILD = process.env.VERCEL_GIT_COMMIT_SHA?.slice(0, 12) || String(Date.now());

export function GET() {
  const js = `const CACHE="hieuy-${BUILD}";
const PRECACHE=["/","/tu-dien","/chu-de","/so-tay","/on-tap","/phrases.json","/boot.js","/favicon.svg","/manifest.webmanifest"];
self.addEventListener("install",e=>{e.waitUntil(caches.open(CACHE).then(c=>c.addAll(PRECACHE)).then(()=>self.skipWaiting()))});
self.addEventListener("activate",e=>{e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim()))});
self.addEventListener("fetch",e=>{
  const r=e.request;if(r.method!=="GET")return;
  const u=new URL(r.url);if(u.origin!==location.origin||u.pathname.startsWith("/_vercel/")||u.pathname.startsWith("/audio/"))return;
  if(u.pathname.startsWith("/_astro/")){
    e.respondWith(caches.match(r).then(hit=>hit||fetch(r).then(res=>{if(res.ok){const c=res.clone();caches.open(CACHE).then(x=>x.put(r,c))}return res})));
    return;
  }
  e.respondWith(fetch(r).then(res=>{
    if(res.ok&&res.type==="basic"){const c=res.clone();caches.open(CACHE).then(x=>x.put(u.pathname==="/"?"/":r,c))}
    return res;
  }).catch(()=>caches.match(r,{ignoreSearch:true}).then(hit=>hit||(r.mode==="navigate"?caches.match("/"):Response.error()))));
});`;
  return new Response(js, { headers: { "Content-Type": "text/javascript; charset=utf-8" } });
}
