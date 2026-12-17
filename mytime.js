/*! © 2026 Jeffery Watson / Watson Agency LLC. All rights reserved. Proprietary and confidential. */
/* weave-fp: build=v15.7-v34 owner=Jeffery Watson / Watson Agency LLC */
/* My Time: slim clock bar pinned under the header. Reuses the existing clock buttons, so the punch path is unchanged. */
(function () {
  'use strict';
  var A = window.WTApp; if (!A) return;
  var bar = document.createElement('div'); bar.id = 'myTimeBar'; bar.hidden = true;
  var hdr = document.querySelector('header'); if (hdr) hdr.insertAdjacentElement('afterend', bar);
  var WATCH = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="13" r="7.5" fill="none" stroke="currentColor" stroke-width="2"/><path d="M12 9v4l2.5 2M10 3h4M12 3v2.5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>';
  var css = document.createElement('style');
  css.textContent = '#myTimeBar{position:sticky;top:0;z-index:25;display:flex;align-items:center;gap:.5rem;padding:.4rem .8rem;background:#fff;border-bottom:1px solid #e3dccf;font-size:.88rem;color:#0B1F3A}' +
    '#myTimeBar[hidden]{display:none}#myTimeBar svg{width:22px;height:22px;flex:none;color:#0B1F3A}#myTimeBar .mt-txt{flex:1;font-weight:700;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}' +
    '#myTimeBar button{width:auto;margin:0;padding:.35rem .7rem;font-size:.85rem}' +
    '#switchWork{position:fixed;inset:0;background:rgba(11,31,58,.45);z-index:90;display:flex;align-items:center;justify-content:center;padding:1rem}#switchWork[hidden]{display:none}#switchWork .sw{background:#fff;border-radius:14px;padding:1rem 1.1rem;max-width:22rem;width:100%}#switchWork button{margin:.3rem .3rem 0 0}' +
    '#paySetupBox{margin:.6rem 0}#paySetupBox .ps-row{display:flex;flex-wrap:wrap;gap:.4rem;align-items:center;margin:.3rem 0}#paySetupBox select,#paySetupBox input{width:auto;margin:0}' +
    'body.wt-no-clock #myTimeBar{display:none!important}#wtWorkTypeBox{display:none!important}';
  document.head.appendChild(css);
  var ask = document.createElement('div'); ask.id = 'switchWork'; ask.hidden = true; ask.setAttribute('role', 'dialog'); document.body.appendChild(ask);

  var st = { loaded: false, must: null, email: '' };
  function me() { return A.rawMe ? A.rawMe() : null; }
  function api(b) { var d = A.db(), s = d && d.session; if (!s) return Promise.reject(new Error('offline')); b = Object.assign({ appKey: A.settings && A.settings.PUNCH_APP_KEY, sessionToken: s.token }, b); return A.api(b); }
  function clockState() {
    try { var e = A.me(); var ps = window.WT && WT.forOwner ? WT.forOwner(A.db().punches, e.email) : []; var mode = WT.modePunches ? WT.modePunches(ps, A.inTestMode && A.inTestMode()) : ps; return WT.stateOf(mode); } catch (x) { return 'off'; }
  }
  function sinceMs() {
    try { var e = A.me(); var ps = WT.forOwner(A.db().punches, e.email); var last = ps.filter(function (p) { return p.type === 'clock_in'; }).pop(); return last ? Date.parse(last.ts) : 0; } catch (x) { return 0; }
  }
  function hm(ms) { var m = Math.max(0, Math.floor(ms / 60000)); return Math.floor(m / 60) + 'h ' + ('0' + (m % 60)).slice(-2) + 'm'; }
  function draw() {
    var e = me(); if (!e || st.must !== true) { bar.hidden = true; return; }
    var scr = A.currentScreen ? A.currentScreen() : 'app'; if (scr !== 'app' && scr !== 'admin') { bar.hidden = true; return; }
    bar.hidden = false;
    var s = clockState(), h;
    if (s === 'off') h = WATCH + '<span class="mt-txt">Off the clock</span><button type="button" class="navy" data-mt="in">Clock In</button>';
    else {
      var label = s === 'lunch' ? 'At lunch' : s === 'break' ? 'On break' : 'On the clock';
      var t0 = sinceMs();
      h = WATCH + '<span class="mt-txt">' + label + (t0 ? ' · ' + hm(Date.now() - t0) : '') + '</span>' +
        (s === 'on' ? '<button type="button" class="ghost" data-mt="break">Break</button>' : '<button type="button" class="ghost" data-mt="break">' + (s === 'lunch' ? 'End lunch' : 'End break') + '</button>') +
        '<button type="button" class="navy" data-mt="out">Clock Out</button>';
    }
    if (bar.innerHTML !== h) bar.innerHTML = h;
  }
  function visibleBtn(cands) { for (var i = 0; i < cands.length; i++) { var b = document.querySelector(cands[i]); if (b && (b.offsetWidth || b.offsetHeight)) return b; }
    for (var j = 0; j < cands.length; j++) { var h = document.querySelector(cands[j]); if (h && !h.disabled) return h; } return null; }   // v34: the old clock card is hidden in My Thread; its buttons still run the same punch path
  bar.addEventListener('click', function (ev) {
    var b = ev.target.closest('[data-mt]'); if (!b) return;
    var k = b.dataset.mt, t;
    if (k === 'in') { t = visibleBtn(['[data-flow="start"]', '[data-flow="plain"]', '[data-act="clock_in"]']); if (t) t.click(); }
    else if (k === 'out') { t = visibleBtn(['#actions [data-act="clock_out"]', '[data-flow="out"]']); if (t) t.click(); }
    else { t = visibleBtn(['#actions [data-act="break_start"]', '#actions [data-act="break_end"]', '#actions [data-act="lunch_end"]']); if (t) t.click(); }
  });
  function load() {
    var e = me(); if (!e) return;
    api({ action: 'mytime_status' }).then(function (j) { if (j && j.ok) { st.loaded = true; st.must = j.must_clock_in; st.office = j.office; st.away = j.away_prompts; st.basis = j.pay_basis; if (window.WTModes && WTModes.setBasis) WTModes.setBasis((me() || {}).email, j.pay_basis); draw(); } }).catch(function () {});
  }
  // ---- the one nudge: on the clock, away from the office ~15 min, and no active route (or the Agent hat is open). Only while Weave is open. ----
  var AWAY_MS = 15 * 60000, awaySince = 0;
  if (window.WT_AWAY_MS == null) window.WT_AWAY_MS = AWAY_MS;
  function dist(a, b, c, d) { var R = 6371000, r = Math.PI / 180, x = (c - a) * r, y = (d - b) * r; var h = Math.sin(x / 2) * Math.sin(x / 2) + Math.cos(a * r) * Math.cos(c * r) * Math.sin(y / 2) * Math.sin(y / 2); return 2 * R * Math.asin(Math.sqrt(h)); }
  function logAnswer(answer, dm) { api({ action: 'location_answer', prompt: 'offsite_nudge', answer: answer, distance_m: dm }).catch(function () {}); }
  function showAway(dm) {
    if (!ask.hidden) return;
    ask.innerHTML = '<div class="sw"><p>Looks like you\'re off site, maybe at an event. Should you be on the clock?</p><button type="button" class="navy" id="awKeep">Stay clocked in</button> <button type="button" class="ghost" id="awOut">Clock out</button></div>';
    ask.hidden = false;
    ask.onclick = function (ev) {
      var id = ev.target.id;
      if (id === 'awKeep') { ask.hidden = true; logAnswer('stay_clocked_in', dm); awaySince = Date.now(); }
      else if (id === 'awOut') { ask.hidden = true; logAnswer('clock_out', dm); var b = document.querySelector('#actions [data-act="clock_out"]') || document.querySelector('[data-flow="out"]'); if (b) b.click(); }
    };
  }
  function routeActive() { try { var e = me(); return (A.db().routes || []).some(function (r) { return e && r.email === e.email && !r.preview && !r.finish && r.startSync !== 'error' && !(r.start && r.start.is_test); }); } catch (x) { return false; } }
  function checkAway() {
    var o = st.office;
    if (!o || !o.set || !st.must || st.away !== true || document.visibilityState === 'hidden') return;   // per person; off while the office location is unset; never in background
    if (clockState() === 'off') { awaySince = 0; return; }
    if (routeActive() && !(A.mode && A.mode() === 'agent')) { awaySince = 0; return; }   // an active route means they're driving
    if (!navigator.geolocation) return;
    navigator.geolocation.getCurrentPosition(function (pos) {
      if (clockState() === 'off') return;
      var dm = dist(o.lat, o.lng, pos.coords.latitude, pos.coords.longitude);
      if (dm <= (o.radius_m || 150)) { awaySince = 0; return; }
      if (!awaySince) awaySince = Date.now();
      if (Date.now() - awaySince >= (window.WT_AWAY_MS != null ? window.WT_AWAY_MS : AWAY_MS)) showAway(dm);
    }, function () {}, { enableHighAccuracy: false, timeout: 15000, maximumAge: 0 });
  }
  document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'visible') checkAway(); });
  window.addEventListener('focus', function () { checkAway(); });
  document.addEventListener('click', function () { setTimeout(checkAway, 500); }, true);
  setInterval(checkAway, 3 * 60000);
  setTimeout(checkAway, 3000);
  var loadedFor = '';
  A.on('render', function () {
    var e = me();
    if (!e) { bar.hidden = true; loadedFor = ''; return; }
    if (loadedFor !== e.email) { loadedFor = e.email; st.must = null; load(); }
    draw();
  });
  setInterval(function () { if (!bar.hidden) draw(); }, 30000);

  // Pay setup (Owner or Manager, in People)
  var box = null, people = [];
  function drawSetup() {
    var admin = document.getElementById('admin'), m = me();
    if (!admin || !m || !(m.manager_mode === true || m.owner_mode === true)) return;
    var mode = A.mode && A.mode();
    var tab = window.WTAdmin && WTAdmin.st ? String(WTAdmin.st.tab || '') : '';
    var on = (mode === 'manager' || mode === 'owner') && /people|employees/.test(tab);
    if (!box) { box = document.createElement('section'); box.className = 'card'; box.id = 'paySetupBox'; admin.appendChild(box); }
    box.hidden = !on; if (!on || box.dataset.built) return;
    box.dataset.built = '1';
    api({ action: 'admin_list_users' }).then(function (j) {
      people = ((j && (j.users || j.people)) || []).filter(function (u) { return u.active !== false; });
      box.innerHTML = '<h3>Pay setup</h3><p class="muted" style="font-size:.82rem">How a person is paid. My Time shows for Hourly, Contractor (hourly) and Salary only (no rates or amounts here), and the off-site nudge.</p>' +
        '<select id="psPerson"><option value="">Choose a person…</option>' + people.map(function (u) { return '<option value="' + u.email + '">' + (u.full_name || u.name || u.email) + '</option>'; }).join('') + '</select><div id="psBody"></div>';
    });
  }
  document.addEventListener('change', function (ev) {
    if (ev.target.id !== 'psPerson' || !ev.target.value) return;
    var em = ev.target.value;
    api({ action: 'paysetup_get', email: em }).then(function (j) {
      if (!j || !j.ok) return;
      api({ action: 'company_card_receipts' }).then(function (cc) { var cb = document.getElementById('psCardholder'); if (!cb) return; var pp = ((cc && cc.people) || []).filter(function (x) { return x.email === em; })[0]; cb.checked = !!(pp && pp.cardholder); cb.dataset.was = cb.checked ? '1' : '0'; }).catch(function () {});
      var s = j.setup, all = j.all_types;
      document.getElementById('psBody').innerHTML = '<label class="ps-row">Pay basis <select id="psBasis">' + [['hourly', 'Hourly'], ['contractor_hourly', 'Contractor (hourly)'], ['contractor', 'Contractor'], ['salary', 'Salary (tracking only)'], ['per_package', 'Per package'], ['commission', 'Commission'], ['none', 'None']].map(function (b) { return '<option value="' + b[0] + '"' + (s.pay_basis === b[0] ? ' selected' : '') + '>' + b[1] + '</option>'; }).join('') + '</select></label><label class="ps-row"><input type="checkbox" id="psAway"' + (s.away_prompts ? ' checked' : '') + '> Off-site nudge while clocked in</label><label class="ps-row">Payee (who gets paid, if not this person) <input id="psPayee" maxlength="120" value="' + String(s.payee || '').replace(/[&<>"']/g, function (c) { return '&#' + c.charCodeAt(0) + ';'; }) + '" placeholder="same person"></label><label class="ps-row">Work site <select id="psSite"><option value="">None</option></select></label><label class="ps-row"><input type="checkbox" id="psCardholder"> Company cardholder</label>' + '<button type="button" class="navy" id="psSave" data-email="' + em + '">Save pay setup</button> <span id="psMsg" class="muted"></span>';
    });
  });
  document.addEventListener('change', function (ev) {   // v34: fill Work site choices after a person is picked
    if (ev.target.id !== 'psPerson' || !ev.target.value) return;
    var em = ev.target.value, owner = !!(me() && me().owner_mode === true);
    setTimeout(function () { api({ action: 'worksites_list' }).then(function (j) {
      var sel = document.getElementById('psSite'); if (!sel || !j || !j.ok) return;
      var cur = ((j.assigned || []).filter(function (a) { return a.email === em; })[0] || {}).site_id || '';
      sel.innerHTML = '<option value="">None</option>' + (j.sites || []).map(function (s) { return '<option value="' + s.site_id + '"' + (s.site_id === cur ? ' selected' : '') + '>' + String(s.name).replace(/</g, '&lt;') + (s.ready ? '' : ' (off)') + '</option>'; }).join('');
      sel.dataset.was = cur; sel.dataset.owner = owner ? '1' : '0'; sel.disabled = !owner;
    }).catch(function () {}); }, 400);
  });
  document.addEventListener('click', function (ev) {
    if (!ev.target || ev.target.id !== 'psSave') return; var ev0Email = ev.target.dataset.email;
    api({ action: 'paysetup_set', email: ev.target.dataset.email, pay_basis: document.getElementById('psBasis').value, away_prompts: document.getElementById('psAway').checked }).then(function (j) { var em2 = ev0Email; var pe = document.getElementById('psPayee'), st = document.getElementById('psSite'); var done = function () { document.getElementById('psMsg').textContent = j && j.ok ? 'Saved.' : ((j && j.error) || 'Not saved.'); }; if (!j || !j.ok) return done(); (function () { var cb = document.getElementById('psCardholder'); return cb && (cb.checked ? '1' : '0') !== cb.dataset.was ? api({ action: 'cardholder_set', email: em2, cardholder: cb.checked }).then(function () { cb.dataset.was = cb.checked ? '1' : '0'; }) : Promise.resolve(); })().then(function () { return api({ action: 'payee_set', email: em2, payee: pe ? pe.value : '' }) }).then(function () { if (st && st.dataset.owner === '1' && st.value !== st.dataset.was) return api({ action: 'worksite_assign', email: em2, site_id: st.value }).then(done); done(); }); });
  });
  A.on('render', function () { setTimeout(drawSetup, 0); });
  var officeBox = null;
  function ownerMore() {
    var m = me(); if (!m || m.owner_mode !== true || officeBox) return;
    var menu = document.querySelector('details.menu > div'); if (!menu) return;
    officeBox = document.createElement('div'); officeBox.id = 'officeLocBox';
    officeBox.innerHTML = '<button type="button" class="ghost" id="officeLocOpen">Office location</button><div id="officeLocForm" hidden><label>Latitude <input id="olLat" inputmode="decimal" placeholder="not set"></label><label>Longitude <input id="olLng" inputmode="decimal" placeholder="not set"></label><label>Radius (m) <input id="olRad" inputmode="numeric" value="150"></label><button type="button" class="navy sm" id="olSave">Save office location</button> <span id="olMsg" class="muted"></span></div>';
    menu.appendChild(officeBox);
  }
  document.addEventListener('click', function (ev) {
    if (!ev.target) return;
    if (ev.target.id === 'officeLocOpen') { var f = document.getElementById('officeLocForm'); f.hidden = !f.hidden; api({ action: 'office_loc_get' }).then(function (j) { if (j && j.ok && j.set) { document.getElementById('olLat').value = j.lat; document.getElementById('olLng').value = j.lng; } if (j && j.radius_m) document.getElementById('olRad').value = j.radius_m; }); }
    if (ev.target.id === 'olSave') api({ action: 'office_loc_set', lat: document.getElementById('olLat').value, lng: document.getElementById('olLng').value, radius_m: document.getElementById('olRad').value }).then(function (j) { document.getElementById('olMsg').textContent = j && j.ok ? 'Saved.' : ((j && j.error) || 'Not saved.'); load(); });
  });
  A.on('render', function () { setTimeout(ownerMore, 0); });
  window.WTMyTime = { state: st, reload: load, checkAway: checkAway };

  // ===== v34 staged (Jeff, Dec 16): Work sites (Owner sets; off until lat/long + radius) and away-from-site flags (Manager reviews; hours never cut) =====
  var wsBox = null, sfBox = null;
  function escS(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return '&#' + c.charCodeAt(0) + ';'; }); }
  function ctShort(iso) { try { return new Date(iso).toLocaleString('en-US', { timeZone: 'America/Chicago', weekday: 'short', hour: 'numeric', minute: '2-digit' }) + ' CT'; } catch (x) { return ''; } }
  function drawSites() {
    var admin = document.getElementById('admin'), m = me(); if (!admin || !m) return;
    var mode = A.mode && A.mode(), tab = window.WTAdmin && WTAdmin.st ? String(WTAdmin.st.tab || '') : '';
    var mgr = (mode === 'manager' || mode === 'owner') && (m.manager_mode === true || m.owner_mode === true);
    var people = mgr && /people|employees/.test(tab), time = mgr && /^(week|punches|time)/.test(tab);
    if (m.owner_mode === true && people) {
      if (!wsBox) { wsBox = document.createElement('section'); wsBox.className = 'card'; wsBox.id = 'workSitesBox'; admin.appendChild(wsBox); }
      wsBox.hidden = false;
      if (!wsBox.dataset.built) { wsBox.dataset.built = '1'; wsBox.innerHTML = '<h3>Work sites</h3><div id="wsList" class="muted">Loading…</div>' +
        '<details><summary>Add or change a work site</summary><label class="ps-row">Name <input id="wsName" maxlength="80"></label><label class="ps-row">Address <input id="wsAddr" maxlength="200"></label>' +
        '<label class="ps-row">Latitude <input id="wsLat" inputmode="decimal" placeholder="confirm on site"></label><label class="ps-row">Longitude <input id="wsLng" inputmode="decimal" placeholder="confirm on site"></label>' +
        '<label class="ps-row">Radius (m) <input id="wsRad" inputmode="numeric"></label><label class="ps-row"><input type="checkbox" id="wsOn"> Turn on</label>' +
        '<button type="button" class="navy sm" id="wsSave">Save work site</button> <span id="wsMsg" class="muted"></span></details>'; wsLoad(); }
    } else if (wsBox) wsBox.hidden = true;
    if (time) {
      if (!sfBox) { sfBox = document.createElement('section'); sfBox.className = 'card'; sfBox.id = 'siteFlagsBox'; admin.appendChild(sfBox); }
      sfBox.hidden = false;
      if (!sfBox.dataset.built || Date.now() - Number(sfBox.dataset.at || 0) > 60000) { sfBox.dataset.built = '1'; sfBox.dataset.at = String(Date.now()); sfLoad(); }
    } else if (sfBox) sfBox.hidden = true;
  }
  function wsLoad() {
    api({ action: 'worksites_list' }).then(function (j) {
      var el = document.getElementById('wsList'); if (!el) return;
      if (!j || !j.ok) { el.textContent = 'Could not load work sites.'; return; }
      el.innerHTML = (j.sites || []).length ? j.sites.map(function (s) { return '<div class="ps-row"><b>' + escS(s.name) + '</b> · ' + (s.ready ? 'On' : 'Off') + (s.address ? '<br><span class="muted">' + escS(s.address) + '</span>' : '') +
        '<br><span class="muted">' + (s.lat && s.lng ? 'Location set' : 'Location not set: the Owner confirms latitude and longitude') + (s.radius_m ? ' · radius ' + escS(s.radius_m) + ' m' : ' · radius not set') + ' · ' + (j.assigned || []).filter(function (a) { return a.site_id === s.site_id; }).length + ' assigned</span></div>'; }).join('') : 'No work sites yet.';
    }).catch(function () {});
  }
  function sfLoad() {
    api({ action: 'site_flags_list' }).then(function (j) {
      if (!sfBox) return;
      var fl = (j && j.ok && j.flags) || [];
      if (!fl.length) { sfBox.hidden = true; return; }   // nothing to review: stay out of the way
      sfBox.innerHTML = '<h3>Away from work site</h3><p class="muted" style="font-size:.82rem">Flags only. Hours are never cut automatically; review each one.</p>' + fl.map(function (f) {
        return '<div class="ps-row" data-sf="' + escS(f.flag_id) + '"><b>' + escS(f.name) + '</b> · ' + escS(f.site_name) + '<br>' + escS(ctShort(f.start_utc)) + (f.end_utc ? ' – ' + escS(ctShort(f.end_utc)) : ' – still away') + ' · ' + escS(f.away_minutes || 0) + ' min' +
          (f.status === 'open' ? '<br><button type="button" class="ghost sm" data-sfr="reviewed_ok">OK, keep hours</button> <button type="button" class="ghost sm" data-sfr="reviewed_fix">Needs a fix</button>' : '<br><span class="muted">' + (f.status === 'reviewed_ok' ? 'Reviewed: OK' : 'Reviewed: needs fix') + (f.reviewed_by ? ' · ' + escS(f.reviewed_by) : '') + '</span>') + '</div>'; }).join('');
    }).catch(function () {});
  }
  document.addEventListener('click', function (ev) {
    var b = ev.target; if (!b) return;
    if (b.id === 'wsSave') {
      api({ action: 'worksite_set', name: document.getElementById('wsName').value, address: document.getElementById('wsAddr').value, lat: document.getElementById('wsLat').value, lng: document.getElementById('wsLng').value, radius_m: document.getElementById('wsRad').value, enabled: document.getElementById('wsOn').checked })
        .then(function (j) { document.getElementById('wsMsg').textContent = j && j.ok ? 'Saved.' : ((j && j.error) || 'Not saved.'); if (j && j.ok) wsLoad(); }).catch(function () {});
    }
    var r = b.getAttribute && b.getAttribute('data-sfr');
    if (r) { var row = b.closest('[data-sf]'); api({ action: 'site_flag_review', flag_id: row.dataset.sf, status: r }).then(function () { sfLoad(); }).catch(function () {}); }
  });
  A.on('render', function () { setTimeout(drawSites, 0); });
})();
