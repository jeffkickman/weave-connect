/*! © 2026 Jeffery Watson / Watson Agency LLC. All rights reserved. Proprietary and confidential. */
/* weave-fp: build=v15.7-v34 owner=Jeffery Watson / Watson Agency LLC */
/* Weave Time — driver screens: Start Route (after Clock In) and End Route. Drafts live on the phone (localStorage) and
   route posts queue offline like punches. Admins get the same form as a "Test driver screen" that only writes TEST rows. */
(function () {
  'use strict';
  var A = window.WTApp, D = window.WTD, C = window.WTRouteCards; if (!A || !D) return;
  var $ = function (id) { return document.getElementById(id); }, esc = A.esc, S = A.settings;
  var allowTest = true, busy = false, lastToday = 0, mounts = {};
  function db() { var d = A.db(); d.routes = d.routes || []; d.routeDrafts = d.routeDrafts || {}; return d; }
  function me() { return A.me() || {}; }
  function draft() { var d = db(), k = me().email || '?'; d.routeDrafts[k] = d.routeDrafts[k] || { start: { totes: [{}, {}, {}] }, finish: {} }; return d.routeDrafts[k]; }
  function mine() { var e = me().email; return db().routes.filter(function (r) { return r.email === e; }); }
  function isOpen(r) { return !r.finish || r.finishSync === 'error'; }
  function today(r) { return r.startedAt && WT.dateKey(Date.parse(r.startedAt)) === WT.dateKey(Date.now()); }
  function testNow() { return !!(A.inTestMode && A.inTestMode()); }
  function onClock() { var e = me().email; return WT.stateOf(WT.modePunches(WT.forOwner(db().punches, e), testNow() || me().role === 'admin')) !== 'off'; }
  function inp(f, v, label, mode, ph) { return '<label>' + label + '</label><input data-f="' + f + '" value="' + esc(v == null ? '' : v) + '" inputmode="' + (mode || 'numeric') + '"' + (ph ? ' placeholder="' + esc(ph) + '"' : '') + ' autocomplete="off">'; }
  function sel(f, v, opts, other, label) {
    return '<label>' + label + '</label><select data-f="' + f + '"><option value="">Choose…</option>' + opts.concat(['Other']).map(function (o) { return '<option' + (o === v ? ' selected' : '') + '>' + esc(o) + '</option>'; }).join('') + '</select>' +
      (v === 'Other' ? '<input data-f="' + f + 'Other" value="' + esc(other || '') + '" placeholder="Type it" autocomplete="off">' : '');
  }
  function syncText(s, err) { return s === 'synced' ? '<span class="tag on">saved</span>' : s === 'waiting' ? '<span class="tag na">on phone — waiting for server update</span>' : s === 'error' ? '<span class="tag off">' + esc(err || 'not saved') + '</span>' : '<span class="tag na">on phone — sending…</span>'; }
  function startReview(s, startedAt) { return D.startReviewHtml(s, startedAt ? A.shortTime(startedAt) : '', esc); }
  // v34 (Jeff, Dec 16, revision): default to an office van; anyone may pick "Own car". Approval is recorded by the server (standing / pending).
  function vehSel(f) {
    if (!C) return sel('vehicle', f.vehicle, D.VEHICLES, f.vehicleOther, 'Vehicle');
    var vans = D.VEHICLES.filter(function (v) { return !/^(personal car|own car)$/i.test(v); });
    var cur = f.vehicle || '';
    if (!cur) cur = vans[0];
    var opts = vans.concat(['Own car']).concat(['Other']);
    var shown = /^(personal car|own car)$/i.test(cur) ? 'Own car' : cur;
    return '<label>Vehicle</label><select data-f="vehicle"><option value="">Choose…</option>' + opts.map(function (o) { return '<option' + (o === shown ? ' selected' : '') + '>' + esc(o) + '</option>'; }).join('') + '</select>' +
      (shown === 'Other' ? '<input data-f="vehicleOther" value="' + esc(f.vehicleOther || '') + '" placeholder="Type it" autocomplete="off">' : '') +
      '';
  }
  function startForm(preview) {
    var f = draft().start, w = D.startWarnings(f), test = testNow() || preview;
    if (C && !f.vehicle) { f.vehicle = D.VEHICLES.filter(function (v) { return !/^(personal car|own car)$/i.test(v); })[0]; A.save(); }   // default: office van
    return (C ? C.clockHtml() : '') + '<h2>' + (test ? 'Start TEST Route' : 'Start Route') + '</h2>' + (preview || testNow() ? '<div class="banner">TEST — this route is never posted or counted.</div>' : '') +
      '<p class="muted">Driver: <b>' + esc(me().full_name || me().name || me().email || '') + '</b></p>' +
      '<p class="muted">Fill this in before you leave, from your notebook / Flex screen.</p>' +
      sel('route', f.route, D.ROUTES, f.routeOther, 'Route') + vehSel(f) +
      inp('start_odometer', f.start_odometer, 'Starting mileage (odometer)', 'decimal', 'e.g. 74029.1') + inp('start_packages', f.start_packages, 'Total packages') +
      '<label>Totes / bags (color or label + packages in it)</label>' + (f.totes || []).map(function (x, i) {
        return '<div class="row"><input data-tote="' + i + '" data-k="label" value="' + esc(x.label || '') + '" placeholder="e.g. Black 473" autocomplete="off"><input data-tote="' + i + '" data-k="packages" value="' + esc(x.packages || '') + '" inputmode="numeric" placeholder="pkgs" style="max-width:6rem"></div>'; }).join('') +
      '<button class="ghost sm" type="button" data-drv="addtote">+ Add tote</button>' +
      inp('overflow_count', f.overflow_count, 'Overflow / loose bags (packages that did not fit in a tote)') + inp('start_stops', f.start_stops, 'Stops on Flex (optional)') +
      '<label>Note (optional)</label><textarea data-f="start_note" rows="2" maxlength="500">' + esc(f.start_note || '') + '</textarea>' +
      '<p class="muted" data-live style="color:#8a6d1f">' + esc(w.join(' ')) + '</p><p class="err" data-err hidden></p>' +
      '<button class="go big" type="button" data-drv="start"' + (D.validateStart(f, allowTest, preview).length ? ' disabled' : '') + '>' + (test ? 'Submit TEST Start Route' : 'Start Route') + '</button>';
  }
  function cardImg(src, alt) { return src ? '<img class="drvCardImg" alt="' + alt + '" src="' + src + '">' : ''; }
  function progressView(r) {
    var s = r.start;
    return (C ? C.clockHtml() : '') + '<h2>Route in progress — ' + esc(s.route_name) + (s.is_test ? ' <span class="tag off">TEST</span>' : '') + '</h2>' +
      '<p class="muted">Started ' + esc(A.shortTime(r.startedAt)) + ' · ' + esc(s.vehicle) + ' ' + syncText(r.startSync, r.err) + '</p>' +
      startReview(s, r.startedAt) + cardImg(r.startCard, 'Route Start card') +
      '<button class="go big" type="button" data-drv="toend">' + (s.is_test ? 'End of TEST route' : 'Finish route: delivered / returned / undeliverable') + '</button>' + (s.is_test ? cancelTestHtml() : '');
  }
  function finishBlocked(g, s) { if (D.validateFinish(g, s).length) return true; if (C) { var rc = C.reconcile(g, s); if (!rc.ok) return true; } return false; }
  function endForm(r) {
    var g = draft().finish, s = r.start, m = D.miles(s.start_odometer, g.end_odometer), c = D.finishCheck(g, s);
    return (C ? C.clockHtml() : '') + '<h2>Finish Route — ' + esc(s.route_name) + (s.is_test ? ' <span class="tag off">TEST</span>' : '') + '</h2>' +
      startReview(s, r.startedAt) +
      (r.finishSync === 'error' ? '<p class="err">' + esc(r.err || 'Not saved') + '</p>' : '') +
      inp('end_odometer', g.end_odometer, 'Ending mileage (odometer)', 'decimal') + '<p class="muted" data-miles>' + (m != null ? m + ' miles driven' : '') + '</p>' +
      inp('delivered_packages', g.delivered_packages, 'Packages delivered') + inp('returned_packages', g.returned_packages, 'Packages returned (0 if none)') +
      (C ? inp('undeliverable_packages', g.undeliverable_packages, 'Packages undeliverable (0 if none)') + '<label>Note (required if the counts do not add up to ' + esc(String(s.start_packages)) + ' loaded)</label><textarea data-f="reconcile_note" rows="2" maxlength="800">' + esc(g.reconcile_note || '') + '</textarea>' : '') +
      (D.whole(g.returned_packages) > 0 ? '<label>Why did they come back?</label><input data-f="returned_reasons" value="' + esc(g.returned_reasons || '') + '" placeholder="e.g. business closed, no access, wrong address" autocomplete="off">' : '') +
      inp('missing_packages', g.missing_packages, 'Missing packages (optional)') + inp('damaged_packages', g.damaged_packages, 'Damaged packages (optional)') +
      inp('successful_stops', g.successful_stops, 'Successful stops on Flex (optional)') + inp('unsuccessful_stops', g.unsuccessful_stops, 'Unsuccessful / problem stops (optional)') +
      '<label>Notes (optional; required if anything is missing or damaged)</label><textarea data-f="end_note" rows="2" maxlength="800">' + esc(g.end_note || '') + '</textarea>' +
      '<p class="muted" data-live>' + (c ? 'Check: ' + esc(c.text) : '') + '</p><p class="err" data-err hidden></p>' +
      '<div class="row"><button class="ghost" type="button" data-drv="back">Back</button><button class="ghost" type="button" data-drv="clearend">Clear form</button></div>' +
      '<button class="go big" type="button" data-drv="finish"' + (finishBlocked(g, s) ? ' disabled' : '') + '>' + (s.is_test ? 'Submit TEST Finish Route' : 'Finish Route') + '</button>' +
      looseHtml(g, s) + (s.is_test ? cancelTestHtml() : '');
  }
  // ---- Loose Thread close + Cancel test route (staged Dec 29, 2026; Jeff 6:02 PM CT) ----
  function looseHtml(g, s) {
    var off = D.countsOff(g, s, !!C), d = draft();
    var h = '<div data-loose-wrap' + (off ? '' : ' hidden') + ' style="margin-top:.6rem"><button class="ghost big" type="button" data-drv="loose" style="width:100%">Close with a Loose Thread</button>' +
      '<p class="muted" style="margin:.25rem 0">Numbers don\'t add up? Save it now — Marcia will check it.</p></div>';
    if (off && d.looseOpen) {
      var blanks = D.looseBlanks(g, !!C);
      h += '<div class="banner" data-loose-confirm role="dialog" aria-label="Close with a Loose Thread"><b>Close with a Loose Thread?</b>' +
        '<p class="muted">Your numbers are saved exactly as entered' + (blanks.length ? '. Blank counts will be saved as 0' : '') + '. Marcia will check the delivery numbers later.</p>' +
        '<label>What happened? (optional)</label><textarea data-f="loose_thread_reason" rows="2" maxlength="500">' + esc(d.looseReason || '') + '</textarea>' +
        '<div class="row"><button class="go" type="button" data-drv="loosesave">Save &amp; close route</button><button class="ghost" type="button" data-drv="looseback">Go back</button></div></div>';
    }
    return h;
  }
  function cancelTestHtml() {
    var d = draft();
    var h = '<button class="ghost" type="button" data-drv="canceltest" style="margin-top:.6rem;width:100%">Cancel test route</button>';
    if (d.cancelAsk) h += '<div class="banner" data-cancel-confirm role="dialog" aria-label="Cancel test route"><b>Cancel this TEST route?</b><p class="muted">It is removed from this phone. Real routes and hours are not touched.</p>' +
      '<div class="row"><button class="navy" type="button" data-drv="canceltestyes">Yes, cancel test route</button><button class="ghost" type="button" data-drv="canceltestno">Go back</button></div></div>';
    return h;
  }
  function isTestRoute(r) { return !!(r && (r.preview || (r.start && r.start.is_test))); }
  function queueCancel(r, why) {
    var d = db(); d.routeCancels = d.routeCancels || [];
    if (r.startSync !== 'pending' || r.route_id) d.routeCancels.push({ cid: r.cid, route_id: r.route_id && r.route_id !== 'practice' ? r.route_id : '', email: r.email, why: why, sync: 'pending' });
    d.routes.splice(d.routes.indexOf(r), 1);
    d.routeCanceled = d.routeCanceled || {}; d.routeCanceled[r.cid] = Date.now();   // route_today must not bring it back before the server hears
    var dr = d.routeDrafts && d.routeDrafts[r.email]; if (dr) { dr.finish = {}; dr.endOpen = false; dr.looseOpen = false; dr.cancelAsk = false; dr.looseReason = ''; }
  }
  function clearStaleTests() {   // on app load / paint: TEST routes left open from an earlier CT day are cleared
    var d = db(), today = WT.dateKey(Date.now()), n = 0;
    (d.routes || []).slice().forEach(function (r) { if (isTestRoute(r) && D.staleTest(r, today)) { queueCancel(r, 'stale'); n++; } });
    if (n) { A.save(); A.flash('A TEST route left open from an earlier day was cleared.'); setTimeout(function () { sync(); }, 0); }
    return n;
  }
  function doneList(preview) {
    var rs = mine().filter(function (r) { return today(r) && (!isOpen(r) || r.startSync === 'error') && !!r.preview === !!preview; });
    if (!rs.length) return '';
    return '<h2 style="margin-top:1rem">Today’s routes</h2><ul class="pl">' + rs.map(function (r) {
      var sv = r.server || {}, t = sv.end_post_text || sv.start_post_text || '';
      return '<li><b>' + esc(r.start.route_name) + '</b>' + (r.start.is_test ? ' <span class="tag off">TEST</span>' : '') + ' · ' + esc(A.shortTime(r.startedAt)) + (r.finishedAt ? '–' + esc(A.shortTime(r.finishedAt)) : '') +
        (sv.miles ? ' · ' + esc(sv.miles) + ' mi' : '') + (r.finish && r.finish.loose_thread ? ' <span class="tag na">Loose Thread — Marcia will check</span>' : '') + ' ' + syncText(r.finishSync || r.startSync, r.err) + (sv.end_post_status ? ' <span class="muted">' + esc(D.postLabel(sv.end_post_status)) + '</span>' : '') +
        (r.startSync === 'error' ? '<div class="row"><button class="ghost sm" type="button" data-drv="edit" data-cid="' + esc(r.cid) + '">Fix &amp; resend</button><button class="ghost sm" type="button" data-drv="discard" data-cid="' + esc(r.cid) + '">Discard</button></div>' : '') +
        cardImg(r.finishCard, 'Route Finished card') + (t ? '<details><summary class="muted">What gets posted</summary><pre style="white-space:pre-wrap;font-size:.8rem">' + esc(t) + '</pre></details>' : '') + '</li>'; }).join('') + '</ul>';
  }
  function body(preview) {
    var open = mine().filter(function (r) { return isOpen(r) && !!r.preview === !!preview && r.startSync !== 'error'; })[0];
    if (open) {
      var routeTest = !!open.start.is_test, modeTest = testNow() || !!preview;
      if (modeTest !== routeTest) return '<h2>Route in progress — ' + esc(open.start.route_name) + (routeTest ? ' <span class="tag off">TEST</span>' : '') + '</h2><p class="muted">' +
        (routeTest ? 'You have a TEST route open. Enter test mode to continue it, or cancel it to start real work.' : 'You have a real route open. Exit test mode to continue it.') + '</p>' + startReview(open.start, open.startedAt) +
        (routeTest ? cancelTestHtml() : '') + doneList(preview);
      return (draft().endOpen ? endForm(open) : progressView(open)) + doneList(preview);
    }
    return startForm(preview) + doneList(preview);   // v34: routes don't need a clock-in
  }
  function paint(el, preview, force) {
    if (!el) return; clearStaleTests(); var key = JSON.stringify([preview, onClock(), allowTest, mine().map(function (r) { return [r.cid, r.startSync, r.finishSync, !!r.finish, r.server && r.server.end_post_status]; })]);
    if (!force && el.dataset.k === key) return; el.dataset.k = key; el.innerHTML = body(preview);
  }
  function repaint(force) { for (var id in mounts) paint($(id), mounts[id], force); }
  function mount(id, preview) { mounts[id] = !!preview; paint($(id), !!preview, true); refresh(); sync(); }
  function holder(t) { var h = t.closest('[data-drvbox]'); return h ? { el: h, preview: h.dataset.drvbox === 'preview' } : null; }

  function live(el, open, f) {   // update miles / count check / tote warning without redrawing (keeps the keyboard up)
    var o = open && mine().filter(function (r) { return isOpen(r) && r.startSync !== 'error'; })[0], lv = el.querySelector('[data-live]'), mi = el.querySelector('[data-miles]');
    if (!open && lv) lv.textContent = D.startWarnings(f).join(' ');
    if (o && lv) { var c = D.finishCheck(f, o.start); lv.textContent = c ? 'Check: ' + c.text : ''; }
    if (o && mi) { var m = D.miles(o.start.start_odometer, f.end_odometer); mi.textContent = m != null ? m + ' miles driven' : ''; }
    var sb = el.querySelector('[data-drv="start"]'); if (sb && !open) sb.disabled = D.validateStart(f, allowTest, false).length > 0;
    var fb = el.querySelector('[data-drv="finish"]'); if (fb && o) { fb.disabled = finishBlocked(f, o.start); if (C && lv) { lv.textContent = 'Check: ' + C.reconcile(f, o.start).text; } }
    var lw = el.querySelector('[data-loose-wrap]'); if (lw && o) { var off = D.countsOff(f, o.start, !!C); lw.hidden = !off; if (!off && draft().looseOpen) { draft().looseOpen = false; var lc = el.querySelector('[data-loose-confirm]'); if (lc) lc.remove(); } }
  }
  document.addEventListener('input', function (ev) {
    var t = ev.target, h = holder(t); if (!h) return;
    var open = mine().some(function (r) { return isOpen(r) && !!r.preview === h.preview && r.startSync !== 'error'; }), d = draft(), f = open ? d.finish : d.start;
    if (t.dataset.tote) f.totes[+t.dataset.tote][t.dataset.k] = t.value; else if (t.dataset.f === 'loose_thread_reason') d.looseReason = t.value; else if (t.dataset.f) f[t.dataset.f] = t.value;
    A.save(); live(h.el, open, f);
    if (t.tagName === 'SELECT' || (t.dataset.f === 'returned_packages' && (D.whole(f.returned_packages) > 0) !== !!h.el.querySelector('[data-f=returned_reasons]'))) { var y = window.scrollY, f2 = t.dataset.f; paint(h.el, h.preview, true); window.scrollTo(0, y); var n = h.el.querySelector('[data-f="' + f2 + '"]'); if (n && n.tagName === 'INPUT' && n.type !== 'radio') { n.focus(); try { n.setSelectionRange(n.value.length, n.value.length); } catch (e) {} } }
  });
  document.addEventListener('click', function (ev) {
    var b = ev.target.closest('[data-drv]'); if (!b) return; var h = holder(b); if (!h) return; var a = b.dataset.drv, d = draft();
    var err = function (list) { var p = h.el.querySelector('[data-err]'); if (p) { p.textContent = list.join(' '); p.hidden = !list.length; } if (list.length) A.flash(list[0], true); };
    if (a === 'addtote') { d.start.totes.push({}); A.save(); return paint(h.el, h.preview, true); }
    if (a === 'toend') { d.endOpen = true; A.save(); return paint(h.el, h.preview, true); }
    if (a === 'back') { d.endOpen = false; A.save(); return paint(h.el, h.preview, true); }
    if (a === 'clearend') { if (!window.confirm('Clear the end-route form? Starting numbers stay. Anything you typed here and have not submitted will be erased.')) return; d.finish = {}; A.save(); return paint(h.el, h.preview, true); }
    if (a === 'start') {
      if (C && !d.start.vehicle) d.start.vehicle = D.VEHICLES.filter(function (v) { return !/^(personal car|own car)$/i.test(v); })[0];
      var e = D.validateStart(d.start, allowTest, h.preview); if (e.length) return err(e);
      var r = { cid: D.newRouteId(window.crypto), email: me().email, preview: h.preview, startedAt: new Date().toISOString(), start: D.startPayload(d.start, allowTest, h.preview, testNow()), startSync: 'pending', finish: null };
      if (window.WTPrefill) { var pf = window.WTPrefill.record(d.start, r.start); if (pf) r.start.prefill = pf; }   // v32: what Hub filled vs what is sent (log only)
      if (C && !r.preview) { try { r.startCard = C.startCard(r, me().full_name || me().name || ''); } catch (x) {} }
      db().routes.push(r); d.start = { totes: [{}, {}, {}], vehicle: d.start.vehicle, vehicleOther: d.start.vehicleOther }; d.finish = {}; d.endOpen = false; A.save();
      A.flash('Route started at ' + A.shortTime(r.startedAt) + (r.start.is_test ? ' (TEST)' : '') + '.'); paint(h.el, h.preview, true); return sync();
    }
    if (a === 'finish') {
      var o = mine().filter(function (x) { return isOpen(x) && !!x.preview === h.preview && x.startSync !== 'error'; })[0]; if (!o) return;
      var e2 = D.validateFinish(d.finish, o.start); if (e2.length) return err(e2);
      if (C) { var rc0 = C.reconcile(d.finish, o.start); if (!rc0.ok) return err([rc0.text]); }
      o.finish = D.finishPayload(d.finish); if (C) { o.finish.undeliverable_packages = D.whole(d.finish.undeliverable_packages); o.finish.reconcile_note = String(d.finish.reconcile_note || '').trim().slice(0, 800); }
      o.finishedAt = new Date().toISOString(); o.finishSync = 'pending'; o.err = ''; d.finish = {}; d.endOpen = false;
      if (C && !o.preview) { try { o.finishCard = C.finishCard(o, me().full_name || me().name || ''); } catch (x) {} }
      A.save();
      var m = D.miles(o.start.start_odometer, o.finish.end_odometer); A.flash('Route finished — ' + m + ' miles.'); paint(h.el, h.preview, true); return sync();
    }
    if (a === 'loose') { d.looseOpen = true; A.save(); return paint(h.el, h.preview, true); }
    if (a === 'looseback') { d.looseOpen = false; A.save(); return paint(h.el, h.preview, true); }
    if (a === 'loosesave') {
      var ol = mine().filter(function (x) { return isOpen(x) && !!x.preview === h.preview && x.startSync !== 'error'; })[0]; if (!ol) return;
      if (!D.countsOff(d.finish, ol.start, !!C)) { d.looseOpen = false; A.save(); return paint(h.el, h.preview, true); }
      var le = D.looseErrors(d.finish, ol.start); if (le.length) return err(le);
      ol.finish = D.loosePayload(d.finish, ol.start, !!C, d.looseReason);
      ol.finishedAt = new Date().toISOString(); ol.finishSync = 'pending'; ol.err = ''; d.finish = {}; d.endOpen = false; d.looseOpen = false; d.looseReason = '';
      if (C && !ol.preview) { try { ol.finishCard = C.finishCard(ol, me().full_name || me().name || ''); } catch (x) {} }
      A.save();
      A.flash('Route closed with a Loose Thread. Marcia will check the delivery numbers.'); paint(h.el, h.preview, true); return sync();
    }
    if (a === 'canceltest' || a === 'canceltestno') { d.cancelAsk = a === 'canceltest'; A.save(); return paint(h.el, h.preview, true); }
    if (a === 'canceltestyes') {
      var ot = mine().filter(function (x) { return isOpen(x) && !!x.preview === h.preview && (x.startSync !== 'error' || isTestRoute(x)); })[0];
      d.cancelAsk = false;
      if (!ot || !isTestRoute(ot)) { A.save(); return paint(h.el, h.preview, true); }   // never on real routes
      queueCancel(ot, 'driver');
      A.save(); A.flash('Test route canceled.'); paint(h.el, h.preview, true); return sync();
    }
    var rr = mine().filter(function (x) { return x.cid === b.dataset.cid; })[0]; if (!rr) return;
    if (a === 'discard' && !window.confirm('Discard this route? It was not saved on the server.')) return;
    db().routes.splice(db().routes.indexOf(rr), 1);
    if (a === 'edit') { var s = rr.start; d.start = { route: D.ROUTES.indexOf(s.route_name) >= 0 ? s.route_name : 'Other', routeOther: s.route_name, vehicle: D.VEHICLES.indexOf(s.vehicle) >= 0 ? s.vehicle : 'Other', vehicleOther: s.vehicle,
      start_odometer: s.start_odometer, start_packages: s.start_packages, totes: s.totes.length ? s.totes : [{}], overflow_count: s.overflow_count, start_stops: s.start_stops, start_note: s.start_note }; if (rr.finish) d.finish = rr.finish; }
    A.save(); repaint(true);
  });

  function call(body) { var s = db().session || {}; body.appKey = S.PUNCH_APP_KEY; body.sessionToken = s.token; return A.api(body); }
  function canSend() { var s = db().session; return s && !s.authNeeded && !s.mustChangePassword && A.endpointReady() && (me().role === 'driver' || me().role === 'admin'); }
  function handle(r, j, kind) {
    if (j.ok) { r.server = j.route; r.route_id = j.route.route_id; r[kind + 'Sync'] = 'synced'; r.err = ''; return true; }
    if (j.authError) { A.authLost(); return false; }
    if (/Unknown action/i.test(j.error || '')) { r[kind + 'Sync'] = 'waiting'; return false; }
    if (j.mustChangePassword) return false;
    r[kind + 'Sync'] = 'error'; r.err = j.error || 'Not saved'; if (kind === 'finish') draft().finish = Object.assign({}, r.finish); A.flash('Route not saved: ' + r.err, true); return true;
  }
  function sync() {
    if (busy || !canSend()) return Promise.resolve(); busy = true;
    var jobs = [];
    mine().forEach(function (r) {
      jobs.push(function () {
        if (r.startSync === 'synced' || r.startSync === 'error') return true;
        return call(Object.assign({ action: C && !r.preview ? 'route_card_start' : 'route_start', client_route_id: r.cid, started_at_utc: r.startedAt, card_png: r.startCard || undefined }, r.start)).then(function (j) { return handle(r, j, 'start'); });
      });
      jobs.push(function () {
        if (!r.finish || r.startSync !== 'synced' || r.finishSync === 'synced' || r.finishSync === 'error') return true;
        return call(Object.assign({ action: C && !r.preview ? 'route_card_finish' : 'route_finish', route_id: r.route_id, client_route_id: r.cid, finished_at_utc: r.finishedAt, card_png: r.finishCard || undefined }, r.finish)).then(function (j) { return handle(r, j, 'finish'); });
      });
    });
    (db().routeCancels || []).forEach(function (c) {
      jobs.push(function () {
        if (c.sync !== 'pending' || c.email !== me().email) return true;
        return call({ action: 'route_test_cancel', client_route_id: c.cid, route_id: c.route_id || undefined, why: c.why }).then(function (j) {
          if (j.ok || /not a TEST route|Route not found/i.test(j.error || '') || /Unknown action/i.test(j.error || '')) { c.sync = 'done'; return true; }
          if (j.authError) { A.authLost(); return false; }
          return true;
        });
      });
    });
    var chain = Promise.resolve(true);
    jobs.forEach(function (job) { chain = chain.then(function (ok) { return ok ? Promise.resolve(job()).catch(function () { return false; }) : false; }); });
    return chain.then(fin, fin);
    function fin() { busy = false; if (db().routeCancels) db().routeCancels = db().routeCancels.filter(function (c) { return c.sync === 'pending'; }); A.save(); repaint(); }
  }
  function refresh() {   // learn allow_test and post status; recover an open route if this phone lost it
    if (!canSend() || Date.now() - lastToday < 30000) return; lastToday = Date.now();
    call({ action: 'route_today' }).then(function (j) {
      if (!j.ok) return; allowTest = j.allow_test !== false;
      if (window.WTPrefill) window.WTPrefill.take(j);   // v32: today's Hub list (only when the server sends it)
      (j.routes || []).forEach(function (sv) {
        if (sv.status === 'canceled' || (db().routeCanceled && db().routeCanceled[sv.client_route_id])) return;
        var r = mine().filter(function (x) { return x.cid === sv.client_route_id; })[0];
        if (!r) { r = { cid: sv.client_route_id, email: me().email, preview: me().role === 'admin', startedAt: sv.started_at_utc, startSync: 'synced', route_id: sv.route_id,
          start: { route_name: sv.route_name, vehicle: sv.vehicle, start_odometer: sv.start_odometer, start_packages: sv.start_packages, totes: [], is_test: sv.is_test }, finish: null }; db().routes.push(r); }
        r.server = sv; r.route_id = sv.route_id; if (sv.status === 'finished' && !r.finish) { r.finish = {}; r.finishSync = 'synced'; r.finishedAt = sv.finished_at_utc; }
      });
      var wk = Date.now() - 8 * 864e5; db().routes = db().routes.filter(function (r) { return Date.parse(r.startedAt) > wk || isOpen(r) || r.startSync !== 'synced' || (r.finish && r.finishSync !== 'synced'); });
      A.save(); repaint();
    }, function () {});
  }
  A.on('render', function (sc) {
    var el = $('drvCard'); if (!el) return;
    var show = sc === 'app' && me().role === 'driver'; el.hidden = !show; if (show) { mounts.drvCard = false; paint(el, false); refresh(); }
  });
  A.on('visible', function () { lastToday = 0; refresh(); sync(); });
  window.addEventListener('online', function () { sync(); });
  setInterval(function () { sync(); }, 60000);
  window.WTDriver = { mount: mount, sync: sync, refresh: function () { lastToday = 0; refresh(); },
    testShift: function () { return testNow(); } };
})();
