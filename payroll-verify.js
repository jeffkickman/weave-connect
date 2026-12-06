/* Weave Time v27 — Payroll Verify (lazy-loaded by payroll-gate.js; never on the clock-in path).
   Marcia checks the week Weekly Payroll prepared: day by day, each person's hours, packages and route, plus one pay line per person.
   Every item is marked Verified (✓) or Corrected (✎ + optional note). "Payroll complete" stays off until every item is marked;
   the server re-checks, then locks the week with her name and the Central time. No pay math here: Weekly Payroll recalculates. */
(function () {
  'use strict';
  var A = window.WTApp; if (!A) return;
  var esc = A.esc, S = A.settings;
  var st = { el: null, opts: {}, weeks: null, weekId: '', w: null, err: '', busy: false, edit: '', open: {}, loadedAt: 0 };
  var css = document.createElement('style');
  css.textContent = '.pv{font-size:1.05rem}.pv h2{margin:.2rem 0 .4rem}.pv h3{margin:1.1rem 0 .4rem;font-size:1.15rem;border-bottom:2px solid #0B1F3A;padding-bottom:.2rem}' +
    '.pv-prog{position:sticky;top:0;z-index:5;background:#fff;padding:.5rem 0;border-bottom:1px solid #ddd}.pv-prog b{font-size:1.25rem}.pv-bar{height:10px;background:#eee;border-radius:6px;overflow:hidden;margin-top:.3rem}.pv-bar i{display:block;height:100%;background:#1f7a3a}' +
    '.pv-row{border:1px solid #ddd;border-radius:10px;padding:.5rem;margin:.45rem 0}.pv-row.hot{border:2px solid #b8860b;background:#fffaf0}.pv-name{display:flex;justify-content:space-between;align-items:center;gap:.4rem;font-weight:700;font-size:1.1rem}' +
    '.pv-cells{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:.4rem;margin-top:.35rem}@media (max-width:420px){.pv-cells{gap:.25rem}.pv-cell{padding:.3rem}.pv-val{font-size:1.05rem}.pv-btns button{padding:.4rem 0}}' +
    '.pv-cell{border:1px solid #ccc;border-radius:8px;padding:.4rem;min-height:4.2rem;display:flex;flex-direction:column;justify-content:space-between}.pv-cell.ok{background:#eaf6ee;border-color:#1f7a3a}.pv-cell.fix{background:#e9f0fb;border-color:#2457a6}' +
    '.pv-lab{font-size:.78rem;color:#555;text-transform:uppercase;letter-spacing:.03em}.pv-val{font-size:1.2rem;font-weight:700}.pv-sub{font-size:.8rem;color:#666}.pv-sug{font-size:.85rem;color:#2457a6}' +
    '.pv-btns{display:flex;gap:.3rem;margin-top:.3rem}.pv-btns button{margin:0;padding:.45rem .2rem;font-size:1rem;flex:1}.pv-flag{display:inline-block;font-size:.75rem;font-weight:700;border-radius:6px;padding:.05rem .35rem;background:#fde2b8;color:#7a4b00;margin-left:.2rem}.pv-flag.red{background:#f7d4d4;color:#8a1c1c}' +
    '.pv-note{background:#fff6d6;border-left:4px solid #c9a227;padding:.3rem .45rem;margin-top:.35rem;font-size:.92rem}.pv-done{color:#1f7a3a;font-weight:700}.pv-fixd{color:#2457a6;font-weight:700}' +
    '.pv-edit{border:2px solid #2457a6;border-radius:8px;padding:.5rem;margin-top:.4rem;background:#f6f9ff}.pv-edit label{font-size:.85rem;margin:.3rem 0 .1rem}.pv-edit input,.pv-edit select,.pv-edit textarea{font-size:1rem}' +
    '.pv-attest{position:sticky;bottom:0;background:#fff;padding:.6rem 0;border-top:2px solid #0B1F3A;margin-top:1rem}.pv-attest button{font-size:1.1rem}.pv-lock{background:#eaf6ee;border:2px solid #1f7a3a;border-radius:10px;padding:.6rem;font-weight:700}' +
    '.pv-compact{display:flex;align-items:center;gap:.4rem;flex-wrap:wrap;padding:.35rem .5rem}.pv-compact .pv-name{flex:1 1 9rem;font-size:1rem}.pv-compact .pv-sub{flex:2 1 10rem}.pv-compact button{width:auto;margin:0;padding:.4rem .6rem;font-size:.95rem}.pv-rt{display:flex;align-items:center;gap:.5rem;flex-wrap:wrap}.pv-rt .pv-name{flex:1 1 8rem;font-size:1rem}.pv-rt .pv-val{min-width:3rem;text-align:right}.pv-rt .pv-btns{margin:0;flex:0 0 7rem}.pv-day{display:flex;justify-content:space-between;align-items:center;gap:.4rem}.pv-day button{width:auto;margin:.5rem 0 0;padding:.4rem .6rem;font-size:.95rem}h4.pv-h4{margin:.8rem 0 .3rem;font-size:1.05rem}.pv-list{margin:.3rem 0 .3rem 1.1rem;padding:0}.pv-list li{margin:.15rem 0}.pv-pay{font-size:.95rem}.pv-pay td{padding:.15rem .4rem .15rem 0;vertical-align:top}';
  document.head.appendChild(css);

  var FLAG = { missing: ['Missing', 1], hold: ['HOLD', 1], rate_needed: ['Rate needed', 1], differs: ['Differs from Weave', 0], disputed: ['Disputed pkgs', 0], weave_only: ['Only in Weave', 1] };
  var KIND = { hours: 'Hours', packages: 'Packages', route: 'Route' };
  var PAYT = { per_package: 'Per package', hourly: 'Hourly', salary: 'Salary' };
  function body(b) { var s = A.db().session || {}; return Object.assign({ appKey: S.PUNCH_APP_KEY, sessionToken: s.token }, b); }
  function api(b) { return A.api(body(b)); }
  function isTest() { return !!st.opts.test; }
  function n(v, d) { return v === null || v === undefined || v === '' ? '—' : (d ? Number(v).toFixed(d) : String(v)); }
  function money(v) { return v === null || v === undefined ? '—' : '$' + Number(v).toFixed(2); }
  function flag(f) { var x = FLAG[f]; return x ? '<span class="pv-flag' + (x[1] ? ' red' : '') + '">' + x[0] + '</span>' : ''; }
  function payTypeOf(it) { var pk = it.person_key, r = ''; items().forEach(function (i) { if (i.kind === 'pay' && i.person_key === pk) r = (i.mark && i.mark.corrected && i.mark.corrected.pay_type) || (i.loaded || {}).pay_type || ''; }); return r; }
  function needsHours(it) { return it.kind === 'hours' && !it.mark && (it.loaded || {}).hours == null && payTypeOf(it) === 'hourly' && !/covered by weekly default/.test((it.loaded || {}).notes || ''); }   // hourly people: hours must be typed in (✎), never blindly verified
  function items() { return (st.w && st.w.items) || []; }
  function byId(id) { return items().filter(function (i) { return i.item_id === id; })[0]; }
  function locked() { return !!(st.w && st.w.locked); }

  function loadWeeks() {
    st.busy = true; st.err = ''; draw();
    return api({ action: 'pv_weeks', test: isTest() }).then(function (j) {
      st.busy = false;
      if (!j.ok) return fail(j);
      st.weeks = j.weeks || [];
      if (!st.weekId || !st.weeks.some(function (w) { return w.week_id === st.weekId; })) st.weekId = st.weeks.length ? st.weeks[0].week_id : '';
      return st.weekId ? loadWeek(st.weekId) : draw();
    }, net);
  }
  function loadWeek(id) {
    st.busy = true; st.err = ''; st.edit = ''; draw();
    return api({ action: 'pv_week', week_id: id, test: /^TEST-/.test(id) }).then(function (j) {
      st.busy = false; if (!j.ok) return fail(j);
      st.w = j; st.weekId = j.week_id; st.loadedAt = Date.now(); draw();
    }, net);
  }
  function fail(j) {
    st.busy = false;
    if (j && j.authError) { A.authLost(); return; }
    st.err = j && j.error === 'forbidden' ? 'Payroll is only for the payroll checker.' : /Unknown action/i.test((j && j.error) || '') ? 'The Weave Time server needs the latest update.' : ((j && (j.detail || j.error)) || 'Something went wrong.');
    draw();
  }
  function net() { st.busy = false; st.err = 'Could not reach the Weave Time server. Nothing was lost; try again.'; draw(); }

  function send(marks) {
    if (locked() || st.busy) return;
    st.busy = true; draw();
    return api({ action: 'pv_mark', week_id: st.weekId, load_id: st.w.load_id, marks: marks }).then(function (j) {
      st.busy = false;
      if (!j.ok) { if (j.stale || j.locked) { A.flash(j.stale ? 'The week was reloaded. Showing the new numbers.' : 'This week is locked.', true); return loadWeek(st.weekId); }
        A.flash(j.error || 'Could not save.', true); draw(); return; }
      (j.marks || []).forEach(function (m) { var it = byId(m.item_id); if (it) it.mark = m.mark; });
      ['items_marked', 'items_corrected', 'all_marked', 'verifiers'].forEach(function (k) { st.w[k] = j[k]; });
      st.edit = ''; draw();
    }, net);
  }
  function attest() {
    if (!st.w || !st.w.all_marked || locked()) return;
    if (!window.confirm('Payroll complete, I attest this is accurate.\n\nThis locks the week. No more changes can be made.')) return;
    st.busy = true; draw();
    api({ action: 'pv_attest', week_id: st.weekId, load_id: st.w.load_id, confirm: true }).then(function (j) {
      st.busy = false;
      if (!j.ok) { A.flash(j.error || 'Could not lock the week.', true); return loadWeek(st.weekId); }
      A.flash('Payroll locked. Thank you!'); loadWeek(st.weekId);
    }, net);
  }

  // ----- drawing -----
  function cellVal(it) {
    var l = it.loaded || {};
    if (it.kind === 'hours') return l.hours == null && payTypeOf(it) === 'hourly' ? '<span style="color:#b45309;font-weight:700">enter hours</span>' : n(l.hours, 2) + (l.hours == null ? '' : ' h');
    if (it.kind === 'packages') return n(l.packages);
    return l.route ? esc(l.route) : (l.status === 'not_in_file' ? 'none' : '—');
  }
  function cellSub(it) {
    var l = it.loaded || {}, w = it.weave || {}, out = '';
    if (it.kind === 'packages' && (l.packages_confirmed != null || l.packages_disputed != null)) out += '<div class="pv-sub">' + n(l.packages_confirmed) + ' confirmed · ' + n(l.packages_disputed) + ' disputed</div>';
    if (it.kind === 'hours' && w.hours != null) out += '<div class="pv-sug">Weave clock: ' + Number(w.hours).toFixed(2) + ' h</div>';
    if (it.kind === 'packages' && w.packages != null) out += '<div class="pv-sug">Weave route: ' + w.packages + '</div>';
    if (it.kind === 'route' && w.routes && w.routes.length) out += '<div class="pv-sug">Weave: ' + esc(w.routes.join(', ')) + '</div>';
    return out;
  }
  function markLine(it) {
    var m = it.mark; if (!m) return '';
    if (m.mark === 'verified') return '<div class="pv-done">✓ Verified</div>' + (m.note ? '<div class="pv-sub">“' + esc(m.note) + '”</div>' : '');
    var c = m.corrected || {}, parts = Object.keys(c).map(function (k) { var v = c[k]; return k.replace(/_/g, ' ') + ' → ' + (Array.isArray(v) ? v.map(function (x) { return (x.label || x.type || '') + ' ' + money(x.amount); }).join(', ') : esc(v == null ? '—' : v)); });
    return '<div class="pv-fixd">✎ ' + esc(parts.join('; ')) + '</div>' + (m.note ? '<div class="pv-sub">“' + esc(m.note) + '”</div>' : '');
  }
  function btns(it) {
    if (locked()) return '';
    return '<div class="pv-btns"><button type="button" class="' + (it.mark && it.mark.mark === 'verified' ? 'go' : 'ghost') + '" data-pv-ok="' + esc(it.item_id) + '" aria-label="Verify">✓</button>' +
      '<button type="button" class="' + (it.mark && it.mark.mark === 'corrected' ? 'navy' : 'ghost') + '" data-pv-fix="' + esc(it.item_id) + '" aria-label="Correct">✎</button></div>';
  }
  function cell(it) {
    var cls = it.mark ? (it.mark.mark === 'verified' ? ' ok' : ' fix') : '';
    return '<div class="pv-cell' + cls + '" data-item="' + esc(it.item_id) + '"><div><div class="pv-lab">' + KIND[it.kind] + flag(it.flag) + '</div><div class="pv-val">' + cellVal(it) + '</div>' + cellSub(it) + markLine(it) + '</div>' + btns(it) + '</div>';
  }
  function editor(it) {
    var l = it.loaded || {}, w = it.weave || {}, f = '', c = (it.mark && it.mark.corrected) || {};
    var v = function (k) { return c[k] !== undefined ? c[k] : (l[k] == null ? '' : l[k]); };
    var num = function (k, lab, step) { return '<label>' + lab + '</label><input type="number" inputmode="decimal" step="' + (step || 'any') + '" min="0" data-pv-f="' + k + '" value="' + esc(v(k)) + '">'; };
    if (it.verifyNote) f = '<p><b>This line is on hold or needs a rate.</b> Add a note to verify it as it is, or use ✎ to correct it.</p>';
    else if (it.kind === 'hours') f = (needsHours(it) ? '<p><b>No hours were loaded for this hourly person.</b> Type the hours worked (or tap Use Weave clock).</p>' : '') + num('hours', 'Hours worked', '0.01') + (w.hours != null ? '<button type="button" class="ghost sm" data-pv-use="' + w.hours + '">Use Weave clock: ' + Number(w.hours).toFixed(2) + ' h</button>' : '');
    else if (it.kind === 'packages') f = num('packages', 'Packages delivered (total)', '1') + num('packages_confirmed', 'Confirmed', '1') + num('packages_disputed', 'Disputed', '1');
    else if (it.kind === 'rtpkg') f = num('packages', 'Packages (route total)', '1') + '<label>Driver(s)</label><input type="text" maxlength="120" data-pv-f="driver" value="' + esc(v('driver')) + '">';
    else if (it.kind === 'route') f = '<label>Route</label><input type="text" maxlength="80" data-pv-f="route" value="' + esc(v('route')) + '">';
    else {
      var pt = v('pay_type');
      f = '<label>Pay type</label><select data-pv-f="pay_type"><option value=""' + (pt ? '' : ' selected') + '>— not set —</option>' + Object.keys(PAYT).map(function (k) { return '<option value="' + k + '"' + (k === pt ? ' selected' : '') + '>' + PAYT[k] + '</option>'; }).join('') + '</select>' +
        num('rate', 'Rate ($)', '0.01') + '<label>Unit</label><input type="text" maxlength="30" data-pv-f="unit" value="' + esc(v('unit')) + '">' +
        '<label>Rate parts (one per line: label = amount)</label><textarea rows="2" data-pv-f="rate_components">' + esc(listText(v('rate_components'), 'label')) + '</textarea>' +
        '<label>Adjustments (one per line: type = amount = note)</label><textarea rows="2" data-pv-f="adjustments">' + esc(listText(v('adjustments'), 'type')) + '</textarea>';
    }
    return '<div class="pv-edit" data-pv-edit="' + esc(it.item_id) + '">' + f + '<label>Note' + (it.verifyNote ? ' (required)' : ' (optional)') + '</label><textarea rows="2" maxlength="1000" data-pv-note>' + esc((it.mark && it.mark.note) || '') + '</textarea>' +
      '<div class="row"><button type="button" class="ghost" data-pv-cancel>Cancel</button><button type="button" class="go" data-pv-save="' + esc(it.item_id) + '">' + (it.verifyNote ? 'Verify with note' : 'Save correction') + '</button></div></div>';
  }
  function listText(a, k) { return (Array.isArray(a) ? a : []).map(function (x) { return (x[k] || '') + ' = ' + (x.amount == null ? '' : x.amount) + (k === 'type' && x.note ? ' = ' + x.note : ''); }).join('\n'); }
  function parseList(s, k) {
    var out = [], bad = false;
    String(s || '').split('\n').forEach(function (ln) { ln = ln.trim(); if (!ln) return; var p = ln.split('='); var amt = Number(String(p[1] || '').replace(/[$,\s]/g, ''));
      if (p.length < 2 || !isFinite(amt)) { bad = true; return; } var o = {}; o[k] = p[0].trim(); o.amount = amt; if (k === 'type') o.note = p.slice(2).join('=').trim(); out.push(o); });
    return bad ? null : out;
  }
  function payCard(it) {
    var l = it.loaded || {}, rc = Array.isArray(l.rate_components) ? l.rate_components : null, ad = Array.isArray(l.adjustments) ? l.adjustments : [];
    var wk = it.weave && it.weave.week_hours != null ? ' · Weave clock ' + Number(it.weave.week_hours).toFixed(2) + ' h' : '';
    return '<div class="pv-row' + (it.needs_note || it.flag ? ' hot' : '') + '"><div class="pv-name"><span>' + esc(it.person) + flag(it.flag) + '</span><span class="pv-sub">' + esc(it.person_id || '') + '</span></div>' +
      '<div class="pv-cell' + (it.mark ? (it.mark.mark === 'verified' ? ' ok' : ' fix') : '') + '" style="margin-top:.35rem"><div class="pv-pay"><table>' +
      '<tr><td>Pay type</td><td><b>' + esc(PAYT[l.pay_type] || l.pay_type || '—') + '</b></td></tr>' +
      '<tr><td>Rate</td><td><b>' + (l.rate == null ? '—' : money(l.rate)) + '</b>' + (l.unit ? ' / ' + esc(l.unit) : '') + '</td></tr>' +
      (rc && rc.length ? '<tr><td>Rate parts</td><td>' + rc.map(function (x) { return esc(x.label) + ' ' + money(x.amount); }).join(' + ') + '</td></tr>' : '') +
      '<tr><td>Week (loaded)</td><td>' + n(l.hours, 2) + ' h · ' + n(l.packages) + ' pkgs' + (l.packages_confirmed != null || l.packages_disputed != null ? ' (' + n(l.packages_confirmed) + ' confirmed, ' + n(l.packages_disputed) + ' disputed)' : '') + wk + '</td></tr>' +
      '<tr><td>Gross (Payroll bot)</td><td>' + money(l.gross) + '</td></tr>' +
      '<tr><td>Adjustments</td><td>' + (ad.length ? ad.map(function (x) { return esc(x.type) + ' ' + money(x.amount) + (x.note ? ' — ' + esc(x.note) : ''); }).join('<br>') : 'none') + '</td></tr>' +
      '<tr><td>Status</td><td><b>' + esc(l.status || 'ready') + '</b></td></tr></table></div>' +
      (l.notes ? '<div class="pv-note">' + esc(l.notes) + '</div>' : '') + markLine(it) + btns(it) + '</div>' + (st.edit === it.item_id ? editor(it) : '') + '</div>';
  }
  function dayRows(date, list) {
    var groups = {}, order = [];
    list.forEach(function (it) { var k = it.person_key + '|' + it.entry; if (!groups[k]) { groups[k] = []; order.push(k); } groups[k].push(it); });
    return order.map(function (k) {
      var g = groups[k], h = g.filter(function (i) { return i.kind === 'hours'; })[0] || g[0], l = h.loaded || {};
      var quiet = l.status === 'not_in_file' && !st.open[date + '|' + k] && g.every(function (i) { return !i.flag && !i.mark && st.edit !== i.item_id; });
      if (quiet) return '<div class="pv-row pv-compact"><span class="pv-name">' + esc(h.person) + '</span><span class="pv-sub">0 h · 0 packages · no route — not in payroll file, verify 0</span>' +
        (locked() ? '' : '<button type="button" class="ghost sm" data-pv-row="' + esc(g.map(function (i) { return i.item_id; }).join(',')) + '">✓ all 3</button><button type="button" class="ghost sm" data-pv-open="' + esc(date + '|' + k) + '">Details</button>') + '</div>';
      var open = g.filter(function (i) { return !i.mark; }).length, hot = g.some(function (i) { return i.flag && FLAG[i.flag] && FLAG[i.flag][1]; });
      var meta = [l.status ? 'status: ' + l.status : '', l.source ? 'source: ' + l.source : ''].filter(Boolean).join(' · ');
      var ed = g.filter(function (i) { return i.item_id === st.edit; })[0];
      return '<div class="pv-row' + (hot ? ' hot' : '') + '"><div class="pv-name"><span>' + esc(h.person) + (h.entry > 1 ? ' <span class="pv-sub">(route ' + h.entry + ')</span>' : '') + '</span>' +
        (!locked() && open ? '<button type="button" class="ghost sm" style="width:auto;margin:0" data-pv-row="' + esc(g.map(function (i) { return i.item_id; }).join(',')) + '">✓ all ' + open + '</button>' : '') + '</div>' +
        '<div class="pv-cells">' + ['hours', 'packages', 'route'].map(function (kd) { var it = g.filter(function (i) { return i.kind === kd; })[0]; return it ? cell(it) : ''; }).join('') + '</div>' +
        (l.notes ? '<div class="pv-note">📝 ' + esc(l.notes) + '</div>' : '') + (meta ? '<div class="pv-sub" style="margin-top:.25rem">' + esc(meta) + '</div>' : '') + (ed ? editor(ed) : '') + '</div>';
    }).join('');
  }
  function routeRow(it) {
    var l = it.loaded || {}, w = it.weave || {}, cls = it.mark ? (it.mark.mark === 'verified' ? ' ok' : ' fix') : '';
    var drv = l.driver || (w.drivers && w.drivers.length ? '' : '');
    var sug = w.packages != null && (w.packages > 0 || it.flag) ? '<div class="pv-sug">Weave route screens: ' + w.packages + (w.drivers && w.drivers.length ? ' · ' + esc(w.drivers.join(', ')) : '') + '</div>' : '';
    return '<div class="pv-row' + (it.flag && FLAG[it.flag] && FLAG[it.flag][1] ? ' hot' : '') + '" data-item="' + esc(it.item_id) + '"><div class="pv-rt"><span class="pv-name">' + esc(it.person) + flag(it.flag) + '</span>' +
      '<span class="pv-val' + (cls ? '' : '') + '">' + n(l.packages) + ' <span class="pv-sub">pkgs</span></span>' + btns(it) + '</div>' +
      '<div class="pv-sub">' + (l.driver ? 'Driver: ' + esc(l.driver) : 'No driver listed') + '</div>' + sug + (l.notes ? '<div class="pv-note">' + esc(l.notes) + '</div>' : '') + markLine(it) + (st.edit === it.item_id ? editor(it) : '') + '</div>';
  }
  function dayName(k) { var a = k.split('-').map(Number); return new Date(Date.UTC(a[0], a[1] - 1, a[2], 12)).toLocaleDateString('en-US', { timeZone: 'UTC', weekday: 'long', month: 'short', day: 'numeric' }); }
  function draw() {
    var el = st.el; if (!el || !document.body.contains(el)) return;
    var h = '<div class="pv"><h2>Payroll check' + (isTest() ? ' <span class="pv-flag red">TEST</span>' : '') + '</h2>';
    if (st.opts.admin) h += '<label style="margin:0 0 .4rem"><input type="checkbox" data-pv-test style="width:auto"' + (isTest() ? ' checked' : '') + '> Show TEST weeks</label>';
    if (st.err) h += '<p class="err">' + esc(st.err) + '</p>';
    if (!st.weeks) { el.innerHTML = h + '<p class="muted">Loading…</p></div>'; return; }
    if (!st.weeks.length) { el.innerHTML = h + '<p class="muted">No payroll week has been loaded yet. Weekly Payroll loads it Sunday by noon.</p></div>'; return; }
    h += '<select data-pv-week style="margin:.2rem 0 .5rem">' + st.weeks.map(function (w) { return '<option value="' + esc(w.week_id) + '"' + (w.week_id === st.weekId ? ' selected' : '') + '>Week of ' + esc(A.dayLabel(w.week_start)) + (w.locked ? ' — locked' : ' — ' + w.items_marked + ' of ' + w.items_total + ' marked') + '</option>'; }).join('') + '</select>';
    var w = st.w; if (!w || w.week_id !== st.weekId) { el.innerHTML = h + '<p class="muted">Loading…</p></div>'; return; }
    var tot = w.items_total, done = w.items_marked;
    h += '<div class="pv-prog"><b>' + done + ' of ' + tot + ' marked</b>' + (w.items_corrected ? ' <span class="pv-sub">(' + w.items_corrected + ' corrected)</span>' : '') +
      (st.busy ? ' <span class="pv-sub">saving…</span>' : '') + '<div class="pv-bar"><i style="width:' + (tot ? Math.round(100 * done / tot) : 0) + '%"></i></div>' +
      '<div class="pv-sub">Week ' + esc(A.dayLabel(w.week_start)) + ' – ' + esc(A.dayLabel(addDays(w.week_start, 6))) + ' · loaded ' + esc(w.loaded_at_ct) + '</div></div>';
    var vf = (w.verifiers || []).map(function (v) { return esc(v.name) + ' (' + v.count + ')'; }).join(', ');
    if (w.locked) h += '<div class="pv-lock">🔒 Locked. Attested by ' + esc(w.attested_by) + ' on ' + esc(w.attested_at_ct) + '.' + (vf ? '<div class="pv-sub" style="font-weight:400">Verified by: ' + vf + '</div>' : '') + '</div>';
    else if (vf) h += '<div class="pv-sub" style="margin:.3rem 0">Marked so far by: ' + vf + '</div>';
    var oq = w.open_questions || [];
    if (oq.length) h += '<details style="margin:.6rem 0"><summary><b>Open questions from Weekly Payroll (' + oq.length + ')</b> — read only</summary><ol class="pv-list">' + oq.map(function (q) { return '<li>' + esc(q) + '</li>'; }).join('') + '</ol></details>';
    if ((w.unloaded_weave || []).length) h += '<div class="pv-note">Clocked in Weave this week but not in the payroll file: ' + w.unloaded_weave.map(function (u) { return esc(u.name) + ' (' + Number(u.hours).toFixed(2) + ' h)'; }).join(', ') + '. Tell Jeff if they should be paid.</div>';
    var pays = items().filter(function (i) { return i.kind === 'pay'; }), hot = pays.filter(function (i) { return i.needs_note || i.flag; }), cool = pays.filter(function (i) { return !(i.needs_note || i.flag); });
    if (hot.length) h += '<h3>Needs attention first (' + hot.length + ')</h3>' + hot.map(payCard).join('');
    var days = {}, rdays = {}; items().forEach(function (i) { if (i.kind === 'rtpkg') (rdays[i.date] = rdays[i.date] || []).push(i); else if (i.kind !== 'pay') (days[i.date] = days[i.date] || []).push(i); });
    Object.keys(days).sort().forEach(function (d) {
      var clean = days[d].filter(function (i) { return !i.mark && !i.flag && !needsHours(i); }).map(function (i) { return i.item_id; });
      h += '<div class="pv-day"><h3 style="flex:1">' + esc(dayName(d)) + '</h3>' + (!locked() && clean.length ? '<button type="button" class="ghost sm" data-pv-day="' + esc(clean.join(',')) + '">✓ all unflagged (' + clean.length + ')</button>' : '') + '</div>' + dayRows(d, days[d]);
    });
    if (Object.keys(rdays).length) {
      h += '<h3>By route — packages and driver, every route, every day</h3><p class="pv-sub">Zero is a number to verify too. Compare with the people above.</p>';
      Object.keys(rdays).sort().forEach(function (d) {
        var open = rdays[d].filter(function (i) { return !i.mark; }).map(function (i) { return i.item_id; });
        h += '<div class="pv-day"><h4 class="pv-h4" style="flex:1">' + esc(dayName(d)) + '</h4>' + (!locked() && open.length ? '<button type="button" class="ghost sm" data-pv-day="' + esc(open.join(',')) + '">✓ all ' + open.length + '</button>' : '') + '</div>' + rdays[d].map(routeRow).join('');
      });
    }
    if (cool.length) h += '<h3>Weekly pay lines</h3>' + cool.map(payCard).join('');
    if (!w.locked) h += '<div class="pv-attest"><button type="button" class="go big" data-pv-attest' + (w.all_marked && !st.busy ? '' : ' disabled') + '>Payroll complete, I attest this is accurate</button>' +
      (w.all_marked ? '' : '<p class="pv-sub" style="text-align:center">' + (tot - done) + ' item' + (tot - done === 1 ? '' : 's') + ' left to mark.</p>') + '</div>';
    var y = window.scrollY; el.innerHTML = h + '</div>'; window.scrollTo(0, y);
  }
  function addDays(k, d) { var a = k.split('-').map(Number), x = new Date(Date.UTC(a[0], a[1] - 1, a[2] + d)); return x.toISOString().slice(0, 10); }

  document.addEventListener('click', function (ev) {
    if (!st.el || !st.el.contains(ev.target)) return;
    var t;
    if ((t = ev.target.closest('[data-pv-ok]'))) { var it = byId(t.dataset.pvOk); if (!it) return;
      if (it.needs_note) { it.verifyNote = true; st.edit = it.item_id; return draw(); }
      if (needsHours(it)) { it.verifyNote = false; st.edit = it.item_id; return draw(); }
      return send([{ item_id: it.item_id, mark: 'verified' }]); }
    if ((t = ev.target.closest('[data-pv-fix]'))) { var f = byId(t.dataset.pvFix); if (f) { f.verifyNote = false; st.edit = st.edit === f.item_id ? '' : f.item_id; draw(); } return; }
    if ((t = ev.target.closest('[data-pv-row]'))) { return send(t.dataset.pvRow.split(',').map(byId).filter(function (i) { return i && !i.mark && !needsHours(i); }).map(function (i) { return { item_id: i.item_id, mark: 'verified' }; })); }
    if ((t = ev.target.closest('[data-pv-day]'))) { return send(t.dataset.pvDay.split(',').map(byId).filter(function (i) { return i && !i.mark && !needsHours(i); }).map(function (i) { return { item_id: i.item_id, mark: 'verified' }; })); }
    if ((t = ev.target.closest('[data-pv-open]'))) { st.open[t.dataset.pvOpen] = true; return draw(); }
    if ((t = ev.target.closest('[data-pv-cancel]'))) { st.edit = ''; return draw(); }
    if ((t = ev.target.closest('[data-pv-use]'))) { var inp = t.parentNode.querySelector('[data-pv-f="hours"]'); if (inp) inp.value = t.dataset.pvUse; return; }
    if ((t = ev.target.closest('[data-pv-save]'))) {
      var x = byId(t.dataset.pvSave), box = t.closest('[data-pv-edit]'), note = box.querySelector('[data-pv-note]').value.trim();
      if (x.verifyNote) { if (note.length < 3) return A.flash('Add a short note first.', true); return send([{ item_id: x.item_id, mark: 'verified', note: note }]); }
      var c = {}, bad = '';
      box.querySelectorAll('[data-pv-f]').forEach(function (i) {
        var k = i.dataset.pvF, v = i.value.trim(), l = x.loaded || {};
        if (k === 'rate_components' || k === 'adjustments') { var cur = listText(l[k], k === 'adjustments' ? 'type' : 'label'); if (v === cur) return; var p = parseList(v, k === 'adjustments' ? 'type' : 'label'); if (!p) { bad = 'Write each line as: name = amount'; return; } c[k] = p; return; }
        if (i.type === 'number') { var nv = v === '' ? null : Number(v); if (nv !== null && (!isFinite(nv) || nv < 0)) { bad = 'Numbers only.'; return; } if (nv !== (l[k] == null ? null : Number(l[k]))) c[k] = nv; return; }
        var sv = v === '' ? null : v; if (sv !== (l[k] == null ? null : String(l[k]))) c[k] = sv;
      });
      if (bad) return A.flash(bad, true);
      if (!Object.keys(c).length) return A.flash('Nothing changed. Use ✓ if the value is right.', true);
      return send([{ item_id: x.item_id, mark: 'corrected', corrected: c, note: note }]);
    }
    if ((t = ev.target.closest('[data-pv-attest]'))) return attest();
  });
  document.addEventListener('change', function (ev) {
    if (!st.el || !st.el.contains(ev.target)) return;
    if (ev.target.matches('[data-pv-week]')) { st.weekId = ev.target.value; loadWeek(st.weekId); }
    if (ev.target.matches('[data-pv-test]')) { st.opts.test = ev.target.checked; st.weeks = null; st.w = null; st.weekId = ''; loadWeeks(); }
  });

  window.WTPayroll = {
    mount: function (el, opts) {   // re-use what is on screen for 60 s (tab switches), else fetch once
      opts = opts || {};
      var test = opts.admin ? !!(st.opts.admin && st.opts.test) : !!opts.test;
      var same = st.weeks && st.w && test === isTest() && Date.now() - st.loadedAt < 60000;
      st.el = el; st.opts = { admin: !!opts.admin, test: test };
      if (same) return draw();
      st.weeks = null; st.w = null; draw(); loadWeeks();
    },
    reset: function () { st = { el: null, opts: {}, weeks: null, weekId: '', w: null, err: '', busy: false, edit: '', open: {}, loadedAt: 0 }; }
  };
})();
