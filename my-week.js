/*! © 2026 Jeffery Watson / Watson Agency LLC. All rights reserved. Proprietary and confidential. */
/* weave-fp: build=v15.7-v34 owner=Jeffery Watson / Watson Agency LLC */
/* Weave Time — clock helpers + "My week".
   Clock tab: elapsed time, last-shift receipt, saved/on-phone status, "I forgot to clock out" for shifts open 14 h+, a check before
   clock-out when a route has no finish card, and an Add-to-Home-Screen tip. My week tab: hours by day, shifts, own route packages and a
   "Check before payday" list. Read-only except the normal clock-out punch the person chooses to make (with their note). */
(function () {
  'use strict';
  var A = window.WTApp, W = window.WTW; if (!A || !W || !window.WT) return;
  var $ = function (id) { return document.getElementById(id); }, esc = A.esc, hm = A.hm, C = WT.CONFIG, S = A.settings;
  var srv = {}, srvAt = {}, modal = null;
  function me() { return A.me() || {}; }
  function d() { return A.db(); }
  function isDriver() { return me().role === 'driver'; }
  function test() { return !!(A.inTestMode && A.inTestMode()); }
  function mine(test) { return WT.modePunches(WT.forOwner(d().punches, me().email), test); }
  function fmt(ms) { return new Date(ms).toLocaleString('en-US', { timeZone: C.TIMEZONE, weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }); }
  function sameDay(a, b) { return WT.dateKey(a) === WT.dateKey(b); }
  function when(ms, now) { return sameDay(ms, now) ? A.shortTime(ms) : fmt(ms); }
  function acked(s) { var k = d().longAck; return !!(k && k.email === me().email && k.start === s.start && Date.now() < k.until); }
  function savedPill(ps) {
    var p = WT.sortPunches(ps).pop(); if (!p) return '';
    return p.syncStatus === 'synced' ? '<span class="pill ok">✓ Saved to the office' + (p.syncedAt ? ' at ' + esc(A.shortTime(p.syncedAt)) : '') + '</span>'
      : '<span class="pill wait">⟳ Saved on this phone — sends by itself when you have signal</span>';
  }

  // ===== Clock tab =====
  function clockAssist() {
    var el = $('clockAssist'); if (!el) return;
    var now = Date.now(), ps = mine(test()), sh = W.shifts(ps, now, WT), o = W.openShift(sh), h = '';
    if (o) {
      h += '<p class="elapsed">Clocked in since <b>' + esc(when(o.start, now)) + '</b> · <b>' + hm(o.paidMin) + '</b> paid so far' + (o.lunchMin ? ' · lunch ' + hm(o.lunchMin) + ' unpaid' : '') + '</p>';
      if (o.long && !acked(o)) h += forgotBox(o, now);
    } else {
      var l = W.lastClosed(sh);
      if (l) h += '<p class="elapsed">Last shift: ' + esc(fmt(l.start)) + ' – ' + esc(sameDay(l.start, l.end) ? A.shortTime(l.end) : fmt(l.end)) + ' · <b>' + hm(l.paidMin) + '</b> paid' + (l.lunchMin ? ' (lunch ' + hm(l.lunchMin) + ' unpaid)' : '') + '</p>';
    }
    h += savedPill(ps);
    var keep = $('fgStop') ? $('fgStop').value : '';   // the 30 s refresh must not wipe a half-typed time
    el.innerHTML = h; if (keep && $('fgStop')) $('fgStop').value = keep;
  }
  function forgotBox(o, now) {
    var mx = WT.dateKey(now) + 'T' + new Date(now).toLocaleTimeString('en-GB', { timeZone: C.TIMEZONE, hour: '2-digit', minute: '2-digit' });
    var mn = WT.dateKey(o.start) + 'T' + new Date(o.start).toLocaleTimeString('en-GB', { timeZone: C.TIMEZONE, hour: '2-digit', minute: '2-digit' });
    return '<div class="warnbox" id="forgotBox"><b>You have been clocked in for ' + Math.floor(o.durH) + ' hours</b> (since ' + esc(fmt(o.start)) + '). Did you forget to clock out?' +
      '<label for="fgStop">When did you actually stop working? (Central time)</label><input id="fgStop" type="datetime-local" min="' + mn + '" max="' + mx + '">' +
      '<p class="err" id="fgErr" hidden></p><button class="go" type="button" data-fg="send">I forgot — clock out and send this time</button>' +
      '<button class="ghost sm" type="button" data-fg="still">I’m still working</button>' +
      '<p class="muted">Your clock-out is saved at the current time with your note. Jeff or Marcia fixes the hours from your note — nothing changes on its own.</p></div>';
  }
  function centralMs(v) {   // "YYYY-MM-DDTHH:MM" read as Central time
    var m = /^(\d{4}-\d{2}-\d{2})T(\d{2}):(\d{2})/.exec(v || ''); if (!m) return NaN;
    return WT.midnight(m[1], C.TIMEZONE) + (+m[2]) * 3600000 + (+m[3]) * 60000;
  }
  function forgotSend() {
    var now = Date.now(), o = W.openShift(W.shifts(mine(test()), now, WT)); if (!o) return;
    var ms = centralMs($('fgStop').value), bad = W.stopTimeProblem(ms, o.start, now), e = $('fgErr');
    if (bad) { e.textContent = bad; e.hidden = false; return; }
    A.punch('clock_out', 'Forgot to clock out. I actually stopped about ' + fmt(ms) + ' CT (shift started ' + fmt(o.start) + '). Please correct my hours.');
  }

  // ===== check before Clock Out =====
  function openRoutes() {
    var t = test(); return (d().routes || []).filter(function (r) { return r.email === me().email && !r.preview && !r.finish && !!(r.start && r.start.is_test) === t; });
  }
  function showModal(html) {
    if (!modal) { modal = document.createElement('div'); modal.className = 'modal'; modal.id = 'mwModal'; document.body.appendChild(modal);
      modal.addEventListener('click', function (ev) { if (ev.target === modal) modal.hidden = true; }); }
    modal.innerHTML = '<div class="card">' + html + '</div>'; modal.hidden = false;
  }
  document.addEventListener('click', function (ev) {
    var b = ev.target.closest('[data-act="clock_out"]');
    if (!b || A.currentScreen() !== 'app') return;
    var o = W.openShift(W.shifts(mine(test()), Date.now(), WT)), rs = isDriver() ? openRoutes() : [];
    if (o && o.long) {
      ev.stopPropagation(); ev.preventDefault();
      return showModal('<h2>This shift is ' + Math.floor(o.durH) + ' hours long</h2><p>You clocked in ' + esc(fmt(o.start)) + '. Did you forget to clock out earlier?</p>' +
        '<button class="go" type="button" data-mw="forgot">Yes — enter when I stopped</button><button class="ghost" type="button" data-mw="out">No, I worked the whole time — clock out</button>');
    }
    if (rs.length) {
      ev.stopPropagation(); ev.preventDefault();
      return showModal('<h2>Enter your end-of-route count first?</h2><p><b>' + esc(rs[0].start.route_name || 'Your route') + '</b> (started ' + esc(when(Date.parse(rs[0].startedAt), Date.now())) + ') has no end-of-route count yet — how many packages you delivered and brought back.</p>' +
        '<button class="go" type="button" data-mw="route">Enter delivered / returned now</button><button class="ghost" type="button" data-mw="out">Clock out anyway</button>');
    }
  }, true);
  document.addEventListener('click', function (ev) {
    var m = ev.target.closest('[data-mw]'), f = ev.target.closest('[data-fg]');
    if (m) {
      modal.hidden = true;
      if (m.dataset.mw === 'out') A.punch('clock_out');
      if (m.dataset.mw === 'forgot') { var k = d().longAck; if (k && k.email === me().email) { d().longAck = null; A.save(); } clockAssist(); var fb = $('forgotBox'); if (fb) { fb.scrollIntoView({ block: 'center' }); $('fgStop').focus(); } }
      if (m.dataset.mw === 'route') { var c = $('drvCard'), te = c && c.querySelector('[data-drv="toend"]'); if (te) te.click(); if (c) c.scrollIntoView({ block: 'start' }); }
    }
    if (f && f.dataset.fg === 'send') forgotSend();
    if (f && f.dataset.fg === 'still') { var o = W.openShift(W.shifts(mine(test()), Date.now(), WT)); if (o) { d().longAck = { email: me().email, start: o.start, until: Date.now() + 4 * 3600000 }; A.save(); } clockAssist(); }
    document.querySelectorAll('details.menu[open]').forEach(function (x) { if (!x.contains(ev.target) || ev.target.closest('details.menu > div button')) x.open = false; });
    if (ev.target.id === 'ihDone') { localStorage.setItem('weavetime.installTip', 'done'); installTip(); }
  });

  // ===== Add to Home Screen tip =====
  function installTip() {
    var el = $('installTip'); if (!el) return;
    var standalone = window.navigator.standalone === true || (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches);
    var mobile = /iPhone|iPad|iPod|Android/i.test(navigator.userAgent || ''), ios = /iPhone|iPad|iPod/i.test(navigator.userAgent || '');
    if (standalone || !mobile || localStorage.getItem('weavetime.installTip') === 'done') { el.hidden = true; return; }
    el.innerHTML = '<b>Tip:</b> put Weave on your Home Screen so it’s one tap away and stays signed in. ' +
      (ios ? 'In Safari tap Share (the square with the arrow), then “Add to Home Screen”.' : 'Tap the ⋮ menu, then “Add to Home screen” or “Install app”.') +
      ' <button class="ghost sm" type="button" id="ihDone">Got it</button>';
    el.hidden = false;
  }

  // ===== My week =====
  function fetchRoutes(ws) {
    var s = d().session; if (!isDriver() || !s || s.authNeeded || s.mustChangePassword || !A.endpointReady()) return;
    if (srvAt[ws] && Date.now() - srvAt[ws] < 120000) return; srvAt[ws] = Date.now();
    A.api({ action: 'route_today', appKey: S.PUNCH_APP_KEY, sessionToken: s.token, week_start: ws }).then(function (j) {
      if (j && j.ok) { srv[ws] = j.routes || []; myWeek(); }
    }, function () {});
  }
  function myWeek() {
    var el = $('myWeek'); if (!el || A.currentScreen() !== 'app') return;
    var now = Date.now(), ws = WT.weekStart(now), we = WT.addDays(ws, 6), real = mine(false), s = WT.weekSummary(real, ws, now, C.TIMEZONE);
    var t0 = WT.midnight(ws, C.TIMEZONE), t1 = WT.midnight(WT.addDays(ws, 7), C.TIMEZONE);
    var sh = W.shifts(real, now, WT).filter(function (x) { var e = x.end || now; return e >= t0 && x.start < t1; });
    var max = Math.max.apply(null, s.days.map(function (x) { return x.netHours; }).concat([8]));
    var h = '<div class="hrs">' + s.totals.netHours.toFixed(2) + ' h</div><p class="muted">' + esc(A.dayLabel(ws) + ' – ' + A.dayLabel(we)) + ' · ' +
      sh.filter(function (x) { return !x.issue; }).length + ' shift(s) · lunch ' + hm(s.totals.lunchMinutes) + ' unpaid · breaks ' + hm(s.totals.breakMinutes) + ' paid</p>';
    h += '<div class="daystrip">' + s.days.map(function (x) {
      return '<div class="' + (x.date === WT.dateKey(now) ? 'today' : '') + '"><i style="height:' + Math.round(x.netHours / max * 100) + '%"></i><b>' + (x.netHours ? x.netHours.toFixed(1) : '–') + '</b><span>' + esc(A.dayLabel(x.date).slice(0, 3)) + '</span></div>';
    }).join('') + '</div>';
    var routes = [];
    if (isDriver()) { setTimeout(function () { var w = $('week'); if (w && !w.hidden) fetchRoutes(ws); }, 0); routes = W.normRoutes(d().routes, srv[ws], me().email, ws, we, WT, false); }
    var pending = WT.pendingPunches(d().punches, me().email).filter(function (p) { return !p.isTest; }).length;
    var ck = W.checks({ WT: WT, fmt: fmt, dayLabel: A.dayLabel, shifts: sh, routes: routes, driver: isDriver(), pending: pending, now: now, today: WT.dateKey(now), ws: ws, we: we });
    h += '<h3>Check before payday</h3><ul class="chk">' + ck.map(function (c) { return '<li class="' + c.level + '">' + esc(c.text) + '</li>'; }).join('') + '</ul>';
    h += '<h3>Shifts</h3><ul class="pl">' + (sh.map(function (x) {
      var tags = (x.open ? ' <span class="tag on">open</span>' : '') + (x.long ? ' <span class="tag off">' + Math.floor(x.durH) + ' h — check</span>' : '') +
        (x.corrected ? ' <span class="tag na">corrected</span>' : '') + (x.issue ? ' <span class="tag off">needs fixing</span>' : '') + (x.synced ? ' <span class="tag on">saved</span>' : ' <span class="tag na">on phone</span>');
      return '<li><b>' + esc(fmt(x.start)) + '</b> – ' + (x.open ? 'now' : esc(sameDay(x.start, x.end) ? A.shortTime(x.end) : fmt(x.end))) + ' · <b>' + hm(x.paidMin) + '</b>' + tags + '</li>';
    }).join('') || '<li class="muted">No shifts yet this week.</li>') + '</ul>';
    if (isDriver()) {
      var rt = W.routeTotals(routes);
      h += '<h3>Routes &amp; packages</h3>' + (routes.length ? '<p>Delivered this week: <b>' + rt.delivered + '</b> on ' + rt.finished + ' finished route' + (rt.finished === 1 ? '' : 's') + ' (started with ' + rt.startPk + ').</p>' : '') +
        '<ul class="pl">' + (routes.map(function (r) {
          return '<li><b>' + esc(A.dayLabel(r.date)) + '</b> ' + esc(r.name) + ' · start ' + (r.startPk == null ? '?' : r.startPk) + ' → ' +
            (r.finished ? 'delivered ' + (r.delivered == null ? '?' : r.delivered) : '<span class="tag off">no end-of-route count</span>') + (r.onPhone ? ' <span class="tag na">on phone</span>' : '') + '</li>';
        }).join('') || '<li class="muted">No route cards yet this week.</li>') + '</ul><p class="muted">Packages come from your own start-of-route and end-of-route counts. The office checks them against the Hub.</p>';
    }
    if (test()) h += '<p class="muted">Test mode: everything above is real (payroll) data only. TEST punches are listed under Punch details.</p>';
    h += '<p class="muted">Something wrong? Tell Jeff or Marcia. Corrections they make show here marked “corrected”.</p><h3>Punch details</h3>';
    el.innerHTML = h;
  }
  A.on('render', function (sc) { if (sc !== 'app') return; clockAssist(); installTip(); myWeek(); });
  A.on('punched', function () { clockAssist(); });
  window.WTMyWeek = { render: myWeek, clock: clockAssist, centralMs: centralMs };
})();
