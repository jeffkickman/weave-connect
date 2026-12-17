/*! © 2026 Jeffery Watson / Watson Agency LLC. All rights reserved. Proprietary and confidential. */
/* weave-fp: build=v15.7-v34 owner=Jeffery Watson / Watson Agency LLC */
/* My Thread: your own profile. Kept in memory only (never in local storage or the offline cache). */
(function () {
  'use strict';
  var A = window.WTApp; if (!A) return;
  var sec = document.createElement('section'); sec.className = 'card'; sec.id = 'myThread'; sec.hidden = true;
  var app = document.querySelector('main') || document.getElementById('app'); if (app) app.appendChild(sec);   // v34: on <main> so the Owner's My Thread shows too (#app is hidden on the admin screen)
  var st = { t: null, reqs: [], hist: null, msg: '', reqField: '' };
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function api(b) { var d = A.db(), s = d && d.session; if (!s) return Promise.reject(new Error('offline')); b = Object.assign({ appKey: A.settings && A.settings.PUNCH_APP_KEY, sessionToken: s.token }, b); return A.api(b); }
  var FIELDS = [['phone', 'Phone'], ['mailing_address', 'Mailing address'], ['preferences', 'Preferences']];
  var NAMES = { legal_name: 'Legal name', preferred_name: 'Preferred name', email: 'Email', phone: 'Phone', mailing_address: 'Mailing address', preferences: 'Preferences' };
  function lockedRow(label, val, field) {
    return '<div class="th-row"><label>' + label + '</label><div class="th-locked">' + (esc(val) || '<span class="muted">Not set</span>') + ' <span class="muted">· locked</span></div>' +
      '<button type="button" class="ghost sm" data-threq="' + field + '">Request a change</button></div>';
  }
  function draw() {
    var t = st.t;
    if (!t) { sec.innerHTML = '<h2>My Thread</h2>' + (st.msg ? '<p class="th-msg">' + esc(st.msg) + '</p><button type="button" class="ghost sm" id="thRetry">Retry</button>' : '<p class="muted">Loading…</p>'); return; }
    var h = '<h2>My Thread</h2>' + (st.msg ? '<p class="th-msg">' + esc(st.msg) + '</p>' : '');
    h += lockedRow('Legal name', t.legal_name, 'legal_name');
    if (t.preferred_locked) h += lockedRow('Preferred name', t.preferred_name, 'preferred_name');
    else h += '<div class="th-row"><label for="th_preferred_name">Preferred name</label><input id="th_preferred_name" maxlength="60" value="' + esc(t.preferred_name) + '"><button type="button" class="navy sm" data-thsave="preferred_name">Save</button></div>';
    h += lockedRow('Email', t.email, 'email');
    FIELDS.forEach(function (f) {
      h += '<div class="th-row"><label for="th_' + f[0] + '">' + f[1] + '</label><input id="th_' + f[0] + '" maxlength="300" value="' + esc(t[f[0]]) + '"><button type="button" class="navy sm" data-thsave="' + f[0] + '">Save</button></div>';
    });
    if (st.reqField) h += '<div class="th-req"><b>Request a change: ' + NAMES[st.reqField] + '</b><input id="thReqVal" maxlength="200" placeholder="New ' + NAMES[st.reqField].toLowerCase() + '"><input id="thReqWhy" maxlength="300" placeholder="Why? (optional)"><div><button type="button" class="navy sm" id="thReqSend">Send request</button> <button type="button" class="ghost sm" id="thReqCancel">Cancel</button></div></div>';
    if (st.reqs.length) h += '<h3>My change requests</h3><ul class="th-list">' + st.reqs.map(function (r) { return '<li>' + esc(NAMES[r.field] || r.field) + ': ' + esc(r.requested_value) + ' <span class="muted">· ' + esc(r.status) + '</span></li>'; }).join('') + '</ul>';
    h += '<button type="button" class="ghost sm" id="thHistBtn">' + (st.hist ? 'Hide my history' : 'Show my history') + '</button>';
    if (st.hist) h += '<ul class="th-list">' + (st.hist.length ? st.hist.slice().reverse().map(function (x) { return '<li><span class="muted">' + esc(new Date(x.at_utc).toLocaleString()) + '</span> ' + esc(NAMES[x.field] || x.field) + ': ' + (esc(x.old_value) || '(blank)') + ' → ' + (esc(x.new_value) || '(blank)') + ' <span class="muted">· ' + esc(x.how) + '</span></li>'; }).join('') : '<li class="muted">No changes yet.</li>') + '</ul>';
    sec.innerHTML = h;
  }
  var loadSeq = 0;
  function load() {
    var seq = ++loadSeq; st.msg = '';
    var timer = setTimeout(function () { if (seq === loadSeq && !st.t) { st.msg = 'My Thread is taking too long to load. Check your connection and try again.'; draw(); } }, 15000);
    api({ action: 'thread_get' }).then(function (j) {
      if (seq !== loadSeq) return; clearTimeout(timer);
      if (j && j.ok && j.thread) { st.t = j.thread; st.reqs = j.requests || []; st.msg = ''; }
      else st.msg = (j && j.error && !j.ok) ? 'Could not load My Thread. ' + j.error : 'Could not load My Thread. Please try again.';
      draw();
    }).catch(function () { if (seq !== loadSeq) return; clearTimeout(timer); if (!st.t) st.msg = 'Could not load My Thread. Check your connection.'; draw(); });
  }
  sec.addEventListener('click', function (ev) {
    var b = ev.target.closest('button'); if (!b) return;
    if (b.id === 'thRetry') { draw(); load(); return; }
    if (b.dataset.thsave) {
      var f = b.dataset.thsave, inp = document.getElementById('th_' + f);
      api({ action: 'thread_save', field: f, value: inp ? inp.value : '' }).then(function (j) { st.msg = j && j.ok ? (j.practice ? 'TEST practice: not saved.' : 'Saved.') : ((j && j.error) || 'Not saved.'); if (j && j.thread) st.t = j.thread; st.hist = null; draw(); });
    } else if (b.dataset.threq) { st.reqField = b.dataset.threq; draw(); }
    else if (b.id === 'thReqCancel') { st.reqField = ''; draw(); }
    else if (b.id === 'thReqSend') {
      api({ action: 'thread_request', field: st.reqField, requested_value: (document.getElementById('thReqVal') || {}).value || '', reason: (document.getElementById('thReqWhy') || {}).value || '' }).then(function (j) {
        st.msg = j && j.ok ? 'Request sent to a Manager.' : ((j && j.error) || 'Not sent.'); if (j && j.ok) st.reqField = ''; load(); });
    } else if (b.id === 'thHistBtn') {
      if (st.hist) { st.hist = null; draw(); return; }
      api({ action: 'thread_history' }).then(function (j) { st.hist = (j && j.history) || []; draw(); });
    }
  });
  var css = document.createElement('style');
  css.textContent = '#myThread .th-row{margin:.6rem 0}#myThread label{display:block;font-weight:700;font-size:.85rem}#myThread input{width:100%;margin:.2rem 0}#myThread .th-req{border:1px solid #cfc8bb;border-radius:10px;padding:.6rem;margin:.6rem 0}' +
    '#myThread .th-list{padding-left:1.1rem;font-size:.88rem}#mgrThreadReq{margin:.6rem 0}';
  document.head.appendChild(css);
  var shown = false;
  A.on('render', function () {
    var on = !!(A.mode && A.mode() === 'thread' && A.rawMe && A.rawMe());
    sec.hidden = !on;
    if (on) {
      var keepHours = !!(window.WTMyTime && WTMyTime.state.must === true);   // personal hours history lives in My Thread for people who clock in
      ['week', 'history', 'team', 'teamMap', 'approvals', 'payroll', 'hrPane', 'agentMembers', 'memberHome', 'employeeTools', 'payHat'].forEach(function (id) { var e = document.getElementById(id); if (e && !(keepHours && (id === 'week' || id === 'history'))) e.hidden = true; });
      var ck = document.getElementById('clock'); if (ck) ck.hidden = true;   // v34: the clock is the My Time bar; the old clock card stays hidden in My Thread
      if (keepHours) ['week', 'history'].forEach(function (id) { var e = document.getElementById(id); if (e) e.hidden = false; });
      var nav = document.querySelector('#app nav'); if (nav) nav.style.display = 'none';
      if (!shown) { shown = true; draw(); load(); }
    } else { shown = false; var nav2 = document.querySelector('#app nav'); if (nav2 && nav2.style.display === 'none' && !(A.mode && ['thread'].indexOf(A.mode()) !== -1)) nav2.style.display = ''; }
  });

  // Manager > People: profile change requests
  var box = null;
  function drawMgr() {
    var admin = document.getElementById('admin'); if (!admin) return;
    var me = A.rawMe && A.rawMe(); if (!me || !(me.manager_mode === true)) return;
    if (!box) { box = document.createElement('section'); box.className = 'card'; box.id = 'mgrThreadReq'; admin.appendChild(box); }
    var people = A.mode && A.mode() === 'manager' && window.WTAdmin && WTAdmin.st && /people|employees|neighbors/.test(String(WTAdmin.st.tab || ''));
    box.hidden = !people; if (!people) return;
    api({ action: 'thread_requests' }).then(function (j) {
      if (!j || !j.ok) { box.hidden = true; return; }
      box.innerHTML = '<h3>Profile change requests</h3>' + (j.requests.length ? j.requests.map(function (r) {
        return '<div class="th-row"><b>' + esc(r.name) + '</b> · ' + esc(NAMES[r.field] || r.field) + ': ' + esc(r.current_value) + ' → ' + esc(r.requested_value) + (r.reason ? ' <span class="muted">(' + esc(r.reason) + ')</span>' : '') +
          '<div><button type="button" class="navy sm" data-thdec="approve" data-id="' + esc(r.request_id) + '">Approve</button> <button type="button" class="ghost sm" data-thdec="deny" data-id="' + esc(r.request_id) + '">Deny</button></div></div>';
      }).join('') : '<p class="muted">No open requests.</p>');
    });
  }
  document.addEventListener('click', function (ev) {
    var b = ev.target.closest && ev.target.closest('[data-thdec]'); if (!b) return;
    api({ action: 'thread_decide', request_id: b.dataset.id, decision: b.dataset.thdec }).then(function () { drawMgr(); });
  });
  A.on('render', function () { setTimeout(drawMgr, 0); setTimeout(drawInTest, 0); });
  var tb = null;
  function drawInTest() {   // Manager > Today > Live: who is in TEST right now
    var host = document.getElementById('liveMap'); if (!host || !A.mode || A.mode() !== 'manager') { if (tb) tb.hidden = true; return; }
    if (!tb) { tb = document.createElement('div'); tb.id = 'mgrInTest'; tb.className = 'muted'; tb.style.cssText = 'font-size:.85rem;margin:.4rem 0'; host.parentNode.insertBefore(tb, host); }
    tb.hidden = false;
    api({ action: 'practice_who' }).then(function (j) { if (!j || !j.ok) { tb.hidden = true; return; } tb.textContent = 'In TEST right now: ' + ((j.people || []).length ? j.people.map(function (p) { return p.name; }).join(', ') : 'nobody'); });
  }
})();
