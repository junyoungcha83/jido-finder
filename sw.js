// 지도찾기 오프라인 캐시 — 앱 셸 + 데이터. 네트워크 우선, 실패 시 캐시.
const CACHE='jido-finder-v1';
const ASSETS=['./','./index.html','./assets/app.css','./assets/app.js','./manifest.webmanifest','./assets/icon.svg',
  './data/sgg_matrix.json','./data/sgg.geojson'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(CACHE).then(c=>c.addAll(ASSETS)).catch(()=>{}));self.skipWaiting();});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k!==CACHE).map(k=>caches.delete(k)))));self.clients.claim();});
self.addEventListener('fetch',e=>{
  const r=e.request; if(r.method!=='GET')return;
  if(new URL(r.url).origin!==self.location.origin)return;       // 타일·Leaflet CDN 은 통과
  e.respondWith(fetch(r).then(res=>{const cp=res.clone();caches.open(CACHE).then(c=>c.put(r,cp)).catch(()=>{});return res;})
    .catch(()=>caches.match(r).then(m=>m||caches.match('./index.html'))));
});
