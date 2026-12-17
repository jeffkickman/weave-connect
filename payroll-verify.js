/*! © 2026 Jeffery Watson / Watson Agency LLC. All rights reserved. Proprietary and confidential. */
/* weave-fp: build=v15.7-v34 owner=Jeffery Watson / Watson Agency LLC */
/* Weave Payroll check, redesigned (v15.6 / v33). Lazy-loaded by payroll-gate.js; never on the clock-in path.
   ONE SCREEN PER PERSON: their weekly pay line in plain English, then only the days that need a look (days with no work are checked for you and
   tucked into one line). One "Week looks right" button clears the person. Routes only show when file and Weave disagree. Questions are short.
   Anything Marcia checks or changes leaves the "To review" list at once and goes to a collapsed "Solved" section (still editable).
   Every tap saves at once (Saved ✓); a local queue retries when offline. No pay math here (Weekly Payroll recalculates); hints never change anything. */
(function () {
  'use strict';
  var A = window.WTApp; if (!A) return;
  var esc = A.esc, S = A.settings;
  function fresh() { return { el: null, opts: {}, weeks: null, weekId: '', w: null, err: '', view: 'review', cur: '', curIx: 0, units: [], q: {}, drafts: {}, noteOpen: {}, edit: '', dayOpen: '', open: {}, ccards: {}, save: 'saved', flushing: false, retry: 0, loadedAt: 0, wn: null, wnTimer: 0, qv: 0, confirm: false, clock: null }; }
  var st = fresh();
  var css = document.createElement('style');
  css.textContent = '.pv{font-size:1.05rem;color:#111}main:has(.pv){max-width:1100px}.pv h2{margin:.2rem 0 .4rem}.pv button{margin:0;touch-action:manipulation}' +
    '.pv-top{position:sticky;top:0;z-index:6;background:#fff;padding:.5rem 0 .4rem;border-bottom:2px solid #0B1F3A}.pv-big{font-size:1.7rem;font-weight:800;line-height:1.1}.pv-big small{font-size:1rem;font-weight:600;color:#555}' +
    '.pv-chips{display:flex;flex-wrap:wrap;gap:.35rem;margin-top:.3rem}.pv-chip{border-radius:999px;padding:.15rem .6rem;font-weight:700;font-size:.9rem;background:#eef1f5;color:#223}.pv-chip.fix{background:#e1ebfb;color:#1d4a99}.pv-chip.cant{background:#fbe0e0;color:#a11818}.pv-chip.ok{background:#e1f3e7;color:#1a6b34}' +
    '.pv-bar{height:12px;background:#e6e9ee;border-radius:7px;overflow:hidden;margin-top:.35rem}.pv-bar i{display:block;height:100%;background:#1f7a3a;transition:width .25s}.pv-saved{float:right;font-size:.9rem;font-weight:700;color:#1f7a3a}.pv-saved.sav{color:#666}.pv-saved.off{color:#a11818}' +
    '.pv-tabs{display:flex;gap:.4rem;margin:.5rem 0}.pv-tabs button{flex:1;padding:.6rem .2rem;font-size:1rem}' +
    '.pvc{margin:.6rem 0 5.5rem}.pvc-head{border:2px solid #0B1F3A;border-radius:12px;padding:.7rem .8rem;background:#f4f7fb}.pvc-title{font-size:1.5rem;font-weight:800}.pvc-sub{font-size:1.05rem;color:#334;margin-top:.1rem}.pvc-meta{font-size:.85rem;color:#667;margin-top:.25rem}' +
    '.pvc-items{display:grid;grid-template-columns:1fr;gap:.8rem;margin-top:.8rem}@media (min-width:900px){.pvc-items{grid-template-columns:1fr 1fr}.pvc-wide{grid-column:1/3}}' +
    '.pvi{border:2px solid #cfd5dd;border-radius:12px;padding:.7rem;background:#fff}.pvi.ok{border-color:#1f7a3a;background:#f0faf3}.pvi.fix{border-color:#2457a6;background:#eff5ff}.pvi.cant{border-color:#c0392b;background:#fff3f1}.pvi.hot{border-color:#b8860b}.pvi.self{background:#f5f5f5}' +
    '.pvi-lab{font-size:.95rem;font-weight:700;color:#445}.pvi-val{font-size:1.9rem;font-weight:800;margin:.1rem 0}.pvi-sub{font-size:.95rem;color:#445;margin:.1rem 0}.pvi-warn{color:#b45309;font-weight:800}' +
    '.pv-btn3{display:grid;grid-template-columns:repeat(3,1fr);gap:.4rem;margin-top:.6rem}.pv-btn3 button{min-height:3.3rem;font-size:1rem;font-weight:700;padding:.3rem .2rem;line-height:1.15}' +
    '.pv-btn3 .on-ok{background:#1f7a3a;color:#fff}.pv-btn3 .on-fix{background:#2457a6;color:#fff}.pv-btn3 .on-cant{background:#c0392b;color:#fff}' +
    '.pv-opts{display:grid;grid-template-columns:1fr;gap:.45rem;margin-top:.6rem}.pv-opts button{min-height:3.2rem;font-size:1rem;font-weight:700;text-align:left;padding:.5rem .7rem;line-height:1.2}.pv-opts .on-fix{background:#2457a6;color:#fff}' +
    '.pv-flag{display:inline-block;font-size:.75rem;font-weight:800;border-radius:6px;padding:.05rem .4rem;background:#fde2b8;color:#7a4b00;margin-left:.3rem;vertical-align:middle}.pv-flag.red{background:#f7d4d4;color:#8a1c1c}' +
    '.pv-hint{background:#fff7e0;border-left:5px solid #d9a400;border-radius:6px;padding:.4rem .6rem;margin-top:.5rem;font-size:.95rem}.pv-hint.red{background:#fdeaea;border-left-color:#c0392b}.pv-hint b{display:block;font-size:.8rem;color:#775;text-transform:uppercase;letter-spacing:.03em}' +
    '.pv-notev{background:#fff6d6;border-left:5px solid #c9a227;padding:.45rem .6rem;margin-top:.5rem;font-size:1rem;border-radius:4px}.pv-self{background:#eee;border:2px dashed #999;border-radius:8px;padding:.5rem;margin-top:.6rem;font-weight:700}' +
    '.pv-mk{font-weight:800;margin-top:.45rem}.pv-mk.ok{color:#1a6b34}.pv-mk.fix{color:#1d4a99}.pv-mk.cant{color:#a11818}' +
    '.pv-edit{border:2px solid #2457a6;border-radius:10px;padding:.6rem;margin-top:.6rem;background:#f6f9ff}.pv-edit label{display:block;font-size:.9rem;font-weight:700;margin:.5rem 0 .15rem}.pv-edit input,.pv-edit select,.pv-edit textarea{font-size:1.1rem;width:100%;box-sizing:border-box}' +
    '.pv-note textarea{width:100%;box-sizing:border-box;font-size:1.05rem;margin-top:.4rem}.pv-link{background:none;border:0;color:#2457a6;font-weight:700;padding:.5rem 0;font-size:1rem;text-decoration:underline;width:auto}' +
    '.pv-sugs{display:flex;flex-wrap:wrap;gap:.35rem;margin:.3rem 0}.pv-sugs button{background:#eef1f5;color:#223;border:1px solid #c7cdd6;border-radius:999px;font-size:.85rem;padding:.3rem .65rem;width:auto;font-weight:600}' +
    '.pv-quick{width:100%;min-height:3.4rem;font-size:1.1rem;font-weight:800;margin-top:.8rem}' +
    '.pv-nav{position:fixed;left:0;right:0;bottom:0;z-index:7;background:#fff;border-top:2px solid #0B1F3A;padding:.5rem .6rem;display:flex;gap:.5rem;justify-content:center}.pv-nav button{min-height:3.2rem;font-size:1.05rem;font-weight:800;flex:1;max-width:340px}.pv-nav .mid{flex:2}' +
    '.pv-pos{text-align:center;font-size:.85rem;color:#556;margin:.3rem 0}' +
    '.pv-row{display:flex;justify-content:space-between;align-items:center;gap:.5rem;border:1px solid #d6dbe2;border-radius:10px;padding:.65rem .8rem;margin:.35rem 0;background:#fff;width:100%;text-align:left;font-size:1.05rem}.pv-row.done{background:#f0faf3}.pv-row b{font-size:1.05rem}' +
    '.pv-sec{margin:1rem 0 .3rem;font-size:1.15rem;font-weight:800;border-bottom:2px solid #0B1F3A;padding-bottom:.2rem}.pv-sub{font-size:.9rem;color:#556}.pv-list{margin:.3rem 0 .3rem 1.1rem;padding:0}.pv-list li{margin:.2rem 0}' +
    '.pv-lock{background:#eaf6ee;border:2px solid #1f7a3a;border-radius:10px;padding:.7rem;font-weight:700}.pv-attest{width:100%;min-height:4rem;font-size:1.25rem;font-weight:800;margin-top:.8rem}.pv-wn textarea{width:100%;box-sizing:border-box;font-size:1.05rem}' +
    '.pv-modal{position:fixed;inset:0;background:rgba(0,0,0,.55);z-index:20;display:flex;align-items:center;justify-content:center;padding:1rem}.pv-modal>div{background:#fff;border-radius:14px;padding:1.2rem;max-width:460px;width:100%}.pv-modal button{min-height:3.2rem;font-size:1.1rem;font-weight:800;width:100%;margin-top:.5rem}.pv-pay td{padding:.2rem .5rem .2rem 0;vertical-align:top;font-size:1rem}' +
    '.pv-ovr{background:#fff0d9;border:2px solid #b8860b;border-radius:8px;padding:.35rem .5rem;margin-top:.4rem;font-size:.9rem;font-weight:700}.pv-rules{margin:.4rem 0;font-size:.95rem}.pv-rules summary{font-weight:800}' +
    '.pv-type{display:flex;gap:.4rem;margin-top:.5rem}.pv-type input{flex:1;font-size:1.05rem;min-width:0}.pv-type button{width:auto;padding:.4rem .9rem;font-weight:800}.pv-ans{font-size:.9rem;color:#1d4a99;font-weight:700;margin-top:.35rem}' +
    '.pc-panel{border:2px solid #7a4b00;border-radius:12px;background:#fffaf0;padding:.7rem;margin-top:.7rem}.pc-panel h4{margin:.1rem 0 .4rem;font-size:1.1rem}.pc-panel input,.pc-panel select{font-size:1.05rem;box-sizing:border-box;max-width:100%}' +
    '.pc-row{display:flex;justify-content:space-between;align-items:center;gap:.4rem;border-top:1px solid #e3d6b8;padding:.45rem 0;flex-wrap:wrap}.pc-row.gone{color:#999;text-decoration:line-through}.pc-row button{width:auto;padding:.35rem .7rem;font-size:.9rem}.pc-form{display:flex;gap:.4rem;flex-wrap:wrap;align-items:center;margin:.4rem 0}' +
    '@media (max-width:420px){.pv-tabs button{font-size:.9rem}.pvc-title{font-size:1.3rem}.pvi-val{font-size:1.7rem}.pv-btn3 button{font-size:.92rem}}';
  document.head.appendChild(css);
  css.textContent += '.pv-top .pv-big{font-size:1.5rem}.pv-big.clear{color:#1a6b34}.pv-sub2{font-size:.9rem;color:#556;margin-top:.15rem}' +
    '.pvr{display:grid;grid-template-columns:5.2rem 1fr;gap:.2rem .6rem;border:2px solid #cfd5dd;border-radius:12px;padding:.6rem .7rem;margin:.5rem 0;background:#fff}.pvr.warn{border-color:#b8860b;background:#fffaf0}.pvr.done{border-color:#cfe6d6;background:#f6fbf7}.pvr.auto{background:#f8f9fb;border-color:#e1e5ea}' +
    '.pvr-day{font-weight:800;font-size:1.05rem}.pvr-body{min-width:0}.pvr-val{font-size:1.15rem;font-weight:800}.pvr-wv{font-size:.9rem;color:#445}.pvr-act{grid-column:1/3}' +
    '.pv-ask{background:#fff7e0;border-left:5px solid #d9a400;border-radius:6px;padding:.35rem .55rem;margin-top:.4rem;font-size:1rem;font-weight:600}.pv-ask.red{background:#fdeaea;border-left-color:#c0392b}.pv-ask.q{background:#eaf1ff;border-left-color:#2457a6}' +
    '.pv-hold{background:#fff0d9;border:2px solid #b8860b;border-radius:10px;padding:.5rem .65rem;margin-top:.5rem;font-weight:700;font-size:1rem}.pv-jeff{background:#efe9fb;border:2px solid #6b4fb3;border-radius:10px;padding:.5rem .65rem;margin-top:.5rem;font-weight:700;font-size:1rem}.pv-tag{display:inline-block;font-size:.75rem;font-weight:800;border-radius:6px;padding:.05rem .4rem;background:#e6dcf8;color:#43307a;margin-left:.3rem}' +
    '.pv-sec2{margin:.9rem 0 .1rem;font-size:1.05rem;font-weight:800;color:#0B1F3A}.pv-det{margin:.6rem 0}.pv-det>summary{font-weight:800;cursor:pointer;padding:.5rem .2rem;font-size:1.02rem}.pv-det.good>summary{color:#1a6b34}' +
    '.pv-solved{margin:1.2rem 0 5.5rem;border-top:2px solid #0B1F3A;padding-top:.3rem}.pv-solved>summary{font-weight:800;font-size:1.15rem;cursor:pointer;padding:.5rem .2rem}.pv-sv{border:1px solid #d6dbe2;border-radius:10px;margin:.4rem 0;background:#f6fbf7;padding:0 .6rem}.pv-sv>summary{padding:.6rem 0;font-weight:700;cursor:pointer}' +
    '.pv-notes details{margin-top:.5rem}.pv-notes summary{font-size:.9rem;color:#556;cursor:pointer}.pv-clear{background:#eaf6ee;border:2px solid #1f7a3a;border-radius:12px;padding:1rem;font-size:1.2rem;font-weight:800;text-align:center;margin:.8rem 0}.pv-clear button{margin-top:.6rem;width:100%;min-height:3.4rem;font-size:1.1rem;font-weight:800}' +
    '.pv-wk{width:100%;min-height:3.8rem;font-size:1.25rem;font-weight:800;margin-top:.9rem}.pv-jbtn{width:100%;min-height:3rem;font-weight:800;margin-top:.5rem;background:#6b4fb3;color:#fff}.pv-more{margin-top:.5rem}';
  var FLAG = { missing: ['Blank in the file', 1], hold: ['Pay on hold', 1], rate_needed: ['Needs a rate', 1], differs: ['Doesn’t match Weave', 0], disputed: ['Disputed', 1], weave_only: ['Missing from the file', 1], question: ['Question', 1] };
  var KIND = { hours: 'Hours', packages: 'Packages', route: 'Route', rtpkg: 'Route total', pay: 'Weekly pay', choice: 'Question' };
  var PAYT = { per_package: 'Per package', hourly: 'Hourly', salary: 'Salary' };
  var JEFF_RE = /\b(pay rate|rate of pay|hourly rate|per.?package rate|new rate|raise|tax class|tax status|1099|w-?2|w-?4|classif|contractor|start date|salary|garnish|bonus)\b/i;
  var SUG = {
    hours: ['Hours match the Weave clock.', 'Corrected to the Weave clock hours.', 'Hours entered from the employee’s own report.', 'Checked with the employee about the missing clock-out.'],
    packages: ['Count matches the Hub screens.', 'Disputed packages not counted.', 'Count taken from the Weave route screens.'],
    route: ['Route confirmed with the driver.', 'Worked two routes this day.'],
    rtpkg: ['Total matches the Hub.', 'Total matches the driver counts.'],
    pay: ['Rate confirmed with Jeff.', 'Hours confirmed with the employee.', 'Waiting on a reply, will confirm later.'],
    choice: ['Confirmed with Jeff.', 'Confirmed with the driver.', 'Could not confirm yet, waiting on a reply.']
  };
  function body(b) { var s = A.db().session || {}; return Object.assign({ appKey: S.PUNCH_APP_KEY, sessionToken: s.token }, b); }
  function api(b) { return A.api(body(b)); }
  function isTest() { return !!st.opts.test; }
  function n(v, d) { return v === null || v === undefined || v === '' ? '—' : (d ? Number(v).toFixed(d) : String(v)); }
  function money(v) { return v === null || v === undefined ? '—' : '$' + Number(v).toFixed(2); }
  function flag(f) { var x = f === 'hold' ? null : FLAG[f]; return x ? '<span class="pv-flag' + (x[1] ? ' red' : '') + '">' + x[0] + '</span>' : ''; }
  function items() { return (st.w && st.w.items) || []; }
  function byId(id) { for (var i = 0, a = items(); i < a.length; i++) if (a[i].item_id === id) return a[i]; }
  function locked() { return !!(st.w && st.w.locked); }
  function myEid() { var e = (A.rawMe ? A.rawMe() : A.me()) || {}; return e.employee_id || ''; }
  function isSelf() { return false; }   // v15.3a: Marcia may verify her own rows (Jeff, 5:22 PM); Jeff and Beverly can override anything afterwards
  function ovr() { return !!(st.w && st.w.locked && st.w.can_override); }
  function editable() { return !locked() || ovr(); }
  function payTypeOf(it) { var r = ''; items().forEach(function (i) { if (i.kind === 'pay' && i.person_key === it.person_key) r = (i.mark && i.mark.corrected && i.mark.corrected.pay_type) || (i.loaded || {}).pay_type || ''; }); return r; }
  function openShift(it) { return /OPEN SHIFT/.test((it.loaded || {}).notes || ''); }
  function needsHours(it) { var l = it.loaded || {}; return it.kind === 'hours' && !it.mark && l.hours == null && ((payTypeOf(it) === 'hourly' && !/covered by weekly default/.test(l.notes || '')) || openShift(it)); }
  function actionable(it) { return !it.mark && !isSelf(it); }
  function dayLong(k) { var a = k.split('-').map(Number); return new Date(Date.UTC(a[0], a[1] - 1, a[2], 12)).toLocaleDateString('en-US', { timeZone: 'UTC', weekday: 'long', month: 'short', day: 'numeric' }); }
  function addDays(k, d) { var a = k.split('-').map(Number), x = new Date(Date.UTC(a[0], a[1] - 1, a[2] + d)); return x.toISOString().slice(0, 10); }
  function isAuto(it) { return !!(it.mark && it.mark.auto); }
  function unitOpen(u) { return u.items.some(function (i) { return !i.mark; }); }
  function openCount(u) { return u.items.filter(function (i) { return !i.mark; }).length; }
  function counts() {
    var t = 0, d = 0, c = 0, x = 0, a = 0, j = 0;
    items().forEach(function (i) { if (isAuto(i)) { a++; return; } t++; if (i.mark) { d++; if (i.mark.mark === 'corrected') c++; if (i.mark.mark === 'cant_verify') { x++; if (forJeff(i)) j++; } } });
    return { total: t, done: d, corrected: c, cant: x, left: t - d, auto: a, jeff: j, selfLeft: 0 };
  }
  function forJeff(it) { return !!(it.mark && it.mark.mark === 'cant_verify' && /^For Jeff/i.test(it.mark.note || '')); }
  function jeffOnly(it) {
    var l = it.loaded || {};
    if (it.kind === 'pay') return !!it.needs_note && (it.flag === 'rate_needed' || (l.rate == null && l.pay_type !== 'salary'));
    if (it.kind === 'choice') return /^(rate|tax|pay|jeff)/i.test(l.ask || '') || JEFF_RE.test(l.question || '');
    return false;
  }
  function dayShort(k) { var a = k.split('-').map(Number); return new Date(Date.UTC(a[0], a[1] - 1, a[2], 12)).toLocaleDateString('en-US', { timeZone: 'UTC', weekday: 'short', month: 'numeric', day: 'numeric' }).replace(',', ''); }

  // ----- units: one screen per person, one per route with a mismatch, one per question. Auto-verified lines never make a unit on their own. -----
  function buildUnits() {
    var order = [], by = {}, rorder = [], rt = {}, qs = [];
    items().forEach(function (i) {
      if (i.kind === 'choice') { qs.push({ key: 'q|' + i.item_id, type: 'q', name: (i.loaded || {}).question || i.person, items: [i], auto: [], days: {} }); return; }
      if (i.kind === 'rtpkg') { var rk = i.person_key; if (!rt[rk]) { rt[rk] = { key: 'r|' + rk, type: 'route', name: i.person, items: [], auto: [], days: {} }; rorder.push(rk); } (isAuto(i) ? rt[rk].auto : rt[rk].items).push(i); return; }
      if (!by[i.person_key]) { by[i.person_key] = { key: 'p|' + i.person_key, type: 'person', pk: i.person_key, name: i.person, items: [], auto: [], days: {}, pay: null }; order.push(i.person_key); }
      var u = by[i.person_key];
      if (i.kind === 'pay') u.pay = i; else (u.days[i.date] = u.days[i.date] || []).push(i);
      (isAuto(i) ? u.auto : u.items).push(i);
    });
    var out = [];
    order.forEach(function (k) { out.push(by[k]); });
    rorder.forEach(function (k) { if (rt[k].items.length) out.push(rt[k]); });
    st.routeAuto = rorder.reduce(function (s, k) { return s + rt[k].auto.length; }, 0);
    st.routeAutoDays = rorder.map(function (k) { return rt[k]; });
    qs.forEach(function (u) { out.push(u); });
    st.units = out;
  }
  function unitByKey(k) { for (var i = 0; i < st.units.length; i++) if (st.units[i].key === k) return st.units[i]; return null; }
  function openUnits() { return st.units.filter(unitOpen); }
  function solvedUnits() { return st.units.filter(function (u) { return u.items.length && !unitOpen(u); }); }
  function ensureCur() {
    var u = unitByKey(st.cur); if (u && unitOpen(u)) return u;
    var was = u, ix = u ? st.units.indexOf(u) : (st.curIx || 0), pick = null;
    for (var k = 0; k < st.units.length; k++) { var x = st.units[(ix + k) % st.units.length]; if (unitOpen(x)) { pick = x; break; } }
    if (was && A.flash && !st.quiet) A.flash('✓ ' + (was.type === 'q' ? 'Question' : was.name) + ' solved');
    st.cur = pick ? pick.key : ''; st.curIx = pick ? st.units.indexOf(pick) : 0; if (was || pick) st.needTop = true; return pick;
  }
  function unitDays(u) {
    var o = { open: [], checked: [], auto: [] };
    Object.keys(u.days).sort().forEach(function (dt) {
      var all = u.days[dt], real = all.filter(function (i) { return !isAuto(i); }), op = real.filter(function (i) { return !i.mark; });
      var d = { key: u.pk + '|' + dt, date: dt, all: all, real: real, open: op, u: u, weekly: all.some(function (i) { return isAuto(i) && /weekly pay line/.test(i.mark.note || ''); }) };
      if (op.length) o.open.push(d); else if (real.length) o.checked.push(d); else o.auto.push(d);
    });
    return o;
  }
  function findDay(key) {   // 'pk|date' -> day object
    var p = key.lastIndexOf('|'), pk = key.slice(0, p), dt = key.slice(p + 1);
    for (var i = 0; i < st.units.length; i++) if (st.units[i].pk === pk && st.units[i].days[dt]) { var all = st.units[i].days[dt]; return { key: key, date: dt, all: all, real: all.filter(function (x) { return !isAuto(x); }), open: all.filter(function (x) { return !isAuto(x) && !x.mark; }), u: st.units[i] }; }
    return null;
  }
  // ----- plain-English questions for a day / the weekly line. Read-only; computed from numbers already on the screen; nothing is ever changed by them -----
  function asksFor(list) {
    var out = [];
    function add(t, red) { if (out.every(function (x) { return x.t !== t; })) out.push({ t: t, red: !!red }); }
    list.forEach(function (i) {
      var l = i.loaded || {}, w = i.weave || {}, notes = l.notes || '';
      if (i.kind === 'hours') {
        if (needsHours(i)) return;   // the “how many hours?” question is shown with the box to type them
        if (/OPEN SHIFT/.test(notes)) add('Clocked in and never clocked out. Weave can’t tell the real hours. Please enter them.', true);
        else if (/Weave clock shows/.test(notes)) add('Weave shows more than 8 hours. Maybe a forgotten clock-out. Check the hours.');
        else if (l.hours == null && w.hours > 0) add('The file has no hours, but the Weave clock shows ' + Number(w.hours).toFixed(2) + ' h. How many hours did they work?');
        else if (l.hours != null && w.hours != null && Math.abs(l.hours - w.hours) > 0.25) add('The file says ' + Number(l.hours).toFixed(2) + ' h, the Weave clock says ' + Number(w.hours).toFixed(2) + ' h. Which is right?');
        else if (l.hours > 0 && (w.hours == null || w.hours === 0) && w.matched) add('The file says ' + Number(l.hours).toFixed(2) + ' h, but there are no Weave clock punches.');
      }
      if (i.kind === 'packages') {
        if (w.packages != null && l.packages != null && w.packages !== l.packages && (w.packages > 0 || l.packages > 0)) add('The file says ' + l.packages + ' packages, the Weave route screens say ' + w.packages + '.');
        else if (w.packages > 0 && !(l.packages > 0)) add('Weave route screens show ' + w.packages + ' packages. The file shows none.');
        if (l.packages_disputed > 0) add(l.packages_disputed + ' disputed packages are not counted. The same ones can show under two people, so answer the “who drove?” question once under Questions.');
      }
      if (i.kind === 'route') {
        var r = w.routes || [];
        if (r.length && l.route && r.map(function (x) { return String(x).toLowerCase().replace(/[^a-z0-9]/g, ''); }).indexOf(String(l.route).toLowerCase().replace(/[^a-z0-9]/g, '')) === -1) add('The file says route ' + l.route + ', the Weave route screens say ' + r.join(', ') + '.');
        else if (!l.route && r.length) add('Weave route screens show route ' + r.join(', ') + '. The file shows none.');
      }
      if (i.kind === 'rtpkg' && w.packages != null && l.packages != null && w.packages !== l.packages) add('The file says ' + l.packages + ' packages on this route, the Weave route screens say ' + w.packages + '.');
      else if (i.kind === 'rtpkg' && i.flag === 'weave_only') add('Weave route screens show ' + w.packages + ' packages. The file shows none.');
      else if (i.kind === 'rtpkg' && i.flag === 'missing') add('The file has a blank package count for this route.');
      if (i.kind === 'pay') {
        if (l.rate == null && l.pay_type !== 'salary') add('There is no pay rate in the file. Only Jeff sets rates.', true);
        var days = 0; items().forEach(function (x) { if (x.kind === 'hours' && x.person_key === i.person_key) days += (x.loaded || {}).hours || 0; });
        if (l.hours != null && days > 0 && Math.abs(days - l.hours) > 0.25) add('The days add up to ' + days.toFixed(2) + ' h, but the weekly line says ' + Number(l.hours).toFixed(2) + ' h.');
        if (w.week_hours != null && l.hours != null && w.week_hours > 0 && Math.abs(w.week_hours - l.hours) > 0.25) add('The Weave clock total is ' + Number(w.week_hours).toFixed(2) + ' h, the weekly line says ' + Number(l.hours).toFixed(2) + ' h.');
        else if (w.week_hours > 0 && l.hours == null) add('The Weave clock shows ' + Number(w.week_hours).toFixed(2) + ' h this week. The weekly line has no hours.');
        if (l.status === 'not_in_file') add('This person is not in the payroll file' + (w.week_hours > 0 ? ' but clocked ' + Number(w.week_hours).toFixed(2) + ' h in Weave' : '') + '. Should they be paid this week?', w.week_hours > 0);
      }
    });
    return out;
  }
  function asksHtml(list) { return asksFor(list).map(function (x) { return '<div class="pv-ask' + (x.red ? ' red' : '') + '">' + esc(x.t) + '</div>'; }).join(''); }
  function fileNotes(list) {   // notes written by Weekly Payroll (bot text): tucked away, never in the way
    var seen = {}, out = []; list.forEach(function (i) { var t = (i.loaded || {}).notes; if (t && !seen[t] && t !== 'not in payroll file, verify 0' && t !== 'no activity, verify 0' && !/^not in payroll file, verify \$0$/.test(t)) { seen[t] = 1; out.push(t); } }); return out;
  }
  function notesHtml(list) { var ns = fileNotes(list); return ns.length ? '<div class="pv-notes"><details><summary>Notes from Weekly Payroll (' + ns.length + ')</summary>' + ns.map(function (t) { return '<div class="pv-notev">' + esc(t) + '</div>'; }).join('') + '</details></div>' : ''; }

  // ----- rows: one line per day (or route-day) with its numbers, its plain-English questions and three plain buttons -----
  function dayVals(all) {
    var ents = {}; all.forEach(function (i) { (ents[i.entry] = ents[i.entry] || []).push(i); });
    var keys = Object.keys(ents).sort();
    return keys.map(function (e, k) {
      var p = [];
      ents[e].forEach(function (i) {
        var l = i.loaded || {}, m = i.mark && i.mark.mark === 'corrected' && i.mark.corrected ? i.mark.corrected : {};
        var hv = m.hours !== undefined ? m.hours : l.hours, pv = m.packages !== undefined ? m.packages : l.packages, pd = m.packages_disputed !== undefined ? m.packages_disputed : l.packages_disputed, rv = m.route !== undefined ? m.route : l.route;
        if (i.kind === 'hours') { if (hv != null && hv > 0) p.push(n(hv, 2) + ' h'); else if (needsHours(i)) p.push('hours blank'); }
        if (i.kind === 'packages') { if (pv > 0) p.push(pv + ' packages' + (pd ? ' (+' + pd + ' disputed)' : '')); else if (pd > 0) p.push(pd + ' disputed'); }
        if (i.kind === 'route' && rv) p.push('route ' + rv);
      });
      return (keys.length > 1 ? 'Route ' + (k + 1) + ': ' : '') + (p.join(' · ') || 'nothing in the file');
    });
  }
  function weaveLine(all) {
    var p = [], seen = {}; all.forEach(function (i) { var w = i.weave || {};
      if (i.kind === 'hours' && w.hours > 0 && !seen.h) { seen.h = 1; p.push(Number(w.hours).toFixed(2) + ' h on the clock'); }
      if (i.kind === 'packages' && w.packages > 0 && !seen.p) { seen.p = 1; p.push(w.packages + ' packages on route screens'); }
      if (i.kind === 'route' && w.routes && w.routes.length && !seen.r) { seen.r = 1; p.push('route ' + w.routes.join(', ')); } });
    return p.length ? '<div class="pvr-wv">Weave: ' + esc(p.join(' · ')) + '</div>' : '';
  }
  function flagChips(list) { var s = {}, o = ''; list.forEach(function (i) { if (i.flag && i.flag !== 'hold' && FLAG[i.flag] && !s[i.flag]) { s[i.flag] = 1; o += flag(i.flag); } }); return o; }
  function markShort(it) {
    var m = it.mark; if (!m) return '';
    var lab = KIND[it.kind] || it.kind;
    if (m.auto) return '✓ ' + lab + ': nothing to check (auto)';
    if (m.mark === 'verified') return '✓ ' + lab + ' looks right';
    if (m.mark === 'cant_verify') return forJeff(it) ? '→ ' + lab + ' sent to Jeff' : '? ' + lab + ' can’t be confirmed';
    var c = m.corrected || {}, parts = Object.keys(c).map(function (k) { var v = c[k]; return k.replace(/_/g, ' ') + ' → ' + (Array.isArray(v) ? v.map(function (x) { return (x.label || x.type || '') + ' ' + money(x.amount); }).join(', ') : (v == null ? '—' : v)); });
    return '✎ ' + lab + ' changed: ' + parts.join('; ');
  }
  function rowBtns(key, o) {
    if (!editable() || locked()) return '';
    return '<div class="pv-btn3 pvr-act"><button type="button" class="ghost" data-pv-day="ok" data-key="' + esc(key) + '">✓ Looks right</button><button type="button" class="ghost' + (st.dayOpen === key ? ' on-fix' : '') + '" data-pv-day="chg" data-key="' + esc(key) + '">✎ Change to…</button><button type="button" class="ghost" data-pv-day="cant" data-key="' + esc(key) + '">? Can’t confirm</button></div>';
  }
  function dayPanel(d) {
    if (st.dayOpen !== d.key) return '';
    var c = { type: 'day', key: 'd|' + d.key, name: d.u.name, date: d.date, items: d.all }; st.ccards['d|' + d.key] = c;
    var h = '<div class="pvr-act" style="margin-top:.3rem">';
    d.all.forEach(function (i) { h += itemEdit(i); });
    return h + clockHtml(c) + '<button type="button" class="pv-link" data-pv-day="close" data-key="' + esc(d.key) + '">Close</button></div>';
  }
  function itemEdit(i) {   // “Change to…” panel line: the box to type the new value, always open
    return '<div class="pvi' + (i.mark && !i.mark.auto ? (i.mark.mark === 'corrected' ? ' fix' : i.mark.mark === 'cant_verify' ? ' cant' : ' ok') : '') + '" data-item="' + esc(i.item_id) + '"><div class="pvi-lab">' + esc(KIND[i.kind]) + '</div>' + (i.mark && !i.mark.auto ? markLine(i) : '') + editor(i, true) + (locked() ? noteArea(i) : '') + '</div>';
  }
  function dayRow(d) {   // an open day: needs a click
    var h = '<div class="pvr warn" data-day="' + esc(d.key) + '"><div class="pvr-day">' + esc(dayShort(d.date)) + '</div><div class="pvr-body">' + dayVals(d.all).map(function (v) { return '<div class="pvr-val">' + esc(v) + '</div>'; }).join('') + weaveLine(d.all) + flagChips(d.open) + '</div>';
    var blank = d.open.filter(needsHours);
    h += '<div class="pvr-act">' + asksHtml(d.open);
    blank.forEach(function (i) { h += '<div class="pv-ask q">' + (openShift(i) ? 'Clocked in on ' + esc(dayShort(d.date)) + ' and never clocked out' : 'Hours are blank on ' + esc(dayShort(d.date))) + ' — how many hours did they work?</div>' + editor(i, true); });
    h += '</div>';
    h += rowBtns(d.key);
    return h + dayPanel(d) + '</div>';
  }
  function doneRow(d) {   // a checked day (tucked away; still editable)
    var h = '<div class="pvr done" data-day="' + esc(d.key) + '"><div class="pvr-day">' + esc(dayShort(d.date)) + '</div><div class="pvr-body">' + d.real.map(function (i) { return '<div class="pv-mk ' + (i.mark.mark === 'verified' ? 'ok' : i.mark.mark === 'corrected' ? 'fix' : 'cant') + '">' + esc(markShort(i)) + '</div>'; }).join('') + '</div>';
    if (editable()) h += '<div class="pvr-act"><button type="button" class="pv-link" data-pv-day="chg" data-key="' + esc(d.key) + '">' + (st.dayOpen === d.key ? 'Hide' : 'Change…') + '</button></div>';
    return h + dayPanel(d) + '</div>';
  }
  function autoRow(d) {
    var h = '<div class="pvr auto" data-day="' + esc(d.key) + '"><div class="pvr-day">' + esc(dayShort(d.date)) + '</div><div class="pvr-body">' + (d.weekly ? 'Hours are on the weekly pay line' : 'No work · nothing in the file or on Weave') + '</div>';
    if (editable()) h += '<div class="pvr-act"><button type="button" class="pv-link" data-pv-day="chg" data-key="' + esc(d.key) + '">' + (st.dayOpen === d.key ? 'Hide' : 'Change…') + '</button></div>';
    return h + dayPanel(d) + '</div>';
  }
  function lazyDet(key, cls, title, fn, dflt) {   // <details> whose body is only built while open (keeps the screen light)
    var op = st.open[key] != null ? st.open[key] : !!dflt;
    return '<details class="pv-det ' + cls + '" data-pv-det="' + esc(key) + '"' + (op ? ' open' : '') + '><summary>' + title + '</summary>' + (op ? fn() : '') + '</details>';
  }
  function autoSummaryTitle(days) { var z = days.filter(function (d) { return !d.weekly; }).length; return z + ' day' + (z === 1 ? '' : 's') + ' with no work — looks good ✓'; }

  // ----- the weekly pay line, in plain English -----
  function payHtml(u) {
    var it = u.pay; if (!it) return '';
    var l = it.loaded || {}, w = it.weave || {}, m = it.mark && it.mark.mark, cls = m === 'verified' ? ' ok' : m === 'corrected' ? ' fix' : m === 'cant_verify' ? ' cant' : '';
    var hold = it.flag === 'hold' || String(l.status || '').toUpperCase() === 'HOLD', rc = Array.isArray(l.rate_components) ? l.rate_components : null, ad = Array.isArray(l.adjustments) ? l.adjustments : [];
    var def = /default weekly hours/.test(l.notes || ''), cv = m === 'corrected' && it.mark.corrected ? it.mark.corrected : {};
    var rate = cv.rate !== undefined ? cv.rate : l.rate, pt = cv.pay_type !== undefined ? cv.pay_type : l.pay_type;
    var line = rate == null ? '<span class="pvi-warn">No pay rate yet</span>' : (pt === 'salary' ? 'Salary ' + money(rate) + (l.unit ? ' / ' + esc(l.unit) : ' a week') : (pt === 'hourly' ? 'Hourly ' : pt === 'per_package' ? 'Per package ' : '') + money(rate) + (l.unit ? ' / ' + esc(l.unit) : '')) + (rc && rc.length ? ' <span class="pvi-sub">(' + rc.map(function (x) { return esc(x.label) + ' ' + money(x.amount); }).join(' + ') + ')</span>' : '');
    var h = '<div class="pvi pvc-wide' + cls + (it.flag && !m ? ' hot' : '') + '" data-item="' + esc(it.item_id) + '"><div class="pvi-lab">Weekly pay' + (m ? '' : flag(it.flag === 'hold' ? '' : it.flag)) + '</div><div class="pvi-val" style="font-size:1.4rem">' + line + '</div><table class="pv-pay">' +
      '<tr><td>Hours</td><td><b>' + n(cv.hours !== undefined ? cv.hours : l.hours, 2) + '</b>' + (def ? ' <span class="pvi-sub">(the usual weekly hours)</span>' : '') + (w.week_hours != null && w.week_hours > 0 ? ' <span class="pvi-sub">· Weave clock ' + Number(w.week_hours).toFixed(2) + ' h</span>' : '') + '</td></tr>' +
      ((l.packages || l.packages_disputed) ? '<tr><td>Packages</td><td><b>' + n(l.packages) + '</b>' + (l.packages_disputed ? ' <span class="pvi-sub">· ' + l.packages_disputed + ' disputed, not counted (see Questions)</span>' : '') + '</td></tr>' : '') +
      (ad.length ? '<tr><td>Extras</td><td>' + ad.map(function (x) { return esc(x.type) + ' ' + money(x.amount) + (x.note ? ' — ' + esc(x.note) : ''); }).join('<br>') + '</td></tr>' : '') + '</table>';
    if (hold && !m) h += '<div class="pv-hold">⏸ This pay is on hold this week. Add a short note saying why it can be paid (or send it to Jeff).</div>';
    if (hold && m) h += '<div class="pv-hold">⏸ This pay was on hold.</div>';
    h += asksHtml([it]) + notesHtml([it]);
    if (m) h += '<div class="pv-mk ' + (m === 'verified' ? 'ok' : m === 'corrected' ? 'fix' : 'cant') + '">' + esc(markShort(it)) + '</div>' + (it.mark.override ? markLine(it) : '');
    if (!m && it.needs_note) st.noteOpen[it.item_id] = true;
    if (editable() && !locked() || ovr()) h += threeBtns(it) + (!m && jeffOnly(it) ? '<button type="button" class="pv-jbtn" data-pv-jeff="' + esc(it.item_id) + '">Send to Jeff</button>' : '') + (st.edit === it.item_id ? editor(it) : '') + noteArea(it);
    return h + '</div>';
  }

  // ----- a person: ONE screen -----
  function personBody(u, flat) {
    var D = unitDays(u), h = '';
    h += payHtml(u);
    if (D.open.length) h += '<div class="pv-sec2">Days to check</div>' + D.open.map(dayRow).join('');
    if (D.checked.length) h += flat ? '<div class="pv-sec2">Checked days</div>' + D.checked.map(doneRow).join('') : lazyDet('ck|' + u.key, '', 'Checked (' + D.checked.length + ')', function () { return D.checked.map(doneRow).join(''); });
    if (D.auto.length) h += lazyDet('au|' + u.key, 'good', esc(autoSummaryTitle(D.auto)), function () { return D.auto.map(autoRow).join(''); });
    var all = []; Object.keys(u.days).forEach(function (k) { all = all.concat(u.days[k]); });
    return h + notesHtml(all);
  }
  function personCard(u) {
    var op = openCount(u), h = '<div class="pvc"><div class="pvc-head"><div class="pvc-title">' + esc(u.name) + '</div><div class="pvc-sub">Week of ' + esc(A.dayLabel(st.w.week_start)) + ' to ' + esc(A.dayLabel(addDays(st.w.week_start, 6))) + ' · ' + op + ' thing' + (op === 1 ? '' : 's') + ' to check</div></div>';
    h += '<div class="pvc-items" style="grid-template-columns:1fr">' + personBody(u, false) + '</div>';
    if (editable() && !locked() && op) h += '<button type="button" class="go pv-wk" data-pv-wk="' + esc(u.key) + '">Week looks right ✓</button>';
    return h + '</div>';
  }
  function routeCard(u) {
    var op = openCount(u), h = '<div class="pvc"><div class="pvc-head"><div class="pvc-title">Route ' + esc(u.name) + '</div><div class="pvc-sub">' + op + ' day' + (op === 1 ? '' : 's') + ' where the file and Weave don’t match</div></div>' + routeBody(u);
    if (editable() && !locked() && op) h += '<button type="button" class="go pv-wk" data-pv-wk="' + esc(u.key) + '">These all look right ✓</button>';
    return h + '</div>';
  }
  function routeRow(i) {
    var l = i.loaded || {}, w = i.weave || {}, m = i.mark, key = 'rt|' + i.item_id;
    var h = '<div class="pvr ' + (m ? 'done' : 'warn') + '" data-item="' + esc(i.item_id) + '"><div class="pvr-day">' + esc(dayShort(i.date)) + '</div><div class="pvr-body"><div class="pvr-val">' + (l.packages == null ? 'blank in the file' : l.packages + ' packages in the file') + '</div><div class="pvr-wv">Weave route screens: ' + (w.packages != null ? w.packages : 0) + (w.drivers && w.drivers.length ? ' · ' + esc(w.drivers.join(', ')) : '') + (l.driver ? ' · driver ' + esc(l.driver) : '') + '</div>' + (m ? '' : flagChips([i])) + '</div>';
    if (m) h += '<div class="pvr-body pvr-act"><div class="pv-mk ' + (m.mark === 'verified' ? 'ok' : m.mark === 'corrected' ? 'fix' : 'cant') + '">' + esc(markShort(i)) + '</div></div>';
    else h += '<div class="pvr-act">' + asksHtml([i]) + '</div>';
    if (editable() && !locked() && !m) h += '<div class="pv-btn3 pvr-act"><button type="button" class="ghost" data-pv-act="verified" data-id="' + esc(i.item_id) + '">✓ Looks right</button><button type="button" class="ghost' + (st.edit === i.item_id ? ' on-fix' : '') + '" data-pv-act="corrected" data-id="' + esc(i.item_id) + '">✎ Change to…</button><button type="button" class="ghost" data-pv-act="cant" data-id="' + esc(i.item_id) + '">? Can’t confirm</button></div>' + (st.edit === i.item_id ? '<div class="pvr-act">' + editor(i) + '</div>' : '');
    else if (editable() && m) h += '<div class="pvr-act"><button type="button" class="pv-link" data-pv-act="corrected" data-id="' + esc(i.item_id) + '">' + (st.edit === i.item_id ? 'Hide' : 'Change…') + '</button>' + (st.edit === i.item_id ? itemBlock(i) : '') + '</div>';
    return h + '</div>';
  }
  function routeBody(u) { return u.items.map(routeRow).join(''); }

  // ----- one question -----
  function choiceBlock(it, cls) {
    var l = it.loaded || {}, m = it.mark, picked = m && m.mark === 'corrected' && m.corrected ? m.corrected.choice : '', opts = l.options || [], jf = jeffOnly(it), sent = forJeff(it);
    var h = '<div class="pvi pvc-wide' + (cls || '') + (m ? '' : ' hot') + '" data-item="' + esc(it.item_id) + '"><div class="pvi-lab">Question' + (jf ? '<span class="pv-tag">for Jeff</span>' : '') + '</div><div class="pvi-val" style="font-size:1.3rem">' + esc(l.question || it.person) + '</div>';
    if (l.packages != null) h += '<div class="pvi-sub">' + l.packages + ' packages (counted once)</div>';
    if (l.notes) h += '<div class="pv-notes"><details><summary>Details from Weekly Payroll</summary><div class="pv-notev">' + esc(l.notes) + '</div></details></div>';
    var more = !!st.open['qt|' + it.item_id], reopen = !!st.open['qe|' + it.item_id], showOpts = editable() && (!m || reopen);
    var typedV = st.drafts['T|' + it.item_id] != null ? st.drafts['T|' + it.item_id] : (picked && opts.indexOf(picked) === -1 ? picked : '');
    if (jf && !m && editable()) h += '<div class="pv-jeff">This one is a pay-rate or tax question. Only Jeff can answer it.</div><button type="button" class="pv-jbtn" data-pv-jeff="' + esc(it.item_id) + '">Send to Jeff</button>';
    if (showOpts) h += '<div class="pv-opts">' + opts.map(function (o, k) { return '<button type="button" class="ghost' + (picked === o ? ' on-fix' : '') + '" data-pv-pick="' + esc(it.item_id) + '" data-k="' + k + '">' + (picked === o ? '✓ ' : '') + esc(o) + '</button>'; }).join('') +
      '<button type="button" class="ghost" data-pv-act="cant" data-id="' + esc(it.item_id) + '">? Can’t confirm</button></div>' +
      (more || typedV ? '<div class="pv-type"><input type="text" maxlength="400" data-pv-type="' + esc(it.item_id) + '" placeholder="Type your own answer" value="' + esc(typedV) + '"><button type="button" class="go" data-pv-typeok="' + esc(it.item_id) + '">Save</button></div>' : '<button type="button" class="pv-link pv-more" data-pv-more="' + esc(it.item_id) + '">Something else? Type an answer</button>');
    if (m) h += '<div class="pv-mk ' + (m.mark === 'verified' ? 'ok' : m.mark === 'corrected' ? 'fix' : 'cant') + '">' + (sent ? '→ Sent to Jeff' : m.mark === 'cant_verify' ? '? Can’t confirm' : '✓ Answer: ' + esc(picked || '')) + (m.by_name && !m.auto ? ' · ' + esc(m.by_name) + (m.at_ct && m.at_ct !== 'just now' ? ' · ' + esc(m.at_ct) : '') : '') + '</div>' + (m.override ? markLine(it) : '');
    if (m && editable() && !reopen) h += '<button type="button" class="pv-link" data-pv-reopen="' + esc(it.item_id) + '">Change the answer</button>';
    return h + (locked() || (m && m.mark === 'cant_verify' && !sent) ? noteArea(it) : '') + '</div>';
  }
  function questionCard(u) { return '<div class="pvc"><div class="pvc-head"><div class="pvc-title">Question</div><div class="pvc-sub">Tap an answer. It goes to Weekly Payroll with your name and the time.</div></div><div class="pvc-items" style="grid-template-columns:1fr">' + choiceBlock(u.items[0], '') + '</div></div>'; }
  function unitHtml(u) { return u.type === 'person' ? personCard(u) : u.type === 'route' ? routeCard(u) : questionCard(u); }
  // ----- loading -----
  function loadWeeks() {
    st.err = ''; draw();
    return api({ action: 'pv_weeks', test: isTest() }).then(function (j) {
      if (!j.ok) return fail(j);
      st.weeks = j.weeks || [];
      if (!st.weekId || !st.weeks.some(function (w) { return w.week_id === st.weekId; })) st.weekId = st.weeks.length ? st.weeks[0].week_id : '';
      return st.weekId ? loadWeek(st.weekId, true) : draw();
    }, net);
  }
  function qkey() { return 'wtpv.q.' + st.weekId + '.' + (st.w ? st.w.load_id : ''); }
  function qsave() { try { localStorage.setItem(qkey(), JSON.stringify(st.q)); } catch (e) {} }
  function loadWeek(id, resume) {
    st.err = ''; st.edit = ''; draw();
    return api({ action: 'pv_week', week_id: id, test: /^TEST-/.test(id) }).then(function (j) {
      if (!j.ok) return fail(j);
      st.w = j; st.weekId = j.week_id; st.loadedAt = Date.now(); st.drafts = {}; st.wn = null; st.dayOpen = ''; st.open = st.open || {};
      try { st.q = JSON.parse(localStorage.getItem(qkey()) || '{}') || {}; } catch (e) { st.q = {}; }
      Object.keys(st.q).forEach(function (id2) { var it = byId(id2), e = st.q[id2]; if (it && !j.locked) it.mark = { mark: e.mark, corrected: e.corrected || null, note: e.note || '', by_name: '', at_ct: '' }; else delete st.q[id2]; });
      buildUnits(); st.quiet = true;
      if (resume) { st.needTop = true; st.cur = ''; st.curIx = 0; st.open = {}; if (j.locked || !openUnits().length) st.view = 'finish'; else st.view = 'review'; }
      draw(); st.quiet = false; flush();
    }, net);
  }
  function mark(it, type, corrected, note) {
    if (!it) return;
    if (locked()) { if (ovr()) overrideMark(it, type, corrected); return; }
    var entry = { item_id: it.item_id, mark: type, note: String(note == null ? (st.drafts[it.item_id] != null ? st.drafts[it.item_id] : (it.mark && it.mark.note) || '') : note).trim() };
    if (type === 'corrected') entry.corrected = corrected;
    it.mark = { mark: type, corrected: corrected || null, note: entry.note, by_name: myName(), at_ct: 'just now' };
    delete st.open['qe|' + it.item_id]; delete st.open['qt|' + it.item_id];
    entry.v = ++st.qv; st.q[it.item_id] = entry; qsave(); st.save = 'saving'; st.edit = ''; draw(); flush();
  }
  function fail(j) {
    if (j && j.authError) { A.authLost(); return; }
    st.err = j && j.error === 'forbidden' ? 'Payroll is only for the payroll checkers.' : /Unknown action/i.test((j && j.error) || '') ? 'The Weave server needs the latest update.' : ((j && (j.detail || j.error)) || 'Something went wrong.');
    draw();
  }
  function net() { st.err = 'Could not reach the Weave server. Nothing was lost; try again.'; draw(); }

  // ----- saving: every tap is applied on screen at once, queued, and retried until the server has it -----
  function myName() { var e = (A.rawMe ? A.rawMe() : A.me()) || {}; return e.full_name || e.name || ''; }
  function overrideMark(it, type, corrected) {   // after attest: Jeff / Beverly only; needs a reason; logged on the server; shown to Weekly Payroll in VERIFIED.json
    var nt = String(st.drafts[it.item_id] || '').trim();
    if (nt.length < 3) { st.noteOpen[it.item_id] = true; st.edit = type === 'corrected' ? it.item_id : ''; draw(); A.flash('This week is locked, so this is an override. Add a short reason first.', true); var ta = st.el.querySelector('[data-pv-note="' + it.item_id.replace(/"/g, '\\"') + '"]'); if (ta) ta.focus(); return; }
    var e = { item_id: it.item_id, mark: type, note: nt }; if (corrected) e.corrected = corrected;
    st.save = 'saving'; st.edit = ''; draw();
    api({ action: 'pv_override', week_id: st.weekId, load_id: st.w.load_id, marks: [e] }).then(function (j) {
      if (j.authError) { A.authLost(); return; }
      if (!j.ok) { st.save = 'saved'; A.flash(j.detail || j.error || 'Could not save the override.', true); return draw(); }
      A.flash('Override saved and logged.'); return loadWeek(st.weekId, false).then(function () { st.save = 'saved'; draw(); });
    }, function () { st.save = 'saved'; A.flash('No connection. The override was not saved. Try again.', true); draw(); });
  }
  function flush() {
    if (st.flushing || !st.w || locked()) return;
    var ids = Object.keys(st.q).slice(0, 100); if (!ids.length) { st.save = 'saved'; draw(); return; }
    st.flushing = true; var sent = ids.map(function (id) { return st.q[id]; });
    api({ action: 'pv_mark', week_id: st.weekId, load_id: st.w.load_id, marks: sent.map(function (e) { var m = { item_id: e.item_id, mark: e.mark, note: e.note }; if (e.corrected) m.corrected = e.corrected; return m; }) }).then(function (j) {
      st.flushing = false;
      if (j.ok) {
        sent.forEach(function (e) { if (st.q[e.item_id] && st.q[e.item_id].v === e.v) delete st.q[e.item_id]; });
        ['items_marked', 'items_corrected', 'all_marked', 'verifiers', 'items_cant_verify', 'cant_verify'].forEach(function (k) { if (j[k] !== undefined) st.w[k] = j[k]; });
        qsave(); st.retry = 0; if (Object.keys(st.q).length) return flush(); st.save = 'saved'; return draw();
      }
      if (j.authError) { A.authLost(); return; }
      if (j.stale || j.locked) { st.q = {}; qsave(); A.flash(j.stale ? 'The week was reloaded. Showing the new numbers.' : 'This week is locked.', true); return loadWeek(st.weekId, true); }
      var bad = j.item_id && st.q[j.item_id] ? j.item_id : null;
      if (bad) { var it = byId(bad); delete st.q[bad]; if (it) it.mark = null; qsave(); A.flash(j.detail || j.error || 'Could not save that one.', true); st.save = 'saving'; draw(); return flush(); }
      st.q = {}; qsave(); A.flash(j.error || 'Could not save.', true); loadWeek(st.weekId, false);
    }, function () { st.flushing = false; st.save = 'offline'; draw(); clearTimeout(st.retry); st.retry = setTimeout(flush, 5000); });
  }
  window.addEventListener('online', function () { if (st.w) flush(); });
  function saveWeekNote(txt) {
    if (locked()) return; st.save = 'saving'; draw();
    api({ action: 'pv_week_note', week_id: st.weekId, note: txt }).then(function (j) {
      if (j.ok) { st.w.week_note = j.week_note; st.save = Object.keys(st.q).length ? 'saving' : 'saved'; } else { st.save = 'offline'; A.flash(j.error || 'Could not save the note.', true); }
      drawSaved();
    }, function () { st.save = 'offline'; drawSaved(); clearTimeout(st.wnTimer); st.wnTimer = setTimeout(function () { if (st.wn != null) saveWeekNote(st.wn); }, 5000); });
  }
  function attest() {
    var c = counts(); if (c.left || locked() || Object.keys(st.q).length) return;
    st.confirm = false; st.save = 'saving'; draw();
    api({ action: 'pv_attest', week_id: st.weekId, load_id: st.w.load_id, confirm: true }).then(function (j) {
      if (!j.ok) { A.flash(j.error || 'Could not lock the week.', true); return loadWeek(st.weekId, false); }
      A.flash('Payroll locked. Thank you!'); loadWeek(st.weekId, true);
    }, net);
  }

  // ----- drawing -----
  function cellVal(it) {
    var l = it.loaded || {};
    if (it.kind === 'hours') return l.hours == null ? (needsHours(it) ? '<span class="pvi-warn">enter hours</span>' : '—') : n(l.hours, 2) + ' h';
    if (it.kind === 'packages') return n(l.packages);
    if (it.kind === 'rtpkg') return n(l.packages);
    return l.route ? esc(l.route) : (l.status === 'not_in_file' ? 'none' : '—');
  }
  function itemSub(it) {
    var l = it.loaded || {}, w = it.weave || {}, o = '';
    if (it.kind === 'hours') { if (w.hours != null && w.hours > 0) o += '<div class="pvi-sub">Weave clock: ' + Number(w.hours).toFixed(2) + ' h</div>'; if (l.source) o += '<div class="pvi-sub">Source: ' + esc(l.source) + '</div>'; }
    if (it.kind === 'packages') { if (l.packages_disputed) o += '<div class="pvi-sub"><b>Disputed (not counted): ' + l.packages_disputed + '</b></div>'; if (w.packages != null && w.packages > 0) o += '<div class="pvi-sub">Weave route screens: ' + w.packages + '</div>'; }
    if (it.kind === 'route' && w.routes && w.routes.length) o += '<div class="pvi-sub">Weave route screens: ' + esc(w.routes.join(', ')) + '</div>';
    if (it.kind === 'rtpkg') { o += '<div class="pvi-sub">Driver: ' + (l.driver ? esc(l.driver) : 'none on record') + '</div>'; if (w.packages != null) o += '<div class="pvi-sub">Weave route screens: ' + w.packages + (w.drivers && w.drivers.length ? ' · ' + esc(w.drivers.join(', ')) : '') + '</div>'; }
    return o;
  }
  function noteArea(it) {
    if (!editable()) return (it.mark && it.mark.note) ? '<div class="pv-sub">Note: “' + esc(it.mark.note) + '”</div>' : '';
    var v = st.drafts[it.item_id] != null ? st.drafts[it.item_id] : (locked() ? '' : (it.mark && it.mark.note) || ''), open = st.noteOpen[it.item_id] || v || (!locked() && it.mark && it.mark.mark === 'cant_verify') || locked();
    if (!open) return '<button type="button" class="pv-link" data-pv-noteopen="' + esc(it.item_id) + '">+ Add a note</button>';
    var sg = (SUG[it.kind] || []).slice(0, 3).concat(['Could not confirm, waiting on a reply.']).slice(0, 4);
    return '<div class="pv-note"><textarea rows="2" maxlength="1000" data-pv-note="' + esc(it.item_id) + '" placeholder="' + (locked() ? 'Reason for the override (required)' : it.mark && it.mark.mark === 'cant_verify' ? 'Why can’t you verify this? (optional)' : 'Note (optional)') + '">' + esc(v) + '</textarea>' +
      '<div class="pv-sugs">' + sg.map(function (t) { return '<button type="button" data-pv-chip="' + esc(t) + '" data-pv-for="' + esc(it.item_id) + '">' + esc(t) + '</button>'; }).join('') + '</div></div>';
  }
  function editor(it, forced) {
    var l = it.loaded || {}, w = it.weave || {}, f = '', c = (it.mark && it.mark.corrected) || {};
    var v = function (k) { return c[k] !== undefined ? c[k] : (l[k] == null ? '' : l[k]); };
    var num = function (k, lab, step) { return '<label>' + lab + '</label><input type="number" inputmode="decimal" step="' + (step || 'any') + '" min="0" data-pv-f="' + k + '" value="' + esc(v(k)) + '">'; };
    if (it.kind === 'hours') f = (needsHours(it) ? '<p><b>' + (openShift(it) ? 'Open shift: Weave cannot tell the real hours.' : 'No hours were loaded.') + '</b> Type the hours worked.</p>' : '') + num('hours', 'Hours worked', '0.01') + (w.hours > 0 && !openShift(it) ? '<button type="button" class="ghost sm" data-pv-use="' + w.hours + '" style="margin-top:.4rem">Use Weave clock: ' + Number(w.hours).toFixed(2) + ' h</button>' : '');
    else if (it.kind === 'packages') f = num('packages', 'Packages delivered (counted)', '1') + num('packages_disputed', 'Disputed (not counted)', '1');
    else if (it.kind === 'rtpkg') f = num('packages', 'Packages on this route', '1') + '<label>Driver(s)</label><input type="text" maxlength="120" data-pv-f="driver" value="' + esc(v('driver')) + '">';
    else if (it.kind === 'route') f = '<label>Route</label><input type="text" maxlength="80" data-pv-f="route" value="' + esc(v('route')) + '">';
    else {
      var pt = v('pay_type');
      f = '<label>Pay type</label><select data-pv-f="pay_type"><option value=""' + (pt ? '' : ' selected') + '>— not set —</option>' + Object.keys(PAYT).map(function (k) { return '<option value="' + k + '"' + (k === pt ? ' selected' : '') + '>' + PAYT[k] + '</option>'; }).join('') + '</select>' +
        num('rate', 'Rate ($)', '0.01') + '<label>Unit</label><input type="text" maxlength="30" data-pv-f="unit" value="' + esc(v('unit')) + '">' + num('hours', 'Weekly hours', '0.01') +
        '<label>Rate parts (one per line: name = amount)</label><textarea rows="2" data-pv-f="rate_components">' + esc(listText(v('rate_components'), 'label')) + '</textarea>' +
        '<label>Adjustments (one per line: type = amount = note)</label><textarea rows="2" data-pv-f="adjustments">' + esc(listText(v('adjustments'), 'type')) + '</textarea>';
    }
    return '<div class="pv-edit" data-pv-edit="' + esc(it.item_id) + '">' + f + '<div class="pv-btn3" style="grid-template-columns:' + (forced ? '1fr' : '1fr 2fr') + '">' + (forced ? '' : '<button type="button" class="ghost" data-pv-cancel>Cancel</button>') + '<button type="button" class="go" data-pv-save="' + esc(it.item_id) + '">Save change</button></div></div>';
  }
  function listText(a, k) { return (Array.isArray(a) ? a : []).map(function (x) { return (x[k] || '') + ' = ' + (x.amount == null ? '' : x.amount) + (k === 'type' && x.note ? ' = ' + x.note : ''); }).join('\n'); }
  function parseList(s, k) {
    var out = [], bad = false;
    String(s || '').split('\n').forEach(function (ln) { ln = ln.trim(); if (!ln) return; var p = ln.split('='); var amt = Number(String(p[1] || '').replace(/[$,\s]/g, ''));
      if (p.length < 2 || !isFinite(amt)) { bad = true; return; } var o = {}; o[k] = p[0].trim(); o.amount = amt; if (k === 'type') o.note = p.slice(2).join('=').trim(); out.push(o); });
    return bad ? null : out;
  }
  function selfBanner(it) { return it.mark ? '' : '<div class="pv-self">Second check needed (Jeff or Beverly). You can’t mark your own rows.</div>'; }
  // ----- clock fixes (Marcia, Jeff, Beverly): raw punches stay as they are; every correction is a logged record on the server -----
  var PTYPE = { clock_in: 'Clock in', clock_out: 'Clock out', lunch_start: 'Lunch start', lunch_end: 'Lunch end', break_start: 'Break start', break_end: 'Break end' };
  function clockEmp(c) { for (var i = 0; i < c.items.length; i++) { var e = (c.items[i].weave || {}).emp_id; if (e) return e; } return ''; }
  function ctParts(iso) {
    try { var o = {}; new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Chicago', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(new Date(iso)).forEach(function (x) { o[x.type] = x.value; }); return { date: o.year + '-' + o.month + '-' + o.day, time: o.hour + ':' + o.minute }; } catch (e) { return { date: '', time: '' }; }
  }
  function clockHtml(c) {
    if (c.type !== 'day' || !st.w || !st.w.can_fix_clock || isTest()) return '';
    var emp = clockEmp(c); if (!emp) return '';
    var K = st.clock && st.clock.key === c.key ? st.clock : null;
    if (!K) return '<button type="button" class="ghost" style="margin-top:.6rem;width:100%;min-height:3rem;font-weight:700" data-pc-open="' + esc(c.key) + '">🕒 Fix the clock for this person (punches)</button>';
    var d = K.data, h = '<div class="pc-panel"><h4>Clock punches · ' + esc(c.name) + '</h4>';
    if (K.err) h += '<p class="err">' + esc(K.err) + '</p>';
    if (!d) return h + '<p class="muted">Loading punches…</p></div>';
    var V = K.vals, dayRow = (d.days || []).filter(function (x) { return x.date === c.date; })[0], dayH = dayRow ? dayRow.hours : null;
    h += '<div class="pvi-sub">Weave clock now: <b>' + (dayH == null ? '—' : Number(dayH).toFixed(2)) + ' h</b> on ' + esc(dayLong(c.date)) + ' · week total ' + Number(d.week_hours || 0).toFixed(2) + ' h · ' + (d.state === 'off' ? 'not clocked in' : '<b style="color:#a11818">CLOCKED IN since ' + esc(d.since_ct) + '</b>') + '</div>';
    h += '<label class="pv-sub" style="display:block;margin-top:.4rem">Why (required, saved with your name and the time)</label><input type="text" maxlength="300" data-pc-in="reason" value="' + esc(V.reason || '') + '" style="width:100%" placeholder="e.g. Forgot to clock out; she said 4:30 PM">';
    if (d.state !== 'off') h += '<div class="pc-form"><b>Close the open shift at</b><input type="date" data-pc-in="cdate" value="' + esc(V.cdate || c.date) + '"><input type="time" data-pc-in="ctime" value="' + esc(V.ctime || '17:00') + '"><button type="button" class="go" data-pc-do="close_open">Close shift</button></div>';
    var openIn = ''; if (d.state !== 'off') (d.punches || []).forEach(function (p) { if (p.type === 'clock_in' && p.status !== 'replaced' && p.status !== 'void') openIn = p.punch_id; });
    var d0 = addDays(c.date, -1), d1 = addDays(c.date, 1), list = (d.punches || []).filter(function (p) { var x = ctParts(p.iso).date; return (x >= d0 && x <= d1) || p.punch_id === openIn; });
    h += '<div class="pvi-sub" style="margin-top:.5rem"><b>Punches</b> (nothing is deleted; a change adds a logged record)</div>' + (list.length ? '' : '<div class="pvi-sub">No punches around this day.</div>');
    list.forEach(function (p) {
      var gone = p.status === 'replaced' || p.status === 'void', ct = ctParts(p.iso);
      h += '<div class="pc-row' + (gone ? ' gone' : '') + '"><span>' + esc(PTYPE[p.type] || p.type) + ' · ' + esc(String(p.local_ct || '').replace(/, 20\d\d,/, ',')) + (p.status === 'replaced' ? ' (replaced)' : p.source === 'correction' ? ' (corrected by ' + esc(p.by || '') + ')' : '') + '</span>';
      if (!gone) h += '<span><button type="button" class="ghost" data-pc-chg="' + esc(p.punch_id) + '">Change time</button> <button type="button" class="ghost" data-pc-rm="' + esc(p.punch_id) + '">Remove</button></span>';
      h += '</div>';
      if (K.edit === p.punch_id) h += '<div class="pc-form"><input type="date" data-pc-in="edate" value="' + esc(V.edate || ct.date) + '"><input type="time" data-pc-in="etime" value="' + esc(V.etime || ct.time) + '"><button type="button" class="go" data-pc-save="' + esc(p.punch_id) + '">Save new time</button></div>';
      if (K.rm === p.punch_id) h += '<div class="pc-form"><b>Remove this punch from payroll?</b><button type="button" class="go" data-pc-rmyes="' + esc(p.punch_id) + '">Yes, remove</button><button type="button" class="ghost" data-pc-rmno>No</button></div>';
    });
    h += '<div class="pc-form"><b>Add a missed punch</b><select data-pc-in="atype">' + Object.keys(PTYPE).map(function (k) { return '<option value="' + k + '"' + ((V.atype || 'clock_in') === k ? ' selected' : '') + '>' + PTYPE[k] + '</option>'; }).join('') + '</select><input type="date" data-pc-in="adate" value="' + esc(V.adate || c.date) + '"><input type="time" data-pc-in="atime" value="' + esc(V.atime || '08:00') + '"><button type="button" class="go" data-pc-add>Add punch</button></div>';
    var hi = c.items.filter(function (i) { return i.kind === 'hours'; })[0];
    if (K.changed && dayH != null && hi && editable()) h += '<button type="button" class="go" style="width:100%;min-height:3.2rem;margin-top:.5rem" data-pc-useh="' + dayH + '" data-id="' + esc(hi.item_id) + '">Use ' + Number(dayH).toFixed(2) + ' h for ' + esc(dayLong(c.date)) + '</button>';
    return h + '<button type="button" class="ghost" style="margin-top:.5rem" data-pc-done>Close</button></div>';
  }
  function pcLoad(K) {
    return api({ action: 'pc_week', employee_id: K.emp, week_start: st.w.week_start }).then(function (j) {
      if (j.authError) { A.authLost(); return; }
      if (!j.ok) { K.err = j.error === 'forbidden' ? 'Clock fixes are only for Marcia, Jeff and Beverly.' : /Unknown action/i.test(j.error || '') ? 'The Weave server needs the latest update.' : (j.error || 'Could not load the punches.'); K.data = K.data || { days: [], punches: [], state: 'off', week_hours: 0 }; return draw(); }
      K.data = j; K.err = ''; draw();
    }, function () { K.err = 'Could not reach the Weave server.'; K.data = K.data || { days: [], punches: [], state: 'off', week_hours: 0 }; draw(); });
  }
  function pcDo(body) {
    var K = st.clock; if (!K) return; var reason = String(K.vals.reason || '').trim();
    if (reason.length < 3) return A.flash('Add a short reason first (it is saved with your name).', true);
    K.err = ''; var b = Object.assign({ action: 'pc_apply', employee_id: K.emp, week_start: st.w.week_start, reason: reason }, body);
    api(b).then(function (j) {
      if (j.authError) { A.authLost(); return; }
      if (!j.ok) { K.err = j.error || 'Could not save that.'; return draw(); }
      K.data = j; K.changed = true; K.edit = ''; K.rm = ''; K.err = ''; A.flash('Clock corrected and logged.'); draw();
    }, function () { K.err = 'No connection. Nothing was changed. Try again.'; draw(); });
  }
  function origText(o) { if (!o) return 'no earlier mark'; return o.auto ? '✓ auto-checked' : o.mark === 'verified' ? '✓ Looks right' : o.mark === 'cant_verify' ? '? Can’t confirm' : '✎ Changed'; }
  function markLine(it) {
    var m = it.mark; if (!m) return '';
    var pre = m.override ? '<div class="pv-ovr">⚑ Changed by ' + esc(m.by_name || '') + (m.override.level === 2 ? ' (top)' : '') + (m.at_ct ? ' · ' + esc(m.at_ct) : '') + ' — was: ' + esc(origText(m.override.original)) + '</div>' : '';
    return pre + '<div class="pv-mk ' + (m.mark === 'verified' ? 'ok' : m.mark === 'corrected' ? 'fix' : 'cant') + '">' + esc(markShort(it)) + '</div>';
  }
  function threeBtns(it) {
    if (!editable()) return '';
    var m = it.mark && it.mark.mark;
    return '<div class="pv-btn3"><button type="button" class="ghost' + (m === 'verified' && !it.mark.auto ? ' on-ok' : '') + '" data-pv-act="verified" data-id="' + esc(it.item_id) + '">✓ Looks right</button>' +
      '<button type="button" class="ghost' + (m === 'corrected' || st.edit === it.item_id ? ' on-fix' : '') + '" data-pv-act="corrected" data-id="' + esc(it.item_id) + '">✎ Change to…</button>' +
      '<button type="button" class="ghost' + (m === 'cant_verify' ? ' on-cant' : '') + '" data-pv-act="cant" data-id="' + esc(it.item_id) + '">? Can’t confirm</button></div>';
  }
  function itemBlock(it) {   // one line inside a “Change to…” panel
    var m = it.mark && it.mark.mark, cls = m === 'verified' ? ' ok' : m === 'corrected' ? ' fix' : m === 'cant_verify' ? ' cant' : '';
    if (it.kind === 'choice') return choiceBlock(it, cls);
    if (it.kind === 'pay') return payHtml({ pay: it });
    var h = '<div class="pvi' + cls + '" data-item="' + esc(it.item_id) + '"><div class="pvi-lab">' + esc(KIND[it.kind]) + (m ? '' : flag(it.flag)) + '</div><div class="pvi-val">' + cellVal(it) + '</div>' + itemSub(it) + markLine(it);
    return h + threeBtns(it) + (st.edit === it.item_id ? editor(it) : '') + noteArea(it) + '</div>';
  }
  function progressHtml() {
    var c = counts(), ou = openUnits().length, su = solvedUnits().length, tu = ou + su, pct = tu ? Math.round(100 * su / tu) : 100;
    var sv = st.save === 'saved' ? '<span class="pv-saved" id="pvSaved">Saved ✓</span>' : st.save === 'offline' ? '<span class="pv-saved off" id="pvSaved">Offline: ' + Object.keys(st.q).length + ' change(s) waiting, retrying…</span>' : '<span class="pv-saved sav" id="pvSaved">Saving…</span>';
    return '<div class="pv-top">' + sv + '<div class="pv-big' + (ou ? '' : ' clear') + '" id="pvBig">' + (ou ? ou + ' left to check' : (locked() ? '🔒 Week is locked' : 'All clear — ready to finish ✓')) + '</div><div class="pv-bar"><i style="width:' + pct + '%"></i></div><div class="pv-chips">' +
      '<span class="pv-chip ok">' + su + ' of ' + tu + ' checked</span>' + (c.auto ? '<span class="pv-chip">✓ ' + c.auto + ' empty lines auto-cleared</span>' : '') + (c.corrected ? '<span class="pv-chip fix">✎ ' + c.corrected + ' changed</span>' : '') + (c.jeff ? '<span class="pv-chip">→ ' + c.jeff + ' sent to Jeff</span>' : '') + ((c.cant - c.jeff) > 0 ? '<span class="pv-chip cant">? ' + (c.cant - c.jeff) + ' can’t confirm</span>' : '') +
      '</div></div>';
  }
  function drawSaved() { var e = document.getElementById('pvSaved'); if (!e) return; e.className = 'pv-saved' + (st.save === 'saved' ? '' : st.save === 'offline' ? ' off' : ' sav'); e.textContent = st.save === 'saved' ? 'Saved ✓' : st.save === 'offline' ? 'Offline: changes waiting, retrying…' : 'Saving…'; }

  // ----- auto-cleared lines: one summary line -----
  function autoSummaryHtml() {
    var days = [], ppl = [];
    st.units.forEach(function (u) { if (u.type !== 'person') return; var D = unitDays(u); var a = D.auto; if (a.length) { ppl.push({ u: u, days: a }); days = days.concat(a); } });
    var rt = st.routeAuto || 0; if (!days.length && !rt) return '';
    var z = days.filter(function (d) { return !d.weekly; }).length, wk = days.length - z;
    return lazyDet('au|all', 'good', esc(z + ' day' + (z === 1 ? '' : 's') + ' with no work — looks good ✓'), function () {
      var h = '<p class="pv-sub">These had zero in the file and nothing on the Weave clock or route screens, so they were checked for you. Tap Change… on any one to look at it.</p>';
      ppl.forEach(function (p) { h += '<div class="pv-sec2">' + esc(p.u.name) + '</div>' + p.days.map(autoRow).join(''); });
      if (wk) h += '<p class="pv-sub">' + wk + ' day' + (wk === 1 ? '' : 's') + ' for salaried or weekly-pay people: their hours are on the weekly pay line.</p>';
      if (rt) h += '<p class="pv-sub">' + rt + ' route-day' + (rt === 1 ? '' : 's') + ' by route match the drivers’ days, nothing to check.</p>';
      return h;
    });
  }
  function solvedTitle(u) {
    var ch = 0, jf = 0, cn = 0; u.items.forEach(function (i) { if (i.mark && i.mark.mark === 'corrected') ch++; if (forJeff(i)) jf++; else if (i.mark && i.mark.mark === 'cant_verify') cn++; });
    return '✓ ' + esc(u.type === 'q' ? 'Question: ' + (u.name.length > 70 ? u.name.slice(0, 68) + '…' : u.name) : u.type === 'route' ? 'Route ' + u.name : u.name) + (ch ? ' · ' + ch + ' changed' : '') + (jf ? ' · sent to Jeff' : '') + (cn ? ' · ' + cn + ' can’t confirm' : '');
  }
  function solvedBody(u) { return u.type === 'person' ? personBody(u, true) : u.type === 'route' ? routeBody(u) : choiceBlock(u.items[0], markCls(u.items[0])); }
  function solvedHtml(list) {
    list = list || solvedUnits(); if (!list.length) return '';
    var op = st.open.solved != null ? st.open.solved : (locked() && ovr());
    var h = '<details class="pv-solved" data-pv-det="solved"' + (op ? ' open' : '') + '><summary>Solved (' + list.length + ')</summary>';
    if (op) list.forEach(function (u) { var k = 'sv|' + u.key, o2 = !!st.open[k]; h += '<details class="pv-sv" data-sv="' + esc(u.key) + '" data-pv-det="' + esc(k) + '"' + (o2 ? ' open' : '') + '><summary>' + solvedTitle(u) + '</summary>' + (o2 ? solvedBody(u) : '') + '</details>'; });
    return h + '</details>';
  }
  function reviewHtml(cu) {
    var open = openUnits(), h = '';
    if (cu) { var ix = open.indexOf(cu); h += '<div class="pv-pos">' + (ix + 1) + ' of ' + open.length + ' left</div>' + unitHtml(cu); if (open.length > 1) h += '<div class="pv-nav"><button type="button" class="ghost" data-pv-go="back">‹ Back</button><button type="button" class="go mid" data-pv-go="next">Skip to next ›</button></div>'; }
    else h += '<div class="pv-clear">' + (locked() ? '🔒 This week is locked.' : 'All clear — ready to finish ✓') + (locked() ? '' : '<button type="button" class="go" data-pv-view="finish">Go to Finish</button>') + '</div>';
    return h + autoSummaryHtml() + solvedHtml();
  }
  function listHtml() {
    var h = '<div class="pv-sec">Everyone</div>', last = '';
    st.units.forEach(function (u) {
      var sec = u.type === 'person' ? 'People' : u.type === 'route' ? 'Routes that don’t match' : 'Questions'; if (sec !== last) { if (last) h += '<div class="pv-sec">' + sec + '</div>'; last = sec; }
      var o = openCount(u), nm = u.type === 'q' ? u.name : u.name;
      h += '<button type="button" class="pv-row' + (o ? '' : ' done') + '" data-pv-goto="' + esc(u.key) + '"><span><b>' + esc(nm.length > 90 ? nm.slice(0, 88) + '…' : nm) + '</b></span><span>' + (o ? o + ' to check' : '✓ solved') + '</span></button>';
    });
    return h;
  }
  function qOpen() { return items().filter(function (i) { return i.kind === 'choice' && !i.mark; }).length; }
  function markCls(it) { var m = it.mark && it.mark.mark; return m === 'verified' ? ' ok' : m === 'corrected' ? ' fix' : m === 'cant_verify' ? ' cant' : ''; }
  function questionsHtml() {
    var qs = st.units.filter(function (u) { return u.type === 'q'; }), open = qs.filter(unitOpen), done = qs.filter(function (u) { return !unitOpen(u); });
    var h = '<div class="pv-sec">Questions (' + open.length + ' open)</div><p class="pv-sub">Tap an answer. Each answer is saved with your name and the time and goes to Weekly Payroll.</p>';
    if (!qs.length) return h + '<p class="muted">No questions this week.</p>';
    open.forEach(function (u) { h += '<div style="margin:.7rem 0">' + choiceBlock(u.items[0], '') + '</div>'; });
    if (!open.length) h += '<div class="pv-clear">No open questions ✓</div>';
    return h + solvedHtml(done);
  }
  function rulesHtml() {
    var r = (st.w && st.w.verifier_rules) || []; if (!r.length) return '';
    return '<details class="pv-rules"><summary>Rules for this week</summary><ul class="pv-list">' + r.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul></details>';
  }
  function finishHtml() {
    var c = counts(), w = st.w, ou = openUnits().length, h = '<div class="pv-sec">Finish</div>';
    var vf = (w.verifiers || []).map(function (v) { return esc(v.name) + ' (' + v.count + ')'; }).join(', ');
    if (w.locked) h += '<div class="pv-lock">🔒 Locked. Attested by ' + esc(w.attested_by) + ' on ' + esc(w.attested_at_ct) + '.' + (vf ? '<div class="pv-sub" style="font-weight:400">Checked by: ' + vf + '</div>' : '') + '</div>';
    else if (vf) h += '<div class="pv-sub">Checked so far by: ' + vf + '</div>';
    h += '<p style="font-size:1.1rem"><b>' + (solvedUnits().length) + ' of ' + (solvedUnits().length + ou) + '</b> people, routes and questions checked · ' + c.corrected + ' changed · ' + c.auto + ' empty lines auto-cleared</p>';
    var cants = items().filter(function (i) { return i.mark && i.mark.mark === 'cant_verify'; }), jf = cants.filter(forJeff), cn = cants.filter(function (i) { return !forJeff(i); });
    function li(x) { return '<li>' + esc(x.person) + (x.date ? ' · ' + esc(A.dayLabel(x.date)) : '') + ' · ' + esc(KIND[x.kind] || x.kind) + (x.mark.note ? ' — “' + esc(x.mark.note.replace(/^For Jeff:\s*/i, '')) + '”' : '') + '</li>'; }
    if (jf.length) h += '<div class="pv-jeff">Waiting on Jeff (' + jf.length + ')<ul class="pv-list" style="font-weight:400">' + jf.map(li).join('') + '</ul></div>';
    if (cn.length) h += '<div class="pv-hint red"><b>These will go to Weekly Payroll as NOT confirmed</b><ul class="pv-list">' + cn.map(li).join('') + '</ul></div>';
    if (w.locked && w.overrides) h += '<div class="pv-ovr">⚑ ' + w.overrides + ' item(s) changed by Jeff or Beverly' + (w.overrides_after_attest ? ' (' + w.overrides_after_attest + ' after the week was locked)' : '') + '. Weekly Payroll gets the original mark and the change.</div>';
    var wn = st.wn != null ? st.wn : (w.week_note || '');
    h += '<div class="pv-sec">Notes for the whole week</div><div class="pv-wn">' + (locked() ? '<div class="pv-notev">' + (esc(wn) || 'No overall note.') + '</div>' : '<textarea rows="4" maxlength="4000" id="pvWeekNote" placeholder="Anything Jeff or Weekly Payroll should know about this week (saves as you type)">' + esc(wn) + '</textarea>') + '</div>';
    var oq = w.open_questions || [];
    if (oq.length) h += '<div class="pv-notes"><details><summary>Background notes from Weekly Payroll (' + oq.length + ') — nothing to answer here</summary><ol class="pv-list">' + oq.map(function (q) { return '<li>' + esc(q) + '</li>'; }).join('') + '</ol></details></div>';
    if ((w.unloaded_weave || []).length) h += '<div class="pv-notev">Clocked in Weave this week but not in the payroll file: ' + w.unloaded_weave.map(function (u) { return esc(u.name) + ' (' + Number(u.hours).toFixed(2) + ' h)'; }).join(', ') + '.</div>';
    if (!w.locked) {
      var ready = !c.left && !Object.keys(st.q).length;
      h += '<button type="button" class="go pv-attest" data-pv-attest' + (ready ? '' : ' disabled') + '>Payroll complete, I attest this is accurate</button>' +
        (ready ? '' : '<p class="pv-sub" style="text-align:center">' + ou + ' left to check' + (Object.keys(st.q).length ? ' · saving…' : '') + '</p>');
    }
    return h;
  }
  function draw() {
    var el = st.el; if (!el || !document.body.contains(el)) return;
    var h = '<div class="pv">';
    if (st.opts.admin) h += '<label style="margin:0 0 .4rem;display:block"><input type="checkbox" data-pv-test style="width:auto"' + (isTest() ? ' checked' : '') + '> Show TEST weeks</label>';
    if (st.err) h += '<p class="err">' + esc(st.err) + '</p>';
    if (!st.weeks) { el.innerHTML = h + '<p class="muted">Loading…</p></div>'; return; }
    if (!st.weeks.length) { el.innerHTML = h + '<p class="muted">No payroll week has been loaded yet.</p></div>'; return; }
    if (st.weeks.length > 1) h += '<select data-pv-week style="margin:.2rem 0 .5rem">' + st.weeks.map(function (w) { return '<option value="' + esc(w.week_id) + '"' + (w.week_id === st.weekId ? ' selected' : '') + '>Week of ' + esc(A.dayLabel(w.week_start)) + (w.locked ? ' (locked)' : '') + (w.is_test ? ' TEST' : '') + '</option>'; }).join('') + '</select>';
    var w = st.w; if (!w || w.week_id !== st.weekId) { el.innerHTML = h + '<p class="muted">Loading…</p></div>'; return; }
    buildUnits(); st.ccards = {}; var cu = ensureCur();
    h += '<h2>Payroll check · week of ' + esc(A.dayLabel(w.week_start)) + (isTest() ? ' <span class="pv-flag red">TEST</span>' : '') + '</h2>' + progressHtml();
    var ou = openUnits().length, qo = qOpen();
    h += '<div class="pv-tabs"><button type="button" class="' + (st.view === 'review' ? 'navy' : 'ghost') + '" data-pv-view="review">To review' + (ou ? ' (' + ou + ')' : '') + '</button><button type="button" class="' + (st.view === 'q' ? 'navy' : 'ghost') + '" data-pv-view="q">Questions' + (qo ? ' (' + qo + ')' : '') + '</button><button type="button" class="' + (st.view === 'list' ? 'navy' : 'ghost') + '" data-pv-view="list">Everyone</button><button type="button" class="' + (st.view === 'finish' ? 'navy' : 'ghost') + '" data-pv-view="finish">Finish</button></div>' + rulesHtml() + (ovr() ? '<div class="pv-hint"><b>Changing a locked week</b>Any change you make needs a short reason, is logged with your name and the time, and Weekly Payroll is told.</div>' : '');
    if (st.view === 'review') h += reviewHtml(cu);
    else if (st.view === 'list') h += listHtml();
    else if (st.view === 'q') h += questionsHtml();
    else h += finishHtml();
    if (st.confirm) h += '<div class="pv-modal"><div><h3 style="margin:0 0 .4rem">Lock this week?</h3><p>“Payroll complete, I attest this is accurate.”</p><p class="pv-sub">' + (counts().cant) + ' item(s) are not confirmed and will be reported that way. After this, no more changes can be made.</p><button type="button" class="go" data-pv-yes>Yes, lock the week</button><button type="button" class="ghost" data-pv-no>Not yet</button></div></div>';
    var y = window.scrollY, ae = document.activeElement, fo = ae && ae.getAttribute && (ae.getAttribute('data-pv-note') || (ae.id === 'pvWeekNote' ? '#wn' : '') || (ae.getAttribute('data-pv-type') ? 'T:' + ae.getAttribute('data-pv-type') : '') || (ae.getAttribute('data-pv-f') && ae.closest('[data-pv-edit]') ? 'F:' + ae.closest('[data-pv-edit]').getAttribute('data-pv-edit') + '|' + ae.getAttribute('data-pv-f') : '')), ss = fo && ae.selectionStart;
    var keep = {}; el.querySelectorAll('[data-pv-edit]').forEach(function (b) { b.querySelectorAll('[data-pv-f]').forEach(function (i) { keep[b.getAttribute('data-pv-edit') + '|' + i.getAttribute('data-pv-f')] = i.value; }); });
    st.drawing = true; try { el.innerHTML = h + '</div>'; } finally { st.drawing = false; }
    el.querySelectorAll('[data-pv-edit]').forEach(function (b) { b.querySelectorAll('[data-pv-f]').forEach(function (i) { var k = b.getAttribute('data-pv-edit') + '|' + i.getAttribute('data-pv-f'); if (keep[k] !== undefined) i.value = keep[k]; }); });
    window.scrollTo(0, y); if (st.needTop) { st.needTop = false; window.scrollTo(0, Math.max(0, el.getBoundingClientRect().top + window.scrollY - 6)); }
    if (st.scrollTo) { var tgt = el.querySelector(st.scrollTo); st.scrollTo = ''; if (tgt) tgt.scrollIntoView({ block: 'start' }); }
    if (fo) { var t = fo === '#wn' ? document.getElementById('pvWeekNote') : fo.slice(0, 2) === 'T:' ? el.querySelector('[data-pv-type="' + fo.slice(2).replace(/"/g, '\\"') + '"]') : fo.slice(0, 2) === 'F:' ? (function () { var p = fo.slice(2).split('|'); var b = el.querySelector('[data-pv-edit="' + p[0].replace(/"/g, '\\"') + '"]'); return b && b.querySelector('[data-pv-f="' + p[1] + '"]'); })() : el.querySelector('[data-pv-note="' + fo.replace(/"/g, '\\"') + '"]'); if (t) { t.focus(); try { t.setSelectionRange(ss, ss); } catch (e) {} } }
  }
  function openUnitsKeys() { return openUnits().map(function (u) { return u.key; }); }
  function go(dir) {
    var ks = openUnitsKeys(); if (!ks.length) return; var i = ks.indexOf(st.cur), j = dir === 'back' ? (i <= 0 ? ks.length - 1 : i - 1) : (i + 1) % ks.length;
    st.cur = ks[j]; st.curIx = st.units.indexOf(unitByKey(st.cur)); st.edit = ''; st.dayOpen = ''; st.view = 'review'; st.needTop = true; st.quiet = true; draw(); st.quiet = false;
  }
  function flushNote(id, val) {
    var it = byId(id); if (!it) return; st.drafts[id] = val; if (locked()) return;
    if (it.mark && (val.trim() !== (it.mark.note || '').trim())) mark(it, it.mark.mark, it.mark.corrected, val);
  }
  // batch: mark many items at once (still one save per item on the server, one call)
  function markMany(list, type, note) {
    list.forEach(function (i) { var e = { item_id: i.item_id, mark: type, note: note || '', v: ++st.qv }; i.mark = { mark: type, corrected: null, note: e.note, by_name: myName(), at_ct: 'just now' }; st.q[i.item_id] = e; });
    qsave(); st.save = 'saving'; st.edit = ''; draw(); flush();
  }
  function weekOk(u) {   // “Week looks right”: everything open on this screen. A pay line that needs a note waits for its note.
    var list = [], blocked = [];
    u.items.forEach(function (i) { if (i.mark) return; if (needsHours(i)) { blocked.push(['hours', i]); return; } if (i.needs_note) { var nt = st.drafts[i.item_id] != null ? st.drafts[i.item_id] : ''; if (String(nt).trim().length < 3) { blocked.push(['note', i]); return; } list.push([i, nt]); return; } if (i.kind === 'choice') return; list.push([i, '']); });
    list.forEach(function (x) { var i = x[0], e = { item_id: i.item_id, mark: 'verified', note: x[1], v: ++st.qv }; i.mark = { mark: 'verified', corrected: null, note: x[1], by_name: myName(), at_ct: 'just now' }; st.q[i.item_id] = e; });
    if (list.length) { qsave(); st.save = 'saving'; }
    var b = blocked[0]; st.edit = '';
    if (b) { if (b[0] === 'note') st.noteOpen[b[1].item_id] = true; st.quiet = true; draw(); st.quiet = false; if (list.length) flush(); A.flash(b[0] === 'hours' ? 'Type the blank hours first (or tap Can’t confirm).' : 'Pay is on hold. Add a short note, or send it to Jeff.', true); var tgt = st.el.querySelector(b[0] === 'hours' ? '[data-item="' + b[1].item_id.replace(/"/g, '\\"') + '"], [data-pv-edit="' + b[1].item_id.replace(/"/g, '\\"') + '"]' : '[data-pv-note="' + b[1].item_id.replace(/"/g, '\\"') + '"]'); if (tgt) { tgt.scrollIntoView({ block: 'center' }); if (tgt.focus && /^(TEXTAREA|INPUT)$/.test(tgt.tagName)) tgt.focus(); } return; }
    draw(); flush();
  }
  var noteTimers = {};
  document.addEventListener('input', function (ev) {
    if (!st.el || !st.el.contains(ev.target)) return;
    var tid = ev.target.getAttribute('data-pv-type'); if (tid) st.drafts['T|' + tid] = ev.target.value;
    var cin = ev.target.getAttribute('data-pc-in'); if (cin && st.clock) st.clock.vals[cin] = ev.target.value;
    var id = ev.target.getAttribute('data-pv-note');
    if (id) { st.drafts[id] = ev.target.value; clearTimeout(noteTimers[id]); noteTimers[id] = setTimeout(function () { flushNote(id, st.drafts[id]); }, 900); }
    if (ev.target.id === 'pvWeekNote') { st.wn = ev.target.value; clearTimeout(st.wnTimer); st.save = 'saving'; drawSaved(); st.wnTimer = setTimeout(function () { saveWeekNote(st.wn); }, 900); }
  });
  document.addEventListener('focusout', function (ev) {
    if (st.drawing || !st.el || !st.el.contains(ev.target)) return;
    var id = ev.target.getAttribute && ev.target.getAttribute('data-pv-note');
    if (id) { clearTimeout(noteTimers[id]); flushNote(id, ev.target.value); }
    if (ev.target.id === 'pvWeekNote' && st.wn != null) { clearTimeout(st.wnTimer); saveWeekNote(st.wn); }
  });
  document.addEventListener('toggle', function (ev) {   // remembers which <details> are open (the screen is rebuilt after every tap)
    var t = ev.target; if (!st.el || !t || !t.getAttribute || !st.el.contains(t)) return; var k = t.getAttribute('data-pv-det'); if (!k) return;
    if (!!st.open[k] === t.open && st.open[k] !== undefined) return;
    st.open[k] = t.open; if (t.open) { var y = window.scrollY; draw(); window.scrollTo(0, y); }
  }, true);
  document.addEventListener('click', function (ev) {
    if (!st.el || !st.el.contains(ev.target)) return;
    var t, it;
    if ((t = ev.target.closest('[data-pv-view]'))) { st.view = t.dataset.pvView; st.edit = ''; st.needTop = true; st.quiet = true; draw(); st.quiet = false; return; }
    if ((t = ev.target.closest('[data-pv-goto]'))) {
      var gu = unitByKey(t.dataset.pvGoto); if (!gu) return; st.edit = ''; st.dayOpen = ''; st.view = 'review'; st.quiet = true;
      if (unitOpen(gu)) { st.cur = gu.key; st.curIx = st.units.indexOf(gu); st.needTop = true; } else { st.open.solved = true; st.open['sv|' + gu.key] = true; st.scrollTo = '[data-sv="' + gu.key + '"]'; }
      draw(); st.quiet = false; return;
    }
    if ((t = ev.target.closest('[data-pv-go]'))) return go(t.dataset.pvGo);
    if ((t = ev.target.closest('[data-pv-wk]'))) { var wu = unitByKey(t.dataset.pvWk); if (wu) weekOk(wu); return; }
    if ((t = ev.target.closest('[data-pv-day]'))) {
      var da = t.dataset.pvDay, dd = findDay(t.dataset.key); if (!dd) return;
      if (da === 'chg') { st.dayOpen = st.dayOpen === dd.key ? '' : dd.key; st.edit = ''; return draw(); }
      if (da === 'close') { st.dayOpen = ''; return draw(); }
      if (da === 'ok') { var blank = dd.open.filter(needsHours), okl = dd.open.filter(function (i) { return !needsHours(i) && !i.needs_note; }); if (okl.length) markMany(okl, 'verified', ''); if (blank.length) { A.flash('Type the blank hours first, or tap Can’t confirm.', true); var bx = st.el.querySelector('[data-pv-edit="' + blank[0].item_id.replace(/"/g, '\\"') + '"]'); if (bx) bx.scrollIntoView({ block: 'center' }); } return; }
      if (da === 'cant') return markMany(dd.open, 'cant_verify', '');
    }
    if ((t = ev.target.closest('[data-pv-jeff]'))) { it = byId(t.dataset.pvJeff); if (!it) return; var jq = it.kind === 'choice' ? ((it.loaded || {}).question || '') : 'rate or pay type needed for ' + it.person; return mark(it, 'cant_verify', null, 'For Jeff: ' + jq.slice(0, 220)); }
    if ((t = ev.target.closest('[data-pv-more]'))) { st.open['qt|' + t.dataset.pvMore] = true; draw(); var ti = st.el.querySelector('[data-pv-type="' + t.dataset.pvMore.replace(/"/g, '\\"') + '"]'); if (ti) ti.focus(); return; }
    if ((t = ev.target.closest('[data-pv-reopen]'))) { st.open['qe|' + t.dataset.pvReopen] = true; return draw(); }
    if ((t = ev.target.closest('[data-pv-noteopen]'))) { st.noteOpen[t.dataset.pvNoteopen] = true; draw(); var ta = st.el.querySelector('[data-pv-note="' + t.dataset.pvNoteopen.replace(/"/g, '\\"') + '"]'); if (ta) ta.focus(); return; }
    if ((t = ev.target.closest('[data-pc-open]'))) { var cc = st.ccards[t.dataset.pcOpen]; if (!cc) return; st.clock = { key: cc.key, card: cc, emp: clockEmp(cc), vals: {}, data: null, err: '', edit: '', rm: '', changed: false }; draw(); return pcLoad(st.clock); }
    if (ev.target.closest('[data-pc-done]')) { st.clock = null; return draw(); }
    if ((t = ev.target.closest('[data-pc-do]'))) { var K1 = st.clock, cc1 = K1.card; return pcDo({ op: 'close_open', date: K1.vals.cdate || cc1.date, time: K1.vals.ctime || '17:00' }); }
    if ((t = ev.target.closest('[data-pc-chg]'))) { var K2 = st.clock, pp = (K2.data.punches || []).filter(function (x) { return x.punch_id === t.dataset.pcChg; })[0]; if (pp) { var ct2 = ctParts(pp.iso); K2.vals.edate = ct2.date; K2.vals.etime = ct2.time; } K2.edit = t.dataset.pcChg; K2.rm = ''; return draw(); }
    if ((t = ev.target.closest('[data-pc-save]'))) { var K3 = st.clock; return pcDo({ op: 'set_time', punch_id: t.dataset.pcSave, date: K3.vals.edate, time: K3.vals.etime }); }
    if ((t = ev.target.closest('[data-pc-rm]'))) { st.clock.rm = t.dataset.pcRm; st.clock.edit = ''; return draw(); }
    if (ev.target.closest('[data-pc-rmno]')) { st.clock.rm = ''; return draw(); }
    if ((t = ev.target.closest('[data-pc-rmyes]'))) return pcDo({ op: 'void_punch', punch_id: t.dataset.pcRmyes });
    if (ev.target.closest('[data-pc-add]')) { var K4 = st.clock, cc4 = K4.card; return pcDo({ op: 'add_punch', punch_type: K4.vals.atype || 'clock_in', date: K4.vals.adate || cc4.date, time: K4.vals.atime || '08:00' }); }
    if ((t = ev.target.closest('[data-pc-useh]'))) { var hi2 = byId(t.dataset.id); if (!hi2) return; var rs = st.clock ? String(st.clock.vals.reason || '').trim() : ''; return mark(hi2, 'corrected', { hours: Number(t.dataset.pcUseh) }, locked() ? undefined : 'Clock corrected: ' + rs); }
    if ((t = ev.target.closest('[data-pv-chip]'))) { var id = t.dataset.pvFor, cur = st.drafts[id] != null ? st.drafts[id] : ((byId(id).mark || {}).note || ''); var v = (cur ? cur.replace(/\s+$/, '') + ' ' : '') + t.dataset.pvChip; st.drafts[id] = v; st.noteOpen[id] = true; flushNote(id, v); draw(); return; }
    if ((t = ev.target.closest('[data-pv-act]'))) {
      it = byId(t.dataset.id); if (!it) return; var act = t.dataset.pvAct, note = st.drafts[it.item_id] != null ? st.drafts[it.item_id] : ((it.mark || {}).note || '');
      if (act === 'verified') {
        if (needsHours(it)) { st.edit = it.item_id; return draw(); }
        if (it.needs_note && note.trim().length < 3) { st.noteOpen[it.item_id] = true; draw(); A.flash('Pay is on hold. Add a short note first, or use Change to…', true); var ta2 = st.el.querySelector('[data-pv-note="' + it.item_id.replace(/"/g, '\\"') + '"]'); if (ta2) ta2.focus(); return; }
        return mark(it, 'verified', null, note);
      }
      if (act === 'corrected') { st.edit = st.edit === it.item_id ? '' : it.item_id; return draw(); }
      if (act === 'cant') { st.noteOpen[it.item_id] = true; return mark(it, 'cant_verify', null, note); }
    }
    if ((t = ev.target.closest('[data-pv-typeok]'))) { it = byId(t.dataset.pvTypeok); var box0 = t.closest('.pv-type'), tv = box0 ? box0.querySelector('input').value.trim() : ''; if (!tv) return A.flash('Type an answer first.', true); var nt0 = st.drafts[it.item_id] != null ? st.drafts[it.item_id] : (locked() ? '' : (it.mark || {}).note || ''); delete st.drafts['T|' + it.item_id]; return mark(it, 'corrected', { choice: tv }, nt0); }
    if ((t = ev.target.closest('[data-pv-pick]'))) { it = byId(t.dataset.pvPick); var opt = (it.loaded.options || [])[Number(t.dataset.k)]; var nt = st.drafts[it.item_id] != null ? st.drafts[it.item_id] : ((it.mark || {}).note || ''); return mark(it, 'corrected', { choice: opt }, nt); }
    if ((t = ev.target.closest('[data-pv-use]'))) { var inp = t.parentNode.querySelector('[data-pv-f="hours"]'); if (inp) inp.value = t.dataset.pvUse; return; }
    if ((t = ev.target.closest('[data-pv-cancel]'))) { st.edit = ''; return draw(); }
    if ((t = ev.target.closest('[data-pv-save]'))) {
      var x = byId(t.dataset.pvSave), box = t.closest('[data-pv-edit]'), c2 = {}, bad = '';
      box.querySelectorAll('[data-pv-f]').forEach(function (i) {
        var k = i.dataset.pvF, v = i.value.trim(), l = x.loaded || {};
        if (k === 'rate_components' || k === 'adjustments') { var cur2 = listText(l[k], k === 'adjustments' ? 'type' : 'label'); if (v === cur2) return; var p = parseList(v, k === 'adjustments' ? 'type' : 'label'); if (!p) { bad = 'Write each line as: name = amount'; return; } c2[k] = p; return; }
        if (i.type === 'number') { var nv = v === '' ? null : Number(v); if (nv !== null && (!isFinite(nv) || nv < 0)) { bad = 'Numbers only.'; return; } if (nv !== (l[k] == null ? null : Number(l[k]))) c2[k] = nv; return; }
        var sv = v === '' ? null : v; if (sv !== (l[k] == null ? null : String(l[k]))) c2[k] = sv;
      });
      if (bad) return A.flash(bad, true);
      if (x.kind === 'packages' && c2.packages !== undefined && (x.loaded || {}).packages_confirmed != null) c2.packages_confirmed = c2.packages;
      if (!Object.keys(c2).length) return A.flash('Nothing changed. Use Looks right if the value is right.', true);
      return mark(x, 'corrected', c2, st.drafts[x.item_id] != null ? st.drafts[x.item_id] : ((x.mark || {}).note || ''));
    }
    if ((t = ev.target.closest('[data-pv-attest]'))) { if (!t.disabled) { st.confirm = true; draw(); } return; }
    if ((t = ev.target.closest('[data-pv-no]'))) { st.confirm = false; return draw(); }
    if ((t = ev.target.closest('[data-pv-yes]'))) return attest();
  });
  document.addEventListener('change', function (ev) {
    if (!st.el || !st.el.contains(ev.target)) return;
    if (ev.target.matches('[data-pv-week]')) { st.weekId = ev.target.value; loadWeek(st.weekId, true); }
    if (ev.target.matches('[data-pv-test]')) { st.opts.test = ev.target.checked; st.weeks = null; st.w = null; st.weekId = ''; loadWeeks(); }
  });

  window.WTPayroll = {
    mount: function (el, opts) {   // re-use what is on screen for 60 s (tab switches), else fetch once and resume at the first unmarked item
      opts = opts || {};
      var test = opts.admin ? !!(st.opts.admin && st.opts.test) : !!opts.test;
      var same = st.weeks && st.w && test === isTest() && Date.now() - st.loadedAt < 60000;
      st.el = el; st.opts = { admin: !!opts.admin, test: test };
      if (same) return draw();
      st.weeks = null; st.w = null; draw(); loadWeeks();
    },
    reset: function () { st = fresh(); }
  };
})();
