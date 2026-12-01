/* Weave Time v24 — missed punch / hour correction requests, and the Approvals screen
   for Jeff, Marcia Prestwood, and Beverly Prestwood. Pending requests never change hours. */
(function () {
  'use strict';
  var A = window.WTApp, F = window.WTFlow; if (!A || !F || !window.WT) return;
  var $ = function (id) { return document.getElementById(id); }, esc = A.esc;
  var open = false, sending = false, list = null, noteId = '';
  function me() { return A.me() || {}; }
  function test() { return !!(A.inTestMode && A.inTestMode()); }
  function wr() { var t = F.totals(); return (t && t.work_rules) || null; }
  function has() { return !!(F.has && F.has('hour_fixes')); }
  function canApprove() { var w = wr(); return !!(w && w.can_approve); }
  function call(body) { return F.call(body); }
  function fmtLocal(v) { return v || '—'; }
  function dtVal(ms) {
    if (!ms || isNaN(ms)) return '';
    var d = new Date(ms).toLocaleString('en-CA', { timeZone: WT.CONFIG.TIMEZONE, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' });
    var m = /(\d{4}-\d{2}-\d{2}),?\s+(\d{2}):(\d{2})/.exec(d); return m ? m[1] + 'T' + m[2] + ':' + m[3] : '';
  }

  function formHtml() {
    var today = WT.dateKey(Date.now()), days = [];
    for (var i = 0; i < 21; i++) days.push(WT.addDays(today, -i));
    return '<div class="attest"><h3>Correct a missed clock in or out</h3><p class="muted">Tell us what happened and the times you meant to use (Central). Your hours will not change until Jeff, Marcia, or Beverly approves it.</p>' +
      '<label for="hfDay">Day</label><select id="hfDay">' + days.map(function (d) { return '<option value="' + d + '">' + esc(A.dayLabel(d)) + '</option>'; }).join('') + '</select>' +
      '<label for="hfIn">Clock in</label><input id="hfIn" type="datetime-local">' +
      '<label for="hfOut">Clock out</label><input id="hfOut" type="datetime-local">' +
      '<label for="hfLs">Lunch start (optional)</label><input id="hfLs" type="datetime-local">' +
      '<label for="hfLe">Lunch end (optional)</label><input id="hfLe" type="datetime-local">' +
      '<label for="hfWhy">What happened?</label><textarea id="hfWhy" rows="3" maxlength="800" placeholder="Example: I forgot to clock out when I left at 5:30."></textarea>' +
      '<button class="go" type="button" data-hf="send">Send for approval</button> <button class="ghost sm" type="button" data-hf="cancel">Cancel</button></div>';
  }
  function mineList() {
    var w = wr(), items = (w && w.my_fixes) || [];
    if (!items.length) return '<p class="muted">No correction requests yet.</p>';
    return '<ul class="pl">' + items.slice().reverse().map(function (r) {
      var tag = r.status === 'pending' ? 'wait' : r.status === 'approved' ? 'ok' : 'off';
      return '<li><b>' + esc(A.dayLabel(r.date_ct)) + '</b> · ' + esc(fmtLocal(r.proposed_in)) + ' – ' + esc(fmtLocal(r.proposed_out)) +
        ' <span class="tag ' + tag + '">' + esc(r.status) + '</span><div class="note">' + esc(r.explanation) + '</div>' +
        (r.decision_note ? '<div class="note">Note from the office: ' + esc(r.decision_note) + '</div>' : '') + '</li>';
    }).join('') + '</ul>';
  }
  function paintMine() {
    var el = $('hourFixes'); if (!el || A.currentScreen() !== 'app') return;
    if (!has()) { el.innerHTML = ''; return; }
    var h = '<h3>Missed a punch?</h3><p class="muted">If you forgot to clock in or out, you can explain and suggest the times. Hours change only after Jeff, Marcia, or Beverly approves the request.</p>';
    h += open ? formHtml() : '<button class="ghost sm" type="button" data-hf="open" style="width:auto">Correct a missed punch</button>';
    h += mineList();
    el.innerHTML = h;
  }

  function itemCard(r, kind) {
    var id = kind === 'ot' ? r.request_id : r.fix_id;
    var head = kind === 'ot'
      ? '<b>' + esc(r.name) + '</b> asked for up to <b>' + esc(String(r.requested_hours)) + ' h</b> on ' + esc(A.dayLabel(r.date_ct))
      : '<b>' + esc(r.name) + '</b> · ' + esc(A.dayLabel(r.date_ct)) + ' · ' + esc(fmtLocal(r.proposed_in)) + ' – ' + esc(fmtLocal(r.proposed_out));
    var body = kind === 'ot' ? '<p>' + esc(r.reason) + '</p>' : '<p>' + esc(r.explanation) + '</p>';
    if (kind !== 'ot' && r.proposed_lunch_start) body += '<p class="muted">Lunch: ' + esc(r.proposed_lunch_start) + ' – ' + esc(r.proposed_lunch_end) + '</p>';
    if (kind !== 'ot' && r.original && r.original.length) {
      body += '<p class="muted">Original punches that day:</p><ul class="pl">' + r.original.map(function (p) {
        return '<li>' + esc(p.punch_type) + ' · ' + esc(p.local_time_ct || p.timestamp_utc) + (p.source ? ' · ' + esc(p.source) : '') + '</li>';
      }).join('') + '</ul>';
    } else if (kind !== 'ot') body += '<p class="muted">No punches were on file for that day.</p>';
    var note = (noteId === kind + id) ? '<label>Note to them (optional)<textarea data-apn="' + esc(kind + '|' + id) + '" rows="2" maxlength="400"></textarea></label>' : '';
    return '<div class="ad-card attest">' + head + body + note +
      '<div class="row"><button class="go sm" type="button" data-ap="ok" data-kind="' + kind + '" data-id="' + esc(id) + '">Approve</button>' +
      '<button class="ghost sm" type="button" data-ap="no" data-kind="' + kind + '" data-id="' + esc(id) + '">Deny</button></div></div>';
  }
  function paintApprovals() {
    var tab = $('approvalsTab'), sec = $('approvalsBody');
    if (tab) tab.hidden = !(A.currentScreen() === 'app' && canApprove());
    if (!sec) return;
    if (A.currentScreen() !== 'app' || !canApprove()) { if (sec) { /* parent section hidden by staff.js */ } return; }
    var w = wr() || {}, fixes = (list && list.items) || w.pending_fixes || [], ots = (list && list.overtime) || w.pending_overtime || [];
    fixes = fixes.filter(function (r) { return r.status === 'pending'; });
    ots = ots.filter(function (r) { return r.status === 'pending'; });
    var h = '<p class="muted">These requests do not change anyone’s hours until you approve them. Denying a request leaves the original times in place.</p>';
    h += '<h3>Hour corrections</h3>' + (fixes.length ? fixes.map(function (r) { return itemCard(r, 'fix'); }).join('') : '<p class="muted">None waiting.</p>');
    h += '<h3>Work past 8 hours</h3>' + (ots.length ? ots.map(function (r) { return itemCard(r, 'ot'); }).join('') : '<p class="muted">None waiting.</p>');
    sec.innerHTML = h;
  }
  function refreshList() {
    if (!canApprove() || !F.call) return;
    call({ action: 'hour_fix_list', status: 'pending' }).then(function (j) { if (j && j.ok) { list = j; paintApprovals(); } }, function () {});
  }
  function decide(kind, id, decision, note) {
    if (sending) return; sending = true;
    var body = kind === 'ot' ? { action: 'overtime_decide', request_id: id, decision: decision, decision_note: note || '' }
      : { action: 'hour_fix_decide', fix_id: id, decision: decision, decision_note: note || '' };
    call(body).then(function (j) {
      sending = false;
      if (!j || !j.ok) return A.flash((j && j.error) || 'Could not save the decision.', true);
      A.flash(decision === 'approved' ? 'Approved.' : 'Denied. Original hours are unchanged.');
      list = null; noteId = '';
      if (F.load) F.load(true);
      refreshList(); paintMine(); paintApprovals();
      if (window.WTAdmin && WTAdmin.draw) WTAdmin.draw();
    }, function () { sending = false; A.flash('Could not reach the office. Try again in a moment.', true); });
  }

  function sendFix() {
    var date = $('hfDay') && $('hfDay').value, inn = $('hfIn') && $('hfIn').value, out = $('hfOut') && $('hfOut').value;
    var why = (($('hfWhy') && $('hfWhy').value) || '').trim();
    if (!date || !inn || !out) return A.flash('Please pick the day and both clock-in and clock-out times.', true);
    if (why.length < 10) return A.flash('Please explain what happened (a sentence or two is fine).', true);
    if (sending) return; sending = true;
    call({ action: 'hour_fix_request', date_ct: date, proposed_in: inn, proposed_out: out,
      proposed_lunch_start: ($('hfLs') && $('hfLs').value) || '', proposed_lunch_end: ($('hfLe') && $('hfLe').value) || '',
      explanation: why, is_test: test() }).then(function (j) {
      sending = false;
      if (!j || !j.ok) return A.flash((j && j.error) || 'Could not send the request.', true);
      open = false; A.flash('Sent. Your hours are unchanged until Jeff, Marcia, or Beverly approves this.');
      if (F.load) F.load(true); else { paintMine(); }
    }, function () { sending = false; A.flash('Could not reach the office. Try again in a moment.', true); });
  }

  document.addEventListener('click', function (ev) {
    var b = ev.target.closest('[data-hf]');
    if (b) {
      if (b.dataset.hf === 'open') { open = true; return paintMine(); }
      if (b.dataset.hf === 'cancel') { open = false; return paintMine(); }
      if (b.dataset.hf === 'send') return sendFix();
    }
    var ap = ev.target.closest('[data-ap]'); if (!ap) return;
    var kind = ap.dataset.kind, id = ap.dataset.id, decision = ap.dataset.ap === 'ok' ? 'approved' : 'denied';
    var key = kind + '|' + id, ta = document.querySelector('textarea[data-apn="' + key + '"]');
    if (!ta && noteId !== kind + id) { noteId = kind + id; paintApprovals(); if (window.WTAdmin && WTAdmin.st && WTAdmin.st.tab === 'fixes') WTAdmin.draw(); return; }
    decide(kind, id, decision, ta ? ta.value : '');
  });

  A.on('render', function (sc) {
    if (sc !== 'app') return;
    paintMine(); paintApprovals();
    if (canApprove()) refreshList();
  });

  // Admin console tab (Jeff) — same pending list
  function hookAdmin() {
    var W = window.WTAdmin; if (!W || !W.tabs) return;
    if (W.tabs.some(function (t) { return t[0] === 'fixes'; })) return;
    W.tabs.push(['fixes', 'Hour fixes']);
    W.views.fixes = function () {
      if (!has()) return '<p class="muted">The Weave Time server needs the latest update (redeploy the Apps Script) before hour corrections appear here.</p>';
      if (!canApprove()) return '<p class="muted">Hour-fix approval is limited to Jeff, Marcia, and Beverly.</p>';
      var w = wr() || {}, fixes = (list && list.items) || w.pending_fixes || [], ots = (list && list.overtime) || w.pending_overtime || [];
      fixes = fixes.filter(function (r) { return r.status === 'pending'; });
      ots = ots.filter(function (r) { return r.status === 'pending'; });
      refreshList();
      return '<h2>Hour fixes &amp; overtime requests</h2><p class="muted">Pending requests never change payroll hours until you approve them.</p>' +
        '<h3>Hour corrections</h3>' + (fixes.length ? fixes.map(function (r) { return itemCard(r, 'fix'); }).join('') : '<p class="muted">None waiting.</p>') +
        '<h3>Work past 8 hours</h3>' + (ots.length ? ots.map(function (r) { return itemCard(r, 'ot'); }).join('') : '<p class="muted">None waiting.</p>');
    };
  }
  hookAdmin();
  A.on('render', function (sc) { if (sc === 'admin') hookAdmin(); });
  window.WTHourFixes = { paint: paintMine, paintApprovals: paintApprovals };
})();
