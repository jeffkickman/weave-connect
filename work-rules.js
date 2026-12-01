/* Weave Time v24 — work-hour reminder (one-time acknowledgment), 4-hour break check-ins,
   “Request OK to work past 8 hours,” and 15-minute warnings before an automatic clock-out.
   Hidden until the server reports the work_rules feature (redeploy). Never invents punches. */
(function () {
  'use strict';
  var A = window.WTApp, F = window.WTFlow; if (!A || !F || !window.WT) return;
  var $ = function (id) { return document.getElementById(id); }, esc = A.esc;
  var sending = false, otOpen = false;
  function me() { return A.me() || {}; }
  function test() { return !!(A.inTestMode && A.inTestMode()); }
  function wr() { var t = F.totals(); return (t && t.work_rules) || null; }
  function has() { return !!(F.has && F.has('work_rules')); }
  function ack() { var w = wr(); return (w && w.ack) || null; }
  function needAck() { return has() && !test() && ack() && ack().required; }

  function localNotify(title, body) {
    try { if (window.Notification && Notification.permission === 'granted' && navigator.serviceWorker) navigator.serviceWorker.ready.then(function (r) { r.showNotification(title, { body: body, tag: 'wt-work', icon: 'icons/icon-192.png' }); }); } catch (e) {}
  }
  function call(body) { return F.call(body); }

  function accept() {
    var box = $('wrAckBox'); if (!box || !box.checked) return A.flash('Please check the box to continue.', true);
    if (sending) return; sending = true;
    call({ action: 'work_ack', version: (ack() && ack().version) || '1', accepted: true, source: 'weave-time-web' }).then(function (j) {
      sending = false;
      if (!j || !j.ok) return A.flash((j && j.error) || 'Could not save your acknowledgment.', true);
      A.flash('Thank you. You can clock in when you are ready.');
      if (F.load) F.load(true); else A.render();
    }, function () { sending = false; A.flash('Could not reach the office. Try again in a moment.', true); });
  }

  function requestOt() {
    var hrs = Number(($('wrOtHrs') && $('wrOtHrs').value) || 10), why = (($('wrOtWhy') && $('wrOtWhy').value) || '').trim();
    if (why.length < 3) return A.flash('Please say why you need to work past 8 hours.', true);
    if (sending) return; sending = true;
    call({ action: 'overtime_request', date_ct: WT.dateKey(Date.now()), requested_hours: hrs, reason: why, is_test: test() }).then(function (j) {
      sending = false;
      if (!j || !j.ok) return A.flash((j && j.error) || 'Could not send the request.', true);
      otOpen = false; A.flash('Sent. Jeff, Marcia, or Beverly will review it — your hours have not changed.');
      if (F.load) F.load(true); else A.render();
    }, function () { sending = false; A.flash('Could not reach the office. Try again in a moment.', true); });
  }

  function banners() {
    var w = wr(), day = w && w.day, h = '';
    if (!has() || !day || test()) return h;
    if (day.checkin_hours) h += '<div class="banner">You have been working about <b>' + esc(String(day.checkin_hours)) + ' hours</b> since your last break. Please take a break, or at least a 30-minute lunch, when you can.</div>';
    if (day.warn_no_break) h += '<div class="warnbox"><b>Break reminder.</b> In about 15 minutes Weave will clock you out if you have not taken a break. Please take a break or a 30-minute lunch, or clock out if you are done.</div>';
    if (day.warn_day_limit) h += '<div class="warnbox"><b>Almost at your hour limit.</b> In about 15 minutes Weave will clock you out at <b>' + esc(String(day.auto_out_limit)) + ' hours</b> for the day.' + (day.ot_approved_limit ? '' : ' If you still need to work, request OK below.') + '</div>';
    if (day.open && day.paid_hours >= 8 && !day.ot_approved_limit && !day.ot_pending) h += '<div class="banner">You are past 8 hours for the day. Please request OK if you still need to work, or clock out when you are done.</div>';
    if (day.ot_approved_limit) h += '<p class="pill ok">Approved to work up to ' + esc(String(day.ot_approved_limit)) + ' hours today</p>';
    else if (day.ot_pending) h += '<p class="pill wait">Your request to work past 8 hours is waiting for Jeff, Marcia, or Beverly</p>';
    if (day.open && !test()) {
      if (otOpen) h += '<div class="attest"><h3>Request OK to work past 8 hours</h3><p class="muted">Jeff, Marcia, or Beverly will review this. Nothing changes until they approve it.</p>' +
        '<label for="wrOtHrs">Hours you need today (including time already worked)</label><select id="wrOtHrs">' +
        [9, 9.5, 10, 10.5, 11, 12].map(function (n) { return '<option value="' + n + '"' + (n === 10 ? ' selected' : '') + '>' + n + ' hours</option>'; }).join('') + '</select>' +
        '<label for="wrOtWhy">Why do you need the extra time?</label><textarea id="wrOtWhy" rows="2" maxlength="500" placeholder="A short reason is fine"></textarea>' +
        '<button class="go" type="button" data-wr="sendot">Send request</button> <button class="ghost sm" type="button" data-wr="cancelot">Cancel</button></div>';
      else h += '<button class="ghost sm" type="button" data-wr="ot" style="width:auto">Request OK to work past 8 hours</button>';
    }
    return h;
  }

  function ackCard() {
    var a = ack(); if (!needAck() || !a) return '';
    return '<div class="attest" id="wrAck"><h3>' + esc(a.title || 'A quick reminder about breaks and hours') + '</h3>' +
      String(a.text || '').split(/\n\n/).map(function (p) { return '<p>' + esc(p).replace(/\n/g, '<br>') + '</p>'; }).join('') +
      '<label class="chk" style="display:flex;gap:.5rem;align-items:flex-start;margin:.8rem 0"><input id="wrAckBox" type="checkbox" style="width:auto;margin-top:.2rem"> <span>' + esc(a.checkbox || 'I understand these reminders.') + '</span></label>' +
      '<button class="go" type="button" data-wr="ack">Continue</button></div>';
  }

  function paint() {
    var el = $('workRules'); if (!el || A.currentScreen() !== 'app') return;
    if (!has()) { el.innerHTML = ''; return; }
    el.innerHTML = ackCard() + banners();
  }

  var lastWarn = {};
  function maybeNotify() {
    if (!has() || test()) return;
    var day = wr() && wr().day; if (!day) return;
    function once(k, title, body) {
      var key = k + '|' + (day.session_id || '') + '|' + day.date;
      if (lastWarn[key]) return; lastWarn[key] = 1; localNotify(title, body);
    }
    if (day.checkin_hours) once('ci' + day.checkin_hours, 'Time for a break', 'Please take a break, or at least a 30-minute lunch, when you can.');
    if (day.warn_no_break) once('nb', 'Break reminder', 'In about 15 minutes Weave will clock you out if you have not taken a break.');
    if (day.warn_day_limit) once('day', 'Almost at your hour limit', 'In about 15 minutes Weave will clock you out for the day.');
  }

  function blockPunch(ev) {
    if (!needAck()) return;
    var b = ev.target.closest('[data-act], [data-flow]'); if (!b) return;
    var t = b.dataset.act || b.dataset.flow;
    if (t !== 'clock_in' && t !== 'start' && t !== 'plain') return;
    ev.preventDefault(); ev.stopPropagation();
    A.flash('Please read the short reminder and check the box first.', true);
    var c = $('wrAck'); if (c) try { c.scrollIntoView({ block: 'center' }); } catch (e) {}
  }

  var raw = A.punch;
  A.punch = function (type, preset) {
    if (needAck() && type === 'clock_in') {
      A.flash('Please read the short reminder and check the box first.', true);
      var c = $('wrAck'); if (c) try { c.scrollIntoView({ block: 'center' }); } catch (e) {}
      return;
    }
    return raw.apply(this, arguments);
  };

  document.addEventListener('click', blockPunch, true);
  document.addEventListener('click', function (ev) {
    var b = ev.target.closest('[data-wr]'); if (!b) return;
    var k = b.dataset.wr;
    if (k === 'ack') return accept();
    if (k === 'ot') { otOpen = true; return paint(); }
    if (k === 'cancelot') { otOpen = false; return paint(); }
    if (k === 'sendot') return requestOt();
  });

  A.on('render', function (sc) { if (sc !== 'app') return; paint(); maybeNotify(); });
  A.on('punched', function () { if (F.load) setTimeout(function () { F.load(true); }, 800); });
  window.WTWorkRules = { paint: paint, needAck: needAck };
})();
