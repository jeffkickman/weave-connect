/*! © 2026 Jeffery Watson / Watson Agency LLC. All rights reserved. Proprietary and confidential. */
/* weave-fp: build=v15.7-v34 owner=Jeffery Watson / Watson Agency LLC */
/* Driver hat: ticking date/time at the top of the route screen, Route Start / Route Finished cards drawn on a canvas
   (not a screen capture), reconcile rule for Finish Route, and packages per hour for Managers and the Owner.
   Cards carry only driver, route, van, counts and date/time: no customer names, addresses or PHI. */
(function () {
  'use strict';
  var A = window.WTApp, D = window.WTD; if (!A || !D) return;
  var TZ = 'America/Chicago';
  function part(ms, o) { return new Date(ms).toLocaleString('en-US', Object.assign({ timeZone: TZ }, o)); }
  function stamp(ms, secs) {   // "Tue Dec 16 · 8:42 AM CT"
    var day = part(ms, { weekday: 'short' }) + ' ' + part(ms, { month: 'short' }) + ' ' + part(ms, { day: 'numeric' });
    return day + ' \u00b7 ' + part(ms, secs ? { hour: 'numeric', minute: '2-digit', second: '2-digit' } : { hour: 'numeric', minute: '2-digit' }) + ' CT';
  }
  function timeCt(ms) { return part(ms, { hour: 'numeric', minute: '2-digit' }) + ' CT'; }
  function van(v) { v = String(v || '').trim(); return /^van\b/i.test(v) ? v : 'Van: ' + v; }

  // ---- ticking clock ----
  var css = document.createElement('style');
  css.textContent = '.drvClock{font-weight:800;font-size:1.05rem;color:#0B1F3A;background:#f6f4ef;border-radius:10px;padding:.45rem .7rem;margin:0 0 .6rem;text-align:center}' +
    '.drvCardImg{display:block;width:100%;max-width:360px;border:1px solid #e3dccf;border-radius:10px;margin:.4rem 0}#routePph{margin-top:.6rem}#routePph table{width:100%;border-collapse:collapse;font-size:.85rem}#routePph td,#routePph th{padding:.25rem .3rem;border-bottom:1px solid #eee;text-align:left}';
  document.head.appendChild(css);
  function tick() {
    var els = document.querySelectorAll('.drvClock'); if (!els.length) return;
    var t = stamp(Date.now(), true); for (var i = 0; i < els.length; i++) if (els[i].textContent !== t) els[i].textContent = t;
  }
  setInterval(tick, 1000);
  function clockHtml() { return '<div class="drvClock" aria-live="off">' + stamp(Date.now(), true) + '</div>'; }

  // ---- cards ----
  function draw(kind, c) {
    var cv = document.createElement('canvas'); cv.width = 1080; cv.height = 800;
    var g = cv.getContext('2d'), start = kind === 'start';
    g.fillStyle = '#0B1F3A'; g.fillRect(0, 0, 1080, 800);
    g.fillStyle = start ? '#16a34a' : '#c8a24a'; g.fillRect(0, 0, 1080, 18);
    g.fillStyle = '#ffffff'; g.font = 'bold 64px sans-serif'; g.fillText(start ? 'ROUTE START' : 'ROUTE FINISHED', 60, 130);
    g.font = '44px sans-serif';
    var lines = ['Driver: ' + c.driver, 'Route: ' + c.route, van(c.van)];
    if (start) lines.push('Packages: ' + c.packages);
    else { lines.push('Loaded: ' + c.packages, 'Delivered: ' + c.delivered + '   Returned: ' + c.returned + '   Undeliverable: ' + c.undeliverable); }
    lines.push((start ? 'Started: ' : 'Finished: ') + stamp(c.at));
    if (!start && c.startedAt) lines.splice(lines.length - 1, 0, 'Started: ' + stamp(c.startedAt));
    lines.forEach(function (l, i) { g.fillText(String(l), 60, 220 + i * 70); });
    g.font = 'bold 48px sans-serif'; g.fillText('Weave', 60, 750);
    var ww = g.measureText('Weave').width; g.font = '24px sans-serif'; g.fillText('\u00a9', 60 + ww + 16, 722);   // small (c) after a gap, raised, never over the wordmark
    if (c.test) { g.fillStyle = '#f59e0b'; g.font = 'bold 40px sans-serif'; g.fillText('TEST', 900, 130); }
    return cv.toDataURL('image/png');
  }
  function startCard(r, driver) { return draw('start', { driver: driver, route: r.start.route_name, van: r.start.vehicle, packages: r.start.start_packages, at: Date.parse(r.startedAt), test: !!r.start.is_test }); }
  function finishCard(r, driver) {
    var f = r.finish || {};
    return draw('finish', { driver: driver, route: r.start.route_name, van: r.start.vehicle, packages: r.start.start_packages, delivered: f.delivered_packages, returned: f.returned_packages,
      undeliverable: f.undeliverable_packages == null ? 0 : f.undeliverable_packages, at: Date.parse(r.finishedAt), startedAt: Date.parse(r.startedAt), test: !!r.start.is_test });
  }
  function startLine(r, driver) { return driver + ' started ' + r.start.route_name + ' in ' + van(r.start.vehicle) + ' at ' + timeCt(Date.parse(r.startedAt)) + ', ' + r.start.start_packages + ' packages'; }

  // ---- reconcile: delivered + returned + undeliverable = loaded, or a note explains the gap ----
  function num(v) { var n = D.whole(v); return typeof n === 'number' && !isNaN(n) ? n : null; }
  function reconcile(g, s) {
    var d = num(g.delivered_packages), r = num(g.returned_packages), u = num(g.undeliverable_packages), loaded = Number(s.start_packages);
    if (d === null || r === null || u === null || g.delivered_packages === '' || g.returned_packages === '' || g.undeliverable_packages === '' || g.undeliverable_packages == null) return { ok: false, ready: false, text: 'Enter delivered, returned and undeliverable (0 if none).' };
    var sum = d + r + u;
    if (sum === loaded) return { ok: true, ready: true, text: d + ' + ' + r + ' + ' + u + ' = ' + loaded + ' loaded \u2014 OK' };
    var note = String(g.reconcile_note || '').trim().length >= 3;
    return { ok: note, ready: true, text: d + ' + ' + r + ' + ' + u + ' = ' + sum + ', loaded ' + loaded + ' \u2014 difference ' + (sum - loaded) + (note ? ' (note explains it)' : '. Fix the counts or add a note that explains the gap.') };
  }

  // ---- packages per hour: Managers and Owner only ----
  var pphBox = null, pphAt = 0, pphWeek = '', ocBox = null;
  function weekSel() { return pphWeek; }
  document.addEventListener('change', function (ev) {
    if (ev.target && ev.target.id === 'pphWeek') { pphWeek = ev.target.value; pphAt = 0; pph(); }
    if (ev.target && ev.target.id === 'ocDriver') return;
  });
  // ---- Own-car approvals (Manager Routes group), revision Dec 16 ----
  function ownCarPanel(admin) {
    if (!ocBox) { ocBox = document.createElement('section'); ocBox.className = 'card'; ocBox.id = 'ownCarBox'; admin.appendChild(ocBox); }
    ocBox.hidden = false;
    if (ocBox.dataset.built && Date.now() - Number(ocBox.dataset.at || 0) < 30000) return; ocBox.dataset.built = '1'; ocBox.dataset.at = String(Date.now());
    api({ action: 'own_car_list' }).then(function (j) {
      if (!j || !j.ok) { ocBox.dataset.built = ''; return; }
      var pend = j.pending || [], standing = (j.standing || []).filter(function (d) { return d.standing; });
      ocBox.innerHTML = '<h3>Own-car approvals</h3><p class="muted" style="font-size:.82rem">Anyone can pick Own car. Standing approval: ' + (standing.length ? standing.map(function (d) { return A.esc(d.name); }).join(', ') : 'none') + '. Everyone else waits for approval here.</p>' +
        (pend.length ? pend.map(function (r) { return '<div class="row" data-ocr="' + A.esc(r.route_id) + '"><span style="flex:1"><b>' + A.esc(r.driver) + '</b> · ' + A.esc(r.route) + ' · ' + A.esc(r.date) + (r.is_test ? ' · TEST' : '') + '<br><span class="muted">Loaded ' + A.esc(r.loaded) + (r.status === 'finished' ? ' · delivered ' + A.esc(r.delivered) + ' · returned ' + A.esc(r.returned) + (r.undeliverable !== '' ? ' · undeliverable ' + A.esc(r.undeliverable) : '') : ' · on route') + '</span></span><button type="button" class="navy sm" data-ocd="approve">Approve</button> <button type="button" class="ghost sm" data-ocd="deny">Deny</button></div>'; }).join('') : '<p class="muted">No own-car routes waiting for approval.</p>');
    }).catch(function () { ocBox.dataset.built = ''; });
  }
  document.addEventListener('click', function (ev) {
    var b = ev.target.closest && ev.target.closest('[data-ocd]'); if (!b) return;
    var row = b.closest('[data-ocr]'); b.disabled = true;
    api({ action: 'own_car_decide', route_id: row.dataset.ocr, decision: b.dataset.ocd }).then(function () { if (ocBox) ocBox.dataset.built = ''; ownCarPanel(document.getElementById('admin')); });
  });
  function api(b) { var s = A.db().session || {}; b.appKey = A.settings.PUNCH_APP_KEY; b.sessionToken = s.token; return A.api(b); }
  function pph() {
    var m = A.rawMe ? A.rawMe() : null, mode = (document.body.className.match(/wt-m-([a-z]+)/) || [])[1] || '';
    var admin = document.getElementById('admin');
    var tab = window.WTAdmin && WTAdmin.st ? String(WTAdmin.st.tab || '') : '';
    if (!m || !admin || !(mode === 'manager' || mode === 'owner') || !(m.manager_mode === true || m.owner_mode === true) || tab !== 'routes') { if (pphBox) pphBox.hidden = true; if (ocBox) ocBox.hidden = true; return; }
    ownCarPanel(admin);
    if (!pphBox) { pphBox = document.createElement('section'); pphBox.className = 'card'; pphBox.id = 'routePph'; admin.appendChild(pphBox); }
    pphBox.hidden = false;
    if (Date.now() - pphAt < 60000) return; pphAt = Date.now();
    api({ action: 'route_pph', week_start: weekSel() || undefined }).then(function (j) {
      if (!j || !j.ok) return;
      const week = weekSel();
      var cmp = Array.isArray(j.by_route) ? j.by_route : [];
      pphBox.innerHTML = '<h3>Packages per hour by route</h3><label style="font-size:.85rem">Week starting (Sunday) <input type="date" id="pphWeek" value="' + A.esc(j.week_start || '') + '" style="width:auto"></label>' +
        (cmp.length ? '<table><tr><th>Route</th><th>Hourly avg</th><th>Per-package avg</th></tr>' + cmp.map(function (x) {
          return '<tr><td>' + A.esc(x.route) + '</td><td>' + (x.hourly_avg === '' ? '—' : A.esc(x.hourly_avg)) + (x.hourly_routes ? ' <span class="muted">(' + x.hourly_routes + ')</span>' : '') + '</td><td>' + (x.per_package_avg === '' ? '—' : A.esc(x.per_package_avg)) + (x.per_package_routes ? ' <span class="muted">(' + x.per_package_routes + ')</span>' : '') + '</td></tr>'; }).join('') + '</table><p class="muted" style="font-size:.8rem">Average delivered packages per hour. Number in brackets = finished routes.</p>' : '<p class="muted">No finished routes this week.</p>') +
        (Array.isArray(j.rows) && j.rows.length ? '<details><summary class="muted">Each route</summary><table><tr><th>Date</th><th>Driver</th><th>Route</th><th>Delivered</th><th>Hours</th><th>Pkgs/hr</th></tr>' + j.rows.map(function (x) {
          return '<tr><td>' + A.esc(x.date) + '</td><td>' + A.esc(x.driver) + '</td><td>' + A.esc(x.route) + '</td><td>' + A.esc(x.delivered) + '</td><td>' + A.esc(x.route_hours) + '</td><td>' + A.esc(x.packages_per_hour) + '</td></tr>'; }).join('') + '</table></details>' : '');
    }).catch(function () {});
  }
  A.on('render', function () { setTimeout(pph, 0); setTimeout(tick, 0); });
  document.addEventListener('click', function () { setTimeout(pph, 60); });   // Manager tabs do not re-render the app

  window.WTRouteCards = { stamp: stamp, timeCt: timeCt, clockHtml: clockHtml, startCard: startCard, finishCard: finishCard, startLine: startLine, reconcile: reconcile, van: van };
})();
