/* تَعَاهُد — Service Worker
   لتحديث التطبيق عند عملائك: غيّر رقم VERSION أدناه ثم أعد رفع الملفات.
   التحديث يستبدل ملفات التطبيق المخزّنة فقط، ولا يمسّ بيانات المستخدم (localStorage). */
var VERSION = 'v1.2.1';
var CORE_CACHE = 'taahud-core-' + VERSION;
var FONT_CACHE = 'taahud-fonts-v1';
var CORE = [
  './',
  './index.html',
  './manifest.json',
  './privacy',
  './icon-192.png',
  './icon-512.png',
  './icon-maskable-512.png',
  './apple-touch-icon.png'
];

self.addEventListener('install', function (e) {
  e.waitUntil(
    caches.open(CORE_CACHE)
      .then(function (c) { return c.addAll(CORE); })
      .then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener('activate', function (e) {
  e.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.map(function (k) {
        // نحذف نسخ ملفات التطبيق القديمة فقط، ونُبقي كاش الخطوط
        if (k.indexOf('taahud-core-') === 0 && k !== CORE_CACHE) return caches.delete(k);
      }));
    }).then(function () { return self.clients.claim(); })
  );
});

self.addEventListener('fetch', function (e) {
  var req = e.request;
  if (req.method !== 'GET') return;
  var url = new URL(req.url);

  // الخطوط (Google Fonts): تُخزَّن عند أول تحميل ثم تعمل دون اتصال
  if (url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com') {
    e.respondWith(
      caches.open(FONT_CACHE).then(function (cache) {
        return cache.match(req).then(function (hit) {
          var net = fetch(req).then(function (res) {
            if (res && (res.ok || res.type === 'opaque')) cache.put(req, res.clone());
            return res;
          }).catch(function () { return hit; });
          return hit || net;
        });
      })
    );
    return;
  }

  // ملفات التطبيق من نفس الموقع: الكاش أولاً ثم الشبكة
  if (url.origin === self.location.origin) {
    e.respondWith(
      caches.match(req, { ignoreSearch: true }).then(function (hit) {
        if (hit) return hit;
        return fetch(req).then(function (res) {
          if (res && res.ok) {
            var copy = res.clone();
            caches.open(CORE_CACHE).then(function (c) { c.put(req, copy); });
          }
          return res;
        }).catch(function () {
          if (req.mode === 'navigate') return caches.match('./index.html');
        });
      })
    );
  }
  // أي طلب خارجي آخر (مثل رابط تقويم جوجل) يمرّ كما هو
});
