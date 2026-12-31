/* 쿠폰의 정석 — 최소 서비스워커 (PWA 홈 화면 바로가기용)
   - 쿠폰·가게목록 실시간 DB(Google Apps Script, 외부 origin)와 비GET 요청은
     가로채지 않고 그대로 통과시킵니다.
   - 같은 주소(origin)의 GET 요청만 네트워크 우선(network-first)으로 처리해
     항상 최신 index.html 을 보여 주고, 오프라인일 때만 마지막 캐시를 씁니다. */
const CACHE_NAME = 'coupon-gajwa-v2';

self.addEventListener('install', function () {
  self.skipWaiting();
});

self.addEventListener('activate', function (event) {
  event.waitUntil(
    caches.keys()
      .then(function (keys) {
        return Promise.all(
          keys.filter(function (key) { return key !== CACHE_NAME; })
              .map(function (key) { return caches.delete(key); })
        );
      })
      .then(function () { return self.clients.claim(); })
  );
});

self.addEventListener('fetch', function (event) {
  const request = event.request;

  // GET이 아닌 요청(POST 등)은 그대로 통과시킵니다.
  if (request.method !== 'GET') return;

  // 같은 주소(origin)가 아닌 외부 요청(Google Apps Script API, 폰트 CDN 등)은 그대로 통과시킵니다.
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  event.respondWith(
    fetch(request, { cache: 'no-cache' })
      .then(function (response) {
        // 정상 응답은 최신본으로 캐시를 갱신해 두고 그대로 돌려줍니다(네트워크 우선).
        if (response && response.ok && response.type === 'basic') {
          const copy = response.clone();
          caches.open(CACHE_NAME)
            .then(function (cache) { return cache.put(request, copy); })
            .catch(function () {});
        }
        return response;
      })
      .catch(function () {
        // 네트워크가 끊겼을 때만: 같은 주소 캐시 → 없으면 오류 응답
        return caches.match(request)
          .then(function (cached) { return cached || caches.match(request, { ignoreSearch: true }); })
          .then(function (cached) { return cached || Response.error(); });
      })
  );
});
