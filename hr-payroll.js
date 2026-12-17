/*! © 2026 Jeffery Watson / Watson Agency LLC. All rights reserved. Proprietary and confidential. */
/* weave-fp: build=v15.7-v34 owner=Jeffery Watson / Watson Agency LLC */
/* Weave Time v32 (staged) — HR Payroll tab (Jeff, Beverly, Marcia: payroll_verifier / punch_corrector). Three screens, plus the existing
   Approvals (hour fixes) and Payroll (Sunday verify) screens: Questions (Weekly Payroll's questions, answered any day of the week),
   Clock fixes (close a missed clock-out, change a time, add or remove a punch; reason required) and Package counts (a human correction of a
   route's counts, with a reason; the driver's own entry is kept and shown). Everything is logged on the server with who and when.
   Hidden until the server answers hr_status (server 15.5+). Nothing about pay is saved on the phone. */
(function () {
  'use strict';
  var A = window.WTApp; if (!A || !window.WT) return;
  var S = A.settings, esc = A.esc, $ = function (id) { return document.getElementById(id); };
  var TABS = [['hrq', 'Questions'], ['htime', 'Clock fixes'], ['hpkg', 'Package counts']];
  var FIELD = { delivered_packages: 'Delivered', returned_packages: 'Returned', missing_packages: 'Missing', damaged_packages: 'Damaged' };
  var st;
  function reset() { st = { tab: 'hrq', on: false, ok: null, asked: false, s: null, q: null, people: null, pid: '', pw: null, wk: '', routes: null, open: '', edit: '', busy: false, err: '', msg: '', added: false }; }
  reset();
  function api(body) {
    var s = A.db().session || {}, b = { appKey: S.PUNCH_APP_KEY, sessionToken: s.token, client: 'weave-time-web' }, k;
    for (k in body) b[k] = body[k];
    return A.api(b).then(function (j) { if (j && !j.ok && j.authError) A.authLost(); return j || {}; });
  }
  function adm() { return A.currentScreen() === 'admin'; }
  function inHr() { return !!(A.mode && (A.mode() === 'hr' || A.mode() === 'manager')); }   // v34: HR and Payroll Verify live inside Manager
  function cur() { return adm() ? (window.WTAdmin && WTAdmin.st.tab) : st.tab; }
  function host() { return adm() ? $('hrAdm') : $('hrPane'); }
  function allowed(t) { var s = st.s || {}; return t === 'hrq' ? !!s.can_answer : t === 'htime' ? !!s.can_fix_clock : t === 'hpkg' ? !!s.can_fix_packages : false; }
  function fmt(d) { var m = String(d || '').match(/^(\d{4})-(\d{2})-(\d{2})/); return m ? +m[2] + '/' + +m[3] : (d || ''); }
  function minus7(ws) { var d = new Date(ws + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() - 7); return d.toISOString().slice(0, 10); }
  function check() {
    if (st.asked) return; st.asked = true;
    api({ action: 'hr_status' }).then(function (j) { st.ok = !!j.ok; st.s = j.ok ? j : null; if (st.ok && !allowed(st.tab)) st.tab = TABS.map(function (t) { return t[0]; }).filter(allowed)[0] || 'hrq'; A.render(); var b = st.ok && !adm() && inHr() && $('hrTab_' + st.tab); if (b) b.click(); },
      function () { st.asked = false; });
  }
  function fail(j) { st.busy = false; st.err = (j && (j.detail || j.error)) || 'Could not reach the server; nothing saved.'; paint(); }
  // ----- Questions -----
  function loadQ() { st.q = 'loading'; api({ action: 'hr_questions' }).then(function (j) { st.q = j.ok ? j.weeks : []; if (!j.ok) st.err = j.error || ''; paint(); }, function () { st.q = null; fail(); }); }
  function qCard(w, q) {
    var k = w.week_start + '|' + q.id, ed = st.edit === k || !q.answered;
    var h = '<li style="padding:.6rem 0"><b>' + esc(q.question) + '</b><br><span class="muted">' + esc([q.date ? fmt(q.date) : '', q.route ? 'Route ' + q.route : '', q.packages != null ? q.packages + ' packages' : '', q.note].filter(Boolean).join(' · ')) + '</span>';
    if (q.answered) h += '<p style="margin:.35rem 0">Answer: <b>' + (q.cant_verify ? 'Can\'t verify' : esc(q.answer)) + '</b> <span class="muted">— ' + esc(q.answered_by) + ', ' + esc(q.answered_at_ct) + '</span>' + (ed ? '' : ' <button class="ghost sm" type="button" style="width:auto;margin:0" data-hq-edit="' + esc(k) + '">Change</button>') + '</p>';
    if (ed && !w.loaded && !w.locked) h += '<div class="row" style="flex-wrap:wrap;margin:.35rem 0">' + q.options.map(function (o) { return '<button class="navy sm" type="button" style="flex:1 1 auto;margin:0" data-hq-pick="' + esc(k) + '" data-v="' + esc(o) + '">' + esc(o) + '</button>'; }).join('') + '</div>' +
      '<input id="hqT" data-k="' + esc(k) + '" placeholder="Or type an answer (or a note for Can\'t verify)" maxlength="400" autocomplete="off">' +
      '<div class="row" style="margin-top:.35rem"><button class="go sm" type="button" data-hq-save="' + esc(k) + '">Save typed answer</button><button class="ghost sm" type="button" data-hq-cant="' + esc(k) + '">Can\'t verify</button></div>';
    return h + '</li>';
  }
  function viewQ() {
    if (!st.q) { loadQ(); return '<p class="muted">Loading…</p>'; } if (st.q === 'loading') return '<p class="muted">Loading…</p>';
    if (!st.q.length) return '<h2>Payroll questions</h2><p class="muted">No payroll questions yet.</p>';
    return '<h2>Payroll questions</h2><p class="muted">Answer any day; Sunday\'s payroll check keeps your answer. Every answer is saved with your name and time.</p>' + st.q.map(function (w) {
      return '<h3 style="margin:.9rem 0 .2rem">Week of ' + fmt(w.week_start) + (w.open ? ' <span class="tag off">' + w.open + ' open</span>' : ' <span class="tag on">All answered</span>') + '</h3>' +
        (w.locked ? '<p class="muted">Payroll for this week is locked.</p>' : w.loaded ? '<p class="muted">This week is in the Payroll screen now. Answer what is left there.</p>' : '') +
        (w.questions.length ? '<ul class="pl">' + w.questions.map(function (q) { return qCard(w, q); }).join('') + '</ul>' : '<p class="muted">No questions for this week yet. New ones show here as soon as they come up.</p>');
    }).join('');
  }
  function answer(k, body) {
    var p = k.split('|'); st.busy = true; st.err = '';
    api(Object.assign({ action: 'hr_answer', week_start: p[0], q_id: p.slice(1).join('|') }, body)).then(function (j) {
      st.busy = false; if (!j.ok) return fail(j); st.edit = ''; st.msg = 'Answer saved.'; loadQ();
    }, fail);
  }
  // ----- Clock fixes -----
  function loadPeople() { st.people = 'loading'; api({ action: 'hr_people' }).then(function (j) { st.people = j.ok ? j.people : []; if (!j.ok) st.err = j.error || ''; paint(); }, function () { st.people = null; fail(); }); }
  function loadPw() { if (!st.pid) return; st.pw = 'loading'; paint(); api({ action: 'pc_week', employee_id: st.pid, week_start: (st.s || {}).week_start }).then(function (j) { st.pw = j.ok ? j : null; if (!j.ok) st.err = j.error || ''; paint(); }, function () { st.pw = null; fail(); }); }
  function typeSel(id) { return '<select id="' + id + '">' + Object.keys(WT.TYPES).map(function (t) { return '<option value="' + t + '">' + WT.TYPES[t] + '</option>'; }).join('') + '</select>'; }
  function viewT() {
    if (!st.people) { loadPeople(); return '<p class="muted">Loading…</p>'; } if (st.people === 'loading') return '<p class="muted">Loading…</p>';
    var h = '<h2>Clock fixes</h2><p class="muted">Fix a missed clock-out, a wrong time, or a missing punch. A reason is required; the original punch is kept and every change is logged with your name.</p>' +
      '<label for="htP">Person</label><select id="htP"><option value="">Choose…</option>' + st.people.map(function (p) { return '<option value="' + esc(p.employee_id) + '"' + (p.employee_id === st.pid ? ' selected' : '') + '>' + esc(p.name) + '</option>'; }).join('') + '</select>';
    var w = st.pw; if (!st.pid) return h; if (!w || w === 'loading') return h + '<p class="muted">Loading…</p>';
    h += '<p style="margin:.6rem 0 .2rem"><b>' + esc(w.name) + '</b> · this week ' + (Number(w.week_hours) || 0).toFixed(2) + ' h' + (w.state !== 'off' ? ' · <span class="tag off">On the clock since ' + esc(w.since_ct) + '</span>' : '') + '</p>';
    h += '<ul class="pl">' + (w.punches || []).map(function (p) {
      var live = p.status !== 'replaced' && p.status !== 'void';
      return '<li>' + esc(WT.TYPES[p.type] || p.type) + ' · ' + esc(p.local_ct) + (p.test ? ' <span class="tag na">TEST</span>' : '') + (live ? '' : ' <span class="tag na">' + esc(p.status) + '</span>') + (p.source === 'correction' ? ' <span class="muted">fixed by ' + esc(p.by) + '</span>' : '') +
        (live ? ' <button class="ghost sm" type="button" style="width:auto;margin:0 0 0 .3rem" data-ht-set="' + esc(p.punch_id) + '">Change time</button><button class="ghost sm" type="button" style="width:auto;margin:0 0 0 .3rem" data-ht-void="' + esc(p.punch_id) + '">Remove</button>' : '') + '</li>';
    }).join('') + '</ul>';
    h += '<div class="card" style="margin:.7rem 0 0;padding:.7rem"><label for="htR">Reason (required)</label><input id="htR" maxlength="300" autocomplete="off" placeholder="e.g. forgot to clock out; confirmed with them">' +
      '<div class="row"><div><label for="htD">Date</label><input id="htD" type="date"></div><div><label for="htH">Time</label><input id="htH" type="time"></div></div>' +
      (w.state !== 'off' ? '<button class="go" type="button" data-ht="close">Clock them out at this time</button>' : '') +
      '<div class="row" style="align-items:end"><div>' + typeSel('htType') + '</div><button class="navy" type="button" data-ht="add">Add this punch</button></div>' +
      '<p class="muted" style="margin:.3rem 0 0">Change time uses the date and time above.</p></div>';
    return h;
  }
  function fix(op, extra) {
    var b = Object.assign({ action: 'pc_apply', op: op, employee_id: st.pid, week_start: (st.s || {}).week_start, reason: ($('htR') || {}).value || '', date: ($('htD') || {}).value || '', time: ($('htH') || {}).value || '' }, extra || {});
    st.busy = true; st.err = '';
    api(b).then(function (j) { st.busy = false; if (!j.ok) return fail(j); st.pw = j; st.msg = 'Saved. ' + j.corrections + ' change(s) logged.'; paint(); }, fail);
  }
  // ----- Package counts -----
  function loadR() { st.routes = 'loading'; api({ action: 'hr_routes', week_start: st.wk }).then(function (j) { st.routes = j.ok ? j : null; if (!j.ok) st.err = j.error || ''; paint(); }, function () { st.routes = null; fail(); }); }
  function viewP() {
    var ws = (st.s || {}).week_start || ''; if (!st.wk) st.wk = ws;
    var h = '<h2>Package counts</h2><p class="muted">Correct a route\'s count when it is wrong. The driver\'s own entry is kept and shown; your correction is logged with your name, the old and new count, and your reason. Payroll sees the corrected count.</p>' +
      '<div class="row"><button type="button" class="' + (st.wk === ws ? 'navy' : 'ghost') + ' sm" data-hp-wk="' + ws + '">This week</button><button type="button" class="' + (st.wk !== ws ? 'navy' : 'ghost') + ' sm" data-hp-wk="' + minus7(ws) + '">Last week</button></div>';
    if (!st.routes) { loadR(); return h + '<p class="muted">Loading…</p>'; } if (st.routes === 'loading') return h + '<p class="muted">Loading…</p>';
    var R = st.routes; if (R.locked) h += '<p class="banner">Payroll for this week is locked. Jeff or Beverly can override in the Payroll screen.</p>';
    if (!R.routes.length) return h + '<p class="muted">No routes this week yet.</p>';
    return h + '<ul class="pl">' + R.routes.map(function (r) {
      var c = r.counts, line = Object.keys(FIELD).filter(function (f) { return c[f].entered !== '' || c[f].fixed; }).map(function (f) { return FIELD[f] + ' ' + (c[f].fixed ? '<s>' + esc(c[f].entered || '—') + '</s> → <b>' + esc(c[f].now) + '</b>' : '<b>' + esc(c[f].now) + '</b>'); }).join(' · ');
      var o = '<li style="padding:.55rem 0"><b>' + fmt(r.date) + ' · ' + esc(r.route) + '</b> <span class="muted">' + esc(r.driver) + (r.finished ? '' : ' · not finished') + '</span><br>' + (line || '<span class="muted">No counts entered</span>') +
        (R.locked ? '' : ' <button class="ghost sm" type="button" style="width:auto;margin:0 0 0 .3rem" data-hp-open="' + esc(r.route_id) + '">Correct</button>') +
        r.fixes.map(function (x) { return '<br><span class="muted">' + esc(FIELD[x.field] || x.field) + ' ' + esc(x.old || '—') + ' → ' + esc(x.new) + ' by ' + esc(x.by) + ', ' + esc(x.at_ct) + ': ' + esc(x.reason) + '</span>'; }).join('');
      if (st.open === r.route_id) o += '<div class="card" style="margin:.5rem 0 0;padding:.7rem"><div class="row"><div><label for="hpF">Count</label><select id="hpF">' + Object.keys(FIELD).map(function (f) { return '<option value="' + f + '">' + FIELD[f] + '</option>'; }).join('') + '</select></div>' +
        '<div><label for="hpN">Correct count</label><input id="hpN" type="number" min="0" max="5000" step="1" inputmode="numeric"></div></div><label for="hpR">Reason (required)</label><input id="hpR" maxlength="300" autocomplete="off" placeholder="e.g. one package scanned twice">' +
        '<div class="row"><button class="ghost" type="button" data-hp-cancel="1">Cancel</button><button class="go" type="button" data-hp-save="' + esc(r.route_id) + '">Save correction</button></div></div>';
      return o + '</li>';
    }).join('') + '</ul>';
  }
  // ----- shell -----
  function paint() {
    var el = host(); if (!el) return;
    if (!adm()) { var show = st.ok && inHr() && st.on; $('hrPane').hidden = !show; if (!show) return; }
    var t = cur(), body = !allowed(t) ? '<p class="muted">Not available for your account.</p>' : t === 'hrq' ? viewQ() : t === 'htime' ? viewT() : viewP();
    var keep = {}; if (!st.msg) Array.prototype.forEach.call(el.querySelectorAll('input[id],select[id]'), function (i) { if (i.id !== 'htP') keep[i.id] = i.value; });   // a refused save keeps what was typed
    el.innerHTML = (st.msg ? '<p class="banner">' + esc(st.msg) + '</p>' : '') + body + (st.err ? '<p class="err">' + esc(st.err) + '</p>' : '');
    Object.keys(keep).forEach(function (id) { var i = $(id); if (i && el.contains(i) && keep[id] !== '') i.value = keep[id]; });
  }
  function mountApp() {
    var app = $('app'), nav = app && app.querySelector('nav'); if (!nav || $('hrPane')) return;
    TABS.forEach(function (t) { var b = document.createElement('button'); b.type = 'button'; b.dataset.tab = t[0]; b.id = 'hrTab_' + t[0]; b.textContent = t[1]; b.hidden = true; nav.insertBefore(b, $('approvalsTab') || null); });
    var sec = document.createElement('section'); sec.className = 'card'; sec.id = 'hrPane'; sec.hidden = true; app.appendChild(sec);
  }
  function addAdmin() {
    var W = window.WTAdmin; if (st.added || !W || !W.tabs || !st.ok) return; st.added = true;
    var at = W.tabs.map(function (t) { return t[0]; }).indexOf('punches'); if (at < 0) at = W.tabs.length;
    TABS.filter(function (t) { return allowed(t[0]); }).forEach(function (t, i) { W.tabs.splice(at + i, 0, t); W.views[t[0]] = function () { return '<div class="ad-card" id="hrAdm"></div>'; }; W.views[t[0] + 'After'] = paint; });
    W.draw(); if (inHr() && TABS.some(function (t) { return t[0] === W.st.tab; }) === false) { var f = TABS.filter(function (t) { return allowed(t[0]); })[0]; if (f) W.goTab(f[0]); }
  }
  document.addEventListener('click', function (ev) {   // capture: before staff.js re-renders for the tab change
    var t = ev.target.closest && ev.target.closest('[data-tab]'); if (t && A.currentScreen() === 'app') { st.on = !!t.id && t.id.indexOf('hrTab_') === 0; if (st.on) { st.tab = t.dataset.tab; st.msg = st.err = ''; } }
    var a = ev.target.closest && ev.target.closest('[data-adtab]'); if (a) st.msg = st.err = '';
  }, true);
  document.addEventListener('click', function (ev) {
    var el = host(), t = ev.target; if (!el || !el.contains(t) || st.busy) return; var d = t.dataset || {}; st.msg = '';
    if (d.hqEdit) { st.edit = d.hqEdit; return paint(); }
    if (d.hqPick) return answer(d.hqPick, { answer: d.v, note: ($('hqT') || {}).value || '' });
    if (d.hqSave) { var v = (($('hqT') || {}).value || '').trim(); if (!v) { st.err = 'Type an answer first.'; return paint(); } return answer(d.hqSave, { answer: v }); }
    if (d.hqCant) return answer(d.hqCant, { cant_verify: true, note: ($('hqT') || {}).value || '' });
    if (d.ht) return fix(d.ht === 'close' ? 'close_open' : 'add_punch', d.ht === 'add' ? { punch_type: ($('htType') || {}).value } : {});
    if (d.htSet) return fix('set_time', { punch_id: d.htSet });
    if (d.htVoid) return fix('void_punch', { punch_id: d.htVoid });
    if (d.hpWk) { st.wk = d.hpWk; st.routes = null; st.open = ''; return paint(); }
    if (d.hpOpen) { st.open = d.hpOpen; return paint(); }
    if (d.hpCancel) { st.open = ''; return paint(); }
    if (d.hpSave) {
      st.busy = true; st.err = '';
      api({ action: 'hr_pkg_fix', route_id: d.hpSave, field: $('hpF').value, new_value: $('hpN').value === '' ? null : Number($('hpN').value), reason: $('hpR').value }).then(function (j) {
        st.busy = false; if (!j.ok) return fail(j); st.routes = j; st.open = ''; st.msg = 'Correction saved and logged.'; paint(); }, fail);
    }
  });
  document.addEventListener('change', function (ev) { if (ev.target && ev.target.id === 'htP') { st.pid = ev.target.value; st.pw = null; st.err = ''; loadPw(); } });
  A.on('render', function (sc) {
    if (sc === 'login') { reset(); return; }
    if (sc !== 'app' && sc !== 'admin') return;
    if (inHr()) check();
    if (sc === 'admin') { addAdmin(); return; }
    mountApp();
    var hr = inHr() && st.ok;
    TABS.forEach(function (t) { var b = $('hrTab_' + t[0]); if (b) b.hidden = !(hr && allowed(t[0])); });
    if (!hr) st.on = false;
    paint();
  });
  window.WTHr = { state: function () { return st; } };
})();
