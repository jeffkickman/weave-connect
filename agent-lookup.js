/*! © 2026 Jeffery Watson / Watson Agency LLC. All rights reserved. Proprietary and confidential. */
/* weave-fp: build=v15.7-v34 owner=Jeffery Watson / Watson Agency LLC */
/* Weave Time v32 (staged) — Agent mode + member search. Hidden until the server answers 'member_search'.
   Agent mode shows only Members. No member data lives in this file or is saved on the phone. */
(function () {
  var A = window.WTApp; if (!A) return;
  var S = A.settings, esc = A.esc, sec, tab, adminOk = null, adminAsked = false;
  var INTEREST = [['', 'Interested in…'], ['medicare', 'Medicare'], ['aca', 'ACA / Marketplace'], ['life', 'Life'], ['dental_vision', 'Dental / vision'], ['other', 'Other']];
  var KIND = { viewed: 'looked them up', note: 'note', prospect_saved: 'saved them as a prospect', hs_added: 'added to HealthSherpa' };
  var landed = false, st = { on: false, q: '', busy: false, err: '', res: null, view: null, form: null, msg: '', note: '', timer: null };
  function $(id) { return document.getElementById(id); }
  function F() { return window.WTFlow; }
  function isAdmin() { return A.currentScreen() === 'admin'; }
  function can() { var f = F(); return A.currentScreen() === 'app' && A.mode && A.mode() === 'agent' && !!(f && f.has && f.has('member_search')); }
  function api(body) {
    var s = A.db().session || {}, b = { appKey: S.PUNCH_APP_KEY, sessionToken: s.token, client: 'weave-time-web' }, k;
    for (k in body) b[k] = body[k];
    return A.api(b).then(function (j) { if (j && !j.ok && j.authError) A.authLost(); return j || {}; });
  }
  function host() { return !isAdmin() ? sec : adminAgent() ? $('msAdminHost') : (window.WTAdmin && WTAdmin.st.tab === 'members' ? $('msAdminTab') : null); }
  function fmtDate(v) { var m = String(v || '').match(/^(\d{4})-(\d{2})-(\d{2})/); return m ? +m[2] + '/' + +m[3] + '/' + m[1] : (v || ''); }
  function yr(v) { var m = String(v || '').match(/^(\d{4})-(\d{2})/); return m ? +m[2] + '/' + m[1] : ''; }
  function when(iso) { var d = new Date(iso); if (isNaN(d)) return ''; return d.toLocaleString('en-US', { timeZone: 'America/Chicago', month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' }) + ' CT'; }
  function idle() { clearTimeout(st.timer); st.timer = setTimeout(function () { reset(); paint(); }, 10 * 60 * 1000); }
  function reset() { st.res = null; st.view = null; st.form = null; st.msg = ''; st.err = ''; st.note = ''; st.q = ''; }
  function nameOf(r) { return esc(r.name) + (r.preferred_name ? ' <span class="muted">“' + esc(r.preferred_name) + '”</span>' : ''); }
  function aorLine(a, kind, inHouse) {
    if (kind === 'none' || !a) return '<span class="muted">No AOR on file</span>';
    return 'AOR: <b>' + esc(a) + '</b>' + (inHouse === 'N' ? ' <span class="muted">(outside agency)</span>' : '');
  }
  function searchBox() {
    return '<h2>Find a person</h2><div class="row" style="gap:.4rem;align-items:stretch"><input id="msQ" autocomplete="off" enterkeyhint="search" placeholder="Name, phone, birthday or address" value="' + esc(st.q) + '">' +
      '<button class="go" type="button" data-ms="go" style="width:auto;margin:0;padding:.7rem 1rem"' + (st.busy ? ' disabled' : '') + '>' + (st.busy ? '…' : 'Search') + '</button></div>' +
      '<p class="muted" style="margin:.35rem 0 0">Type anything you have. Searches are logged.</p>' + (st.err ? '<p class="err">' + esc(st.err) + '</p>' : '') + (st.msg ? '<p class="banner" style="margin-top:.6rem">' + esc(st.msg) + '</p>' : '');
  }
  function results() {
    var r = st.res; if (!r) return '';
    if (!r.found) return '<p class="banner"><b>' + esc(r.message || 'No one in our book matches that.') + '</b></p><button class="navy" type="button" data-ms="newp">Save as new prospect</button>';
    var n = r.total || r.results.length, left = n - r.results.length;
    return (n > 8 ? '<p class="muted">' + n + ' people match. Add a first name, birthday, phone or city to narrow the list.</p>' : '') + '<ul class="pl">' + r.results.map(function (x) {
      return '<li><button type="button" class="ghost msr" data-ms-open="' + esc(x.key) + '">' +
        '<b>' + nameOf(x) + '</b>' + (x.kind === 'prospect' ? ' <span class="tag na">Prospect</span>' : x.current ? '' : ' <span class="tag na">Not current</span>') + '<br><span class="muted">' + esc(['Born ' + fmtDate(x.dob), x.street, x.city].filter(Boolean).join(' · ')) +
        (x.plan ? ' · ' + esc(x.plan) : '') + '</span><br>' + aorLine(x.aor, x.aor_kind, x.aor_in_house) + '</button></li>';
    }).join('') + '</ul>' + (r.next_offset ? '<button class="ghost" type="button" data-ms="more"' + (st.busy ? ' disabled' : '') + '>Show ' + Math.min(100, left) + ' more of ' + left + '</button>' : '') + (n <= 8 ? '<p class="muted">Not them? Add a birthday, phone or city.</p>' : '');
  }
  function row(label, val) { return val ? '<tr><td class="muted" style="padding:.2rem .6rem .2rem 0;vertical-align:top">' + label + '</td><td>' + val + '</td></tr>' : ''; }
  function chain(v) {
    var c = v.aor_chain || []; if (!c.length) return '';
    var ok = v.agency && v.agency.current;
    return '<h2 style="font-size:.95rem;margin-top:.9rem">Agent of record</h2><ul class="pl">' + c.map(function (e) {
      var d = e.from ? yr(e.from) + ' – ' + (e.to ? yr(e.to) : 'now') : (e.as_of ? 'as of ' + fmtDate(e.as_of) : '');
      return '<li><b>' + esc(e.aor) + '</b> ' + (e.current ? '<span class="tag on">' + (ok ? 'Current' : 'Last on file') + '</span>' : '') + (e.in_house === 'N' ? ' <span class="muted">(outside agency)</span>' : '') +
        '<br><span class="muted">' + esc([(e.lines || []).join(', '), d].filter(Boolean).join(' · ')) + (v.full && e.writing_id ? ' · #' + esc(e.writing_id) : '') + '</span></li>';
    }).join('') + '</ul>';
  }
  function alertBox(v) {
    var g = v.agency; if (!g || g.current && !g.alert) return '';
    return '<p class="banner" style="margin:.5rem 0"><b>' + esc(g.alert) + '</b>' + (g.suggest ? '<br><span style="font-weight:400">' + esc(g.suggest.action) + '</span><br><span class="muted" style="font-weight:400">' + esc(g.suggest.basis) + '</span>' : '') + '</p>';
  }
  function detail() {
    var v = st.view, m = v.member || {}, addr = [m.street, [m.city, [m.state, m.zip].filter(Boolean).join(' ')].filter(Boolean).join(', ')].filter(Boolean).join(', ');
    var tel = String(m.phone || '').replace(/\D/g, '');
    var h = '<button class="ghost sm" type="button" data-ms="back" style="width:auto;margin:0 0 .6rem">‹ Back</button>' +
      '<h2 style="margin-bottom:.15rem">' + nameOf({ name: v.name, preferred_name: m.preferred_name }) + (v.mine ? ' <span class="tag on">Your member</span>' : '') + '</h2>' +
      (v.kind === 'prospect' ? '<p><span class="tag na">Prospect</span> <span class="muted">saved by ' + esc(v.saved_by) + ' ' + esc(when(v.saved_at)) + (v.hs_status ? ' · HealthSherpa: ' + esc(v.hs_status === 'done' ? 'added' : 'waiting') : '') + '</span></p>' : '') +
      alertBox(v) + '<table style="font-size:.95rem">' + row('Born', esc(fmtDate(m.dob))) + row('Phone', tel ? '<a href="tel:' + esc(tel) + '">' + esc(m.phone) + '</a>' : '') + row('Address', esc(addr)) +
      row('Spouse', esc(m.spouse_name || '')) + row('Email', esc(m.email || '')) + row('Status', esc(m.current_status || '')) + '</table>' + chain(v);
    if (v.full && v.lines && v.lines.length) h += '<details style="margin-top:.6rem"><summary class="muted">Plan history</summary>' + v.lines.map(function (l) {
      return '<p style="margin:.5rem 0 0;font-weight:700">' + esc(l.product_line) + '</p><ul class="pl">' + l.spans.map(function (s) {
        return '<li>' + esc(s.plan_name || s.carrier || 'Plan') + (s.plan_name && s.carrier ? ' <span class="muted">' + esc(s.carrier) + '</span>' : '') + '<br><span class="muted">' + esc(yr(s.effective_date)) + ' – ' +
          (s.term_date ? esc(yr(s.term_date)) : 'now') + (s.term_reason ? ' · ' + esc(String(s.term_reason).replace(/_/g, ' ')) : '') + '</span><br>' + aorLine(s.aor, s.aor_kind, s.in_house)  + '</li>';
      }).join('') + '</ul>';
    }).join('') + '</details>';
    if (v.full && v.kind === 'member') h += '<details style="margin-top:.6rem"><summary class="muted">More details</summary><table style="font-size:.85rem">' +
      ['current_aor_writing_id', 'policy_ref', 'preferred_language', 'aor_source', 'last_source_report', 'last_source_date'].map(function (k) { return row(k.replace(/_/g, ' '), esc(m[k] || '')); }).join('') + '</table></details>';
    var seeWho = v.see_lookup_history === true;   // Jeff, Dec 11, 2026: who looked a member up shows only for Jeff, Beverly and Marcia (server decides and strips the names too)
    var acts = (v.interactions || []).filter(function (i) { return seeWho || i.kind !== 'viewed'; });   // other agents: no "looked them up" lines at all
    h += '<h2 style="font-size:.95rem;margin-top:.9rem">Activity</h2><ul class="pl">' + (acts.map(function (i) {
      return '<li><b>' + esc(i.kind === 'viewed' && !seeWho ? 'Someone' : (i.agent_name || 'Someone')) + '</b> ' + esc(KIND[i.kind] || i.kind) + (i.note && i.kind !== 'prospect_saved' && i.kind !== 'hs_added' ? ': ' + esc(i.note) : '') + '<br><span class="muted">' + esc(when(i.at_utc)) + '</span></li>';
    }).join('') || '<li class="muted">' + (seeWho || !(v.interactions || []).length ? 'Nothing yet.' : 'No notes yet.') + '</li>') + '</ul>' +
      '<div class="row" style="gap:.4rem;margin-top:.5rem"><input id="msNote" maxlength="500" placeholder="Add a note (no SSN or Medicare number)" value="' + esc(st.note) + '"><button class="navy" type="button" data-ms="note" style="width:auto;margin:0;padding:.7rem .9rem"' + (st.busy ? ' disabled' : '') + '>Save</button></div>';
    return h;
  }
  var FF = [['first_name', 'First name'], ['last_name', 'Last name'], ['dob', 'Birthday', 'date'], ['phone', 'Phone', 'tel'], ['email', 'Email', 'email'], ['street', 'Street'], ['city', 'City'], ['state', 'State'], ['zip', 'ZIP']];
  function form() {
    var f = st.form;
    return '<h2>Save as new prospect</h2><p class="muted">Save what you have; it is queued for HealthSherpa notes. No SSN or Medicare number.</p>' +
      FF.map(function (x) { return '<label for="msf_' + x[0] + '">' + x[1] + '</label><input id="msf_' + x[0] + '" data-msf="' + x[0] + '" type="' + (x[2] || 'text') + '" autocomplete="off" value="' + esc(f[x[0]] || '') + '">'; }).join('') +
      '<label for="msf_interest">Interested in</label><select id="msf_interest" data-msf="interest">' + INTEREST.map(function (o) { return '<option value="' + o[0] + '"' + (f.interest === o[0] ? ' selected' : '') + '>' + o[1] + '</option>'; }).join('') + '</select>' +
      '<label for="msf_note">Note</label><textarea id="msf_note" data-msf="note" rows="2" maxlength="500">' + esc(f.note || '') + '</textarea>' +
      (st.err ? '<p class="err">' + esc(st.err) + '</p>' : '') +
      '<div class="row"><button class="ghost" type="button" data-ms="cancel">Cancel</button><button class="go" type="button" data-ms="savep"' + (st.busy ? ' disabled' : '') + '>' + (st.busy ? 'Saving…' : 'Save prospect') + '</button></div>';
  }
  function paint() {
    var ah = $('msAdminHost'); if (ah) ah.hidden = !adminAgent();
    var el = host(); if (!el) return;
    if (isAdmin()) { if (adminOk !== true) { el.innerHTML = '<p class="muted">' + (adminOk === false ? 'Member search is not available yet.' : 'Checking…') + '</p>'; return; } }
    else { var show = can() && st.on; sec.hidden = !show; if (!show) return; }
    var focus = document.activeElement && document.activeElement.id;
    el.innerHTML = st.form ? form() : st.view ? detail() : searchBox() + results();
    if (focus && $(focus) && $(focus).focus) { $(focus).focus(); }
  }
  function go() {
    st.q = ($('msQ') && $('msQ').value || '').trim(); st.err = ''; st.msg = '';
    if (!st.q) { st.err = 'Type a name, phone, birthday or address.'; return paint(); }
    st.busy = true; st.res = null; paint(); idle();
    api({ action: 'member_search', q: st.q }).then(function (j) {
      st.busy = false; if (j.ok) { st.res = j; j.q = st.q; if (j.found && j.total === 1) return open(j.results[0].key); } else st.err = j.error || 'Could not search.'; paint();
    }, function () { st.busy = false; st.err = 'Could not reach the server.'; paint(); });
  }
  function more() {
    var r = st.res; if (!r || !r.next_offset) return; st.busy = true; paint(); idle();
    api({ action: 'member_search', q: r.q, offset: r.next_offset }).then(function (j) { st.busy = false; if (j.ok) { r.results = r.results.concat(j.results); r.next_offset = j.next_offset; } else st.err = j.error || 'Could not load more.'; paint(); },
      function () { st.busy = false; st.err = 'Could not reach the server.'; paint(); });
  }
  function open(key) {
    st.busy = true; st.err = ''; paint(); idle();
    api({ action: 'member_view', key: key }).then(function (j) { st.busy = false; if (j.ok) { st.view = j; st.note = ''; } else st.err = j.error || 'Could not open that.'; paint(); window.scrollTo(0, 0); },
      function () { st.busy = false; st.err = 'Could not reach the server.'; paint(); });
  }
  function saveNote() {
    var n = ($('msNote') && $('msNote').value || '').trim(); if (!n) return;
    st.busy = true; paint();
    api({ action: 'member_note', key: st.view.key, note: n }).then(function (j) { st.busy = false; if (j.ok) { st.view.interactions = j.interactions; st.note = ''; } else { st.note = n; A.flash(j.error || 'Could not save the note.', true); } paint(); },
      function () { st.busy = false; st.note = n; A.flash('Could not reach the server.', true); paint(); });
  }
  function readForm() { document.querySelectorAll('[data-msf]').forEach(function (i) { st.form[i.dataset.msf] = i.value; }); }
  function saveProspect() {
    readForm(); st.busy = true; st.err = ''; paint(); idle();
    var b = { action: 'prospect_save' }, k; for (k in st.form) b[k] = st.form[k];
    api(b).then(function (j) {
      st.busy = false; if (!j.ok) { st.err = j.error || 'Could not save.'; return paint(); }
      var q = [st.form.first_name, st.form.last_name].join(' ').trim(); st.form = null; st.res = null; st.q = q;
      st.msg = j.duplicate ? 'Already saved today.' : 'Saved as a new prospect. It is queued for HealthSherpa notes.'; paint();
    }, function () { st.busy = false; st.err = 'Could not reach the server; nothing saved.'; paint(); });
  }
  document.addEventListener('click', function (ev) {
    var t = ev.target.closest('[data-tab]'); if (t && A.currentScreen() === 'app') st.on = t.dataset.tab === 'members';
  }, true);
  document.addEventListener('click', function (ev) {
    var el = host(); if (!el || !el.contains(ev.target)) return;
    var o = ev.target.closest('[data-ms-open]'); if (o) return open(o.dataset.msOpen);
    var b = ev.target.closest('[data-ms]'); if (!b) return; var a = b.dataset.ms;
    if (a === 'go') go(); else if (a === 'more') more(); else if (a === 'back') { st.view = null; paint(); } else if (a === 'note') saveNote(); else if (a === 'savep') saveProspect();
    else if (a === 'cancel') { st.form = null; st.err = ''; paint(); }
    else if (a === 'newp') { var p = (st.res && st.res.parsed) || {}; st.form = { first_name: p.first_name || '', last_name: p.last_name || '', dob: p.dob || '', phone: p.phone || '', state: 'AL', interest: '' }; st.err = ''; paint(); }
  });
  document.addEventListener('keydown', function (ev) { if (ev.key === 'Enter' && ev.target && ev.target.id === 'msQ') { ev.preventDefault(); go(); } if (ev.key === 'Enter' && ev.target && ev.target.id === 'msNote') { ev.preventDefault(); saveNote(); } });
  document.addEventListener('input', function (ev) { if (ev.target && ev.target.id === 'msNote') st.note = ev.target.value; if (ev.target && ev.target.id === 'msQ') st.q = ev.target.value; });
  var css = document.createElement('style');
  css.textContent = '.msr{text-align:left;margin:0;font-weight:400;font-size:.95rem;padding:.6rem .7rem}body.wt-agent-tools #app nav [data-tab]:not(#membersTab),body.wt-agent-tools #clock,body.wt-agent-tools #week,body.wt-agent-tools #history,body.wt-agent-tools #team,body.wt-agent-tools #teamMap,body.wt-agent-tools #approvals,body.wt-agent-tools #payroll,body.wt-agent-tools [data-card="open"]{display:none!important}';
  document.head.appendChild(css);
  function mount() {
    if (sec) return; var app = $('app'), nav = app && app.querySelector('nav'); if (!nav) return;
    tab = document.createElement('button'); tab.setAttribute('data-tab', 'members'); tab.id = 'membersTab'; tab.hidden = true; tab.textContent = 'Members'; nav.appendChild(tab);
    sec = document.createElement('section'); sec.className = 'card'; sec.id = 'agentMembers'; sec.hidden = true; app.appendChild(sec);
  }
  function mountAdmin() {
    var ad = $('admin'); if (!ad || $('msAdminHost')) return;
    var h = document.createElement('section'); h.className = 'card'; h.id = 'msAdminHost'; h.hidden = true; ad.appendChild(h);
  }
  function adminAgent() { return A.currentScreen() === 'admin' && A.mode && A.mode() === 'agent'; }
  function adminTab() {
    var W = window.WTAdmin; if (!W || !W.tabs || adminAsked) return; adminAsked = true;
    api({ action: 'member_search_status' }).then(function (j) {
      adminOk = !!(j.ok && j.ready);
      if (j.ok && j.ready && j.owner && !W.tabs.some(function (x) { return x[0] === 'members'; })) { W.tabs.push(['members', 'Members']); W.views.members = function () { return '<div class="ad-card" id="msAdminTab"></div>'; }; W.views.membersAfter = paint; W.draw(); }
      paint();
    }, function () { adminAsked = false; adminOk = false; paint(); });
  }
  A.on('render', function (sc) {
    if (sc === 'login') { reset(); adminOk = null; adminAsked = false; }
    if (sc === 'admin') { mountAdmin(); adminTab(); return paint(); }
    mount(); if (!tab) return;
    var ok = can(); tab.hidden = !ok; document.body.classList.toggle('wt-agent-tools', ok); if (!ok) landed = false; else if (!landed) { landed = true; if (!st.on) return tab.click(); }
    if (ok && !st.on) st.on = true;
    if (!ok) { var was = st.on; st.on = false; reset(); if (was && sc === 'app') { var c = document.querySelector('#app nav [data-tab="clock"]'); if (c) return c.click(); } }
    tab.className = st.on ? 'navy' : 'ghost'; paint();
  });
  window.WTAgentLookup = { state: function () { return st; } };
})();
