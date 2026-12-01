/* Weave Time v21 — Agent mode "Members" tab: look up a person in the agency book of business.
   Shown only in Agent mode AND only when the server says 'member_lookup' (server v15 + book connected).
   The server decides what is shown: the agent of record sees everything we know; any other agent sees name,
   date of birth, the plan/agent history and the current agent of record. Results are never saved on the phone
   and are cleared from the screen after 10 minutes. Every lookup is logged on the server. */
(function () {
  var A = window.WTApp; if (!A) return;
  var REASONS = [['caller', 'They called me'], ['walk_in', 'Walk-in'], ['referral', 'Referral'], ['my_member', 'My member'], ['event', 'At an event'], ['other', 'Other']];
  var st = { on: false, reason: '', busy: false, res: null, err: '', timer: null }, sec, tab;
  function $(id) { return document.getElementById(id); }
  function esc(s) { return A.esc(s); }
  function F() { return window.WTFlow; }
  function can() { var f = F(); return A.currentScreen() === 'app' && A.mode && A.mode() === 'agent' && !!(f && f.has && f.has('member_lookup')); }
  function mount() {
    if (sec) return; var app = $('app'), nav = app && app.querySelector('nav'); if (!nav) return;
    tab = document.createElement('button'); tab.setAttribute('data-tab', 'members'); tab.id = 'membersTab'; tab.hidden = true; tab.textContent = 'Members'; nav.appendChild(tab);
    sec = document.createElement('section'); sec.className = 'card'; sec.id = 'agentMembers'; sec.hidden = true; app.appendChild(sec);
  }
  function clearSoon() { clearTimeout(st.timer); st.timer = setTimeout(function () { st.res = null; paint(); }, 10 * 60 * 1000); }
  function fmtDate(v) { var m = String(v || '').match(/^(\d{4})-(\d{2})-(\d{2})/); return m ? +m[2] + '/' + +m[3] + '/' + m[1] : (v || ''); }
  function span(h) {
    return '<li><b>' + esc(h.plan_name || h.product_line || 'Plan') + '</b> <span class="muted">' + esc(h.carrier || '') + '</span><br>' +
      esc(fmtDate(h.effective_date)) + ' – ' + (h.term_date ? esc(fmtDate(h.term_date)) : 'now') +
      (h.aor_name || h.writing_agent_name ? ' · Agent: ' + esc(h.aor_name || h.writing_agent_name) + (h.in_house === 'N' ? ' (outside agency)' : '') : '') +
      (h.term_reason ? ' · ' + esc(String(h.term_reason).replace(/_/g, ' ')) : '') + '</li>';
  }
  var LABELS = { phone: 'Phone', email: 'Email', street: 'Street', city: 'City', state: 'State', zip: 'ZIP', contact_as_of: 'Contact info as of', preferred_language: 'Language',
    current_effective: 'Effective', current_term: 'Ends', policy_ref: 'Policy ref', current_aor_writing_id: 'AOR writing ID', aor_as_of: 'AOR as of', last_source_report: 'Last report', last_source_date: 'Report date' };
  function match(x) {
    var m = x.member || {}, aor = x.access === 'aor', name = [m.first_name, m.middle_initial, m.last_name, m.suffix].filter(Boolean).join(' ');
    var who = m.current_aor_name ? (aor ? 'You are the agent of record.' : 'Agent of record: <b>' + esc(m.current_aor_name) + '</b>' + (m.aor_in_house === 'N' ? ' (outside agency)' : m.aor_in_house === 'Y' ? ' (one of ours: refer them back or check with that agent)' : '')) : 'Agent of record: not known';
    var h = '<div class="card" style="border:1px solid #e3dccd"><h2 style="margin-bottom:.2rem">' + esc(name) + '</h2><p class="muted" style="margin:0">Born ' + esc(fmtDate(m.dob)) +
      (m.current_status ? ' · ' + esc(m.current_status) : '') + (m.current_plan ? ' · ' + esc(m.current_plan) : '') + '</p><p>' + who + '</p>';
    if (aor) h += '<table style="width:100%;font-size:.9rem">' + Object.keys(LABELS).filter(function (k) { return m[k]; }).map(function (k) { return '<tr><td class="muted">' + LABELS[k] + '</td><td>' + esc(m[k]) + '</td></tr>'; }).join('') + '</table>';
    h += '<h2 style="font-size:.95rem;margin-top:.8rem">Plan and agent history</h2>' + (x.history && x.history.length ? '<ul class="pl">' + x.history.slice().reverse().map(span).join('') + '</ul>' : '<p class="muted">No history on file.</p>');
    return h + '</div>';
  }
  function paint() {
    if (!sec) return; var show = can() && st.on; sec.hidden = !show; if (!show) return;
    var r = st.res, h = '<h2>Look up a person</h2><p class="muted">Use this when someone asks you for help, to see if they are already ours and who their agent is. Every lookup is logged.</p>' +
      '<div class="row" style="gap:.5rem"><input id="mlFirst" autocomplete="off" placeholder="First name"><input id="mlLast" autocomplete="off" placeholder="Last name"></div>' +
      '<label for="mlDob">Date of birth</label><input id="mlDob" type="date">' +
      '<label>Why are you looking?</label><div class="row" style="flex-wrap:wrap;gap:.35rem">' + REASONS.map(function (x) { return '<button type="button" class="' + (st.reason === x[0] ? 'navy' : 'ghost') + ' sm" style="width:auto" data-ml-reason="' + x[0] + '">' + x[1] + '</button>'; }).join('') + '</div>' +
      '<button class="go" type="button" data-ml="go"' + (st.busy ? ' disabled' : '') + '>' + (st.busy ? 'Looking…' : 'Look up') + '</button>' + (st.err ? '<p class="err">' + esc(st.err) + '</p>' : '');
    if (r) h += r.found ? r.matches.map(match).join('') + (r.mapped === false ? '<p class="muted">Your writing ID is not linked yet, so you will not see full details for your own members. Ask Jeff to link it.</p>' : '') +
      '<button class="ghost sm" type="button" data-ml="clear" style="width:auto">Clear</button>' : '<p><b>' + esc(r.message || 'Not in our book.') + '</b></p>';
    var keep = sec.querySelector('#mlFirst') ? { f: $('mlFirst').value, l: $('mlLast').value, d: $('mlDob').value } : null;
    sec.innerHTML = h; if (keep) { $('mlFirst').value = keep.f; $('mlLast').value = keep.l; $('mlDob').value = keep.d; }
  }
  function go() {
    var f = $('mlFirst').value.trim(), l = $('mlLast').value.trim(), d = $('mlDob').value;
    st.err = !f || !l || !d ? 'Enter first name, last name and date of birth.' : !st.reason ? 'Tap why you are looking.' : '';
    if (st.err) return paint();
    st.busy = true; st.res = null; paint();
    var fl = F(); fl.call({ action: 'member_lookup', first_name: f, last_name: l, dob: d, reason: st.reason, client: 'weave-time-web' }).then(function (j) {
      st.busy = false; if (j && j.ok) { st.res = j; clearSoon(); } else st.err = (j && j.error) || 'Could not look that up.'; paint();
    }, function () { st.busy = false; st.err = 'Could not reach the server. Lookups need a connection.'; paint(); });
  }
  document.addEventListener('click', function (ev) {   // capture: before staff.js re-renders for the tab change
    var t = ev.target.closest('[data-tab]'); if (t && A.currentScreen() === 'app') st.on = t.dataset.tab === 'members';
  }, true);
  document.addEventListener('click', function (ev) {
    if (!sec || sec.hidden) return;
    var r = ev.target.closest('[data-ml-reason]'); if (r) { st.reason = r.dataset.mlReason; st.err = ''; return paint(); }
    var b = ev.target.closest('[data-ml]'); if (!b) return;
    if (b.dataset.ml === 'go') go(); if (b.dataset.ml === 'clear') { st.res = null; paint(); }
  });
  A.on('render', function (sc) {
    mount(); if (!tab) return;
    var ok = can(); tab.hidden = !ok;
    if (!ok) { var was = st.on; st.on = false; st.res = null; if (was && sc === 'app') { var c = document.querySelector('#app nav [data-tab="clock"]'); if (c) return c.click(); } }
    tab.className = st.on ? 'navy' : 'ghost'; paint();
  });
  window.WTAgentLookup = { state: function () { return st; } };
})();
