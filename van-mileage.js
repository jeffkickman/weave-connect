/* Weave Time v23 — company van mileage (needs server 15.2). Drivers only.
   Clock In:  pick the van (last one is already picked) + type the start odometer -> Clock In.   "No company van" skips it.
   Clock Out: type the end odometer (filled in from today's End Route if it matches) -> Clock Out.
   The reading rides along with the punch itself (no extra wait, works offline). Odd readings are warned about, never blocked.
   The optional odometer photo is uploaded later in the background. Stays hidden until the server answers van_list. */
(function () {
  'use strict';
  var A = window.WTApp, D = window.WTD; if (!A || !window.WT) return;
  var $ = function (id) { return document.getElementById(id); }, esc = A.esc, S = A.settings;
  var LIST_MAX_AGE = 30 * 60000, loading = false, pending = null, warnedFor = '', photoBusy = false;
  function db() { var d = A.db(); d.vanPhotos = d.vanPhotos || []; return d; }
  function me() { return A.me() || {}; }
  function isDriver() { var e = me(); return (e.roles || [e.role]).indexOf('driver') !== -1; }
  function session() { var s = db().session; return s && !s.authNeeded && !s.mustChangePassword && A.endpointReady() ? s : null; }
  function call(body) { var s = session(); return s ? A.api(Object.assign({ appKey: S.PUNCH_APP_KEY, sessionToken: s.token }, body)) : Promise.reject(new Error('offline')); }
  function cache() { var c = db().vans; return c && c.email === me().email ? c : null; }
  function on() { var c = cache(); return !!(c && c.ok && c.vans && c.vans.length && isDriver()); }   // no active vans -> no van step
  function test() { return !!(A.inTestMode && A.inTestMode()); }
  function num(v) { return D && D.odo ? D.odo(v) : (/^\d{1,7}(\.\d)?$/.test(String(v || '').replace(/,/g, '').trim()) ? +String(v).replace(/,/g, '') : NaN); }
  function fmt(n) { return n === '' || n == null || isNaN(n) ? '' : Number(n).toLocaleString('en-US', { maximumFractionDigits: 1 }); }

  // ---- van list: cached on the phone; refreshed in the background (never while someone is waiting to punch) ----
  function load(force) {
    var c = cache(); if (loading || !session() || !isDriver() || (!force && c && Date.now() - c.at < LIST_MAX_AGE)) return;
    loading = true;
    call({ action: 'van_list' }).then(function (j) {
      loading = false;
      if (j && j.ok) db().vans = { email: me().email, at: Date.now(), ok: true, vans: j.vans || [], my_last_van_id: j.my_last_van_id || '', open: j.open || null, gap: j.gap_flag_miles || 25, trip: j.trip_flag_miles || 400 };
      else if (j && /unknown action/i.test(j.error || '')) db().vans = { email: me().email, at: Date.now(), ok: false };   // server not on 15.2 yet: feature stays hidden
      A.save();
    }, function () { loading = false; });
  }
  function vans() { var c = cache(); return (c && c.vans) || []; }
  function vanBy(id) { return vans().filter(function (v) { return v.van_id === id; })[0] || null; }
  function openShift() {   // the van this shift started on (this phone first, then the server's view)
    var s = db().vanShift; if (s && s.email === me().email && !!s.isTest === test()) return s;
    var c = cache(), o = c && c.open; if (o && !!o.is_test === test()) return { van_id: o.van_id, van_name: o.van_name, start_odometer: o.start_odometer, server: true };
    return null;
  }
  function lastPick() { var l = db().vanLast; var id = (l && l.email === me().email && l.van_id) || (cache() || {}).my_last_van_id || ''; return id === 'none' || vanBy(id) ? id : ''; }
  function routeEndToday(vanName) {   // End Route reading from today, same van -> offered as the clock-out reading
    var today = WT.dateKey(Date.now()), rs = (db().routes || []).filter(function (r) { return r.email === me().email && r.finish && r.finish.end_odometer && r.startedAt && WT.dateKey(Date.parse(r.startedAt)) === today && r.start && r.start.vehicle === vanName; });
    return rs.length ? rs[rs.length - 1].finish.end_odometer : '';
  }

  // ---- the one-step panel ----
  function intercept(type, preset) {
    if (!on() || (type !== 'clock_in' && type !== 'clock_out')) return false;
    if (type === 'clock_out') { var os = openShift(); if (!os) return false; pending = { type: type, preset: preset, van_id: os.van_id, van_name: os.van_name, start: os.start_odometer, odo: routeEndToday(os.van_name) }; }
    else pending = { type: type, preset: preset, van_id: lastPick(), odo: '' };
    warnedFor = ''; paint(); return true;
  }
  function chips() {
    return vans().map(function (v) { return '<button type="button" class="' + (pending.van_id === v.van_id ? 'navy' : 'ghost') + ' sm" data-van="' + esc(v.van_id) + '">' + esc(v.display_name) + '</button>'; }).join(' ') +
      ' <button type="button" class="' + (pending.van_id === 'none' ? 'navy' : 'ghost') + ' sm" data-van="none">No company van</button>';
  }
  function check() {   // -> { warn: text|'' }  (warnings only; the driver can always save)
    var p = pending, r = num(p.odo), v = vanBy(p.van_id), c = cache() || {};
    if (p.type === 'clock_in') {
      if (!v || isNaN(r) || v.last_odometer === '' || v.last_odometer == null) return '';
      if (r < v.last_odometer - 0.5) return 'That is lower than the last reading for ' + v.display_name + ' (' + fmt(v.last_odometer) + '). Check the number.';
      if (r - v.last_odometer > (c.gap || 25)) return 'That is ' + fmt(r - v.last_odometer) + ' miles more than the last reading (' + fmt(v.last_odometer) + '). Check the number.';
      return '';
    }
    var s = num(p.start); if (isNaN(r) || isNaN(s)) return '';
    if (r < s) return 'That is lower than your start reading (' + fmt(s) + '). Check the number.';
    if (r - s > (c.trip || 400)) return fmt(r - s) + ' miles is a lot for one shift. Check the number.';
    return '';
  }
  function paint() {
    var el = $('vanPanel'); if (!el) return;
    if (!pending) { el.hidden = true; el.innerHTML = ''; return; }
    var p = pending, inn = p.type === 'clock_in', v = vanBy(p.van_id), needOdo = !inn || (p.van_id && p.van_id !== 'none');
    var hint = inn ? (v && v.last_odometer !== '' ? 'Last reading: ' + fmt(v.last_odometer) : '') : (p.start !== '' && p.start != null ? 'Start: ' + fmt(p.start) : '');
    var miles = !inn && !isNaN(num(p.odo)) && !isNaN(num(p.start)) && num(p.odo) >= num(p.start) ? Math.round((num(p.odo) - num(p.start)) * 10) / 10 + ' miles this shift' : '';
    var w = needOdo ? check() : '';
    el.innerHTML = '<h2>' + (inn ? 'Which van?' : esc(p.van_name || 'Company van') + ' — end mileage') + '</h2>' +
      (inn ? '<div class="row" style="flex-wrap:wrap;gap:.4rem">' + chips() + '</div>' : '') +
      (needOdo ? '<label for="vanOdo">' + (inn ? 'Start' : 'End') + ' odometer</label><input id="vanOdo" inputmode="decimal" autocomplete="off" enterkeyhint="done" value="' + esc(p.odo) + '" placeholder="e.g. 41250">' +
        '<p class="muted" id="vanHint">' + esc(hint) + (miles ? ' · ' + esc(miles) : '') + '</p>' +
        '<p class="warnbox" id="vanWarn"' + (w ? '' : ' hidden') + '>' + esc(w) + '</p>' +
        '<label class="ghost sm" style="display:inline-block;cursor:pointer">' + (p.photoKey ? '✓ Photo added' : 'Odometer photo (optional)') + '<input id="vanPhoto" type="file" accept="image/*" capture="environment" hidden></label>' : '') +
      '<div class="row"><button class="ghost" type="button" data-vanact="cancel">Cancel</button><button class="go big" type="button" data-vanact="go">' + (test() ? 'Submit TEST ' : '') + WT.TYPES[p.type] + '</button></div>' +
      (!inn ? '<p><button class="ghost sm" type="button" data-vanact="skip">I can’t read it now (the office will be told)</button></p>' : '');
    el.hidden = false;
    var i = $('vanOdo'); if (i && document.activeElement !== i) { try { el.scrollIntoView({ block: 'center' }); i.focus(); } catch (e) {} }
  }
  function refreshHint() {   // update hint/warning while typing without rebuilding the input (keeps the keypad up)
    var p = pending; if (!p) return; var w = check(), wb = $('vanWarn'), h = $('vanHint');
    if (wb) { wb.hidden = !w; wb.textContent = w; }
    if (!w) { var fl = $('flash'); if (fl && /Tap again/.test(fl.textContent)) fl.hidden = true; }
    if (h && p.type === 'clock_out' && !isNaN(num(p.odo)) && !isNaN(num(p.start)) && num(p.odo) >= num(p.start)) h.textContent = 'Start: ' + fmt(p.start) + ' · ' + (Math.round((num(p.odo) - num(p.start)) * 10) / 10) + ' miles this shift';
  }
  function go(skip) {
    var p = pending; if (!p) return;
    var inn = p.type === 'clock_in', none = inn && p.van_id === 'none';
    if (inn && !p.van_id) return A.flash('Pick the van (or "No company van").', true);
    var r = num(p.odo);
    if (!none && !skip && isNaN(r)) return A.flash('Type the ' + (inn ? 'start' : 'end') + ' odometer (numbers only, e.g. 41250).', true);
    var w = none || skip ? '' : check();
    if (w && warnedFor !== p.van_id + '|' + p.odo) { warnedFor = p.van_id + '|' + p.odo; refreshHint(); return A.flash(w + ' Tap again to save it as is.', true); }
    var extra = none ? { none: true } : { van_id: p.van_id, odometer: skip || isNaN(r) ? '' : String(r), photoKey: p.photoKey || '' };
    if (inn) db().vanLast = { email: me().email, van_id: p.van_id };
    pending = null; paint(); A.save();
    A.punchWith(p.type, p.preset, extra);
  }
  A.on('punched', function (rec) {
    if (!rec) return;
    if (rec.van && rec.van.van_id && rec.van.odometer !== '' && !rec.isTest) { var cv = vanBy(rec.van.van_id); if (cv) cv.last_odometer = +rec.van.odometer; }   // keep the "last reading" check right before the next refresh
    if (rec.type === 'clock_in' && rec.van && rec.van.van_id) {
      var v = vanBy(rec.van.van_id);
      db().vanShift = { email: me().email, van_id: rec.van.van_id, van_name: v ? v.display_name : rec.van.van_id, start_odometer: rec.van.odometer, punch_id: rec.punch_id, isTest: !!rec.isTest, at: rec.ts };
      prefillRoute(db().vanShift);
    }
    if (rec.type === 'clock_out') { db().vanShift = null; var c = cache(); if (c) c.open = null; }
    if (rec.van && rec.van.photoKey) db().vanPhotos.push({ key: rec.van.photoKey, punch_id: rec.punch_id, email: me().email, tries: 0 });
    A.save(); setTimeout(sendPhotos, 4000); setTimeout(function () { load(true); }, 6000);
  });
  function prefillRoute(s) {   // Start Route form: same van + same start odometer, so nobody types it twice
    var d = db(), k = me().email; if (!D || !k) return;
    d.routeDrafts = d.routeDrafts || {}; d.routeDrafts[k] = d.routeDrafts[k] || { start: { totes: [{}, {}, {}] }, finish: {} };
    var f = d.routeDrafts[k].start || (d.routeDrafts[k].start = { totes: [{}, {}, {}] });
    if (s.van_name) { if (D.VEHICLES.indexOf(s.van_name) !== -1) { f.vehicle = s.van_name; f.vehicleOther = ''; } else { f.vehicle = 'Other'; f.vehicleOther = s.van_name; } }
    if (s.start_odometer !== '' && !f.start_odometer) f.start_odometer = s.start_odometer;
    A.save(); A.render();
  }
  // ---- photos: sent after the punch reaches the server; kept in IndexedDB so they survive offline / restarts ----
  function sendPhotos() {
    var q = db().vanPhotos.filter(function (x) { return x.email === me().email; }); if (photoBusy || !q.length || !session() || !window.WTMedia) return;
    var x = q[0], synced = (db().punches || []).some(function (p) { return p.punch_id === x.punch_id && p.syncStatus === 'synced'; });
    if (!synced) return;
    photoBusy = true;
    WTMedia.store.get(x.key).then(function (blob) {
      if (!blob) return { ok: true, gone: true };
      return WTMedia.b64(blob).then(function (b) { return call({ action: 'van_odo_photo', punch_id: x.punch_id, client_id: x.key, photo_b64: b }); });
    }).then(function (j) {
      photoBusy = false; x.tries++;
      if (j && (j.ok || x.tries >= 20)) { WTMedia.store.del(x.key); db().vanPhotos = db().vanPhotos.filter(function (y) { return y !== x; }); A.save(); if (db().vanPhotos.length) setTimeout(sendPhotos, 1000); }
      else A.save();
    }, function () { photoBusy = false; });
  }
  document.addEventListener('click', function (ev) {
    var b = ev.target.closest('[data-van]'); if (b && pending) { pending.van_id = b.dataset.van; pending.odo = (($('vanOdo') || {}).value || pending.odo); warnedFor = ''; return paint(); }
    var a = ev.target.closest('[data-vanact]'); if (!a || !pending) return;
    if (a.dataset.vanact === 'cancel') { var ty = pending.type; pending = null; paint(); return A.flash((ty === 'clock_in' ? 'Not clocked in' : 'Not clocked out') + ' — nothing saved.', true); }
    if (a.dataset.vanact === 'go') return go(false);
    if (a.dataset.vanact === 'skip') return go(true);
  });
  document.addEventListener('input', function (ev) { if (ev.target.id === 'vanOdo' && pending) { pending.odo = ev.target.value; refreshHint(); } });
  document.addEventListener('keydown', function (ev) { if (ev.target.id === 'vanOdo' && ev.key === 'Enter') { ev.preventDefault(); go(false); } });
  document.addEventListener('change', function (ev) {
    if (ev.target.id !== 'vanPhoto' || !pending || !ev.target.files || !ev.target.files[0] || !window.WTMedia) return;
    var p = pending, key = WTMedia.newId('VP');
    WTMedia.prepare(ev.target.files[0]).then(function (x) { return WTMedia.store.put(key, x.upload); }).then(function () { if (pending === p) { p.photoKey = key; p.odo = (($('vanOdo') || {}).value || p.odo); paint(); } }, function () { A.flash('Could not keep that photo on this phone. You can clock in without it.', true); });
  });
  A.on('render', function (sc) { if (sc !== 'app') { pending = null; paint(); return; } load(false); });
  A.on('visible', function () { load(false); sendPhotos(); });
  setInterval(sendPhotos, 60000);
  window.WTVan = { intercept: intercept, load: load, openShift: openShift };
})();
