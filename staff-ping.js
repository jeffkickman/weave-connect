/* Weave Time — on-the-clock location pings for Jeff's live view.
   Only while signed in as an employee, on the clock (working / lunch / break), and the app is open on screen.
   Adaptive: low-accuracy / cached positions for routine pings; less often when still; none when the page is hidden or the person is clocked out.
   High-accuracy GPS is used only at punches (staff.js). Coordinates go to the private sheet; nothing about location is shown on this screen. */
(function (root) {
  'use strict';
  var EVERY_MS = 3 * 60 * 1000, STILL_MS = 10 * 60 * 1000, MOVE_M = 80, CHECK_EVERY_MS = 30 * 1000;
  var GEO_OPTS = { enableHighAccuracy: false, timeout: 20000, maximumAge: 120000 };
  var NOTICE = "While you're clocked in, your location is shared with Jeff.";
  function haversineM(a, b) {
    if (!a || !b || a.lat == null || b.lat == null) return Infinity;
    var R = 6371000, to = Math.PI / 180, dLat = (b.lat - a.lat) * to, dLng = (b.lng - a.lng) * to;
    var s = Math.sin(dLat / 2), t = Math.sin(dLng / 2);
    var h = s * s + Math.cos(a.lat * to) * Math.cos(b.lat * to) * t * t;
    return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
  }
  function cfgOf(o) {
    var c = (o && o.cfg) || {};
    var everyMin = c.every_min > 0 ? c.every_min : 3, stillMin = c.still_min > 0 ? c.still_min : 10;
    return { everyMs: everyMin * 60000, stillMs: stillMin * 60000, moveM: c.move_m > 0 ? c.move_m : MOVE_M };
  }
  function pingIntervalMs(o) { var c = cfgOf(o); return o.stationary ? c.stillMs : c.everyMs; }
  function movedSince(prev, curr, meters) { return haversineM(prev, curr) > (meters == null ? MOVE_M : meters); }
  function pingDue(o) {
    if (!o.signedIn || (o.role === 'admin' && !o.testClock) || o.mustChange || o.authNeeded) return false;
    if (!o.visible || o.state === 'off' || !o.state) return false;
    if (o.unsupported || o.denied || o.inFlight) return false;
    return !o.lastMs || (o.now - o.lastMs) >= pingIntervalMs(o);
  }
  var api = { pingDue: pingDue, pingIntervalMs: pingIntervalMs, movedSince: movedSince, haversineM: haversineM,
    PING_EVERY_MS: EVERY_MS, PING_STILL_MS: STILL_MS, MOVE_M: MOVE_M, GEO_OPTS: GEO_OPTS, NOTICE: NOTICE };
  if (typeof module !== 'undefined' && module.exports) { module.exports = api; return; }
  root.WTPing = api;

  var A = root.WTApp; if (!A) return;
  var S = A.settings, lastMs = 0, lastFix = null, stationary = false, inFlight = false, denied = false, unsupported = false;
  function myState() { var e = A.me(); return e ? WT.stateOf(WT.modePunches(WT.forOwner(A.db().punches, e.email), A.inTestMode && A.inTestMode())) : 'off'; }
  function cfg() { var t = A.db().v14 && A.db().v14.totals && A.db().v14.totals.ping; return t || {}; }
  function inputs() {
    var s = A.db().session || {}, e = s.employee || {};
    return { signedIn: !!s.token, role: e.role, testClock: !!A.db().adminTestClock, mustChange: !!s.mustChangePassword, authNeeded: !!s.authNeeded,
      visible: document.visibilityState !== 'hidden', state: myState(), unsupported: unsupported, denied: denied, inFlight: inFlight,
      lastMs: lastMs, now: Date.now(), stationary: stationary, cfg: cfg() };
  }
  function tick() {
    if (myState() === 'off') { lastFix = null; stationary = false; lastMs = 0; return; }
    if (!pingDue(inputs()) || !A.endpointReady() || !navigator.geolocation) return;
    inFlight = true; lastMs = Date.now();
    navigator.geolocation.getCurrentPosition(function (p) {
      var tok = A.db().session && A.db().session.token; if (!tok) { inFlight = false; return; }
      var fix = { lat: +p.coords.latitude, lng: +p.coords.longitude };
      var c = cfgOf({ cfg: cfg() });
      stationary = !!(lastFix && !movedSince(lastFix, fix, c.moveM));
      lastFix = fix;
      A.api({ action: 'location_ping', appKey: S.PUNCH_APP_KEY, sessionToken: tok, timestamp_utc: new Date().toISOString(),
        latitude: +p.coords.latitude.toFixed(6), longitude: +p.coords.longitude.toFixed(6), accuracy_m: Math.round(p.coords.accuracy), location_status: 'ok' })
        .then(function (j) { inFlight = false; if (j && /Unknown action/i.test(j.error || '')) unsupported = true; },
              function () { inFlight = false; });
    }, function (e) { inFlight = false; if (e && e.code === 1) denied = true; }, GEO_OPTS);
  }
  function notice() {
    var el = document.getElementById('locNote'); if (!el) return;
    var s = A.db().session, e = s && s.employee, show = !!(e && (e.role !== 'admin' || A.db().adminTestClock) && myState() !== 'off');
    el.textContent = show ? NOTICE : ''; el.hidden = !show;
  }
  A.on('render', function (sc) { if (sc === 'app') { notice(); setTimeout(tick, 1500); } });
  A.on('visible', function () { setTimeout(tick, 1500); });
  setInterval(tick, CHECK_EVERY_MS);
})(typeof window !== 'undefined' ? window : this);
