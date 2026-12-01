/* Weave Time v20 — day flow: server feature check (my_totals), "Start my day" for drivers, in-app reminders
   (break past 15 min, lunch at 4 h, 8 h notice), and the automatic "arrived at" note (not a clock-in).
   Works on older servers: anything needing v14 stays hidden until my_totals answers. */
(function () {
  'use strict';
  var A = window.WTApp; if (!A || !window.WT) return;
  var $ = function (id) { return document.getElementById(id); }, esc = A.esc, C = WT.CONFIG, S = A.settings;
  var loading = false, pendingStart = false, breakTimer = null, arrAt = 0, lastFeat = '';
  function d() { return A.db(); }
  function me() { return A.me() || {}; }
  function test() { return !!(A.inTestMode && A.inTestMode()); }
  function mine() { return WT.modePunches(WT.forOwner(d().punches, me().email), test()); }
  function v14() { var v = d().v14; return v && v.email === me().email ? v : null; }
  function has(f) { var v = v14(); return !!(v && (v.features || []).indexOf(f) !== -1); }
  function applyCap() { C.BREAK_CAP_ON = has('break_cap'); }
  function session() { var s = d().session; return s && !s.authNeeded && !s.mustChangePassword && A.endpointReady() ? s : null; }
  function call(body) { var s = session(); return s ? A.api(Object.assign({ appKey: S.PUNCH_APP_KEY, sessionToken: s.token }, body)) : Promise.reject(new Error('offline')); }
  // ---- server feature check: my_totals (v14+). Old servers answer "Unknown action." -> features stay off. ----
  function load(force) {
    var v = v14(); if (loading || !session() || (!force && v && Date.now() - v.at < 300000)) return Promise.resolve(v);
    loading = true;
    return call({ action: 'my_totals' }).then(function (j) {
      loading = false;
      var nv = j && j.ok ? { email: me().email, at: Date.now(), features: j.features || [], totals: j } : { email: me().email, at: Date.now(), features: [], old: /unknown action/i.test((j && j.error) || '') };
      d().v14 = nv; A.save(); applyCap();
      var key = nv.features.join(','); if (key !== lastFeat) { lastFeat = key; A.render(); } else { paint(); if (window.WTAttestPaint) window.WTAttestPaint(); }
      return nv;
    }, function () { loading = false; return v14(); });
  }
  window.WTFlow = { load: load, has: has, totals: function () { var v = v14(); return v && v.totals; }, call: call, mine: mine };

  // ---- Start my day (drivers): clock in, then the Start Route form opens filled in from what we already know ----
  function lastRouteGuess() {
    var D = window.WTD || { ROUTES: [], VEHICLES: [] }, rs = (d().routes || []).filter(function (r) { return r.email === me().email && !r.preview && r.start && r.start.route_name && !r.start.is_test; })
      .sort(function (a, b) { return Date.parse(b.startedAt) - Date.parse(a.startedAt); });
    var route = rs[0] && rs[0].start.route_name, vehicle = rs[0] && rs[0].start.vehicle, t = window.WTFlow.totals();
    if (!route && t && t.this_week && t.this_week.hub && t.this_week.hub.days.length) route = t.this_week.hub.days[t.this_week.hub.days.length - 1].route;
    var map = { '1001': 'Route 1', '1009': 'Route 9', 'three notch': '3 Notch', '3 notch': '3 Notch' }; if (route && map[String(route).toLowerCase()]) route = map[String(route).toLowerCase()];
    return { route: route || '', vehicle: vehicle || '', D: D };
  }
  function prefill() {
    var k = me().email, g = lastRouteGuess(), dr = d().routeDrafts = d().routeDrafts || {}, f = (dr[k] = dr[k] || { start: { totes: [{}, {}, {}] }, finish: {} }).start, filled = [];
    function put(field, list, v) { if (!v || f[field]) return; if (list.indexOf(v) !== -1) f[field] = v; else { f[field] = 'Other'; f[field + 'Other'] = v; } filled.push(field); }
    put('route', g.D.ROUTES, g.route); put('vehicle', g.D.VEHICLES, g.vehicle);
    A.save(); return filled;
  }
  A.on('punched', function (rec) {
    if (rec && rec.type === 'clock_in' && pendingStart) {
      pendingStart = false; var filled = prefill(); A.render();
      setTimeout(function () { var c = $('drvCard'); if (c) c.scrollIntoView({ block: 'start' }); }, 50);
      A.flash('Clocked in. ' + (filled.length ? 'Route and van are filled in from last time — check them, ' : '') + 'add your package count (or a screenshot), then tap Start Route.');
    }
    if (rec && rec.lat != null && (rec.type === 'clock_in')) arrival({ lat: rec.lat, lng: rec.lng });
    if (rec) setTimeout(function () { load(true); }, 1500);
  });

  // ---- automatic "arrived at" note: only when the app is open and location permission is already granted ----
  function placeAt(p) { var t = window.WTFlow.totals(), pl = (t && t.places) || []; return pl.filter(function (x) { return WT.haversineM(x, p) <= x.radius_m; })[0]; }
  function arrival(p) {
    if (!has('arrival') || !p) return; var pl = placeAt(p); if (!pl) return;
    var today = WT.dateKey(Date.now()), a = d().arrivals = d().arrivals || {}; if (a.date !== today) { d().arrivals = a = { date: today, seen: {} }; }
    if (a.seen[pl.name]) return; a.seen[pl.name] = { at: Date.now(), sent: false }; A.save(); paint();
    call({ action: 'arrival_note', latitude: p.lat, longitude: p.lng, accuracy_m: p.acc || '' }).then(function (j) { if (j && j.ok) { a.seen[pl.name].sent = true; A.save(); } }, function () {});
  }
  function arrivalCheck() {
    if (!has('arrival') || Date.now() - arrAt < 600000 || WT.stateOf(mine()) !== 'off' || !navigator.permissions || !navigator.geolocation) return;
    arrAt = Date.now();
    navigator.permissions.query({ name: 'geolocation' }).then(function (q) {
      if (q.state !== 'granted') return;   // never pops a permission prompt just for this
      navigator.geolocation.getCurrentPosition(function (pos) { arrival({ lat: pos.coords.latitude, lng: pos.coords.longitude, acc: Math.round(pos.coords.accuracy) }); }, function () {}, { maximumAge: 120000, timeout: 15000 });
    }, function () {});
  }

  // ---- reminders shown in the app ----
  function localNotify(title, body) {
    try { if (window.Notification && Notification.permission === 'granted' && navigator.serviceWorker) navigator.serviceWorker.ready.then(function (r) { r.showNotification(title, { body: body, tag: 'wt-local', icon: 'icons/icon-192.png' }); }); } catch (e) {}
  }
  function banners(ps, now) {
    var st = WT.stateOf(ps), s = WT.sortPunches(ps), last = s[s.length - 1], h = '';
    var cin = s.filter(function (p) { return p.type === 'clock_in'; }).pop(), since = cin ? Date.parse(cin.ts) : now;
    clearTimeout(breakTimer);
    if (st === 'break' && last) {
      var bm = (now - Date.parse(last.ts)) / 60000, cap = C.BREAK_PAID_MAX_MIN;
      if (has('break_cap')) {
        if (bm >= cap) h += '<div class="warnbox"><b>Break: ' + Math.floor(bm) + ' min.</b> Break time after ' + cap + ' minutes is unpaid. Tap <b>Break End</b> when you are back.</div>';
        else { h += '<p class="pill wait">Break: ' + Math.floor(bm) + ' min · first ' + cap + ' min are paid</p>';
          breakTimer = setTimeout(function () { A.render(); A.flash('Your break just passed ' + cap + ' minutes — the rest is unpaid. Tap Break End when you are back.', true); localNotify('Break is over ' + cap + ' minutes', 'Break time after ' + cap + ' minutes is unpaid. Tap Break End in Weave.'); }, (cap - bm) * 60000 + 1000); }
      }
    }
    if (st !== 'off' && cin) {
      var onH = (now - since) / 3600000, lunched = s.some(function (p) { return Date.parse(p.ts) >= since && p.type === 'lunch_start'; });
      var canOut = WT.allowed(ps).indexOf('clock_out') !== -1;
      var extra = st === 'lunch' ? ' · at lunch' : st === 'break' ? ' · on break' : '';
      h += '<div class="banner" id="stillIn">You\'re still clocked in since ' + esc(A.shortTime(since)) + extra +
        (canOut ? ' <button class="go sm" type="button" data-flow="out" style="margin-left:.5rem;display:inline-block;width:auto;padding:.4rem .75rem">Clock out</button>' : '') + '</div>';
      if (!has('work_rules')) {
        if (onH >= 8) h += '<div class="warnbox"><b>' + Math.floor(onH) + '+ hours on the clock.</b> If you are done, clock out.' + (has('team_live') ? ' Jeff and Marcia get an alert after 8 hours.' : '') + '</div>';
        else if (onH >= 4 && !lunched && st === 'on') h += '<p class="banner">4+ hours on the clock — tap <b>Lunch Start</b> when you take your lunch (lunch is unpaid).</p>';
      }
    }
    return h;
  }
  function paint() {
    var el = $('dayFlow'); if (!el || A.currentScreen() !== 'app') return;
    var ps = mine(), st = WT.stateOf(ps), now = Date.now(), h = '', drv = me().role === 'driver';
    var openRoute = (d().routes || []).some(function (r) { return r.email === me().email && !r.preview && !r.finish; });
    var sd = drv && st === 'off' && !openRoute;
    document.body.classList.toggle('sd-on', sd);
    if (sd) h += '<button class="go big" type="button" data-flow="start">' + (test() ? 'Start my TEST day' : 'Start my day') + '</button>' +
      '<p class="muted">Clocks you in and opens your route form, filled in with what Weave already knows.</p><button class="ghost sm" type="button" data-flow="plain">Just clock in (no route today)</button>';
    h += banners(ps, now);
    var a = d().arrivals; if (a && a.date === WT.dateKey(now)) Object.keys(a.seen).forEach(function (n) { h += '<p class="muted">📍 Arrived at ' + esc(n) + ' ' + esc(A.shortTime(a.seen[n].at)) + ' (noted automatically — not a clock-in)</p>'; });
    el.innerHTML = h;
    var bp = $('breakPolicy'); if (bp) bp.textContent = has('break_cap') ? 'Lunch is unpaid (subtracted). Breaks: the first ' + C.BREAK_PAID_MAX_MIN + ' minutes of each break are paid; time after that is unpaid and shown separately.' : bp.textContent;
  }
  document.addEventListener('click', function (ev) {
    var b = ev.target.closest('[data-flow]'); if (!b || A.currentScreen() !== 'app') return;
    if (b.dataset.flow === 'start') { pendingStart = true; A.punch('clock_in'); }
    if (b.dataset.flow === 'plain') A.punch('clock_in');
    if (b.dataset.flow === 'out') A.punch('clock_out');
  });

  // Reminder push / #clock-out: open the Clock tab and scroll to Clock out. Does not punch for them.
  function openClockOut() {
    var tab = document.querySelector('#app [data-tab="clock"]'); if (tab) tab.click();
    setTimeout(function () {
      var btn = document.querySelector('#stillIn [data-flow="out"]') || document.querySelector('#actions [data-act="clock_out"]');
      if (btn) { try { btn.scrollIntoView({ behavior: 'smooth', block: 'center' }); } catch (e) {} if (btn.focus) btn.focus(); }
    }, 80);
  }
  function hashIsOut() {
    var h = (location.hash || '').replace(/^#/, '').toLowerCase();
    return h === 'clock-out' || h === 'clockout';
  }
  function openFromHash() { if (hashIsOut()) openClockOut(); }
  window.addEventListener('hashchange', openFromHash);
  if (navigator.serviceWorker && navigator.serviceWorker.addEventListener) {
    navigator.serviceWorker.addEventListener('message', function (ev) {
      var d = ev.data || {};
      if (d.type !== 'weave-open' || !d.url) return;
      try { var u = new URL(d.url, location.href); if (u.hash && u.hash !== location.hash) location.hash = u.hash; else openClockOut(); }
      catch (x) { openClockOut(); }
    });
  }

  A.on('render', function (sc) { if (sc !== 'app') return; applyCap(); paint(); load(false); arrivalCheck(); openFromHash(); });
  A.on('visible', function () { load(true); });
  applyCap(); if (A.currentScreen() === 'app') setTimeout(function () { paint(); load(false); openFromHash(); }, 0);
})();
