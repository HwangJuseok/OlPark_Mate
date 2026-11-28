// 올팍메이트 service worker — 오프라인 시 마지막으로 본 화면/데이터를 보여주는 단순 캐시 전략
const CACHE = "olpark-v3"; // 새 로고(2026-11-29) — 버전을 올려 예전 캐시(옛 아이콘)를 지운다
const SHELL = ["/", "/chat", "/exit", "/calendar", "/more", "/offline.html", "/icons/icon.svg"];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL).catch(() => {})));
  self.skipWaiting();
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
  );
  self.clients.claim();
});

self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith("/api/mcp") || url.pathname.startsWith("/api/chat")) return;
  // 네트워크 우선, 실패 시 캐시 → 오프라인 페이지
  e.respondWith(
    fetch(req)
      .then((res) => {
        if (res.ok && (req.mode === "navigate" || url.pathname.startsWith("/api/") || url.pathname.startsWith("/_next/static"))) {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put(req, copy));
        }
        return res;
      })
      .catch(async () => (await caches.match(req)) || (req.mode === "navigate" ? caches.match("/offline.html") : Response.error()))
  );
});
