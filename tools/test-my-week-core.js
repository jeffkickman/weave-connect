// Unit tests for my-week-core.js (shift grouping, long-shift flag, route merge, payday checks). node tools/test-my-week-core.js
const assert = require('assert'), WT = require('../staff-core.js'), W = require('../my-week-core.js');
let n = 0; const t = (name, f) => { f(); n++; console.log('ok -', name); };
const P = (type, iso, extra) => Object.assign({ punch_id: type + iso, type, ts: new Date(iso).toISOString(), syncStatus: 'synced', status: 'active', onsite_status: 'onsite' }, extra || {});
const fmt = ms => new Date(ms).toISOString();
const dayLabel = k => k;

t('normal shift with unpaid lunch and paid break', () => {
  const ps = [P('clock_in', '2026-11-24T15:49:00Z'), P('lunch_start', '2026-11-24T18:00:00Z'), P('lunch_end', '2026-11-24T18:30:00Z'),
    P('break_start', '2026-11-24T20:00:00Z'), P('break_end', '2026-11-24T20:10:00Z'), P('clock_out', '2026-11-25T00:35:00Z')];
  const s = W.shifts(ps, Date.parse('2026-11-25T03:00:00Z'), WT);
  assert.strictEqual(s.length, 1); const x = s[0];
  assert(!x.open && !x.long && !x.issue);
  assert.strictEqual(x.lunchMin, 30); assert.strictEqual(x.breakMin, 10);
  assert.strictEqual(x.paidMin, 8 * 60 + 46 - 30);   // 8h46 total minus unpaid lunch
  assert.strictEqual(W.lastClosed(s), x); assert.strictEqual(W.openShift(s), null);
});
t('Kaeori pattern: clock-in Wed 10:42, open through Thanksgiving -> long open shift flagged, never closed by us', () => {
  const ps = [P('clock_in', '2026-11-25T16:42:00Z')];
  const now = Date.parse('2026-11-27T15:13:00Z');
  const s = W.shifts(ps, now, WT), o = W.openShift(s);
  assert(o && o.open && o.long && o.durH > 46 && o.end === null);
  assert.strictEqual(ps.length, 1, 'input untouched');
  const ck = W.checks({ WT, fmt, dayLabel, shifts: s, routes: [], driver: true, pending: 0, now, today: '2026-11-27', ws: '2026-11-22', we: '2026-11-28' });
  assert(ck.some(c => c.level === 'warn' && /forgot to clock out/.test(c.text)), JSON.stringify(ck));
  assert(!ck.some(c => c.level === 'ok'));
});
t('13 h shift is not flagged; 14 h is', () => {
  const a = W.shifts([P('clock_in', '2026-11-27T12:00:00Z')], Date.parse('2026-11-28T01:00:00Z'), WT)[0];
  const b = W.shifts([P('clock_in', '2026-11-27T12:00:00Z')], Date.parse('2026-11-28T02:00:00Z'), WT)[0];
  assert(!a.long && b.long);
});
t('Marcia pattern: closed 24 h shift -> warn as missed clock-out', () => {
  const ps = [P('clock_in', '2026-11-27T20:23:00Z'), P('clock_out', '2026-11-28T20:31:00Z'), P('clock_in', '2026-11-28T20:32:00Z'), P('clock_out', '2026-11-28T23:01:00Z')];
  const now = Date.parse('2026-11-29T00:00:00Z'), s = W.shifts(ps, now, WT);
  assert.strictEqual(s.length, 2); assert(s[0].long && !s[0].open && !s[1].long);
  const ck = W.checks({ WT, fmt, dayLabel, shifts: s, routes: [], driver: false, pending: 0, now, today: '2026-11-28', ws: '2026-11-22', we: '2026-11-28' });
  assert(ck.some(c => c.level === 'warn' && /missed clock-out/.test(c.text)));
});
t('stray punch without clock-in and double clock-in are flagged', () => {
  const s = W.shifts([P('lunch_start', '2026-11-24T18:00:00Z'), P('clock_in', '2026-11-24T19:00:00Z'), P('clock_in', '2026-11-24T21:00:00Z'), P('clock_out', '2026-11-24T22:00:00Z')], Date.parse('2026-11-25T00:00:00Z'), WT);
  assert.deepStrictEqual(s.map(x => x.issue), ['no_clock_in', 'clocked_in_again', '']);
  const ck = W.checks({ WT, fmt, dayLabel, shifts: s, routes: [], driver: false, pending: 0, now: Date.now(), today: 'x', ws: '2026-11-22', we: '2026-11-28' });
  assert.strictEqual(ck.filter(c => c.level === 'warn').length, 2);
});
t('pending punches and synced flag', () => {
  const s = W.shifts([P('clock_in', '2026-11-24T15:00:00Z'), P('clock_out', '2026-11-24T20:00:00Z', { syncStatus: 'pending' })], Date.parse('2026-11-25T00:00:00Z'), WT);
  assert(!s[0].synced);
  const ck = W.checks({ WT, fmt, dayLabel, shifts: s, routes: [], driver: false, pending: 1, now: Date.now(), today: 'x', ws: '2026-11-22', we: '2026-11-28' });
  assert(ck.some(c => /still only on this phone/.test(c.text)));
});
t('clean week -> single ok line', () => {
  const s = W.shifts([P('clock_in', '2026-11-24T15:00:00Z'), P('clock_out', '2026-11-24T20:00:00Z')], Date.parse('2026-11-25T00:00:00Z'), WT);
  const ck = W.checks({ WT, fmt, dayLabel, shifts: s, routes: [], driver: false, pending: 0, now: Date.parse('2026-11-25T00:00:00Z'), today: '2026-11-24', ws: '2026-11-22', we: '2026-11-28' });
  assert.strictEqual(ck.length, 1); assert.strictEqual(ck[0].level, 'ok');
});
t('routes: phone + server merge, server numbers win, other people/TEST/preview/other weeks dropped', () => {
  const local = [
    { cid: 'a', email: 'm@x', startedAt: '2026-11-27T20:40:00Z', start: { route_name: '3 Notch', start_packages: 26 }, startSync: 'synced', finish: { delivered_packages: 27 }, finishSync: 'synced' },
    { cid: 'b', email: 'm@x', startedAt: '2026-11-27T21:51:00Z', start: { route_name: '3 Notch', start_packages: 8 }, startSync: 'pending', finish: null },
    { cid: 't', email: 'm@x', startedAt: '2026-11-27T21:00:00Z', start: { route_name: 'R', start_packages: 1, is_test: true }, startSync: 'synced', finish: null },
    { cid: 'p', email: 'm@x', preview: true, startedAt: '2026-11-27T21:00:00Z', start: { route_name: 'R' }, finish: null },
    { cid: 'o', email: 'k@x', startedAt: '2026-11-27T21:00:00Z', start: { route_name: 'R' }, finish: null },
    { cid: 'old', email: 'm@x', startedAt: '2026-11-20T21:00:00Z', start: { route_name: 'R' }, finish: null }];
  const server = [{ client_route_id: 'b', employee_email: 'm@x', date_ct: '2026-11-27', route_name: '3 Notch', start_packages: '8', delivered_packages: '8', status: 'finished', started_at_utc: '2026-11-27T21:51:00Z', is_test: false },
    { client_route_id: 'c', employee_email: 'm@x', date_ct: '2026-11-28', route_name: '3 Notch', start_packages: '10', delivered_packages: '', status: 'started', started_at_utc: '2026-11-28T20:39:00Z', is_test: false }];
  const r = W.normRoutes(local, server, 'm@x', '2026-11-22', '2026-11-28', WT, false);
  assert.deepStrictEqual(r.map(x => x.id), ['a', 'b', 'c']);
  assert(r[1].finished && r[1].delivered === 8 && !r[1].onPhone);
  assert(!r[2].finished && r[2].delivered === null);
  const tot = W.routeTotals(r);
  assert.deepStrictEqual(tot, { routes: 3, finished: 2, startPk: 44, delivered: 35 });
  assert.deepStrictEqual(W.normRoutes(local, [], 'm@x', '2026-11-22', '2026-11-28', WT, true).map(x => x.id), ['t']);
});
t('driver checks: missing finish card, route without clock-in, clock-in without route (info only)', () => {
  const s = W.shifts([P('clock_in', '2026-11-27T20:00:00Z'), P('clock_out', '2026-11-27T23:00:00Z'), P('clock_in', '2026-11-24T15:00:00Z'), P('clock_out', '2026-11-24T20:00:00Z')], Date.parse('2026-11-29T00:00:00Z'), WT);
  const routes = [{ id: 'x', date: '2026-11-27', name: 'Route 9', finished: false }, { id: 'y', date: '2026-11-28', name: '1009', finished: true }];
  const ck = W.checks({ WT, fmt, dayLabel, shifts: s, routes, driver: true, pending: 0, now: Date.parse('2026-11-29T00:00:00Z'), today: '2026-11-28', ws: '2026-11-22', we: '2026-11-28' });
  assert(ck.some(c => c.level === 'warn' && /Route 9.*no end-of-route count/.test(c.text)));
  assert(ck.some(c => c.level === 'warn' && /2026-11-28.*no clock-in/.test(c.text)));
  assert(ck.some(c => c.level === 'info' && /No route card on 2026-11-24/.test(c.text)));
});
t('stop time validation', () => {
  assert(W.stopTimeProblem(NaN, 10, 20)); assert(W.stopTimeProblem(5, 10, 20)); assert(W.stopTimeProblem(25, 10, 20));
  assert.strictEqual(W.stopTimeProblem(15, 10, 20), '');
});
t('break cap (v20): off by default; when the server supports it, minutes past 15 per break are unpaid', () => {
  const ps = [P('clock_in', '2026-11-30T14:00:00Z'), P('break_start', '2026-11-30T15:00:00Z'), P('break_end', '2026-11-30T15:25:00Z'), P('clock_out', '2026-11-30T17:00:00Z')];
  const now = Date.parse('2026-11-30T18:00:00Z');
  assert.strictEqual(WT.weekSummary(ps, '2026-11-29', now).totals.netHours, 3);
  WT.CONFIG.BREAK_CAP_ON = true;
  try {
    const s = WT.weekSummary(ps, '2026-11-29', now);
    assert.strictEqual(s.totals.unpaidBreakMinutes, 10); assert.strictEqual(s.totals.breakMinutes, 25); assert.strictEqual(s.totals.netHours, 2.83);
    const sh = W.shifts(ps, now, WT)[0]; assert.strictEqual(sh.unpaidBreakMin, 10); assert.strictEqual(sh.paidMin, 170);
    const old = [P('clock_in', '2026-11-27T14:00:00Z'), P('break_start', '2026-11-27T15:00:00Z'), P('break_end', '2026-11-27T15:30:00Z'), P('clock_out', '2026-11-27T16:00:00Z')];
    assert.strictEqual(WT.weekSummary(old, '2026-11-22', now).totals.netHours, 2, 'breaks before the cap date stay paid');
  } finally { WT.CONFIG.BREAK_CAP_ON = false; }
});
console.log(n + ' my-week-core tests passed');
