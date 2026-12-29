// 基本情報技術者 合格テキスト：オフライン用のキャッシュ
const CACHE = "fe-text-v2";
const CORE = ["./", "./index.html", "./manifest.webmanifest", "./apple-touch-icon.png", "./icon-192.png", "./icon-512.png"];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(CORE)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);

  // ページ本体：通信できれば最新版を取得して保存。圏外や3秒以上かかるときは保存済みの版を表示
  if (req.mode === "navigate") {
    const fromNet = fetch(req).then((res) => {
      if (res.ok) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put("./index.html", copy)); }
      return res;
    });
    const fallback = () => caches.match("./index.html");
    const slow = new Promise((r) => setTimeout(r, 3000)).then(fallback);
    e.respondWith(
      Promise.race([fromNet.catch(fallback), slow.then((hit) => hit || fromNet.catch(fallback))])
    );
    return;
  }

  // アイコンなど同じサイトのファイル：保存済みのものをすぐ返し、裏で更新
  if (url.origin === self.location.origin) {
    e.respondWith(
      caches.open(CACHE).then(async (c) => {
        const hit = await c.match(req);
        const net = fetch(req).then((res) => { if (res.ok) c.put(req, res.clone()); return res; }).catch(() => hit);
        return hit || net;
      })
    );
  }
});
