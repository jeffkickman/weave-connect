/*! © 2026 Jeffery Watson / Watson Agency LLC. All rights reserved. Proprietary and confidential. */
/* weave-fp: build=v15.7-v34 owner=Jeffery Watson / Watson Agency LLC */
/* Weave v15.7 (staged): Neighbor job board, visit safety, disposition, solutions library, Manager review + impact report. In-app only. */
(function () {
  var A = window.WTApp; if (!A) return;
  var S = A.settings, esc = A.esc, $ = function (id) { return document.getElementById(id); };
  function raw() { return A.rawMe ? A.rawMe() : A.me(); }
  function mode() { return A.mode ? A.mode() : ''; }
  function session() { var s = A.db().session; return s && s.token && !s.authNeeded && A.endpointReady() ? s : null; }
  function api(body) { var s = session(); if (!s) return Promise.reject(new Error('offline')); var b = { appKey: S.PUNCH_APP_KEY, sessionToken: s.token }, k;
    for (k in body) b[k] = body[k]; return A.api(b).then(function (j) { if (j && !j.ok && j.authError) A.authLost(); return j || {}; }); }
  // GPS like a punch: waits up to 8 s, never blocks start/finish.
  function gps() { return new Promise(function (res) { var done = false, fin = function (v) { if (!done) { done = true; res(v); } };
    setTimeout(function () { fin({}); }, 8500);
    if (!navigator.geolocation) return fin({});
    try { navigator.geolocation.getCurrentPosition(function (p) { fin({ latitude: p.coords.latitude, longitude: p.coords.longitude }); }, function () { fin({}); }, { enableHighAccuracy: true, timeout: 8000, maximumAge: 0 }); } catch (e) { fin({}); } }); }

  var css = document.createElement('style');
  css.textContent = '#njPane,#njMgr{margin-top:12px}#njPane .njcard,#njMgr .njcard{border:1px solid #d5dbe3;border-radius:10px;padding:10px;margin:8px 0;background:#fff}' +
    '#njPane .njtag{font-size:12px;color:#555}#njPane button,#njMgr button{margin:3px 4px 3px 0}#njPane label,#njMgr label{display:block;margin-top:6px}' +
    '#njPane input,#njPane select,#njPane textarea,#njMgr input,#njMgr select,#njMgr textarea{width:100%;box-sizing:border-box;font:inherit;padding:6px}' +
    '#njPane a.nj911{display:block;text-align:center;background:#c62828;color:#fff;font-weight:700;padding:12px;border-radius:10px;text-decoration:none;margin:8px 0}' +
    '.njerr{color:#b00020}.njok{color:#1b5e20}';
  document.head.appendChild(css);

  var pane = document.createElement('section'); pane.className = 'wtpanel'; pane.id = 'njPane'; pane.hidden = true;
  var mgr = document.createElement('details'); mgr.className = 'wtpanel'; mgr.id = 'njMgr'; mgr.hidden = true;
  var st = { data: null, err: '', msg: '', view: 'board', disp: null, sols: null, q: '', loaded: 0, concern: null };

  function jobCard(j, d) {
    var h = '<div class="njcard" data-job="' + esc(j.job_id) + '"><b>' + esc(j.title) + '</b> <span class="njtag">' + esc(j.task_type) + ' · ' + esc(j.state.replace('_', ' ')) +
      (j.required_tier === 'in_home' ? ' · in-home' : '') + (j.town ? ' · ' + esc(j.town) : '') + '</span>' + (j.details ? '<div>' + esc(j.details) + '</div>' : '') +
      (j.assigned_name ? '<div class="njtag">For: ' + esc(j.assigned_name) + '</div>' : '');
    if (j.state === 'verified' && !d.manager || j.state === 'verified') {
      if (j.can_claim) {
        h += '<button type="button" data-nj="claim" data-id="' + esc(j.job_id) + '">Claim for me</button>';
        var others = (d.workers || []).filter(function (w) { return w.email !== String((raw() || {}).email || '').toLowerCase() && w.tier; });
        if (others.length) h += '<select data-assign="' + esc(j.job_id) + '" style="width:auto"><option value="">Assign to…</option>' + others.map(function (w) { return '<option value="' + esc(w.email) + '">' + esc(w.name) + '</option>'; }).join('') + '</select>';
      } else if (!j.assigned_name && d.worker) h += '<div class="njtag">Needs an in-home verified Neighbor.</div>';
    }
    if (j.mine && j.state === 'claimed') h += '<button type="button" data-nj="start" data-id="' + esc(j.job_id) + '">Start</button>';
    if (j.mine && j.state === 'in_progress') {
      h += '<a class="nj911" href="tel:911">Call 911</a><button type="button" data-nj="concern" data-id="' + esc(j.job_id) + '">Flag a concern</button>' +
        '<button type="button" data-nj="finish" data-id="' + esc(j.job_id) + '">Finish</button>';
      if (st.concern === j.job_id) h += '<label>What is the concern? (optional)<textarea id="njConcernText" rows="2"></textarea></label><button type="button" data-nj="concernsend" data-id="' + esc(j.job_id) + '">Send to Managers</button>';
    }
    if (j.mine && j.state === 'done') h += '<button type="button" data-nj="dispopen" data-id="' + esc(j.job_id) + '">Fill out disposition</button>';
    if (j.state === 'dispositioned') h += '<div class="njtag">Outcome: ' + esc(j.outcome || '') + (j.follow_up === 'TRUE' ? ' · follow-up needed' : '') + '</div>';
    return h + '</div>';
  }
  function dispForm(j, d) {
    return '<div class="njcard" id="njDisp"><h3>Disposition: ' + esc(j.title) + '</h3>' +
      '<label>Outcome<select id="njOutcome"><option value="helped">Helped</option><option value="partly">Partly</option><option value="couldn\'t">Couldn\'t</option></select></label>' +
      '<label>Task type<select id="njDoneType">' + (d.task_types || []).map(function (t) { return '<option' + (t === j.task_type ? ' selected' : '') + '>' + esc(t) + '</option>'; }).join('') + '</select></label>' +
      '<label>What was done (steps)<textarea id="njSteps" rows="3"></textarea></label>' +
      '<label>Hours<input id="njHours" type="number" step="0.25" min="0" inputmode="decimal"></label>' +
      '<label>Miles<input id="njMiles" type="number" step="0.1" min="0" inputmode="decimal"></label>' +
      '<label>Out-of-pocket costs ($)<input id="njCost" type="number" step="0.01" min="0" inputmode="decimal"></label>' +
      '<label>Paid or unpaid<select id="njPaid"><option value="unpaid">Unpaid</option><option value="paid">Paid</option></select></label>' +
      '<label><input type="checkbox" id="njFollow" style="width:auto"> Follow-up needed</label>' +
      '<label>Recipient rating, 1–5 (optional, Managers only)<select id="njRating"><option value="">No rating</option><option>1</option><option>2</option><option>3</option><option>4</option><option>5</option></select></label>' +
      '<label><input type="checkbox" id="njShare" style="width:auto"> Share as a solution (a Manager reviews it first)</label>' +
      '<div><button type="button" data-nj="dispsave" data-id="' + esc(j.job_id) + '">Save disposition</button><button type="button" data-nj="dispcancel">Cancel</button></div></div>';
  }
  function draw() {
    var d = st.data, h = '<p class="njtag"><b>Watson Agency Neighbors</b> · Neighbors program of Watson Agency</p><h2>Job board</h2>';
    if (st.err) h += '<p class="njerr">' + esc(st.err) + '</p>';
    if (st.msg) h += '<p class="njok">' + esc(st.msg) + '</p>';
    h += '<div><button type="button" data-nj="board">Jobs</button><button type="button" data-nj="sols">Solutions</button></div>';
    if (st.view === 'sols') {
      h += '<div class="njcard"><label for="njQ">Search solutions</label><input id="njQ" value="' + esc(st.q) + '" placeholder="e.g. groceries"><button type="button" data-nj="solsearch">Search</button>';
      if (st.sols) h += st.sols.length ? st.sols.map(function (s) { return '<div class="njcard"><b>' + esc(s.title) + '</b> <span class="njtag">' + esc(s.task_type) + '</span><div>' + esc(s.steps) + '</div></div>'; }).join('') : '<p class="muted">No published solutions match.</p>';
      h += '</div>';
    } else if (!d) h += '<p class="muted">Loading…</p>';
    else {
      var jobs = d.jobs || [];
      if (st.disp) { var dj = jobs.filter(function (j) { return j.job_id === st.disp; })[0]; if (dj) h += dispForm(dj, d); }
      else {
        if (d.worker) h += '<p class="njtag">' + (d.my_verified ? esc(d.my_verified_label) : 'Profile not verified yet. A Manager verifies it before you can claim jobs.') + '</p><p class="njtag">Your tier: ' + esc(d.my_tier || 'not set yet (a Manager sets it)') + '</p>';
        var mine = jobs.filter(function (j) { return j.mine && j.state !== 'verified'; }), open = jobs.filter(function (j) { return j.state === 'verified'; });
        h += '<h3>My jobs</h3>' + (mine.length ? mine.map(function (j) { return jobCard(j, d); }).join('') : '<p class="muted">None yet.</p>');
        h += '<h3>Open jobs</h3>' + (open.length ? open.map(function (j) { return jobCard(j, d); }).join('') : '<p class="muted">No open jobs.</p>');
        if (d.manager) { var rest = jobs.filter(function (j) { return !j.mine && j.state !== 'verified'; }); if (rest.length) h += '<h3>Other jobs</h3>' + rest.map(function (j) { return jobCard(j, d); }).join(''); }
      }
    }
    var keep = {}; ['njQ', 'njSteps', 'njConcernText'].forEach(function (id) { if ($(id) && pane.contains($(id))) keep[id] = $(id).value; });
    pane.innerHTML = h; Object.keys(keep).forEach(function (id) { if ($(id)) $(id).value = keep[id]; });
  }
  function load(force) { if (!session() || (!force && Date.now() - st.loaded < 20000)) return; st.loaded = Date.now();
    api({ action: 'nj_list' }).then(function (j) { if (!j.ok) { st.err = j.error || ''; st.data = { jobs: [] }; } else { st.data = j; st.err = ''; } draw(); }, function () { st.err = 'No connection.'; draw(); }); }
  function act(body, okMsg) { st.err = ''; st.msg = ''; return api(body).then(function (j) { if (!j.ok) st.err = j.error || 'Not saved.'; else if (okMsg) st.msg = okMsg; load(true); return j; }, function () { st.err = 'No connection. Not saved.'; draw(); }); }
  function v(id) { var e = $(id); return e ? (e.type === 'checkbox' ? e.checked : e.value) : ''; }

  pane.addEventListener('click', function (ev) {
    var b = ev.target.closest('[data-nj]'); if (!b) return; var a = b.dataset.nj, id = b.dataset.id;
    if (a === 'board') { st.view = 'board'; draw(); return; }
    if (a === 'sols') { st.view = 'sols'; draw(); return; }
    if (a === 'solsearch') { st.q = v('njQ'); return api({ action: 'nsol_search', q: st.q }).then(function (j) { st.sols = j.ok ? j.items : []; if (!j.ok) st.err = j.error; draw(); }, function () { st.err = 'No connection.'; draw(); }); }
    if (a === 'claim') { var sel = pane.querySelector('[data-assign="' + id + '"]'); return act({ action: 'nj_claim', job_id: id, assign_to: sel ? sel.value : '' }, 'Job claimed.'); }
    if (a === 'start' || a === 'finish') { b.disabled = true; return gps().then(function (g) { return act(Object.assign({ action: 'nj_' + a, job_id: id }, g), a === 'start' ? 'Started.' : 'Finished. Now fill out the disposition.'); }); }
    if (a === 'concern') { st.concern = st.concern === id ? null : id; draw(); return; }
    if (a === 'concernsend') { var txt = v('njConcernText'); st.concern = null; return gps().then(function (g) { return act(Object.assign({ action: 'nj_concern', job_id: id, text: txt }, g), 'Managers were notified.'); }); }
    if (a === 'dispopen') { st.disp = id; draw(); return; }
    if (a === 'dispcancel') { st.disp = null; draw(); return; }
    if (a === 'dispsave') return act({ action: 'nj_dispose', job_id: id, outcome: v('njOutcome'), done_task_type: v('njDoneType'), steps: v('njSteps'), hours: v('njHours'), miles: v('njMiles'),
      cost: v('njCost'), paid: v('njPaid'), follow_up: v('njFollow'), rating: v('njRating'), share_solution: v('njShare') }, 'Disposition saved.').then(function (j) { if (j && j.ok) { st.disp = null; if (j.solution_queued) st.msg = 'Disposition saved. Your solution went to a Manager for review.'; draw(); } });
  });

  // ---------- Manager: post/verify, tiers, alerts, solution review, impact ----------
  var ms = { list: null, alerts: [], queue: [], workers: [], impact: null, err: '', msg: '', loaded: 0 };
  function drawMgr() {
    var l = ms.list, h = '<summary><b>Watson Agency Neighbors · jobs</b>' + (ms.alerts.length ? ' <span class="njerr">(' + ms.alerts.length + ' alert' + (ms.alerts.length > 1 ? 's' : '') + ')</span>' : '') + '</summary>';
    if (ms.err) h += '<p class="njerr">' + esc(ms.err) + '</p>'; if (ms.msg) h += '<p class="njok">' + esc(ms.msg) + '</p>';
    if (ms.alerts.length) h += '<h3>Alerts</h3>' + ms.alerts.map(function (a) { return '<div class="njcard"><b>' + esc(a.kind) + '</b> ' + esc(a.text) + ' <span class="njtag">' + esc(a.from_name) + ' · ' + esc(a.created_local_ct) + '</span><br><button type="button" data-nm="ack" data-id="' + esc(a.alert_id) + '">Mark seen</button></div>'; }).join('');
    h += '<h3>Post a job</h3><div class="njcard"><label>Title<input id="nmTitle"></label><label>Task type<select id="nmType">' + ((l && l.task_types) || []).map(function (t) { return '<option>' + esc(t) + '</option>'; }).join('') + '</select></label>' +
      '<label>Details<textarea id="nmDetails" rows="2"></textarea></label><label>Town<input id="nmTown"></label>' +
      '<label>Required tier<select id="nmTier"><option value="errands">Errands</option>' + (ms.prof && ms.prof.in_home_on ? '<option value="in_home">In-home</option>' : '') + '</select></label>' +
      '<label>Expected minutes<input id="nmExp" type="number" value="60" min="5"></label><button type="button" data-nm="post">Post job</button></div>';
    var jobs = (l && l.jobs) || [];
    var posted = jobs.filter(function (j) { return j.state === 'posted'; });
    h += '<h3>Waiting for verification</h3>' + (posted.length ? posted.map(function (j) { return '<div class="njcard">' + esc(j.title) + ' <button type="button" data-nm="verify" data-id="' + esc(j.job_id) + '">Verify</button></div>'; }).join('') : '<p class="muted">None.</p>');
    h += '<h3>All jobs</h3>' + (jobs.length ? jobs.map(function (j) { return '<div class="njcard">' + esc(j.title) + ' <span class="njtag">' + esc(j.state.replace('_', ' ')) + (j.assigned_name ? ' · ' + esc(j.assigned_name) : '') +
      (j.overdue ? ' · <span class="njerr">overdue</span>' : '') + (j.rating ? ' · rating ' + esc(j.rating) : '') + '</span></div>'; }).join('') : '<p class="muted">No jobs.</p>');
    var inh = !!(ms.prof && ms.prof.in_home_on), profs = (ms.prof && ms.prof.profiles) || [];
    h += '<h3>Neighbor profiles (checklist)</h3><p class="njtag">Background checks are done by hand. Tick each item, then verify.</p>' + (profs.length ? profs.map(function (w) {
      var box = function (k, lab) { return '<label><input type="checkbox" style="width:auto" data-chk="' + k + '" data-email="' + esc(w.email) + '"' + (w[k] ? ' checked' : '') + '> ' + lab + '</label>'; };
      return '<div class="njcard"><b>' + esc(w.name) + '</b> ' + box('id_seen', 'ID seen') + box('references_checked', 'References checked') + box('background_done', 'Background check done') +
        '<label>Tier set <select data-tier="' + esc(w.email) + '" style="width:auto"><option value="">Not set</option><option value="errands"' + (w.tier === 'errands' ? ' selected' : '') + '>Errands</option>' +
        (inh || w.tier === 'in_home' ? '<option value="in_home"' + (w.tier === 'in_home' ? ' selected' : '') + '>In-home</option>' : '') + '</select></label>' +
        (w.verified ? '<p class="njok">' + esc(w.verified_label) + '</p><button type="button" data-nm="unverify" data-email="' + esc(w.email) + '">Remove verification</button>'
          : '<button type="button" data-nm="verifyprofile" data-email="' + esc(w.email) + '"' + (w.checklist_complete ? '' : ' disabled') + '>Mark verified</button>') + '</div>'; }).join('') : '<p class="muted">No Neighbors.</p>');
    if (!inh) h += '<p class="njtag">In-home visits are switched off for now.</p>';
    h += '<h3>Family text alerts</h3><p class="njtag">' + (ms.prof && ms.prof.family_sms_on ? 'On' : 'Built, switched off. Nothing is texted.') + '</p>' +
      ((ms.people || []).length ? (ms.people || []).map(function (pp) { return '<div class="njcard"><b>' + esc(pp.name) + '</b> ' + [1, 2].map(function (slot) {
        var c = (ms.fam || []).filter(function (x) { return x.person_id === pp.person_id && String(x.slot) === String(slot); })[0];
        return '<div class="njtag">Contact ' + slot + ': ' + (c ? esc(c.name) + ' · ' + esc(c.relationship || '') + ' · ' + esc(c.phone) + (c.opted_out ? ' · opted out' : c.eligible ? ' · opted in (confirmed)' : c.optin_method ? ' · opt-in recorded, waiting for YES' : ' · no opt-in') : 'none') + '</div>' +
          '<input data-fn="' + esc(pp.person_id) + '|' + slot + '" placeholder="Name" value="' + esc(c ? c.name : '') + '"><input data-fp="' + esc(pp.person_id) + '|' + slot + '" placeholder="Phone" type="tel" value="' + esc(c ? c.phone : '') + '"><input data-fr="' + esc(pp.person_id) + '|' + slot + '" placeholder="Relationship" value="' + esc(c ? c.relationship : '') + '">' +
          '<button type="button" data-nm="famsave" data-k="' + esc(pp.person_id) + '|' + slot + '">Save contact</button>' +
          (c ? '<select data-fm="' + esc(c.contact_id) + '" style="width:auto"><option value="verbal">Verbal</option><option value="written">Written</option><option value="text-reply-yes">Text reply YES</option></select><button type="button" data-nm="famoptin" data-id="' + esc(c.contact_id) + '">Record opt-in</button>' +
            (ms.prof && ms.prof.family_sms_on ? '<button type="button" data-nm="famconfirm" data-id="' + esc(c.contact_id) + '">Send YES confirmation</button>' : '') : ''); }).join('') + '</div>'; }).join('') : '<p class="muted">No people served yet.</p>');
    h += '<h3>Solutions to review</h3>' + (ms.queue.length ? ms.queue.map(function (s) { return '<div class="njcard"><label>Title<input data-st="' + esc(s.solution_id) + '" value="' + esc(s.title) + '"></label><label>Steps<textarea data-ss="' + esc(s.solution_id) + '" rows="3">' + esc(s.steps) + '</textarea></label>' +
      (s.scrub_flags ? '<div class="njtag">Auto-scrub flagged: ' + esc(s.scrub_flags) + '</div>' : '') + '<button type="button" data-nm="approve" data-id="' + esc(s.solution_id) + '">Approve &amp; publish</button><button type="button" data-nm="reject" data-id="' + esc(s.solution_id) + '">Reject</button></div>'; }).join('') : '<p class="muted">Nothing waiting.</p>');
    h += '<h3>Impact report</h3><div class="njcard"><label>From<input id="nmFrom" type="date"></label><label>To<input id="nmTo" type="date"></label><button type="button" data-nm="impact">Run report</button>';
    if (ms.impact) { var r = ms.impact; h += '<p>Jobs: <b>' + r.jobs + '</b> · Hours: <b>' + r.hours + '</b> · Miles: <b>' + r.miles + '</b> · Out-of-pocket: <b>$' + r.cost + '</b> · Unique people served: <b>' + r.unique_people_served + '</b></p><ul>' +
      r.by_task_type.map(function (x) { return '<li>' + esc(x.task_type) + ': ' + x.jobs + '</li>'; }).join('') + '</ul><button type="button" data-nm="csv">Download CSV</button>'; }
    h += '</div>';
    var keep = {}, from = $('nmFrom') ? $('nmFrom').value : '', to = $('nmTo') ? $('nmTo').value : '';
    ['nmTitle', 'nmDetails', 'nmTown'].forEach(function (id) { if ($(id)) keep[id] = $(id).value; });
    mgr.innerHTML = h; Object.keys(keep).forEach(function (id) { if ($(id)) $(id).value = keep[id]; });
    if (from && $('nmFrom')) $('nmFrom').value = from; if (to && $('nmTo')) $('nmTo').value = to;
  }
  function loadMgr(force) { if (!session() || (!force && Date.now() - ms.loaded < 20000)) return; ms.loaded = Date.now();
    Promise.all([api({ action: 'nj_list' }), api({ action: 'nj_alerts' }), api({ action: 'nsol_queue' }), api({ action: 'np_list' }), api({ action: 'neighbor_people' }), api({ action: 'nf_list' })]).then(function (r) {
      ms.list = r[0].ok ? r[0] : { jobs: [] }; ms.alerts = r[1].alerts || []; ms.queue = r[2].items || []; ms.prof = r[3].ok ? r[3] : null; ms.people = r[4].people || []; ms.fam = r[5].contacts || []; drawMgr(); }, function () { ms.err = 'No connection.'; drawMgr(); }); }
  mgr.addEventListener('click', function (ev) {
    var b = ev.target.closest('[data-nm]'); if (!b) return; var a = b.dataset.nm, id = b.dataset.id; ms.err = ''; ms.msg = '';
    var go = function (body, ok) { return api(body).then(function (j) { if (!j.ok) ms.err = j.error || 'Not saved.'; else ms.msg = ok; loadMgr(true); }, function () { ms.err = 'No connection.'; drawMgr(); }); };
    if (a === 'post') return go({ action: 'nj_post', title: v('nmTitle'), task_type: v('nmType'), details: v('nmDetails'), town: v('nmTown'), required_tier: v('nmTier'), expected_minutes: v('nmExp') }, 'Job posted. Verify it to show it to Neighbors.');
    if (a === 'verify') return go({ action: 'nj_verify', job_id: id }, 'Job verified.');
    if (a === 'verifyprofile' || a === 'unverify') return go({ action: 'np_verify', email: b.dataset.email, clear: a === 'unverify' }, a === 'unverify' ? 'Verification removed.' : 'Profile verified.');
    if (a === 'famsave') { var k = b.dataset.k.split('|'), q = function (p) { return mgr.querySelector('[data-' + p + '="' + b.dataset.k + '"]').value; };
      return go({ action: 'nf_save', person_id: k[0], slot: k[1], name: q('fn'), phone: q('fp'), relationship: q('fr') }, 'Contact saved.'); }
    if (a === 'famoptin') return go({ action: 'nf_optin', contact_id: id, method: mgr.querySelector('[data-fm="' + id + '"]').value }, 'Opt-in recorded.');
    if (a === 'famconfirm') return go({ action: 'nf_send_confirm', contact_id: id }, 'Confirmation text sent.');
    if (a === 'ack') return go({ action: 'nj_alert_ack', alert_id: id }, '');
    if (a === 'approve' || a === 'reject') return go({ action: 'nsol_review', solution_id: id, decision: a, title: mgr.querySelector('[data-st="' + id + '"]').value, steps: mgr.querySelector('[data-ss="' + id + '"]').value }, a === 'approve' ? 'Published.' : 'Rejected.');
    if (a === 'impact') return api({ action: 'nj_impact', from: v('nmFrom'), to: v('nmTo') }).then(function (j) { if (!j.ok) ms.err = j.error; else ms.impact = j; drawMgr(); });
    if (a === 'csv' && ms.impact) { var blob = new Blob([ms.impact.csv], { type: 'text/csv' }), u = URL.createObjectURL(blob), link = document.createElement('a');
      link.href = u; link.download = 'watson-agency-neighbors-impact-' + ms.impact.from + '-to-' + ms.impact.to + '.csv'; document.body.appendChild(link); link.click(); link.remove(); setTimeout(function () { URL.revokeObjectURL(u); }, 1000); }
  });
  mgr.addEventListener('change', function (ev) { var s = ev.target; if (s && s.dataset && s.dataset.chk) return api({ action: 'np_check_set', email: s.dataset.email, item: s.dataset.chk, value: s.checked }).then(function (j) { if (!j.ok) ms.err = j.error; loadMgr(true); }); if (s && s.dataset && s.dataset.tier) api({ action: 'nj_tier_set', email: s.dataset.tier, tier: s.value }).then(function (j) { if (!j.ok) ms.err = j.error; else ms.msg = 'Tier saved.'; loadMgr(true); }); });

  A.on('render', function (sc) {
    var app = $('app'), adm = $('admin'); if (!app) return;
    if (!pane.parentNode) app.appendChild(pane);
    var host = sc === 'admin' && adm ? adm : app;   // Manager mode lives on the admin screen
    if (mgr.parentNode !== host) host.appendChild(mgr);
    var e = raw() || {}, m = mode();
    var showN = sc === 'app' && m === 'neighbor', wasN = !pane.hidden; pane.hidden = !showN; if (showN) { if (!wasN) draw(); load(!wasN); }
    var showM = (sc === 'app' || sc === 'admin') && m === 'manager' && e.manager_mode === true, wasM = !mgr.hidden; mgr.hidden = !showM; if (showM) { if (!wasM) drawMgr(); loadMgr(!wasM); }
  });
})();
