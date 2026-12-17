/*! © 2026 Jeffery Watson / Watson Agency LLC. All rights reserved. Proprietary and confidential. */
/* weave-fp: build=v15.7-v34 owner=Jeffery Watson / Watson Agency LLC */
/* Weave v34 (staged, server 15.7) — Neighbor mode + My Weave extras (work-type dropdown, "Close everything & clock out").
   Neighbor: clock in / out (tagged work type "Neighbor"), pick a person served from the list (only Managers add people; server-enforced),
   or Community work, a task log (paid / unpaid, notes, status open / done / follow-up), miles and out-of-pocket expense, and today's open tasks.
   People served: name, town, phone, notes only. Never health, Medicare, birthdate or SSN details. Nothing is stored on the phone except the
   pending work-type tag of a punch. Loads after modes.js. An older server (no neighbor actions) simply shows "not available yet". */
(function () {
  'use strict';
  var A = window.WTApp; if (!A || !window.WT) return;
  var S = A.settings, esc = A.esc, $ = function (id) { return document.getElementById(id); };
  var WKEY = 'weave-worktype-v1', TYPES = ['Driving', 'Office work', 'Events', 'Other'];
  var COMM = ['Food bank', 'Church/community event', 'Yard/home help', 'Errand', 'Check-in visit', 'Other'];
  function raw() { return A.rawMe ? A.rawMe() : A.me(); }
  function mode() { return A.mode ? A.mode() : ''; }
  function test() { return !!(A.inTestMode && A.inTestMode()); }
  function session() { var s = A.db().session; return s && s.token && !s.authNeeded && A.endpointReady() ? s : null; }
  function api(body) { var s = session(); if (!s) return Promise.reject(new Error('offline')); var b = { appKey: S.PUNCH_APP_KEY, sessionToken: s.token }, k;
    for (k in body) b[k] = body[k]; return A.api(b).then(function (j) { if (j && !j.ok && j.authError) A.authLost(); return j || {}; }); }
  function ls(k, v) { try { if (v === undefined) return JSON.parse(localStorage.getItem(k) || '{}'); localStorage.setItem(k, JSON.stringify(v)); } catch (x) { return {}; } }

  // ---------- work type tag: sent AFTER the punch is saved, never inside the punch ----------
  // v34: no default. Preselect the profile's main work type if set, else Drivers -> Driving, else blank.
  function mainType() { var e = raw() || {}, p = e.main_work_type || (e.profile && e.profile.main_work_type) || '';
    if (TYPES.indexOf(p) !== -1) return p;
    var r = e.realRoles || e.roles || []; return r.indexOf('driver') !== -1 || (e.roles || []).indexOf('driver') !== -1 ? 'Driving' : ''; }
  function chosen() { var s = $('wtWorkType'); return s ? s.value : mainType(); }
  function needsChoice() { return mode() === 'myweave' && !$('wtWorkTypeBox').hidden && !chosen(); }
  function askChoice() { var s = $('wtWorkType'); if (!s) return; s.style.outline = '3px solid #a32020'; s.focus(); var n = $('wtNeed'); if (n) n.hidden = false; }
  // Gate BEFORE the punch starts (no GPS, no network), so a chosen/preselected type stays one tap and nothing gets slower.
  var origPunch = A.punch, origPunchWith = A.punchWith;
  function gate(type) { if (type !== 'clock_in' || !needsChoice()) return false; askChoice(); return true; }
  if (origPunch) A.punch = function (type, preset) { if (gate(type)) return; return origPunch.call(A, type, preset); };
  if (origPunchWith) A.punchWith = function (type, preset, extra) { if (gate(type)) return; return origPunchWith.call(A, type, preset, extra); };
  document.addEventListener('click', function (ev) {
    var b = ev.target.closest && ev.target.closest('[data-flow="start"], [data-act="clock_in"]'); if (!b || !needsChoice()) return;
    ev.preventDefault(); ev.stopImmediatePropagation(); askChoice();
  }, true);
  function tag(punchId, wt) { var q = ls('weave-worktype-q-v1'); q[punchId] = wt; ls('weave-worktype-q-v1', q); flushTags(); }
  var flushing = false;
  function flushTags() {
    if (flushing) return; var q = ls('weave-worktype-q-v1'), ids = Object.keys(q); if (!ids.length || !session()) return;
    var synced = {}; (A.db().punches || []).forEach(function (p) { if (p.syncStatus === 'synced') synced[p.punch_id] = 1; });
    var id = ids.filter(function (x) { return synced[x]; })[0]; if (!id) return;
    flushing = true;
    api({ action: 'work_type_set', punch_id: id, work_type: q[id] }).then(function (j) {
      flushing = false; if (j.ok || (j.error && !j.busy && !/offline/i.test(j.error))) { var q2 = ls('weave-worktype-q-v1'); delete q2[id]; ls('weave-worktype-q-v1', q2); if (j.ok) setTimeout(flushTags, 50); }
    }, function () { flushing = false; });
  }
  A.on('punched', function (rec) {
    if (!rec || rec.type !== 'clock_in') return;
    var m = mode(), wt = m === 'neighbor' ? 'Neighbor' : chosen();
    if (m !== 'neighbor' && m !== 'myweave') wt = mainType() || wt;
    tag(rec.punch_id, wt);
  });
  A.on('render', function () { setTimeout(flushTags, 0); });

  // ---------- My Weave: work-type dropdown + close-all button ----------
  var wtBox = document.createElement('div'); wtBox.id = 'wtWorkTypeBox'; wtBox.hidden = true;
  wtBox.innerHTML = '<label for="wtWorkType">Work type</label><select id="wtWorkType"><option value="">Choose…</option>' + TYPES.map(function (t) { return '<option>' + t + '</option>'; }).join('') + '</select><p class="err" id="wtNeed" hidden>Choose a work type before clocking in.</p>';
  var closeBtn = document.createElement('button'); closeBtn.type = 'button'; closeBtn.id = 'closeAllBtn'; closeBtn.className = 'ghost'; closeBtn.textContent = 'Close everything & clock out'; closeBtn.hidden = true;
  var closeBox = document.createElement('div'); closeBox.className = 'modal'; closeBox.id = 'closeAllModal'; closeBox.hidden = true; document.body.appendChild(closeBox);
  function mountMine() {
    var df = $('dayFlow'), card = df && df.parentNode; if (!card) return;
    if (wtBox.parentNode !== card) card.insertBefore(wtBox, df);
    var acts = $('actions'); if (acts && closeBtn.previousSibling !== acts) acts.parentNode.insertBefore(closeBtn, acts.nextSibling);
    var show = A.currentScreen() === 'app' && mode() === 'myweave';
    wtBox.hidden = !show; closeBtn.hidden = !show;
    var s = $('wtWorkType'); if (s && document.activeElement !== s && !s.dataset.touched) s.value = mainType();
  }
  document.addEventListener('change', function (ev) { if (ev.target && ev.target.id === 'wtWorkType') { ev.target.dataset.touched = '1'; ev.target.style.outline = ''; var n = $('wtNeed'); if (n) n.hidden = true; } });
  closeBtn.addEventListener('click', openCloseAll);

  var ca = { items: null, res: null, busy: false, err: '' };
  function openCloseAll() { ca = { items: null, res: null, busy: true, err: '' }; closeBox.hidden = false; drawClose();
    api({ action: 'close_all_status' }).then(function (j) { ca.busy = false; if (!j.ok) ca.err = j.error || 'Could not load.'; else ca.items = j.items || []; drawClose(); },
      function () { ca.busy = false; ca.err = 'No connection. Try again.'; drawClose(); }); }
  function drawClose() {
    var h = '<div class="card" style="max-height:90vh;overflow:auto;width:min(100%,520px)"><h2>Close everything &amp; clock out</h2>';
    if (ca.busy && !ca.items) h += '<p class="muted">Checking what is open…</p>';
    if (ca.err) h += '<p class="err">' + esc(ca.err) + '</p>';
    if (ca.res) {
      h += '<ul class="pl">' + ca.res.map(function (r) { return '<li>' + (r.ok ? '✓ ' : '• ') + esc(r.label || r.kind) + ' — ' + esc(r.result) + '</li>'; }).join('') + '</ul>' +
        '<button class="go" type="button" data-ca="close">Done</button>';
    } else if (ca.items) {
      if (!ca.items.length) h += '<p class="muted">Nothing is open.</p>';
      else h += '<p class="muted">Checked items will be ended. Uncheck anything you want to keep open.</p>' + ca.items.map(function (it, i) {
        return '<label class="chk"><input type="checkbox" data-cai="' + i + '" checked><span>' + esc(it.label) + (it.is_test ? ' <span class="chip">TEST</span>' : '') + '</span></label>'; }).join('') +
        '<button class="go" type="button" data-ca="go"' + (ca.busy ? ' disabled' : '') + '>Confirm</button>';
      h += '<button class="ghost" type="button" data-ca="close">Cancel</button>';
    } else h += '<button class="ghost" type="button" data-ca="close">Close</button>';
    closeBox.innerHTML = h + '</div>';
  }
  closeBox.addEventListener('click', function (ev) {
    var b = ev.target.closest('[data-ca]'); if (!b) { if (ev.target === closeBox) closeBox.hidden = true; return; }
    if (b.dataset.ca === 'close') { closeBox.hidden = true; A.render(); return; }
    if (b.dataset.ca === 'go') {
      var pick = Array.prototype.slice.call(closeBox.querySelectorAll('[data-cai]')).filter(function (c) { return c.checked; }).map(function (c) { var it = ca.items[+c.dataset.cai]; return { kind: it.kind, id: it.id, label: it.label }; });
      if (!pick.length) { ca.err = 'Nothing is checked.'; drawClose(); return; }
      ca.busy = true; ca.err = '';
      api({ action: 'close_all', items: pick.map(function (p) { return { kind: p.kind, id: p.id }; }) }).then(function (j) {
        ca.busy = false; if (!j.ok) { ca.err = j.error || 'Could not close.'; drawClose(); return; }
        ca.res = (j.results || []).map(function (r) { var p = pick.filter(function (x) { return x.kind === r.kind && x.id === r.id; })[0]; r.label = p ? p.label : r.kind; return r; });
        drawClose(); refreshPunches();
      }, function () { ca.busy = false; ca.err = 'No connection. Nothing was changed on this phone; check again.'; drawClose(); });
    }
  });
  function refreshPunches() { var s = session(); if (!s) return; A.api({ action: 'session_check', appKey: S.PUNCH_APP_KEY, sessionToken: s.token }).then(function (j) {
    if (j && j.ok && j.punches) { var keep = (A.db().punches || []).filter(function (p) { return p.syncStatus !== 'synced'; }); A.db().punches = keep.concat(j.punches.map(function (p) { p.ownerEmail = j.employee && j.employee.email; return p; })); A.save(); A.render(); } }, function () {}); }

  // ---------- Neighbor mode ----------
  var nb = document.createElement('section'); nb.className = 'wtpanel'; nb.id = 'neighborPane'; nb.hidden = true;
  var st = { people: null, today: null, status: null, err: '', msg: '', kind: 'person', busy: false, showAdd: false, loaded: 0 };
  function loadNb(force) {
    if (!session() || (!force && Date.now() - st.loaded < 20000)) return; st.loaded = Date.now();
    api({ action: 'neighbor_status' }).then(function (j) { st.status = j; if (!j.ok) { st.err = j.error || ''; drawNb(); return null; }
      return Promise.all([api({ action: 'neighbor_people' }), api({ action: 'neighbor_today' })]).then(function (r) { st.people = r[0].people || []; st.today = r[1]; st.err = ''; drawNb(); });
    }, function () { st.err = 'No connection.'; drawNb(); });
  }
  function myClock() { var e = raw() || {}, ps = WT.modePunches(WT.forOwner(A.db().punches || [], e.email), test()); return WT.stateOf(ps); }
  function taskLine(t) {
    return '<li><b>' + esc(t.kind === 'community' ? t.community_type : t.person_name) + '</b> <span class="chip">' + esc(t.paid) + '</span>' + (t.status === 'follow-up' ? '<span class="chip">follow-up</span>' : '') +
      (t.mine ? '' : ' <span class="muted">' + esc(t.worker_name) + '</span>') + (t.notes ? '<div class="note">' + esc(t.notes) + '</div>' : '') +
      ((t.miles || t.expense) ? '<div class="muted">' + (t.miles ? esc(t.miles) + ' mi ' : '') + (t.expense ? '$' + esc(t.expense) : '') + '</div>' : '') +
      (t.mine || (st.status && st.status.manager) ? '<div class="row"><button class="ghost sm" type="button" data-nb="done" data-id="' + esc(t.task_id) + '">Done</button><button class="ghost sm" type="button" data-nb="follow" data-id="' + esc(t.task_id) + '">Follow-up</button></div>' : '') + '</li>';
  }
  function drawNb() {
    if (nb.hidden) return;
    var keep = {}; Array.prototype.forEach.call(nb.querySelectorAll('input[id],select[id],textarea[id]'), function (i) { keep[i.id] = i.type === 'checkbox' ? i.checked : i.value; });
    var s = st.status, h = '';
    if (s && !s.ok) h = '<div class="card"><h2>Neighbor</h2><p class="muted">' + esc(st.err || 'The Neighbor hat is not available yet.') + '</p></div>';
    else {
      var cs = myClock(), worker = !s || s.worker !== false;
      h += '<div class="card"><p class="muted"><b>Watson Agency Neighbors</b> · Neighbors program of Watson Agency</p><h2>Neighbor clock</h2><div class="status ' + (cs === 'off' ? 's-off' : 's-on') + '">' + (cs === 'off' ? 'Clocked out' : 'Clocked in · Neighbor') + '</div>';
      if (!worker) h += '<p class="muted">You can manage the people list. Neighbor work is clocked by Neighbor workers.</p>';
      else if (cs === 'off') h += '<button class="go big" type="button" data-nb="in">Clock in · Neighbor</button>';
      else h += '<button class="navy big" type="button" data-nb="out">Clock out</button>';
      h += '</div>';
      if (worker) {
        h += '<div class="card" id="nbTaskCard"><h2>Log a task</h2><div class="row"><button type="button" class="' + (st.kind === 'person' ? 'navy' : 'ghost') + '" data-nb="kind" data-k="person">Person served</button>' +
          '<button type="button" class="' + (st.kind === 'community' ? 'navy' : 'ghost') + '" data-nb="kind" data-k="community">Community work</button></div>';
        if (st.kind === 'person') {
          h += '<label for="nbPerson">Who are you helping?</label><select id="nbPerson"><option value="">Pick a person</option>' + (st.people || []).map(function (p) { return '<option value="' + esc(p.person_id) + '">' + esc(p.name) + (p.town ? ' · ' + esc(p.town) : '') + '</option>'; }).join('') + '</select>';
          if (st.people && !st.people.length) h += '<p class="muted">No people on the list yet. A Manager adds them.</p>';
        } else h += '<label for="nbComm">Type of community work</label><select id="nbComm">' + COMM.map(function (c) { return '<option>' + c + '</option>'; }).join('') + '</select>';
        h += '<label for="nbPaid">Paid or unpaid</label><select id="nbPaid"><option value="unpaid">Unpaid (volunteer)</option><option value="paid">Paid</option></select>' +
          '<label for="nbNotes">Notes</label><textarea id="nbNotes" rows="2" maxlength="1000" placeholder="What you did (no health details)"></textarea>' +
          '<div class="row"><div><label for="nbMiles">Miles</label><input id="nbMiles" type="number" min="0" step="0.1" inputmode="decimal"></div><div><label for="nbExp">Out-of-pocket $</label><input id="nbExp" type="number" min="0" step="0.01" inputmode="decimal"></div></div>' +
          '<label for="nbStatus">Status</label><select id="nbStatus"><option value="done">Done</option><option value="open">Still open</option><option value="follow-up">Needs follow-up</option></select>' +
          '<button class="go" type="button" data-nb="save"' + (st.busy ? ' disabled' : '') + '>Save task</button>';
        if (st.msg) h += '<p class="banner">' + esc(st.msg) + '</p>';
        if (st.err) h += '<p class="err">' + esc(st.err) + '</p>';
        h += '</div>';
      }
      if (s && s.can_add_people) {
        h += '<div class="card"><h2>People served</h2><p class="muted">' + ((st.people || []).length) + ' on the list. Name, town, phone and notes only.</p>';
        if (!st.showAdd) h += '<button class="ghost" type="button" data-nb="addopen">+ Add a person served</button>';
        else h += '<label for="nbPN">Name</label><input id="nbPN" maxlength="120"><label for="nbPT">Town</label><input id="nbPT" maxlength="80"><label for="nbPP">Phone</label><input id="nbPP" type="tel" maxlength="30">' +
          '<label for="nbPO">Notes</label><input id="nbPO" maxlength="500" placeholder="e.g. prefers morning visits"><div class="row"><button class="ghost" type="button" data-nb="addcancel">Cancel</button><button class="go" type="button" data-nb="addsave">Save person</button></div>';
        h += '</div>';
      }
      var td = st.today;
      h += '<div class="card"><h2>Today\'s open tasks</h2>' + (!td ? '<p class="muted">Loading…</p>' : !(td.open || []).length ? '<p class="muted">No open tasks today.</p>' : '<ul class="pl">' + td.open.map(taskLine).join('') + '</ul>');
      if (td && (td.done || []).length) h += '<details><summary class="muted">Done today (' + td.done.length + ')</summary><ul class="pl">' + td.done.map(function (t) { return '<li>' + esc(t.kind === 'community' ? t.community_type : t.person_name) + ' <span class="chip">' + esc(t.paid) + '</span></li>'; }).join('') + '</ul></details>';
      h += '</div>';
    }
    nb.innerHTML = h;
    Object.keys(keep).forEach(function (id) { var i = $(id); if (i && nb.contains(i)) { if (i.type === 'checkbox') i.checked = keep[id]; else if (keep[id] !== '') i.value = keep[id]; } });
  }
  nb.addEventListener('click', function (ev) {
    var b = ev.target.closest('[data-nb]'); if (!b) return; var a = b.dataset.nb;
    if (a === 'in') return A.punch('clock_in');
    if (a === 'out') return A.punch('clock_out');
    if (a === 'kind') { st.kind = b.dataset.k; drawNb(); return; }
    if (a === 'addopen') { st.showAdd = true; drawNb(); return; }
    if (a === 'addcancel') { st.showAdd = false; drawNb(); return; }
    if (a === 'addsave') {
      api({ action: 'neighbor_person_add', name: ($('nbPN') || {}).value || '', town: ($('nbPT') || {}).value || '', phone: ($('nbPP') || {}).value || '', notes: ($('nbPO') || {}).value || '' }).then(function (j) {
        if (!j.ok) { st.err = j.error; drawNb(); return; } st.showAdd = false; st.msg = j.duplicate ? 'Already on the list.' : 'Person added.'; loadNb(true); }); return;
    }
    if (a === 'save') {
      var body = { action: 'neighbor_task_add', client_id: 'nb-' + Date.now() + '-' + Math.random().toString(36).slice(2, 8), kind: st.kind, paid: $('nbPaid').value, notes: $('nbNotes').value, miles: $('nbMiles').value, expense: $('nbExp').value, status: $('nbStatus').value, is_test: test() };
      if (st.kind === 'person') { body.person_id = $('nbPerson').value; if (!body.person_id) { st.err = 'Pick a person from the list.'; drawNb(); return; } } else body.community_type = $('nbComm').value;
      st.busy = true; st.err = ''; st.msg = '';
      api(body).then(function (j) { st.busy = false; if (!j.ok) { st.err = j.error || 'Not saved.'; drawNb(); return; } st.msg = 'Task saved.';
        ['nbNotes', 'nbMiles', 'nbExp'].forEach(function (id) { if ($(id)) $(id).value = ''; }); loadNb(true); }, function () { st.busy = false; st.err = 'No connection. Not saved.'; drawNb(); });
      return;
    }
    if (a === 'done' || a === 'follow') api({ action: 'neighbor_task_update', task_id: b.dataset.id, status: a === 'done' ? 'done' : 'follow-up' }).then(function () { loadNb(true); });
  });

  A.on('render', function (sc) {
    mountMine();
    var app = $('app'); if (app && !nb.parentNode) app.appendChild(nb);
    var show = sc === 'app' && mode() === 'neighbor'; var was = !nb.hidden; nb.hidden = !show;
    if (show) { drawNb(); loadNb(!was); }
  });
  window.WTNeighbor = { flushTags: flushTags };
})();
