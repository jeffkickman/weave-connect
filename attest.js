/* Weave Time v20 — "Are your totals right?" check-ins (daily at clock-out, weekly on Saturday, last week on Sunday)
   and the optional phone-reminder (web push) switch. Needs server v14 (my_totals features 'attest' / 'push'). */
(function () {
  'use strict';
  var A = window.WTApp, F = window.WTFlow; if (!A || !F || !window.WT) return;
  var $ = function (id) { return document.getElementById(id); }, esc = A.esc, sending = false, offOpen = '';
  function d() { return A.db(); }
  function me() { return A.me() || {}; }
  function dow(k) { var a = k.split('-').map(Number); return new Date(Date.UTC(a[0], a[1] - 1, a[2])).getUTCDay(); }
  function hourCT(ms) { return +new Date(ms).toLocaleString('en-US', { timeZone: WT.CONFIG.TIMEZONE, hour: 'numeric', hour12: false }) % 24; }
  function done() { var o = d().attested = d().attested || {}; if (o.email !== me().email) { d().attested = o = { email: me().email, a: {} }; } return o.a; }
  function queue() { return (d().attestQ = d().attestQ || []); }
  function flush() {
    if (sending || !queue().length) return; sending = true;
    var b = queue()[0];
    F.call(Object.assign({ action: 'attest_add' }, b)).then(function (j) { sending = false; if (j && (j.ok || /required|Tell us/.test(j.error || ''))) { queue().shift(); A.save(); flush(); } }, function () { sending = false; });
  }
  // Which question (if any) is due right now. Never more than one card at a time.
  function due() {
    if (!F.has('attest') || A.inTestMode()) return null;
    var t = F.totals(); if (!t) return null;
    var ps = F.mine(), st = WT.stateOf(ps), now = Date.now(), today = WT.dateKey(now), ws = WT.weekStart(now), a = done(), s = WT.sortPunches(ps), last = s[s.length - 1];
    var tw = t.this_week || {}, pw = t.prev_week || {};
    function answered(kind, period, srv) { return a[kind + '|' + period] || srv; }
    if (dow(today) === 0 && st !== 'off' && (pw.worked_days || []).length && !answered('weekly', pw.week_start, pw.attest && pw.attest.weekly))
      return { kind: 'weekly', period: pw.week_start, label: 'Last week (' + A.dayLabel(pw.week_start) + ' – ' + A.dayLabel(WT.addDays(pw.week_start, 6)) + ')', hours: pw.hours, w: pw, source: 'sunday' };
    if (st !== 'off') return null;
    var outToday = last && last.type === 'clock_out' && WT.dateKey(Date.parse(last.ts)) === today;
    var hours = WT.weekSummary(ps, ws, now).totals.netHours;
    var srvDaily = ((tw.attest && tw.attest.daily) || []).filter(function (x) { return x.date === today; })[0];
    if (dow(today) === 6 && (outToday || hourCT(now) >= 18) && hours > 0 && !answered('weekly', ws, tw.attest && tw.attest.weekly))
      return { kind: 'weekly', period: ws, label: 'This week', hours: hours, w: tw, source: outToday ? 'saturday_clockout' : 'saturday_evening', alsoDaily: outToday ? today : '' };
    if (outToday && !answered('daily', today, srvDaily && srvDaily.answer)) return { kind: 'daily', period: today, label: 'This week so far', hours: hours, w: tw, source: 'clockout' };
    return null;
  }
  function pk(w) { var p = w.packages || {}; return p.delivered_packages || 0; }
  function card(q) {
    var hub = q.w.hub, h = '<div class="attest"><h3>Are your running totals right?</h3><p class="muted">' + esc(q.label) + '</p><ul class="chk">' +
      '<li>Hours: <b>' + esc(String(q.hours)) + ' h</b></li><li>Packages delivered (your end-of-route counts): <b>' + pk(q.w) + '</b></li>' +
      (hub ? '<li>Amazon Hub count: <b>' + hub.packages + '</b></li>' : '') + '</ul>';
    if (offOpen === q.kind + q.period) return h + '<label>What looks off?<textarea id="attNote" rows="3" maxlength="500" placeholder="Example: Tuesday I forgot to clock out at 5:30"></textarea></label>' +
      '<button class="go" type="button" data-att="sendoff">Send to the office</button> <button class="ghost sm" type="button" data-att="back">Back</button></div>';
    return h + '<button class="go" type="button" data-att="yes">Yes, correct</button> <button class="ghost" type="button" data-att="off">Something\'s off</button> ' +
      '<button class="ghost sm" type="button" data-att="dismissed">Not now</button></div>';
  }
  function answer(q, ans, note) {
    var base = { answer: ans, note: note || '', hours_shown: q.hours, packages_shown: pk(q.w), hub_packages_shown: q.w.hub ? q.w.hub.packages : '', source: q.source, prompted_utc: new Date().toISOString() };
    queue().push(Object.assign({ kind: q.kind, period: q.period }, base)); done()[q.kind + '|' + q.period] = ans;
    if (q.alsoDaily) { queue().push(Object.assign({ kind: 'daily', period: q.alsoDaily }, base)); done()['daily|' + q.alsoDaily] = ans; }
    offOpen = ''; A.save(); flush(); paint();
    if (ans === 'yes') A.flash('Thanks — confirmed.'); else if (ans === 'off') A.flash('Sent. Marcia will look at it — nothing was changed.');
  }
  // ---- phone reminders (web push). iPhone: only works after "Add to Home Screen" (iOS 16.4+). ----
  function pushOffer() {
    var t = F.totals(), key = t && t.vapid_public_key;
    if (!F.has('push') || !key || !('PushManager' in window) || !window.Notification || Notification.permission === 'denied' || d().pushOn === me().email || d().pushNo) return '';
    var standalone = (window.matchMedia && matchMedia('(display-mode: standalone)').matches) || navigator.standalone;
    if (!standalone) return '';
    return '<p class="banner">Want reminders on this phone (break over 15 min, lunch, end-of-week check)? <button class="ghost sm" type="button" data-att="push">Turn on</button> <button class="ghost sm" type="button" data-att="nopush">No thanks</button></p>';
  }
  function b64(s) { var p = '='.repeat((4 - s.length % 4) % 4), r = atob((s + p).replace(/-/g, '+').replace(/_/g, '/')), o = new Uint8Array(r.length); for (var i = 0; i < r.length; i++) o[i] = r.charCodeAt(i); return o; }
  function pushOn() {
    var key = F.totals().vapid_public_key;
    Notification.requestPermission().then(function (p) {
      if (p !== 'granted') throw new Error('Notifications were not allowed.');
      return navigator.serviceWorker.ready;
    }).then(function (reg) { return reg.pushManager.getSubscription().then(function (s) { return s || reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64(key) }); }); })
      .then(function (sub) { return F.call({ action: 'push_subscribe', subscription: sub.toJSON(), ua: navigator.userAgent.slice(0, 120) }); })
      .then(function (j) { if (!j || !j.ok) throw new Error((j && j.error) || 'Could not save.'); d().pushOn = me().email; A.save(); paint(); A.flash('Reminders are on for this phone.'); })
      .catch(function (e) { A.flash('Reminders not turned on: ' + e.message, true); });
  }
  var cur = null; window.WTAttestPaint = function () { if (!(offOpen && $("attNote"))) paint(); };
  function paint() {
    var el = $('attestBox'); if (!el || A.currentScreen() !== 'app') return;
    cur = due(); el.innerHTML = (cur ? card(cur) : '') + pushOffer();
  }
  document.addEventListener('click', function (ev) {
    var b = ev.target.closest('[data-att]'); if (!b) return; var k = b.dataset.att;
    if (k === 'push') return pushOn();
    if (k === 'nopush') { d().pushNo = true; A.save(); return paint(); }
    if (!cur) return;
    if (k === 'off') { offOpen = cur.kind + cur.period; return paint(); }
    if (k === 'back') { offOpen = ''; return paint(); }
    if (k === 'sendoff') { var n = ($('attNote').value || '').trim(); if (n.length < 3) return A.flash('Tell us what looks off (a few words is fine).', true); return answer(cur, 'off', n); }
    if (k === 'yes' || k === 'dismissed') answer(cur, k);
  });
  A.on('render', function (sc) { if (sc !== 'app') return; if (offOpen && $('attNote')) return; paint(); flush(); });
  window.addEventListener('online', flush);
})();
