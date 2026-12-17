/*! © 2026 Jeffery Watson / Watson Agency LLC. All rights reserved. Proprietary and confidential. */
/* weave-fp: build=v15.7-v34 owner=Jeffery Watson / Watson Agency LLC */
/* Weave Time — Team hours (v11; v20 adds Confirmed / unpaid break / Hub / flags when the server sends them). Read-only weekly hours + packages for manager and admin. TEST shifts excluded. */
(function () {
  'use strict';
  var A = window.WTApp; if (!A) return;
  var $ = function (id) { return document.getElementById(id); };
  var esc = A.esc, S = A.settings, st = { week: null, weekStart: '', loading: false, err: '' };
  var css = document.createElement('style');
  css.textContent = '#team .ad-scroll{overflow-x:auto}#team .ad-tbl{width:100%;border-collapse:collapse;font-size:.85rem}#team .ad-tbl th,#team .ad-tbl td{border-bottom:1px solid #eee;padding:.35rem .3rem;text-align:left;vertical-align:top}#team .ad-tbl td.n,#team .ad-tbl th.n{text-align:right}#team .team-nav{display:flex;gap:.5rem;align-items:center;margin:.4rem 0}#team .team-nav button{width:auto;margin:0;padding:.45rem .7rem}#team .team-nav b{flex:1;text-align:center;font-size:.95rem}';
  document.head.appendChild(css);

  function rolesOf(e) { e = e || A.me() || {}; return e.roles && e.roles.length ? e.roles : (e.role ? [e.role] : []); }
  function canSee() { var r = rolesOf(); return r.indexOf('manager') !== -1 || r.indexOf('admin') !== -1; }
  function onTeam() { var el = $('team'); return !!(el && !el.hidden); }
  function call(ws) {
    var s = A.db().session || {};
    return A.api({ action: 'team_week_report', appKey: S.PUNCH_APP_KEY, sessionToken: s.token, week_start: ws || '' });
  }
  function pkgLine(p) {
    p = p || {};
    if (!p.routes) return '–';
    var s = (p.delivered_packages || 0) + ' del / ' + (p.start_packages || 0) + ' start';
    if (p.returned_packages) s += ', ' + p.returned_packages + ' ret';
    if (p.missing_packages) s += ', ' + p.missing_packages + ' miss';
    if (p.damaged_packages) s += ', ' + p.damaged_packages + ' dmg';
    return s + ' · ' + p.routes + (p.routes === 1 ? ' route' : ' routes');
  }
  function load(ws) {
    if (!canSee() || !A.endpointReady()) return;
    st.loading = true; st.err = ''; draw();
    call(ws).then(function (j) {
      st.loading = false;
      if (!j.ok && j.authError) { A.authLost(); return; }
      if (!j.ok) {
        st.err = j.error === 'forbidden' ? 'Team hours are for managers.' :
          /Unknown action/i.test(j.error || '') ? 'The Weave server needs the latest update.' : (j.error || 'Could not load team hours.');
        draw(); return;
      }
      st.week = j; st.weekStart = j.week_start_sun; draw();
    }, function () { st.loading = false; st.err = 'Could not reach the Weave server.'; draw(); });
  }
  function csvText(r) {
    if (window.WTA && WTA.weekCsv) {
      var base = WTA.weekCsv(r), extra = [[''], ['Packages (same week, TEST routes excluded)'],
        ['Employee', 'Employee ID', 'Email', 'Routes', 'Finished', 'Start packages', 'Delivered', 'Returned', 'Missing', 'Damaged'].concat(r.employees && r.employees[0] && r.employees[0].attest !== undefined ? ['Hub packages', 'Unpaid break min', 'Week confirmed', 'Days confirmed', 'Open flags'] : [])];
      (r.employees || []).forEach(function (e) {
        var p = e.packages || {};
        var row = [e.full_name, e.employee_id, e.email, p.routes || 0, p.finished || 0, p.start_packages || 0, p.delivered_packages || 0, p.returned_packages || 0, p.missing_packages || 0, p.damaged_packages || 0];
        if (e.attest !== undefined) row.push(e.hubPackages == null ? '' : e.hubPackages, e.unpaidBreakMinutes || 0, e.attest.weekly || '', (e.attest.daily || []).filter(function (x) { return x.answer === 'yes'; }).length, (e.flags || []).filter(function (f) { return f.status === 'open'; }).length);
        extra.push(row);
      });
      return base + (WTA.csv ? WTA.csv(extra) : '');
    }
    var rows = [['Employee', 'ID', 'Email', 'Net hours', 'Lunch min', 'Break min', 'Start packages', 'Delivered', 'Returned']];
    (r.employees || []).forEach(function (e) {
      var p = e.packages || {};
      rows.push([e.full_name, e.employee_id, e.email, Number(e.netHours).toFixed(2), e.lunchMinutes, e.breakMinutes, p.start_packages || 0, p.delivered_packages || 0, p.returned_packages || 0]);
    });
    return rows.map(function (row) {
      return row.map(function (c) { c = String(c == null ? '' : c); return /[",\n]/.test(c) ? '"' + c.replace(/"/g, '""') + '"' : c; }).join(',');
    }).join('\n');
  }
  function download() {
    if (!st.week) return;
    var blob = new Blob([csvText(st.week)], { type: 'text/csv;charset=utf-8' }), a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = 'weave-time-hours-' + st.week.week_start_sun + '.csv';
    document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
  }
  function draw() {
    var tab = $('teamTab'), body = $('teamBody');
    if (tab) tab.hidden = !canSee();
    if (!body || !onTeam()) return;
    if (!canSee()) { body.innerHTML = '<p class="muted">Team hours are for managers.</p>'; return; }
    if (st.loading && !st.week) { body.innerHTML = '<p class="muted">Loading…</p>'; return; }
    if (st.err && !st.week) { body.innerHTML = '<p class="err">' + esc(st.err) + '</p>'; return; }
    var r = st.week; if (!r) return;
    var dates = r.employees[0] ? r.employees[0].days.map(function (d) { return d.date; }) : [];
    var v14 = (r.employees || []).some(function (e) { return e.attest !== undefined; }), ub = (r.employees || []).some(function (e) { return e.unpaidBreakMinutes > 0; });
    var rows = (r.employees || []).map(function (e) {
      var fo = (e.flags || []).filter(function (f) { return f.status === 'open'; });
      var flags = (e.shiftOpen ? ' <span class="tag na">open</span>' : '') + (e.issues && e.issues.length ? ' <span class="tag off">issues</span>' : '') +
        (fo.length ? ' <span class="tag off" title="' + esc(fo.map(function (f) { return f.title; }).join(', ')) + '">' + fo.length + ' flag' + (fo.length > 1 ? 's' : '') + '</span>' : '');
      return '<tr><td><b>' + esc(e.full_name) + '</b><br><span class="muted">' + esc(e.employee_id || '') +
        (e.roles && e.roles.length ? ' · ' + esc(e.roles.join(', ')) : '') + '</span>' + flags +
        '<div class="muted">' + esc(pkgLine(e.packages)) + (e.hubPackages != null ? ' · Hub ' + e.hubPackages : '') + '</div></td>' +
        e.days.map(function (d) { return '<td class="n">' + (d.netHours ? Number(d.netHours).toFixed(2) : '–') + '</td>'; }).join('') +
        '<td class="n"><b>' + Number(e.netHours).toFixed(2) + '</b></td><td class="n">' + e.lunchMinutes + '</td><td class="n">' + e.breakMinutes + (ub ? '<br><span class="muted">' + (e.unpaidBreakMinutes || 0) + ' unpaid</span>' : '') + '</td>' + (v14 ? '<td>' + confirmed(e.attest) + '</td>' : '') + '</tr>';
    }).join('');
    var guests = (r.guests || []).map(function (g) {
      return '<tr><td>' + esc(g.employee_name) + ' <span class="tag off">GUEST</span></td><td>' + esc(g.punch_type) + '</td><td>' + esc(g.local_time_ct) + '</td></tr>';
    }).join('');
    body.innerHTML = '<div class="team-nav"><button class="ghost sm" type="button" data-team-wk="-7">‹ Prev</button><b>Week ' +
      esc(A.dayLabel(r.week_start_sun)) + ' – ' + esc(A.dayLabel(r.week_end_sat)) + '</b><button class="ghost sm" type="button" data-team-wk="7">Next ›</button></div>' +
      '<button class="ghost sm" type="button" id="teamCsv">Download hours CSV</button>' +
      (st.err ? '<p class="err">' + esc(st.err) + '</p>' : '') +
      '<div class="ad-scroll" style="margin-top:.6rem"><table class="ad-tbl"><tr><th>Person</th>' +
      dates.map(function (d) { return '<th class="n">' + esc(A.dayLabel(d).split(',')[0]) + '</th>'; }).join('') +
      '<th class="n">Net h</th><th class="n">Lunch m</th><th class="n">Break m</th>' + (v14 ? '<th>Confirmed</th>' : '') + '</tr>' +
      (rows || '<tr><td colspan="11" class="muted">No hours this week.</td></tr>') + '</table></div>' +
      '<p class="muted">Central time, Sun–Sat. Lunch unpaid (subtracted); breaks paid' + (r.policy && r.policy.breakPaidMaxMinutes ? ' up to ' + r.policy.breakPaidMaxMinutes + ' min each (from ' + esc(r.policy.breakCapFrom || '') + '; extra shown as unpaid)' : ' (included)') + '. ' + (v14 ? 'Confirmed = the person said their running totals were right (or what was off). ' : '') + ' TEST shifts and TEST routes are left out. Package counts come from finished and in-progress routes that week.</p>' +
      (guests ? '<h2>Guest punches</h2><div class="ad-scroll"><table class="ad-tbl"><tr><th>Name</th><th>Punch</th><th>Time</th></tr>' + guests + '</table></div>' : '');
  }
  function confirmed(a) {   // weekly answer wins; otherwise daily yes count
    a = a || {}; var d = a.daily || [], yes = d.filter(function (x) { return x.answer === 'yes'; }).length, off = d.filter(function (x) { return x.answer === 'off'; });
    var h = a.weekly === 'yes' ? '<span class="tag on">Week ✓</span>' : a.weekly === 'off' ? '<span class="tag off" title="' + esc(a.weekly_note || '') + '">Week: off</span>' : '';
    if (yes) h += ' <span class="muted">' + yes + ' day' + (yes > 1 ? 's' : '') + ' ✓</span>';
    off.forEach(function (x) { h += '<div class="err" style="font-size:.8rem">' + esc(x.date.slice(5)) + ': ' + esc(x.note || 'off') + '</div>'; });
    return h || '<span class="muted">–</span>';
  }
  function addDays(key, n) {
    if (window.WTA && WTA.addDays) return WTA.addDays(key, n);
    var a = key.split('-').map(Number), d = new Date(Date.UTC(a[0], a[1] - 1, a[2] + n));
    return d.toISOString().slice(0, 10);
  }
  document.addEventListener('click', function (ev) {
    if (!onTeam()) return;
    var w = ev.target.closest('[data-team-wk]');
    if (w && st.week) { st.weekStart = addDays(st.week.week_start_sun, +w.dataset.teamWk); return load(st.weekStart); }
    if (ev.target.id === 'teamCsv') download();
  });
  A.on('render', function (sc) {
    var tab = $('teamTab');
    if (tab) tab.hidden = !(sc === 'app' && canSee());
    if (sc !== 'app') return;
    if (onTeam() && canSee() && !st.loading && (!st.week || st.weekStart !== (st.week && st.week.week_start_sun))) {
      /* load when opening the tab, or first time */
    }
    setTimeout(function () {   // v20 fix: 'render' fires before staff.js un-hides the tab, so check after it finishes
      if (onTeam() && canSee() && !st.loading && !st.week) load(st.weekStart);
      else if (onTeam()) draw();
    }, 0);
  });
})();
