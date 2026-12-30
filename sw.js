/* 듀니 업무센터 · 모몽가 PWA 서비스 워커
   - 앱 껍데기(HTML·아이콘·manifest)를 미리 저장해 오프라인에서도 열립니다.
   - 페이지 이동은 네트워크 우선, 실패하면 저장해 둔 화면을 보여 줍니다.
   - 아이콘·이미지는 캐시 우선이라 두 번째 실행부터 빠릅니다.
   - 미리 저장은 cache 'reload'로 받아, 브라우저 HTTP 캐시에 남은 옛 영상이
     새 버전에 다시 담기는 일이 없게 합니다. */
const VERSION = 'deuni-momonga-v3.0.36-2';
const CORE_CACHE = VERSION + '-core';
const FONT_CACHE = VERSION + '-fonts';

const CORE = [
  './',
  './index.html',
  './manifest.json',
  './icons/icon-180.png',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable-512.png',
  './icons/momonga-head.png',
  './office_day.png',
  './office_night.png',
  './office_day.webp',
  './office_night.webp',
  './office_day_loop.mp4',
  './office_night_loop.mp4',
  './fonts/SUITE-Bold.woff2',
  './fonts/Cafe24SsurroundAir.woff'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CORE_CACHE)
      .then((cache) => Promise.all(
        CORE.map((url) => fetch(new Request(url, { cache: 'reload' }))
          .then((res) => (res && res.ok ? cache.put(url, res) : null))
          .catch(() => null))
      ))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(
        keys
          .filter((key) => key.indexOf('deuni-momonga-') === 0 && key !== CORE_CACHE && key !== FONT_CACHE)
          .map((key) => caches.delete(key))
      ))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);

  // 외부(웹폰트 등): 캐시 우선, 없으면 받아서 저장
  if (url.origin !== self.location.origin) {
    event.respondWith(
      caches.open(FONT_CACHE).then(async (cache) => {
        const hit = await cache.match(request);
        if (hit) return hit;
        try {
          const response = await fetch(request);
          if (response && (response.ok || response.type === 'opaque')) {
            cache.put(request, response.clone());
          }
          return response;
        } catch (error) {
          return hit || Response.error();
        }
      })
    );
    return;
  }

  // 페이지 이동: 네트워크 우선, 실패 시 저장된 화면
  if (request.mode === 'navigate') {
    event.respondWith((async () => {
      try {
        const fresh = await fetch(request);
        const cache = await caches.open(CORE_CACHE);
        cache.put('./index.html', fresh.clone());
        return fresh;
      } catch (error) {
        const cache = await caches.open(CORE_CACHE);
        return (await cache.match('./index.html')) ||
               (await cache.match('./')) ||
               new Response('오프라인 상태예요. 인터넷이 연결되면 다시 열립니다.', {
                 status: 503,
                 headers: { 'Content-Type': 'text/plain; charset=utf-8' }
               });
      }
    })());
    return;
  }

  // 그 밖의 같은 출처 요청: 캐시 우선
  event.respondWith((async () => {
    const cache = await caches.open(CORE_CACHE);
    const hit = await cache.match(request, { ignoreSearch: true });
    if (hit) return hit;
    try {
      const response = await fetch(request);
      if (response && response.ok) cache.put(request, response.clone());
      return response;
    } catch (error) {
      return hit || Response.error();
    }
  })());
});
