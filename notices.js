/* Weave Time — admin notices (v10). Plain text only (escaped). Each pending notice shows once per app open until the user taps "Got it". */
(function () {
  'use strict';
  var A = window.WTApp; if (!A) return;
  var esc = A.esc, S = A.settings, owner = '', fetched = '', queue = [], busy = false;
  var box = document.createElement('div'); box.id = 'noticeModal'; box.className = 'modal'; box.hidden = true; box.setAttribute('role', 'dialog'); document.body.appendChild(box);
  function me() { return A.me() || {}; }
  function db() { var d = A.db(); d.noticeGone = d.noticeGone || {}; return d; }
  function gone() { var d = db(), e = me().email || ''; return d.noticeGone[e] = d.noticeGone[e] || []; }
  function allowed() { var s = db().session || {}; return s.token && !s.authNeeded && !s.mustChangePassword && A.endpointReady(); }
  function call(b) { b.appKey = S.PUNCH_APP_KEY; b.sessionToken = (db().session || {}).token; return A.api(b); }
  function txt(s) { return esc(s).replace(/\r?\n/g, '<br>'); }
  function when(iso) { var ms = Date.parse(iso); return isNaN(ms) ? '' : new Date(ms).toLocaleDateString('en-US', { timeZone: 'America/Chicago', month: 'short', day: 'numeric' }); }
  function show() {
    var g = gone(); queue = queue.filter(function (n) { return g.indexOf(n.notice_id) === -1; });
    var n = queue[0]; if (!n) { box.hidden = true; return; }
    box.innerHTML = '<div class="card"><p class="muted" style="margin:0">Notice from Watson Agency' + (when(n.created_at_utc) ? ' · ' + esc(when(n.created_at_utc)) : '') + (queue.length > 1 ? ' · 1 of ' + queue.length : '') + '</p>' +
      '<h2 style="margin:.3rem 0">' + txt(n.title) + '</h2><p style="white-space:normal">' + txt(n.body) + '</p>' +
      '<button class="go" type="button" data-notice="ok" data-id="' + esc(n.notice_id) + '">Got it</button></div>';
    box.hidden = false;
  }
  function retryGone() {   // dismissals tapped while offline are sent again on the next open
    gone().slice().forEach(function (id) {
      call({ action: 'notice_dismiss', notice_id: id }).then(function (j) { if (j.ok || /not found/i.test(j.error || '')) { var g = gone(), i = g.indexOf(id); if (i > -1) g.splice(i, 1); A.save(); } }, function () {});
    });
  }
  function load() {
    if (busy || !allowed()) return; busy = true; fetched = me().email || '';
    retryGone();
    call({ action: 'notice_list' }).then(function (j) {
      busy = false;
      if (j.ok) { queue = j.notices || []; show(); }
      else if (j.authError) A.authLost();
      // older server (Unknown action) or other errors: show nothing
    }, function () { busy = false; fetched = ''; });
  }
  box.addEventListener('click', function (ev) {
    var b = ev.target.closest('[data-notice="ok"]'); if (!b) return;
    var id = b.dataset.id; gone().push(id); A.save(); show();
    call({ action: 'notice_dismiss', notice_id: id }).then(function (j) {
      if (j.ok || /not found/i.test(j.error || '')) { var g = gone(), i = g.indexOf(id); if (i > -1) g.splice(i, 1); A.save(); }
    }, function () { /* offline: kept in noticeGone, retried next open */ });
  });
  function upd(sc) {
    var e = me().email || '';
    if (owner !== e) { owner = e; fetched = ''; queue = []; box.hidden = true; }
    if (!(sc === 'app' || sc === 'admin') || !allowed()) { box.hidden = true; return; }
    if (fetched !== e) load();
  }
  A.on('render', upd); A.on('visible', function () { fetched = ''; upd(A.currentScreen()); });
  upd(A.currentScreen());
})();
