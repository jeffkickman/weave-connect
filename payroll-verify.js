/* Weave Time v29 — Payroll check (lazy-loaded by payroll-gate.js; never on the clock-in path).
   ONE PERSON-DAY AT A TIME: a focused card per person and day (hours, packages, route), a card for each person's weekly pay line,
   a card per route and day, and a card per open question. Every item gets three big buttons: Verified / Corrected / Can't verify.
   Every tap saves at once (Saved ✓); a local queue retries when offline. Notes autosave. "Payroll complete" needs every item marked
   and a confirm. No pay math here (Weekly Payroll recalculates), and nothing is ever changed by a hint. */
(function () {
  'use strict';
  var A = window.WTApp; if (!A) return;
  var esc = A.esc, S = A.settings;
  function fresh() { return { el: null, opts: {}, weeks: null, weekId: '', w: null, err: '', view: 'card', pos: 0, cards: [], q: {}, drafts: {}, noteOpen: {}, edit: '', save: 'saved', flushing: false, retry: 0, loadedAt: 0, wn: null, wnTimer: 0, qv: 0, confirm: false, clock: null }; }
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

  var FLAG = { missing: ['Missing', 1], hold: ['HOLD', 1], rate_needed: ['Rate needed', 1], differs: ['Differs from Weave', 0], disputed: ['Disputed', 1], weave_only: ['Only in Weave', 1], question: ['Needs an answer', 1] };
  var KIND = { hours: 'Hours worked', packages: 'Packages delivered', route: 'Route', rtpkg: 'Packages on this route', pay: 'Weekly pay line', choice: 'Question' };
  var PAYT = { per_package: 'Per package', hourly: 'Hourly', salary: 'Salary' };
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
  function flag(f) { var x = FLAG[f]; return x ? '<span class="pv-flag' + (x[1] ? ' red' : '') + '">' + x[0] + '</span>' : ''; }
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
  function counts() {
    var t = 0, d = 0, c = 0, x = 0, selfLeft = 0; items().forEach(function (i) { t++; if (i.mark) { d++; if (i.mark.mark === 'corrected') c++; if (i.mark.mark === 'cant_verify') x++; } else if (isSelf(i)) selfLeft++; });
    return { total: t, done: d, corrected: c, cant: x, left: t - d, selfLeft: selfLeft };
  }

  // ----- cards -----
  function buildCards() {
    var persons = [], seen = {}, by = {}, routes = [], rseen = {}, ch = [];
    items().forEach(function (i) {
      if (i.kind === 'choice') { ch.push(i); return; }
      if (i.kind === 'rtpkg') { if (!rseen[i.person_key]) { rseen[i.person_key] = []; routes.push(i.person_key); } rseen[i.person_key].push(i); return; }
      if (!seen[i.person_key]) { seen[i.person_key] = 1; persons.push(i.person_key); by[i.person_key] = { days: {}, pay: null, name: i.person }; }
      if (i.kind === 'pay') by[i.person_key].pay = i; else (by[i.person_key].days[i.date] = by[i.person_key].days[i.date] || []).push(i);
    });
    var cards = [];
    persons.forEach(function (pk) {
      var p = by[pk]; Object.keys(p.days).sort().forEach(function (dt) { cards.push({ key: 'd|' + pk + '|' + dt, type: 'day', group: 'p|' + pk, name: p.name, date: dt, items: p.days[dt] }); });
      if (p.pay) cards.push({ key: 'p|' + pk, type: 'pay', group: 'p|' + pk, name: p.name, items: [p.pay] });
    });
    routes.forEach(function (rk) { rseen[rk].sort(function (a, b) { return a.date < b.date ? -1 : 1; }).forEach(function (i) { cards.push({ key: 'r|' + rk + '|' + i.date, type: 'route', group: 'r|' + rk, name: i.person, date: i.date, items: [i] }); }); });
    ch.forEach(function (i) { cards.push({ key: 'q|' + i.item_id, type: 'choice', group: 'q', name: i.person, items: [i] }); });
    st.cards = cards;
  }
  function cardDone(c) { return c.items.every(function (i) { return i.mark || isSelf(i); }); }
  function firstOpen(from) { for (var k = 0; k < st.cards.length; k++) { var j = (from + k) % st.cards.length; if (st.cards[j].items.some(actionable)) return j; } return -1; }

  // ----- hints: read-only, computed from numbers already on the screen, never change anything -----
  function hintsFor(card) {
    var out = [], hs = card.items.filter(function (i) { return i.kind === 'hours'; }), ps = card.items.filter(function (i) { return i.kind === 'packages'; }), rs = card.items.filter(function (i) { return i.kind === 'route'; });
    function add(t, red) { if (out.every(function (x) { return x.t !== t; })) out.push({ t: t, red: !!red }); }
    hs.forEach(function (h) {
      var l = h.loaded || {}, w = (h.weave || {}).hours, notes = l.notes || '';
      if (/OPEN SHIFT/.test(notes)) add('Weave clock: OPEN SHIFT, clocked in with no clock-out. Do not trust the hours Weave shows. Enter the real hours.', true);
      else if (/Weave clock shows/.test(notes)) add('Weave clock: more than 8 hours on this day, maybe a forgotten clock-out. Check and enter the real hours.');
      else if (l.hours == null && w > 0) add('Weave clock: ' + Number(w).toFixed(2) + ' h, payroll file blank.');
      else if (l.hours != null && w != null && Math.abs(l.hours - w) > 0.25) add('Weave clock: ' + Number(w).toFixed(2) + ' h vs payroll file ' + Number(l.hours).toFixed(2) + ' h.');
      else if (l.hours > 0 && (w == null || w === 0) && (h.weave || {}).matched) add('Payroll file says ' + Number(l.hours).toFixed(2) + ' h, but there are no Weave clock punches.');
      if (/from Weave clock/.test(l.source || '') && l.hours != null) add('Hours filled in from the Weave clock (a finished clock-in and clock-out). Still check them.');
    });
    var hv = hs.reduce(function (s, h) { var l = h.loaded || {}; return s + (l.hours || 0) + 0; }, 0), wv = hs.reduce(function (s, h) { return s + ((h.weave || {}).hours || 0); }, 0);
    ps.forEach(function (p) {
      var l = p.loaded || {}, w = (p.weave || {}).packages;
      if (w != null && l.packages != null && w !== l.packages && (w > 0 || l.packages > 0)) add('Weave route screens: ' + w + ' packages vs payroll file ' + l.packages + '.');
      if (w > 0 && (l.packages == null || l.packages === 0)) add('Weave route screens show ' + w + ' packages; the payroll file shows none.');
      if ((hv > 0 || wv > 0) && !(l.packages > 0) && !(l.packages_disputed > 0)) add('Clocked in (' + Number(hv || wv).toFixed(2) + ' h) but 0 packages. Fine for office work.');
      if (l.packages_disputed > 0) add('Disputed (not counted): ' + l.packages_disputed + '. The same disputed packages can appear under two people, so answer the “Who drove?” question once.');
    });
    rs.forEach(function (r) {
      var l = r.loaded || {}, w = (r.weave || {}).routes || [];
      if (w.length && l.route && w.map(function (x) { return String(x).toLowerCase().replace(/[^a-z0-9]/g, ''); }).indexOf(String(l.route).toLowerCase().replace(/[^a-z0-9]/g, '')) === -1) add('Weave route screens show ' + w.join(', ') + '; payroll file says ' + l.route + '.');
    });
    card.items.forEach(function (i) {
      var l = i.loaded || {}, w = i.weave || {};
      if (i.kind === 'rtpkg' && w.packages != null && l.packages != null && w.packages !== l.packages) add('Weave route screens: ' + w.packages + ' vs payroll file ' + l.packages + '.');
      if (i.kind === 'pay') {
        if (l.rate == null && l.pay_type !== 'salary') add('No rate in the payroll file. Start date / rate?', true);
        var days = 0; items().forEach(function (x) { if (x.kind === 'hours' && x.person_key === i.person_key) days += (x.loaded || {}).hours || 0; });
        if (l.hours != null && days > 0 && Math.abs(days - l.hours) > 0.25) add('Day hours add up to ' + days.toFixed(2) + ' h; weekly line says ' + Number(l.hours).toFixed(2) + ' h.');
        if (w.week_hours != null && l.hours != null && w.week_hours > 0 && Math.abs(w.week_hours - l.hours) > 0.25) add('Weave clock week total: ' + Number(w.week_hours).toFixed(2) + ' h vs ' + Number(l.hours).toFixed(2) + ' h on this line.');
      }
    });
    return out;
  }
  function cardNotes(card) {   // the payroll file's note for the day (same on all three items) shown once, clearly
    var seen = {}, out = []; card.items.forEach(function (i) { var t = (i.loaded || {}).notes; if (t && !seen[t]) { seen[t] = 1; out.push(t); } }); return out;
  }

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
      st.w = j; st.weekId = j.week_id; st.loadedAt = Date.now(); st.drafts = {}; st.wn = null;
      try { st.q = JSON.parse(localStorage.getItem(qkey()) || '{}') || {}; } catch (e) { st.q = {}; }
      Object.keys(st.q).forEach(function (id2) { var it = byId(id2), e = st.q[id2]; if (it && !j.locked) it.mark = { mark: e.mark, corrected: e.corrected || null, note: e.note || '', by_name: '', at_ct: '' }; else delete st.q[id2]; });
      buildCards();
      if (resume) { st.needTop = true; var f = firstOpen(0); if (j.locked || f < 0) { st.view = 'finish'; st.pos = 0; } else { st.view = 'card'; st.pos = f; } }
      else st.pos = Math.min(st.pos, Math.max(0, st.cards.length - 1));
      draw(); flush();
    }, net);
  }
  function fail(j) {
    if (j && j.authError) { A.authLost(); return; }
    st.err = j && j.error === 'forbidden' ? 'Payroll is only for the payroll checkers.' : /Unknown action/i.test((j && j.error) || '') ? 'The Weave Time server needs the latest update.' : ((j && (j.detail || j.error)) || 'Something went wrong.');
    draw();
  }
  function net() { st.err = 'Could not reach the Weave Time server. Nothing was lost; try again.'; draw(); }

  // ----- saving: every tap is applied on screen at once, queued, and retried until the server has it -----
  function mark(it, type, corrected, note) {
    if (!it) return;
    if (locked()) { if (ovr()) overrideMark(it, type, corrected); return; }
    var entry = { item_id: it.item_id, mark: type, note: String(note == null ? (st.drafts[it.item_id] != null ? st.drafts[it.item_id] : (it.mark && it.mark.note) || '') : note).trim() };
    if (type === 'corrected') entry.corrected = corrected;
    it.mark = { mark: type, corrected: corrected || null, note: entry.note, by_name: myName(), at_ct: 'just now' };
    entry.v = ++st.qv; st.q[it.item_id] = entry; qsave(); st.save = 'saving'; st.edit = ''; draw(); flush();
  }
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
  function origText(o) { if (!o) return 'no earlier mark'; return o.mark === 'verified' ? '✓ Verified' : o.mark === 'cant_verify' ? '? Can’t verify' : '✎ Corrected'; }
  function markLine(it) {
    var m = it.mark; if (!m) return '';
    var pre = m.override ? '<div class="pv-ovr">⚑ Override by ' + esc(m.by_name || '') + (m.override.level === 2 ? ' (top)' : '') + (m.at_ct ? ' · ' + esc(m.at_ct) : '') + ' — was: ' + esc(origText(m.override.original)) + '</div>' : '';
    if (m.mark === 'verified') return pre + '<div class="pv-mk ok">✓ Verified</div>';
    if (m.mark === 'cant_verify') return pre + '<div class="pv-mk cant">? Can’t verify</div>';
    var c = m.corrected || {}, parts = Object.keys(c).map(function (k) { var v = c[k]; return k.replace(/_/g, ' ') + ' → ' + (Array.isArray(v) ? v.map(function (x) { return (x.label || x.type || '') + ' ' + money(x.amount); }).join(', ') : esc(v == null ? '—' : v)); });
    return pre + '<div class="pv-mk fix">✎ Corrected: ' + esc(parts.join('; ')) + '</div>';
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
  function editor(it) {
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
    return '<div class="pv-edit" data-pv-edit="' + esc(it.item_id) + '">' + f + '<div class="pv-btn3" style="grid-template-columns:1fr 2fr"><button type="button" class="ghost" data-pv-cancel>Cancel</button><button type="button" class="go" data-pv-save="' + esc(it.item_id) + '">Save correction</button></div></div>';
  }
  function listText(a, k) { return (Array.isArray(a) ? a : []).map(function (x) { return (x[k] || '') + ' = ' + (x.amount == null ? '' : x.amount) + (k === 'type' && x.note ? ' = ' + x.note : ''); }).join('\n'); }
  function parseList(s, k) {
    var out = [], bad = false;
    String(s || '').split('\n').forEach(function (ln) { ln = ln.trim(); if (!ln) return; var p = ln.split('='); var amt = Number(String(p[1] || '').replace(/[$,\s]/g, ''));
      if (p.length < 2 || !isFinite(amt)) { bad = true; return; } var o = {}; o[k] = p[0].trim(); o.amount = amt; if (k === 'type') o.note = p.slice(2).join('=').trim(); out.push(o); });
    return bad ? null : out;
  }
  function threeBtns(it) {
    if (!editable()) return '';
    var m = it.mark && it.mark.mark;
    return '<div class="pv-btn3"><button type="button" class="ghost' + (m === 'verified' ? ' on-ok' : '') + '" data-pv-act="verified" data-id="' + esc(it.item_id) + '">✓ Verified</button>' +
      '<button type="button" class="ghost' + (m === 'corrected' || st.edit === it.item_id ? ' on-fix' : '') + '" data-pv-act="corrected" data-id="' + esc(it.item_id) + '">✎ Corrected</button>' +
      '<button type="button" class="ghost' + (m === 'cant_verify' ? ' on-cant' : '') + '" data-pv-act="cant" data-id="' + esc(it.item_id) + '">? Can’t verify</button></div>';
  }
  function itemBlock(it) {
    var l = it.loaded || {}, m = it.mark && it.mark.mark, cls = m === 'verified' ? ' ok' : m === 'corrected' ? ' fix' : m === 'cant_verify' ? ' cant' : '';
    if (isSelf(it) && !m) cls += ' self';
    if (it.kind === 'choice') return choiceBlock(it, cls);
    if (it.kind === 'pay') return payBlock(it, cls);
    var h = '<div class="pvi' + cls + (it.flag && FLAG[it.flag] && FLAG[it.flag][1] ? ' hot' : '') + '" data-item="' + esc(it.item_id) + '"><div class="pvi-lab">' + esc(KIND[it.kind]) + flag(it.flag) + '</div><div class="pvi-val">' + cellVal(it) + '</div>' + itemSub(it) + markLine(it);
    h += isSelf(it) ? selfBanner(it) : threeBtns(it) + (st.edit === it.item_id ? editor(it) : '') + noteArea(it);
    return h + '</div>';
  }
  function selfBanner(it) { return it.mark ? '' : '<div class="pv-self">Second check needed (Jeff or Beverly). You can’t mark your own rows.</div>'; }
  function choiceBlock(it, cls) {
    var l = it.loaded || {}, m = it.mark, picked = m && m.mark === 'corrected' && m.corrected ? m.corrected.choice : '', opts = l.options || [];
    var h = '<div class="pvi pvc-wide' + cls + ' hot" data-item="' + esc(it.item_id) + '"><div class="pvi-lab">Question' + flag(it.flag) + '</div><div class="pvi-val" style="font-size:1.35rem">' + esc(l.question || it.person) + '</div>';
    if (l.packages != null) h += '<div class="pvi-sub">Packages: ' + l.packages + ' (counted once)</div>';
    if (l.notes) h += '<div class="pv-notev">' + esc(l.notes) + '</div>';
    var typedV = st.drafts['T|' + it.item_id] != null ? st.drafts['T|' + it.item_id] : (picked && opts.indexOf(picked) === -1 ? picked : '');
    if (editable()) h += '<div class="pv-opts">' + opts.map(function (o, k) { return '<button type="button" class="ghost' + (picked === o ? ' on-fix' : '') + '" data-pv-pick="' + esc(it.item_id) + '" data-k="' + k + '">' + (picked === o ? '✓ ' : '') + esc(o) + '</button>'; }).join('') +
      '<button type="button" class="ghost' + (m && m.mark === 'cant_verify' ? ' on-cant' : '') + '" data-pv-act="cant" data-id="' + esc(it.item_id) + '" style="' + (m && m.mark === 'cant_verify' ? 'background:#c0392b;color:#fff' : '') + '">? Can’t verify</button></div><div class="pv-type"><input type="text" maxlength="400" data-pv-type="' + esc(it.item_id) + '" placeholder="Or type your own answer" value="' + esc(typedV) + '"><button type="button" class="go" data-pv-typeok="' + esc(it.item_id) + '">Save</button></div>';
    else h += markLine(it);
    if (m && m.mark === 'corrected' && m.corrected && m.corrected.choice) h += '<div class="pv-ans">Answer: ' + esc(m.corrected.choice) + (m.by_name ? ' · ' + esc(m.by_name) + (m.at_ct ? ' · ' + esc(m.at_ct) : '') : '') + '</div>';
    return h + (m && m.mark === 'cant_verify' ? markLine(it) : '') + (m && m.override ? markLine(it) : '') + noteArea(it) + '</div>';
  }
  function payBlock(it, cls) {
    var l = it.loaded || {}, w = it.weave || {}, rc = Array.isArray(l.rate_components) ? l.rate_components : null, ad = Array.isArray(l.adjustments) ? l.adjustments : [];
    var def = /default weekly hours/.test(l.notes || '');
    var h = '<div class="pvi pvc-wide' + cls + ' hot" data-item="' + esc(it.item_id) + '"><div class="pvi-lab">Weekly pay line' + flag(it.flag) + '</div><table class="pv-pay">' +
      '<tr><td>Pay type</td><td><b>' + esc(PAYT[l.pay_type] || l.pay_type || '—') + '</b></td></tr>' +
      '<tr><td>Rate</td><td><b>' + (l.rate == null ? '<span class="pvi-warn">none yet</span>' : money(l.rate)) + '</b>' + (l.unit ? ' / ' + esc(l.unit) : '') + '</td></tr>' +
      (rc && rc.length ? '<tr><td>Rate parts</td><td>' + rc.map(function (x) { return esc(x.label) + ' ' + money(x.amount); }).join(' + ') + '</td></tr>' : '') +
      '<tr><td>Weekly hours</td><td><b>' + n(l.hours, 2) + '</b>' + (def ? ' <span class="pv-flag">default</span>' : '') + (w.week_hours != null && w.week_hours > 0 ? ' <span class="pvi-sub">Weave clock: ' + Number(w.week_hours).toFixed(2) + ' h</span>' : '') + '</td></tr>' +
      '<tr><td>Packages</td><td><b>' + n(l.packages) + '</b> delivered' + (l.packages_disputed ? ' <span class="pvi-sub">· disputed (not counted, shared between people): see the questions</span>' : '') + '</td></tr>' +
      '<tr><td>Adjustments</td><td>' + (ad.length ? ad.map(function (x) { return esc(x.type) + ' ' + money(x.amount) + (x.note ? ' — ' + esc(x.note) : ''); }).join('<br>') : 'none') + '</td></tr>' +
      '<tr><td>Status</td><td><b>' + esc(l.status || 'ready') + '</b></td></tr></table>' + (l.notes ? '<div class="pv-notev">' + esc(l.notes) + '</div>' : '') + markLine(it);
    h += isSelf(it) ? selfBanner(it) : threeBtns(it) + (st.edit === it.item_id ? editor(it) : '') + noteArea(it);
    return h + '</div>';
  }
  function cardHtml(c) {
    var h = '<div class="pvc">', first = c.items[0], flags = [];
    var title = c.name, sub = '';
    if (c.type === 'day') { var rts = {}; c.items.forEach(function (i) { var r = (i.loaded || {}).route; if (r && i.kind === 'route') rts[r] = 1; }); sub = dayLong(c.date) + (Object.keys(rts).length ? ' · route ' + esc(Object.keys(rts).join(' + ')) : ' · no route'); }
    if (c.type === 'route') sub = dayLong(c.date);
    if (c.type === 'pay') sub = 'Weekly pay line · Sun ' + esc(A.dayLabel(st.w.week_start)) + ' – Sat ' + esc(A.dayLabel(addDays(st.w.week_start, 6)));
    if (c.type === 'choice') { title = 'Open question'; sub = 'Pick the answer, or mark it Can’t verify'; }
    h += '<div class="pvc-head"><div class="pvc-title">' + esc(title) + (c.type === 'route' ? ' <span class="pvc-sub">· route</span>' : '') + '</div><div class="pvc-sub">' + sub + '</div>';
    var l0 = first.loaded || {}, meta = [];
    if (c.type === 'day') { if (l0.status && l0.status !== 'not_in_file') meta.push('Status: ' + l0.status); if (l0.source) meta.push('Source: ' + l0.source); if (l0.status === 'not_in_file') meta.push('Not in the payroll file'); }
    if (meta.length) h += '<div class="pvc-meta">' + esc(meta.join(' · ')) + '</div>';
    h += '</div>';
    if (c.type === 'day' && (first.loaded || {}).status === 'not_in_file') h += '<div class="pv-hint"><b>Payroll file</b>Nothing in the payroll file for this day: all three are 0. Verify the zeros.</div>';
    cardNotes(c).forEach(function (t) { if (t !== 'not in payroll file, verify 0' && c.type !== 'choice' && c.type !== 'pay') h += '<div class="pv-notev">' + esc(t) + '</div>'; });
    hintsFor(c).forEach(function (x) { h += '<div class="pv-hint' + (x.red ? ' red' : '') + '"><b>Hint (changes nothing)</b>' + esc(x.t) + '</div>'; });
    h += clockHtml(c);
    h += '<div class="pvc-items">';
    if (c.type === 'day') { var ents = {}; c.items.forEach(function (i) { (ents[i.entry] = ents[i.entry] || []).push(i); }); Object.keys(ents).sort().forEach(function (e, k) { if (Object.keys(ents).length > 1) h += '<div class="pvc-wide pvc-sub"><b>Route ' + (k + 1) + ' of ' + Object.keys(ents).length + '</b></div>'; ents[e].forEach(function (i) { h += itemBlock(i); }); }); }
    else c.items.forEach(function (i) { h += itemBlock(i); });
    h += '</div>';
    var quick = c.items.filter(function (i) { return actionable(i) && !needsHours(i) && !i.needs_note && i.kind !== 'choice' && i.kind !== 'pay'; });
    if (!locked() && quick.length > 1) h += '<button type="button" class="go pv-quick" data-pv-all>Everything on this card is right ✓ (' + quick.length + ')</button>';
    return h + '</div>';
  }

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
      if (!j.ok) { K.err = j.error === 'forbidden' ? 'Clock fixes are only for Marcia, Jeff and Beverly.' : /Unknown action/i.test(j.error || '') ? 'The Weave Time server needs the latest update.' : (j.error || 'Could not load the punches.'); K.data = K.data || { days: [], punches: [], state: 'off', week_hours: 0 }; return draw(); }
      K.data = j; K.err = ''; draw();
    }, function () { K.err = 'Could not reach the Weave Time server.'; K.data = K.data || { days: [], punches: [], state: 'off', week_hours: 0 }; draw(); });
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
  function progressHtml() {
    var c = counts(), w = st.w, pct = c.total ? Math.round(100 * c.done / c.total) : 0;
    var sv = st.save === 'saved' ? '<span class="pv-saved" id="pvSaved">Saved ✓</span>' : st.save === 'offline' ? '<span class="pv-saved off" id="pvSaved">Offline: ' + Object.keys(st.q).length + ' change(s) waiting, retrying…</span>' : '<span class="pv-saved sav" id="pvSaved">Saving…</span>';
    return '<div class="pv-top">' + sv + '<div class="pv-big">' + c.done + ' of ' + c.total + ' <small>done</small></div><div class="pv-bar"><i style="width:' + pct + '%"></i></div><div class="pv-chips">' +
      '<span class="pv-chip ok">' + c.left + ' left</span>' + (c.corrected ? '<span class="pv-chip fix">✎ ' + c.corrected + ' corrected</span>' : '') + (c.cant ? '<span class="pv-chip cant">? ' + c.cant + ' can’t verify</span>' : '') +
      '</div></div>';
  }
  function drawSaved() { var e = document.getElementById('pvSaved'); if (!e) return; e.className = 'pv-saved' + (st.save === 'saved' ? '' : st.save === 'offline' ? ' off' : ' sav'); e.textContent = st.save === 'saved' ? 'Saved ✓' : st.save === 'offline' ? 'Offline: changes waiting, retrying…' : 'Saving…'; }
  function listHtml() {
    var h = '<div class="pv-sec">Everyone, one card at a time</div>', groups = {}, order = [];
    st.cards.forEach(function (c, k) { if (!groups[c.group]) { groups[c.group] = { name: c.name, type: c.type, ix: k, done: 0, total: 0, left: 0, cant: 0 }; order.push(c.group); } var g = groups[c.group]; c.items.forEach(function (i) { g.total++; if (i.mark) { g.done++; if (i.mark.mark === 'cant_verify') g.cant++; } }); });
    var sec = { p: 'People', r: 'Routes', q: 'Open questions' }, last = '';
    order.forEach(function (gk) {
      var g = groups[gk], t = gk.charAt(0), c0 = st.cards[g.ix]; if (t !== last) { h += '<div class="pv-sec">' + sec[t] + '</div>'; last = t; }
      var name = t === 'q' ? 'Question: ' + g.name : g.name;
      h += '<button type="button" class="pv-row' + (g.done === g.total ? ' done' : '') + '" data-pv-goto="' + g.ix + '"><span><b>' + esc(name.length > 90 ? name.slice(0, 88) + '…' : name) + '</b></span><span>' + (g.cant ? '<span class="pv-chip cant">? ' + g.cant + '</span> ' : '') + g.done + ' / ' + g.total + (g.done === g.total ? ' ✓' : '') + '</span></button>';
    });
    return h;
  }
  function qOpen() { return items().filter(function (i) { return i.kind === 'choice' && !i.mark; }).length; }
  function markCls(it) { var m = it.mark && it.mark.mark; return m === 'verified' ? ' ok' : m === 'corrected' ? ' fix' : m === 'cant_verify' ? ' cant' : ''; }
  function questionsHtml() {
    var qs = items().filter(function (i) { return i.kind === 'choice'; }), open = qs.filter(function (i) { return !i.mark; }).length;
    var h = '<div class="pv-sec">Questions for you (' + open + ' open of ' + qs.length + ')</div><p class="pv-sub">Tap an answer or type your own. Each answer is saved with your name and the time, and goes to Weekly Payroll in the final file.</p>';
    qs.forEach(function (i) { h += '<div style="margin:.7rem 0">' + choiceBlock(i, markCls(i)) + '</div>'; });
    var oq = (st.w && st.w.open_questions) || [];
    if (oq.length) h += '<details style="margin:.8rem 0"><summary><b>Background notes from Weekly Payroll (' + oq.length + ')</b>, read only</summary><ol class="pv-list">' + oq.map(function (q) { return '<li>' + esc(q) + '</li>'; }).join('') + '</ol></details>';
    return h;
  }
  function rulesHtml() {
    var r = (st.w && st.w.verifier_rules) || []; if (!r.length) return '';
    return '<details class="pv-rules"><summary>Rules for this week</summary><ul class="pv-list">' + r.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul></details>';
  }
  function finishHtml() {
    var c = counts(), w = st.w, h = '<div class="pv-sec">Finish</div>';
    var vf = (w.verifiers || []).map(function (v) { return esc(v.name) + ' (' + v.count + ')'; }).join(', ');
    if (w.locked) h += '<div class="pv-lock">🔒 Locked. Attested by ' + esc(w.attested_by) + ' on ' + esc(w.attested_at_ct) + '.' + (vf ? '<div class="pv-sub" style="font-weight:400">Marked by: ' + vf + '</div>' : '') + '</div>';
    else if (vf) h += '<div class="pv-sub">Marked so far by: ' + vf + '</div>';
    h += '<p style="font-size:1.1rem"><b>' + c.done + ' of ' + c.total + '</b> items marked · ' + c.corrected + ' corrected · <b style="color:#a11818">' + c.cant + ' can’t verify</b></p>';
    if ((w.cant_verify || []).length) h += '<div class="pv-hint red"><b>These will be reported as NOT VERIFIED</b><ul class="pv-list">' + w.cant_verify.map(function (x) { return '<li>' + esc(x.person) + (x.date ? ' · ' + esc(A.dayLabel(x.date)) : '') + ' · ' + esc(KIND[x.kind] || x.kind) + (x.note ? ' — “' + esc(x.note) + '”' : '') + '</li>'; }).join('') + '</ul></div>';
    if (w.locked && w.overrides) h += '<div class="pv-ovr">⚑ ' + w.overrides + ' item(s) overridden by Jeff or Beverly' + (w.overrides_after_attest ? ' (' + w.overrides_after_attest + ' after the week was locked)' : '') + '. Weekly Payroll gets the original mark and the override.</div>';
    var wn = st.wn != null ? st.wn : (w.week_note || '');
    h += '<div class="pv-sec">Notes for the whole week</div><div class="pv-wn">' + (locked() ? '<div class="pv-notev">' + (esc(wn) || 'No overall note.') + '</div>' : '<textarea rows="4" maxlength="4000" id="pvWeekNote" placeholder="Anything Jeff or Weekly Payroll should know about this week (saves as you type)">' + esc(wn) + '</textarea>') + '</div>';
    var oq = w.open_questions || [];
    if (oq.length) h += '<details style="margin:.8rem 0"><summary><b>Background notes from Weekly Payroll (' + oq.length + ')</b>, read only</summary><ol class="pv-list">' + oq.map(function (q) { return '<li>' + esc(q) + '</li>'; }).join('') + '</ol></details>';
    if ((w.unloaded_weave || []).length) h += '<div class="pv-notev">Clocked in Weave this week but not in the payroll file: ' + w.unloaded_weave.map(function (u) { return esc(u.name) + ' (' + Number(u.hours).toFixed(2) + ' h)'; }).join(', ') + '.</div>';
    if (!w.locked) {
      var ready = !c.left && !Object.keys(st.q).length;
      h += '<button type="button" class="go pv-attest" data-pv-attest' + (ready ? '' : ' disabled') + '>Payroll complete, I attest this is accurate</button>' +
        (ready ? '' : '<p class="pv-sub" style="text-align:center">' + c.left + ' item' + (c.left === 1 ? '' : 's') + ' left' + '.' + (Object.keys(st.q).length ? ' Saving…' : '') + '</p>');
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
    h += '<h2>Payroll check · week of ' + esc(A.dayLabel(w.week_start)) + (isTest() ? ' <span class="pv-flag red">TEST</span>' : '') + '</h2>' + progressHtml();
    h += '<div class="pv-tabs"><button type="button" class="' + (st.view === 'card' ? 'navy' : 'ghost') + '" data-pv-view="card">Cards</button><button type="button" class="' + (st.view === 'q' ? 'navy' : 'ghost') + '" data-pv-view="q">Questions' + (qOpen() ? ' (' + qOpen() + ')' : '') + '</button><button type="button" class="' + (st.view === 'list' ? 'navy' : 'ghost') + '" data-pv-view="list">Overview</button><button type="button" class="' + (st.view === 'finish' ? 'navy' : 'ghost') + '" data-pv-view="finish">Finish</button></div>' + rulesHtml() + (ovr() ? '<div class="pv-hint"><b>Override mode</b>This week is locked. Any change you make is an override: it needs a short reason, is logged with your name and the time, and Weekly Payroll is told.</div>' : '');
    if (st.view === 'card' && st.cards.length) {
      var c = st.cards[st.pos]; h += '<div class="pv-pos">Card ' + (st.pos + 1) + ' of ' + st.cards.length + '</div>' + cardHtml(c) +
        '<div class="pv-nav"><button type="button" class="ghost" data-pv-go="back"' + (st.pos === 0 ? ' disabled' : '') + '>‹ Back</button><button type="button" class="go mid" data-pv-go="open">Next unmarked ›</button><button type="button" class="ghost" data-pv-go="next"' + (st.pos >= st.cards.length - 1 ? ' disabled' : '') + '>Next ›</button></div>';
    } else if (st.view === 'list') h += listHtml();
    else if (st.view === 'q') h += questionsHtml();
    else h += finishHtml();
    if (st.confirm) h += '<div class="pv-modal"><div><h3 style="margin:0 0 .4rem">Lock this week?</h3><p>“Payroll complete, I attest this is accurate.”</p><p class="pv-sub">' + counts().cant + ' item(s) are marked Can’t verify and will be reported as not verified. After this, no more changes can be made.</p><button type="button" class="go" data-pv-yes>Yes, lock the week</button><button type="button" class="ghost" data-pv-no>Not yet</button></div></div>';
    var y = window.scrollY, fo = document.activeElement && document.activeElement.getAttribute && (document.activeElement.getAttribute('data-pv-note') || (document.activeElement.id === 'pvWeekNote' ? '#wn' : '')), ss = fo && document.activeElement.selectionStart;
    st.drawing = true; try { el.innerHTML = h + '</div>'; } finally { st.drawing = false; } window.scrollTo(0, y); if (st.needTop) { st.needTop = false; window.scrollTo(0, Math.max(0, el.getBoundingClientRect().top + window.scrollY - 6)); }
    if (fo) { var t = fo === '#wn' ? document.getElementById('pvWeekNote') : el.querySelector('[data-pv-note="' + fo.replace(/"/g, '\\"') + '"]'); if (t) { t.focus(); try { t.setSelectionRange(ss, ss); } catch (e) {} } }
  }
  function go(k) { st.pos = Math.max(0, Math.min(st.cards.length - 1, k)); st.edit = ''; st.view = 'card'; st.needTop = true; draw(); }
  function flushNote(id, val) {
    var it = byId(id); if (!it) return; st.drafts[id] = val; if (locked()) return;
    if (it.mark && (val.trim() !== (it.mark.note || '').trim())) mark(it, it.mark.mark, it.mark.corrected, val);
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
  document.addEventListener('click', function (ev) {
    if (!st.el || !st.el.contains(ev.target)) return;
    var t, it;
    if ((t = ev.target.closest('[data-pv-view]'))) { st.view = t.dataset.pvView; st.edit = ''; st.needTop = true; draw(); return; }
    if ((t = ev.target.closest('[data-pv-goto]'))) { var gi = Number(t.dataset.pvGoto), g = st.cards[gi].group, nxt = -1; for (var k = 0; k < st.cards.length; k++) if (st.cards[k].group === g && st.cards[k].items.some(actionable)) { nxt = k; break; } return go(nxt >= 0 ? nxt : gi); }
    if ((t = ev.target.closest('[data-pv-go]'))) { var a = t.dataset.pvGo; if (a === 'back') return go(st.pos - 1); if (a === 'next') return go(st.pos + 1); var o = firstOpen(st.pos + 1); if (o < 0) { st.view = 'finish'; st.needTop = true; draw(); return; } return go(o); }
    if ((t = ev.target.closest('[data-pv-noteopen]'))) { st.noteOpen[t.dataset.pvNoteopen] = true; draw(); var ta = st.el.querySelector('[data-pv-note="' + t.dataset.pvNoteopen.replace(/"/g, '\\"') + '"]'); if (ta) ta.focus(); return; }
    if ((t = ev.target.closest('[data-pc-open]'))) { var cc = st.cards.filter(function (x) { return x.key === t.dataset.pcOpen; })[0]; if (!cc) return; st.clock = { key: cc.key, emp: clockEmp(cc), vals: {}, data: null, err: '', edit: '', rm: '', changed: false }; draw(); return pcLoad(st.clock); }
    if (ev.target.closest('[data-pc-done]')) { st.clock = null; return draw(); }
    if ((t = ev.target.closest('[data-pc-do]'))) { var K1 = st.clock, cc1 = st.cards[st.pos]; return pcDo({ op: 'close_open', date: K1.vals.cdate || cc1.date, time: K1.vals.ctime || '17:00' }); }
    if ((t = ev.target.closest('[data-pc-chg]'))) { var K2 = st.clock, pp = (K2.data.punches || []).filter(function (x) { return x.punch_id === t.dataset.pcChg; })[0]; if (pp) { var ct2 = ctParts(pp.iso); K2.vals.edate = ct2.date; K2.vals.etime = ct2.time; } K2.edit = t.dataset.pcChg; K2.rm = ''; return draw(); }
    if ((t = ev.target.closest('[data-pc-save]'))) { var K3 = st.clock; return pcDo({ op: 'set_time', punch_id: t.dataset.pcSave, date: K3.vals.edate, time: K3.vals.etime }); }
    if ((t = ev.target.closest('[data-pc-rm]'))) { st.clock.rm = t.dataset.pcRm; st.clock.edit = ''; return draw(); }
    if (ev.target.closest('[data-pc-rmno]')) { st.clock.rm = ''; return draw(); }
    if ((t = ev.target.closest('[data-pc-rmyes]'))) return pcDo({ op: 'void_punch', punch_id: t.dataset.pcRmyes });
    if (ev.target.closest('[data-pc-add]')) { var K4 = st.clock, cc4 = st.cards[st.pos]; return pcDo({ op: 'add_punch', punch_type: K4.vals.atype || 'clock_in', date: K4.vals.adate || cc4.date, time: K4.vals.atime || '08:00' }); }
    if ((t = ev.target.closest('[data-pc-useh]'))) { var hi2 = byId(t.dataset.id); if (!hi2) return; var rs = st.clock ? String(st.clock.vals.reason || '').trim() : ''; return mark(hi2, 'corrected', { hours: Number(t.dataset.pcUseh) }, locked() ? undefined : 'Clock corrected: ' + rs); }
    if ((t = ev.target.closest('[data-pv-chip]'))) { var id = t.dataset.pvFor, cur = st.drafts[id] != null ? st.drafts[id] : ((byId(id).mark || {}).note || ''); var v = (cur ? cur.replace(/\s+$/, '') + ' ' : '') + t.dataset.pvChip; st.drafts[id] = v; st.noteOpen[id] = true; flushNote(id, v); draw(); return; }
    if ((t = ev.target.closest('[data-pv-act]'))) {
      it = byId(t.dataset.id); if (!it) return; var act = t.dataset.pvAct, note = st.drafts[it.item_id] != null ? st.drafts[it.item_id] : ((it.mark || {}).note || '');
      if (act === 'verified') {
        if (needsHours(it)) { st.edit = it.item_id; return draw(); }
        if (it.needs_note && note.trim().length < 3) { st.noteOpen[it.item_id] = true; draw(); A.flash('This line is on hold. Add a short note first, or use Corrected.', true); var ta2 = st.el.querySelector('[data-pv-note="' + it.item_id.replace(/"/g, '\\"') + '"]'); if (ta2) ta2.focus(); return; }
        return mark(it, 'verified', null, note);
      }
      if (act === 'corrected') { st.edit = st.edit === it.item_id ? '' : it.item_id; return draw(); }
      if (act === 'cant') { st.noteOpen[it.item_id] = true; return mark(it, 'cant_verify', null, note); }
    }
    if ((t = ev.target.closest('[data-pv-typeok]'))) { it = byId(t.dataset.pvTypeok); var box0 = t.closest('.pv-type'), tv = box0 ? box0.querySelector('input').value.trim() : ''; if (!tv) return A.flash('Type an answer first.', true); var nt0 = st.drafts[it.item_id] != null ? st.drafts[it.item_id] : (locked() ? '' : (it.mark || {}).note || ''); delete st.drafts['T|' + it.item_id]; return mark(it, 'corrected', { choice: tv }, nt0); }
    if ((t = ev.target.closest('[data-pv-pick]'))) { it = byId(t.dataset.pvPick); var opt = (it.loaded.options || [])[Number(t.dataset.k)]; var nt = st.drafts[it.item_id] != null ? st.drafts[it.item_id] : ((it.mark || {}).note || ''); return mark(it, 'corrected', { choice: opt }, nt); }
    if ((t = ev.target.closest('[data-pv-all]'))) {
      var c = st.cards[st.pos], list = c.items.filter(function (i) { return actionable(i) && !needsHours(i) && !i.needs_note && i.kind !== 'choice' && i.kind !== 'pay'; });
      list.forEach(function (i) { var e = { item_id: i.item_id, mark: 'verified', note: '', v: ++st.qv }; i.mark = { mark: 'verified', corrected: null, note: '', by_name: '', at_ct: '' }; st.q[i.item_id] = e; });
      qsave(); st.save = 'saving'; draw(); flush(); var cur = st.pos; setTimeout(function () { if (st.pos === cur && st.view === 'card') { var o2 = firstOpen(cur + 1); if (o2 > cur) go(o2); } }, 350); return;
    }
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
      if (!Object.keys(c2).length) return A.flash('Nothing changed. Use Verified if the value is right.', true);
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
