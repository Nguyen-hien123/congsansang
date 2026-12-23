// Cổng sẵn sàng — lưu app trên máy để mở được khi mất mạng. Bản: 20261216-1400
const BAN = "css-20261223-guong-noi-tam", TEP = ["index.html", "bai20.html", "bai21.html", "bai22.html", "bai23.html", "bai24.html", "bai25.html", "bai26.html", "bai27.html", "bai28.html", "bai29.html", "bai30.html", "bai31.html", "bai32.html", "manifest.webmanifest", "icon-192.png", "icon-512.png", "icon-180.png", "anh/logo-lop-hoa-hop.png", "anh/banner-loi-chao.jpg", "anh/guong-noi-tam.jpg", "tro-choi/so-diem-web.js", "tro-choi/diem-danh.js", "tro-choi/quay-hs.js", "thu-vien/bai-py.js"];
// "./" là cùng trang với index.html nên không tải hai lần; thư viện 3D, QR (~1 MB) không tải sẵn: lần đầu dùng mới tải rồi lưu lại
self.addEventListener("install", e => { e.waitUntil(caches.open(BAN).then(c => c.addAll(TEP))); self.skipWaiting(); });
self.addEventListener("activate", e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith("css-") && k !== BAN).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener("fetch", e => {
  const r = e.request, u = new URL(r.url);
  if (r.method !== "GET" || u.origin !== location.origin) return;           // kết quả gửi về Google Sheet đi thẳng, không qua đây
  if (u.pathname.includes("/thu-vien/") || u.pathname.includes("/anh/chibi/")) {                                // thư viện, ảnh nhân vật chibi: có sẵn trong máy thì dùng, chưa có thì tải một lần rồi lưu
    e.respondWith(caches.match(r, { ignoreSearch: true }).then(x => x || fetch(r).then(y => { if (y.ok) { const z = y.clone(); caches.open(BAN).then(c => c.put(r, z)); } return y; })));
    return;
  }
  if (u.pathname.includes("/tro-choi/")) {                                  // Góc trò chơi: lấy bản mới, mất mạng thì dùng bản đã mở lần trước
    e.respondWith(fetch(r).then(x => { if (x.ok) { const y = x.clone(); caches.open(BAN).then(c => c.put(r, y)); } return x; })
      .catch(() => caches.match(r, { ignoreSearch: true })));
    return;
  }
  if (r.mode === "navigate" && r.destination === "iframe") {                 // trang con (baiNN.html) mở trong khung: lưu đúng tên của nó, KHÔNG ghi đè index.html
    e.respondWith(fetch(r).then(x => { if (x.ok) { const y = x.clone(); caches.open(BAN).then(c => c.put(r, y)); } return x; })
      .catch(() => caches.match(r, { ignoreSearch: true })));
    return;
  }
  if (r.mode === "navigate" && u.pathname.includes("/chia-se/")) {          // trang chia sẻ cho giáo viên khác: không lưu đè lên app của học sinh
    e.respondWith(fetch(r).catch(() => caches.match(r, { ignoreSearch: true })));
    return;
  }
  if (r.mode === "navigate") {                                               // có mạng: lấy bản mới nhất của cô; mất mạng: dùng bản đã lưu
    e.respondWith(fetch(r).then(x => { const y = x.clone(); caches.open(BAN).then(c => c.put("index.html", y)); return x; })
      .catch(() => caches.match("index.html")));
    return;
  }
  e.respondWith(caches.match(r).then(x => x || fetch(r)));
});
