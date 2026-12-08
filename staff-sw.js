/* Weave Time service worker: network-first for the staff app, cached copy when offline. */
var CACHE = 'weave-time-v31';
var ASSETS = ['staff.html', 'staff-config.js', 'staff-core.js', 'staff.js', 'modes.js', 'agent-lookup.js', 'staff-auth.js', 'signup.js', 'staff-pw.js', 'staff-ping.js', 'admin-core.js', 'admin.js', 'admin-more.js', 'admin-people.js', 'driver-core.js', 'driver.js', 'admin-routes.js', 'ocr-core.js', 'wt-media.js', 'undelivered.js', 'autofill.js', 'admin-undelivered.js', 'suggestions.js', 'receipts-core.js', 'receipts.js', 'notices.js', 'team-hours.js', 'my-week-core.js', 'my-week.js', 'day-flow.js', 'attest.js', 'van-mileage.js', 'work-rules.js', 'hour-fixes.js', 'team-map.js', 'admin-suggest.js', 'admin-receipts.js', 'payroll-gate.js', 'staff.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-touch-icon.png'];
self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(CACHE).then(function (c) { return c.addAll(ASSETS); }).then(function () { return self.skipWaiting(); }));
});
self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (ks) {
    return Promise.all(ks.filter(function (k) { return k.indexOf('weave-time-') === 0 && k !== CACHE; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});
self.addEventListener('fetch', function (e) {
  var u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  var mine = ASSETS.some(function (f) { return u.pathname.endsWith('/' + f); });
  if (!mine) return; // leave other pages (Weave Connect) alone
  e.respondWith(fetch(e.request).then(function (r) {
    if (r.ok) { var cp = r.clone(); caches.open(CACHE).then(function (c) { c.put(e.request, cp); }); }
    return r;
  }).catch(function () { return caches.match(e.request, { ignoreSearch: true }).then(function (m) { return m || caches.match('staff.html'); }); }));
});
// v20: reminders sent by the Weave push sender (break over 15 min, lunch at 4 h, 8 h, Saturday "are your totals right?").
self.addEventListener('push', function (e) {
  var d = {}; try { d = e.data ? e.data.json() : {}; } catch (x) { d = { body: e.data ? e.data.text() : '' }; }
  e.waitUntil(self.registration.showNotification(d.title || 'Weave Time', { body: d.body || 'Open Weave Time.', tag: d.tag || 'weave', icon: 'icons/icon-192.png', badge: 'icons/icon-192.png', data: { url: d.url || 'staff.html' } }));
});
self.addEventListener('notificationclick', function (e) {
  e.notification.close();
  var url = new URL((e.notification.data && e.notification.data.url) || 'staff.html', self.registration.scope).href;
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(function (cs) {
    for (var i = 0; i < cs.length; i++) {
      if (cs[i].url.indexOf('staff.html') === -1) continue;
      var c = cs[i];
      return c.focus().then(function () {
        try { if (c.postMessage) c.postMessage({ type: 'weave-open', url: url }); } catch (x) {}
        if (c.navigate) return c.navigate(url);
      });
    }
    return self.clients.openWindow(url);
  }));
});
