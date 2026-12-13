/* HieuY: minimal offline shell cache. Bump CACHE on any shell change to invalidate old caches. */
var CACHE="hieuy-shell-v1";
var SHELL=["/","/index.html","/favicon.svg","/manifest.webmanifest","/assets/styles.css","/assets/app.js","/assets/sync.js","/assets/supabase-config.js","/data/phrases.json"];

self.addEventListener("install",function(e){
  e.waitUntil(caches.open(CACHE).then(function(c){return c.addAll(SHELL)}).then(function(){return self.skipWaiting()}));
});
self.addEventListener("activate",function(e){
  e.waitUntil(caches.keys().then(function(keys){
    return Promise.all(keys.filter(function(k){return k!==CACHE}).map(function(k){return caches.delete(k)}));
  }).then(function(){return self.clients.claim()}));
});
self.addEventListener("fetch",function(e){
  if(e.request.method!=="GET")return;
  var url=new URL(e.request.url);
  if(url.origin!==location.origin)return; // let CDN/Supabase requests pass straight through

  if(url.pathname.indexOf("/data/")===0){
    // network-first so new phrases show up right away; cache as offline fallback
    e.respondWith(
      fetch(e.request).then(function(res){
        var copy=res.clone();
        caches.open(CACHE).then(function(c){c.put(e.request,copy)});
        return res;
      }).catch(function(){return caches.match(e.request)})
    );
    return;
  }
  // shell: cache-first, refresh in background
  e.respondWith(
    caches.match(e.request).then(function(cached){
      var fresh=fetch(e.request).then(function(res){
        if(res.ok)caches.open(CACHE).then(function(c){c.put(e.request,res.clone())});
        return res;
      }).catch(function(){return cached});
      return cached||fresh;
    })
  );
});
