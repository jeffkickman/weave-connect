/*! © 2026 Jeffery Watson / Watson Agency LLC. All rights reserved. Proprietary and confidential. */
/* weave-fp: build=v15.7-v34 owner=Jeffery Watson / Watson Agency LLC */
/* Weave Time v20 — Team map for managers and admins: who is at the office, out delivering, or idle/away, plus
   check flags (over 8 h, no lunch, long stop, parked at the lot with no route…). Needs server v14 (team_live).
   Home addresses are never shown: the server sends no pin for anyone at home. */
(function () {
  'use strict';
  var A = window.WTApp, F = window.WTFlow; if (!A || !F) return;
  var $ = function (id) { return document.getElementById(id); }, esc = A.esc;
  var st = { data: null, err: '', loading: false, at: 0, on: false }, timer = null, added = false;
  var COLORS = { office: '#0B1F3A', delivering: '#1E7B34', idle: '#C2410C' }, GROUPS = [['office', 'At the office'], ['delivering', 'Out delivering'], ['idle', 'Idle / away / unknown']];
  function roles() { var e = A.me() || {}; return e.roles && e.roles.length ? e.roles : (e.role ? [e.role] : []); }
  function canSee() { var r = roles(); return (r.indexOf('manager') !== -1 || r.indexOf('admin') !== -1) && F.has('team_live'); }
  function box() { return A.currentScreen() === 'admin' ? $('tmAdmin') : (st.on ? $('teamMapBody') : null); }
  function load() {
    if (st.loading || !canSee()) return; st.loading = true; draw();
    F.call({ action: 'team_live' }).then(function (j) {
      st.loading = false; st.at = Date.now();
      if (j && j.ok) { st.data = j; st.err = ''; } else st.err = (j && j.error) === 'forbidden' ? 'The team map is for managers.' : ((j && j.error) || 'Could not load the team map.');
      draw();
    }, function () { st.loading = false; st.err = 'Could not reach the Weave server.'; draw(); });
  }
  function flagBtns(f) { return ' <button class="ghost sm" type="button" data-tm-flag="' + esc(f.flag_id) + '" data-tm-st="ok">OK</button><button class="ghost sm" type="button" data-tm-flag="' + esc(f.flag_id) + '" data-tm-st="problem">Problem</button>'; }
  function person(p) {
    return '<li><b>' + esc(p.name) + '</b> — ' + esc(p.label) + '<br><span class="muted">On since ' + esc(p.since_local_ct || '?') + ' · ' + esc(String(p.hours_so_far)) + ' h' +
      (p.route ? ' · ' + esc(p.route.name) + (p.route.status === 'started' ? ' (started ' + esc(p.route.started_local_ct || '') + ')' : ' (' + esc(p.route.status) + ')') : '') + (p.place && p.status !== 'home' ? ' · ' + esc(p.place) : '') + '</span>' +
      (p.flags || []).map(function (f) { return '<div class="warnbox" style="margin:.3rem 0"><b>' + esc(f.title) + '</b> ' + esc(f.detail || '') + flagBtns(f) + '</div>'; }).join('') + '</li>';
  }
  function draw() {
    var el = box(); if (!el) return;
    if (!st.data) { el.innerHTML = st.loading ? '<p class="muted">Loading…</p>' : (st.err ? '<p class="err">' + esc(st.err) + '</p>' : ''); return; }
    var d = st.data, ppl = d.people || [], h = '<p class="row" style="gap:.4rem"><button class="ghost sm" type="button" data-tm="refresh">Refresh</button> <span class="muted">Updated ' + esc(A.shortTime(st.at)) + (st.loading ? ' · loading…' : '') + '</span></p>';
    if (st.err) h += '<p class="err">' + esc(st.err) + '</p>';
    h += '<p>' + GROUPS.map(function (g) { var n = ppl.filter(function (p) { return p.group === g[0]; }).length; return '<span class="pill" style="border-color:' + COLORS[g[0]] + '">' + g[1] + ': <b>' + n + '</b></span>'; }).join(' ') + '</p>';
    h += '<div id="tmMap" style="height:300px;border-radius:10px;margin:.4rem 0"></div>';
    GROUPS.forEach(function (g) { var list = ppl.filter(function (p) { return p.group === g[0]; }); if (list.length) h += '<h3>' + g[1] + '</h3><ul class="pl">' + list.map(person).join('') + '</ul>'; });
    if (!ppl.length) h += '<p class="muted">Nobody is on the clock right now.</p>';
    var fl = (d.flags || []).slice(0, 40);
    if (fl.length) h += '<h3>Check flags (last 7 days)</h3><div class="ad-scroll"><table class="ad-tbl"><tr><th>When</th><th>Who</th><th>Flag</th><th>Status</th></tr>' + fl.map(function (f) {
      return '<tr><td>' + esc(f.created_local_ct || '') + '</td><td>' + esc(f.name || f.email) + '</td><td><b>' + esc(f.title) + '</b><br><span class="muted">' + esc(f.detail || '') + '</span></td><td>' +
        (f.status === 'open' ? 'Open' + flagBtns(f) : esc(f.status === 'ok' ? 'OK' : 'Problem') + (f.reviewed_by ? ' — ' + esc(f.reviewed_by) : '')) + '</td></tr>'; }).join('') + '</table></div>';
    h += '<p class="muted">' + esc(d.sampling || '') + ' Phone GPS cannot tell inside the building from the parking lot, so "At the office" means on the property. Flags never change anyone\'s hours — they are just things to check. Home locations are never shown.</p>';
    el.innerHTML = h;
    var pins = ppl.filter(function (p) { return p.lat != null; }).map(function (p) { return { lat: p.lat, lng: p.lng, color: COLORS[p.group], label: p.name + ' — ' + p.label }; });
    if (d.office) pins.unshift({ lat: d.office.lat, lng: d.office.lng, color: '#C4A35A', label: 'Office' });
    if (window.WTAdmin && WTAdmin.drawMap) WTAdmin.drawMap($('tmMap'), pins); else $('tmMap').hidden = true;
  }
  document.addEventListener('click', function (ev) {
    if (!box()) return;
    if (ev.target.closest('[data-tm="refresh"]')) return load();
    var f = ev.target.closest('[data-tm-flag]'); if (!f) return;
    f.disabled = true;
    F.call({ action: 'team_flag_set', flag_id: f.dataset.tmFlag, status: f.dataset.tmSt }).then(function (j) { if (j && j.ok) { A.flash('Flag marked ' + (f.dataset.tmSt === 'ok' ? 'OK' : 'Problem') + '.'); load(); } else { A.flash((j && j.error) || 'Could not save.', true); f.disabled = false; } }, function () { A.flash('Could not reach the server.', true); f.disabled = false; });
  });
  document.addEventListener('click', function (ev) {   // capture phase: runs before staff.js re-renders for the tab change
    var t = ev.target.closest('[data-tab]'); if (t && A.currentScreen() === 'app') st.on = t.dataset.tab === 'map';
  }, true);
  function addAdminTab() {
    var W = window.WTAdmin; if (added || !W || !W.tabs || !canSee()) return; added = true;
    W.tabs.splice(1, 0, ['teammap', 'Team map']);
    W.views.teammap = function () { return '<div class="ad-card"><h2>Team map</h2><div id="tmAdmin"></div></div>'; };
    W.views.teammapAfter = function () { if (!st.data || Date.now() - st.at > 60000) load(); else draw(); };
    W.draw();
  }
  A.on('render', function (sc) {
    var tab = $('teamMapTab'), sec = $('teamMap');
    if (sc === 'admin' || sc === 'app') F.load(false).then(function () { if (sc === 'admin') addAdminTab(); else if (tab && tab.hidden === canSee()) A.render(); });
    if (tab) { tab.hidden = !(sc === 'app' && canSee()); tab.className = st.on ? 'navy' : 'ghost'; }
    if (st.on && !(sc === 'app' && canSee())) st.on = false;
    if (sec) sec.hidden = !(sc === 'app' && st.on);
    clearInterval(timer); timer = null;
    if (sc === 'app' && st.on) { if (!st.data || Date.now() - st.at > 60000) load(); else draw();
      timer = setInterval(function () { if (document.visibilityState === 'visible' && st.on && A.currentScreen() === 'app') load(); }, 120000); }
  });
})();
