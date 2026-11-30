/* Weave Time — "My week" + shift-check logic (pure functions, no DOM). Used by my-week.js and tests (node: tools/test-my-week-core.js).
   Read-only: nothing here changes a punch or a route. It only groups what is already saved and points out what looks incomplete. */
(function (root) {
  'use strict';
  var LONG_SHIFT_H = 14;   // an open shift this long gets the "Did you forget to clock out?" prompt (flag only, never auto-closed)

  function num(v) { var n = Number(v); return v === '' || v === null || v === undefined || isNaN(n) ? null : n; }

  // Group sorted punches into shifts: clock_in ... clock_out. Each shift: {start, end|null, open, paidMin, lunchMin, breakMin, hours, durH, long, synced, corrected, offsite, punches, issue}
  function shifts(punches, nowMs, WT) {
    var s = WT.sortPunches(punches || []), out = [], cur = null;
    function close(c, endMs) {
      var open = endMs === null, iv = WT.intervals(c.punches, open ? nowMs : null), m = { work: 0, lunch: 0, 'break': 0, breakx: 0 };
      iv.list.forEach(function (x) { m[x.kind] += (x.e - x.s) / 60000; });
      var cfg = WT.CONFIG, paid = m.work + (cfg.BREAK_PAID ? m['break'] : 0) + (cfg.LUNCH_PAID ? m.lunch : 0);
      var durH = ((open ? nowMs : endMs) - c.start) / 3600000;
      return { start: c.start, end: open ? null : endMs, open: open, paidMin: Math.round(paid), lunchMin: Math.round(m.lunch), breakMin: Math.round(m['break'] + m.breakx), unpaidBreakMin: Math.round(m.breakx),
        hours: Math.round(paid / 60 * 100) / 100, durH: Math.round(durH * 100) / 100, long: durH >= LONG_SHIFT_H,
        synced: c.punches.every(function (p) { return p.syncStatus === 'synced'; }),
        corrected: c.punches.some(function (p) { return p.status === 'edited'; }),
        offsite: c.punches.filter(function (p) { return WT.onsiteStatus(p) === 'offsite'; }).length,
        punches: c.punches, issue: c.issue || '' };
    }
    s.forEach(function (p) {
      var t = Date.parse(p.ts);
      if (p.type === 'clock_in') {
        if (cur) { cur.issue = 'clocked_in_again'; out.push(close(cur, t)); }
        cur = { start: t, punches: [p] };
      } else if (cur) {
        cur.punches.push(p);
        if (p.type === 'clock_out') { out.push(close(cur, t)); cur = null; }
      } else {
        out.push({ start: t, end: t, open: false, paidMin: 0, lunchMin: 0, breakMin: 0, hours: 0, durH: 0, long: false, synced: p.syncStatus === 'synced',
          corrected: p.status === 'edited', offsite: 0, punches: [p], issue: 'no_clock_in' });
      }
    });
    if (cur) out.push(close(cur, null));
    return out;
  }
  function openShift(list) { var l = list[list.length - 1]; return l && l.open ? l : null; }
  function lastClosed(list) { for (var i = list.length - 1; i >= 0; i--) if (!list[i].open && !list[i].issue) return list[i]; return null; }

  // Merge this person's routes from the phone (driver.js records) and the server (route_today rows). Server numbers win. TEST/preview kept apart.
  function normRoutes(local, server, email, ws, we, WT, wantTest) {
    var by = {}, order = [];
    function put(id, o) { if (!id) return; if (!by[id]) { by[id] = {}; order.push(id); } var t = by[id]; for (var k in o) if (o[k] !== null && o[k] !== undefined && o[k] !== '') t[k] = o[k]; }
    (local || []).forEach(function (r) {
      if (r.email !== email || r.preview || !r.startedAt) return;
      var st = r.start || {}, fin = r.finish || null;
      put(r.cid, { id: r.cid, date: WT.dateKey(Date.parse(r.startedAt)), startedMs: Date.parse(r.startedAt), name: st.route_name || 'Route', startPk: num(st.start_packages),
        delivered: fin ? num(fin.delivered_packages) : null, finished: !!fin && r.finishSync !== 'error', isTest: !!st.is_test, finPending: !!fin && r.finishSync !== 'synced', onPhone: r.startSync !== 'synced' || (!!fin && r.finishSync !== 'synced') });
    });
    (server || []).forEach(function (r) {
      if (r.employee_email && r.employee_email !== email) return;
      var id = r.client_route_id || r.route_id;
      put(id, { id: id, date: r.date_ct || (r.started_at_utc ? WT.dateKey(Date.parse(r.started_at_utc)) : ''), startedMs: Date.parse(r.started_at_utc) || null, name: r.route_name,
        startPk: num(r.start_packages), delivered: num(r.delivered_packages), isTest: r.is_test === true || r.is_test === 'TRUE' });
      if (!by[id]) return;
      if (r.status === 'finished') by[id].finished = true;
      by[id].onPhone = !!by[id].finPending && r.status !== 'finished';   // on the server = start saved; finished there = finish saved too
    });
    return order.map(function (id) { var r = by[id]; r.finished = !!r.finished; r.onPhone = !!r.onPhone; if (r.delivered === undefined) r.delivered = null; if (r.startPk === undefined) r.startPk = null; return r; }).filter(function (r) { return r.date >= ws && r.date <= we && !!r.isTest === !!wantTest; })
      .sort(function (a, b) { return (a.startedMs || 0) - (b.startedMs || 0); });
  }
  function routeTotals(routes) {
    var t = { routes: routes.length, finished: 0, startPk: 0, delivered: 0 };
    routes.forEach(function (r) { if (r.finished) t.finished++; t.startPk += r.startPk || 0; if (r.finished) t.delivered += r.delivered || 0; });
    return t;
  }

  // "Check before payday" list. Each item {level:'warn'|'info'|'ok', text}. Never claims a number it doesn't have.
  function checks(o) {
    var out = [], WT = o.WT, fmt = o.fmt;   // fmt(ms) -> "Wed Nov 25, 10:42 AM"
    var days = {};
    (o.shifts || []).forEach(function (s) {
      if (s.issue === 'no_clock_in') out.push({ level: 'warn', text: WT.TYPES[s.punches[0].type] + ' at ' + fmt(s.start) + ' has no clock-in before it. Ask the office to fix it.' });
      if (s.issue === 'clocked_in_again') out.push({ level: 'warn', text: 'You clocked in again at ' + fmt(s.end) + ' without clocking out of the shift that started ' + fmt(s.start) + '.' });
      if (s.open && s.long) out.push({ level: 'warn', text: 'Your shift has been open since ' + fmt(s.start) + ' (' + Math.floor(s.durH) + ' h). If you forgot to clock out, tap “I forgot to clock out” on the Clock tab.' });
      else if (!s.open && s.long) out.push({ level: 'warn', text: 'The shift that started ' + fmt(s.start) + ' ran ' + Math.floor(s.durH) + ' h. That looks like a missed clock-out — ask the office to correct it.' });
      if (!s.issue) { var a = s.start, b = s.end || o.now; while (a <= b) { days[WT.dateKey(a)] = 1; a += 864e5; } days[WT.dateKey(b)] = 1; }
    });
    if (o.pending) out.push({ level: 'warn', text: o.pending + ' punch' + (o.pending === 1 ? ' is' : 'es are') + ' still only on this phone. Open the app with signal and they send by themselves.' });
    if (o.driver) {
      var routeDays = {};
      (o.routes || []).forEach(function (r) {
        routeDays[r.date] = 1;
        if (!r.finished) out.push({ level: r.date === o.today ? 'info' : 'warn', text: r.name + ' (' + o.dayLabel(r.date) + ') has no end-of-route count yet (packages delivered / returned)' + (r.date === o.today ? ' — fill it in when you finish.' : '.') });
        if (!days[r.date]) out.push({ level: 'warn', text: 'Route card on ' + o.dayLabel(r.date) + ' (' + r.name + ') but no clock-in that day.' });
      });
      Object.keys(days).sort().forEach(function (d) {
        if (d >= o.ws && d <= o.we && !routeDays[d]) out.push({ level: 'info', text: 'No route card on ' + o.dayLabel(d) + '. If you drove that day, add a Start Route card next time.' });
      });
    }
    if (!out.some(function (x) { return x.level === 'warn'; })) out.unshift({ level: 'ok', text: 'Nothing needs fixing in your punches this week.' });
    return out;
  }
  // Is a typed "I actually stopped at" time sensible for this open shift?
  function stopTimeProblem(stopMs, shiftStart, nowMs) {
    if (!stopMs || isNaN(stopMs)) return 'Pick the time you actually stopped working.';
    if (stopMs <= shiftStart) return 'That is before you clocked in.';
    if (stopMs > nowMs) return 'That time has not happened yet.';
    return '';
  }

  var api = { LONG_SHIFT_H: LONG_SHIFT_H, shifts: shifts, openShift: openShift, lastClosed: lastClosed, normRoutes: normRoutes, routeTotals: routeTotals, checks: checks, stopTimeProblem: stopTimeProblem };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.WTW = api;
})(this);
