/* Weave Time v31 — Member search (Agent mode "Members" tab; Jeff also gets a "Members" tab in his admin console).
   Hidden until the server answers 'member_search' (server 15.4 + book loaded); on older servers nothing shows and nothing is called.
   One search box: name, part of a name, phone, birthday or address. Tap a person to see their phone, address, birthday,
   plans by type and the agent of record (AOR) for each. No match: save what you have as a new prospect (queued on the server
   for HealthSherpa notes). Every search, view and note is logged on the server and shown on the person ("Agent X looked them up").
   Member data is never saved on the phone; the screen clears after 10 minutes. No member data lives in this file. */
(function () {
  var A = window.WTApp; if (!A) return;
  var S = A.settings, esc = A.esc, sec, tab, adminOk = null, adminAsked = false;
  var INTEREST = [['', 'Interested in…'], ['medicare', 'Medicare'], ['aca', 'ACA / Marketplace'], ['life', 'Life'], ['dental_vision', 'Dental / vision'], ['other', 'Other']];
  var KIND = { viewed: 'looked them up', note: 'note', prospect_saved: 'saved them as a new prospect', hs_added: 'added to HealthSherpa notes' };
  var st = { on: false, q: '', busy: false, err: '', res: null, view: null, form: null, msg: '', note: '', timer: null };
  function $(id) { return document.getElementById(id); }
  function F() { return window.WTFlow; }
  function isAdmin() { return A.currentScreen() === 'admin'; }
  function can() { var f = F(); return A.currentScreen() === 'app' && A.mode && A.mode() === 'agent' && !!(f && f.has && f.has('member_search')); }
  function api(body) {
    var s = A.db().session || {}, b = { appKey: S.PUNCH_APP_KEY, sessionToken: s.token, client: 'weave-time-web' }, k;
    for (k in body) b[k] = body[k];
    return A.api(b).then(function (j) { if (j && !j.ok && j.authError) A.authLost(); return j || {}; });
  }
  function host() { return isAdmin() ? $('msAdminHost') : sec; }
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
      '<p class="muted" style="margin:.35rem 0 0">Type anything you have. Every search is logged.</p>' + (st.err ? '<p class="err">' + esc(st.err) + '</p>' : '') + (st.msg ? '<p class="banner" style="margin-top:.6rem">' + esc(st.msg) + '</p>' : '');
  }
  function results() {
    var r = st.res; if (!r) return '';
    if (r.too_many) return '<p><b>' + esc(r.message) + '</b></p>';
    if (!r.found) return '<p><b>No one in our book matches that.</b></p><button class="navy" type="button" data-ms="newp">Save as new prospect</button>';
    return '<ul class="pl">' + r.results.map(function (x) {
      return '<li><button type="button" class="ghost" data-ms-open="' + esc(x.key) + '" style="text-align:left;margin:0;font-weight:400;font-size:.95rem;padding:.6rem .7rem">' +
        '<b>' + nameOf(x) + '</b>' + (x.kind === 'prospect' ? ' <span class="tag na">Prospect</span>' : '') + '<br><span class="muted">' + esc(['Born ' + fmtDate(x.dob), x.city].filter(Boolean).join(' · ')) +
        (x.plan ? ' · ' + esc(x.plan) : '') + '</span><br>' + aorLine(x.aor, x.aor_kind, x.aor_in_house) + '</button></li>';
    }).join('') + '</ul><p class="muted">Not the right person? Add a birthday, phone or city.</p>';
  }
  function row(label, val) { return val ? '<tr><td class="muted" style="padding:.2rem .6rem .2rem 0;vertical-align:top">' + label + '</td><td>' + val + '</td></tr>' : ''; }
  function detail() {
    var v = st.view, m = v.member || {}, addr = [m.street, [m.city, [m.state, m.zip].filter(Boolean).join(' ')].filter(Boolean).join(', ')].filter(Boolean).join(', ');
    var tel = String(m.phone || '').replace(/\D/g, '');
    var h = '<button class="ghost sm" type="button" data-ms="back" style="width:auto;margin:0 0 .6rem">‹ Back</button>' +
      '<h2 style="margin-bottom:.15rem">' + nameOf({ name: v.name, preferred_name: m.preferred_name }) + '</h2>' +
      (v.kind === 'prospect' ? '<p><span class="tag na">Prospect</span> <span class="muted">saved by ' + esc(v.saved_by) + ' ' + esc(when(v.saved_at)) + ' · HealthSherpa: ' + esc(v.hs_status === 'done' ? 'added' : 'waiting') + '</span></p>' : '') +
      '<p style="font-size:1.05rem;margin:.4rem 0">' + aorLine(v.aor, v.aor_kind, v.aor_in_house) + (v.mine ? ' <span class="tag on">Your member</span>' : '') + '</p>' +
      '<table style="font-size:.95rem">' + row('Born', esc(fmtDate(m.dob))) + row('Phone', tel ? '<a href="tel:' + esc(tel) + '">' + esc(m.phone) + '</a>' : '') + row('Address', esc(addr)) +
      row('Spouse', esc(m.spouse_name || '')) + row('Email', v.owner || v.kind === 'prospect' ? esc(m.email || '') : '') + row('Status', esc(m.current_status || '')) + '</table>';
    if (v.lines && v.lines.length) h += '<h2 style="font-size:.95rem;margin-top:.9rem">Plans and agents by type</h2>' + v.lines.map(function (l) {
      return '<p style="margin:.5rem 0 0;font-weight:700">' + esc(l.product_line) + '</p><ul class="pl">' + l.spans.map(function (s) {
        return '<li>' + esc(s.plan_name || s.carrier || 'Plan') + (s.plan_name && s.carrier ? ' <span class="muted">' + esc(s.carrier) + '</span>' : '') + '<br><span class="muted">' + esc(yr(s.effective_date)) + ' – ' +
          (s.term_date ? esc(yr(s.term_date)) : 'now') + (s.term_reason ? ' · ' + esc(String(s.term_reason).replace(/_/g, ' ')) : '') + '</span><br>' + aorLine(s.aor, s.aor_kind, s.in_house) +
          (v.owner && (s.writing_agent_id || s.source_report) ? '<br><span class="muted">' + esc([s.writing_agent_name, s.writing_agent_id, s.source_report, s.source_date].filter(Boolean).join(' · ')) + '</span>' : '') + '</li>';
      }).join('') + '</ul>';
    }).join(''); else if (v.kind === 'member') h += '<p class="muted">No plan history on file.</p>';
    if (v.owner && v.kind === 'member') h += '<details style="margin-top:.6rem"><summary class="muted">More (Jeff only)</summary><table style="font-size:.85rem">' +
      ['current_aor_name', 'current_aor_writing_id', 'policy_ref', 'contact_as_of', 'preferred_language', 'aor_source', 'last_source_report', 'last_source_date', 'household_id'].map(function (k) { return row(k.replace(/_/g, ' '), esc(m[k] || '')); }).join('') + '</table></details>';
    h += '<h2 style="font-size:.95rem;margin-top:.9rem">Activity</h2><ul class="pl">' + ((v.interactions || []).map(function (i) {
      return '<li><b>' + esc(i.agent_name || 'Someone') + '</b> ' + esc(KIND[i.kind] || i.kind) + (i.note && i.kind !== 'prospect_saved' && i.kind !== 'hs_added' ? ': ' + esc(i.note) : '') + '<br><span class="muted">' + esc(when(i.at_utc)) + '</span></li>';
    }).join('') || '<li class="muted">Nothing yet.</li>') + '</ul>' +
      '<div class="row" style="gap:.4rem;margin-top:.5rem"><input id="msNote" maxlength="500" placeholder="Add a note (no SSN or Medicare number)" value="' + esc(st.note) + '"><button class="navy" type="button" data-ms="note" style="width:auto;margin:0;padding:.7rem .9rem"' + (st.busy ? ' disabled' : '') + '>Save</button></div>';
    return h;
  }
  var FF = [['first_name', 'First name'], ['last_name', 'Last name'], ['dob', 'Birthday', 'date'], ['phone', 'Phone', 'tel'], ['email', 'Email', 'email'], ['street', 'Street'], ['city', 'City'], ['state', 'State'], ['zip', 'ZIP']];
  function form() {
    var f = st.form;
    return '<h2>Save as new prospect</h2><p class="muted">Save what you have. It is queued for HealthSherpa notes. Do not type an SSN or Medicare number.</p>' +
      FF.map(function (x) { return '<label for="msf_' + x[0] + '">' + x[1] + '</label><input id="msf_' + x[0] + '" data-msf="' + x[0] + '" type="' + (x[2] || 'text') + '" autocomplete="off" value="' + esc(f[x[0]] || '') + '">'; }).join('') +
      '<label for="msf_interest">Interested in</label><select id="msf_interest" data-msf="interest">' + INTEREST.map(function (o) { return '<option value="' + o[0] + '"' + (f.interest === o[0] ? ' selected' : '') + '>' + o[1] + '</option>'; }).join('') + '</select>' +
      '<label for="msf_note">Note</label><textarea id="msf_note" data-msf="note" rows="2" maxlength="500">' + esc(f.note || '') + '</textarea>' +
      (st.err ? '<p class="err">' + esc(st.err) + '</p>' : '') +
      '<div class="row"><button class="ghost" type="button" data-ms="cancel">Cancel</button><button class="go" type="button" data-ms="savep"' + (st.busy ? ' disabled' : '') + '>' + (st.busy ? 'Saving…' : 'Save prospect') + '</button></div>';
  }
  function paint() {
    var el = host(); if (!el) return;
    if (!isAdmin()) { var show = can() && st.on; sec.hidden = !show; if (!show) return; }
    var focus = document.activeElement && document.activeElement.id;
    el.innerHTML = st.form ? form() : st.view ? detail() : searchBox() + results();
    if (focus && $(focus) && $(focus).focus) { $(focus).focus(); }
  }
  function go() {
    st.q = ($('msQ') && $('msQ').value || '').trim(); st.err = ''; st.msg = '';
    if (!st.q) { st.err = 'Type a name, phone, birthday or address.'; return paint(); }
    st.busy = true; st.res = null; paint(); idle();
    api({ action: 'member_search', q: st.q }).then(function (j) {
      st.busy = false; if (j.ok) { st.res = j; if (j.found && j.results.length === 1) return open(j.results[0].key); } else st.err = j.error || 'Could not search.'; paint();
    }, function () { st.busy = false; st.err = 'Could not reach the server. Search needs a connection.'; paint(); });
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
    }, function () { st.busy = false; st.err = 'Could not reach the server. Nothing was saved.'; paint(); });
  }
  document.addEventListener('click', function (ev) {   // capture: before staff.js re-renders for the tab change
    var t = ev.target.closest('[data-tab]'); if (t && A.currentScreen() === 'app') st.on = t.dataset.tab === 'members';
  }, true);
  document.addEventListener('click', function (ev) {
    var el = host(); if (!el || !el.contains(ev.target)) return;
    var o = ev.target.closest('[data-ms-open]'); if (o) return open(o.dataset.msOpen);
    var b = ev.target.closest('[data-ms]'); if (!b) return; var a = b.dataset.ms;
    if (a === 'go') go(); else if (a === 'back') { st.view = null; paint(); } else if (a === 'note') saveNote(); else if (a === 'savep') saveProspect();
    else if (a === 'cancel') { st.form = null; st.err = ''; paint(); }
    else if (a === 'newp') { var p = (st.res && st.res.parsed) || {}; st.form = { first_name: p.first_name || '', last_name: p.last_name || '', dob: p.dob || '', phone: p.phone || '', state: 'AL', interest: '' }; st.err = ''; paint(); }
  });
  document.addEventListener('keydown', function (ev) { if (ev.key === 'Enter' && ev.target && ev.target.id === 'msQ') { ev.preventDefault(); go(); } if (ev.key === 'Enter' && ev.target && ev.target.id === 'msNote') { ev.preventDefault(); saveNote(); } });
  document.addEventListener('input', function (ev) { if (ev.target && ev.target.id === 'msNote') st.note = ev.target.value; if (ev.target && ev.target.id === 'msQ') st.q = ev.target.value; });
  function mount() {
    if (sec) return; var app = $('app'), nav = app && app.querySelector('nav'); if (!nav) return;
    tab = document.createElement('button'); tab.setAttribute('data-tab', 'members'); tab.id = 'membersTab'; tab.hidden = true; tab.textContent = 'Members'; nav.appendChild(tab);
    sec = document.createElement('section'); sec.className = 'card'; sec.id = 'agentMembers'; sec.hidden = true; app.appendChild(sec);
  }
  function adminTab() {   // Jeff (owner) only: the server says owner:true; anyone else gets no tab
    var W = window.WTAdmin; if (!W || !W.tabs || adminOk === false) return;
    if (adminOk === true) { if (!W.tabs.some(function (x) { return x[0] === 'members'; })) { W.tabs.push(['members', 'Members']); W.views.members = function () { return '<div class="ad-card" id="msAdminHost"></div>'; }; W.views.membersAfter = paint; W.draw(); } return; }
    if (adminAsked) return; adminAsked = true;
    api({ action: 'member_search_status' }).then(function (j) { adminOk = !!(j.ok && j.ready && j.owner); if (adminOk) adminTab(); }, function () { adminAsked = false; });
  }
  A.on('render', function (sc) {
    if (sc === 'login') { reset(); adminOk = null; adminAsked = false; }
    if (sc === 'admin') return adminTab();
    mount(); if (!tab) return;
    var ok = can(); tab.hidden = !ok;
    if (!ok) { var was = st.on; st.on = false; reset(); if (was && sc === 'app') { var c = document.querySelector('#app nav [data-tab="clock"]'); if (c) return c.click(); } }
    tab.className = st.on ? 'navy' : 'ghost'; paint();
  });
  window.WTAgentLookup = { state: function () { return st; } };
})();
