/*! © 2026 Jeffery Watson / Watson Agency LLC. All rights reserved. Proprietary and confidential. */
/* weave-fp: build=v15.7-v34 owner=Jeffery Watson / Watson Agency LLC */
/* Weave v34 (staged): Manager grouped sections, Owner More menu (Owner tools + former Admin tools), Owner chat fills the screen. */
(function () {
  var A = window.WTApp; if (!A) return;
  var $ = function (id) { return document.getElementById(id); }, esc = A.esc;
  function raw() { return A.rawMe ? A.rawMe() : A.me(); }
  function mode() { return A.mode ? A.mode() : ''; }
  function session() { var s = A.db().session; return s && s.token && !s.authNeeded && A.endpointReady() ? s : null; }
  function api(body) { var s = session(); if (!s) return Promise.reject(new Error('offline')); var b = { appKey: A.settings.PUNCH_APP_KEY, sessionToken: s.token }, k;
    for (k in body) b[k] = body[k]; return A.api(b).then(function (j) { return j || {}; }); }
  var css = document.createElement('style');
  css.textContent = '#mgrGroups{display:flex;flex-direction:column;gap:.4rem;margin:.6rem 0 0}#mgrGroups button{width:100%;text-align:left}' +
    '#mgrGroups .mg-sub{display:flex;flex-direction:column;gap:.3rem;margin:.2rem 0 .3rem .8rem}#mgrGroups .mg-more{font-size:.85rem;margin-top:.4rem}#mgrGroups .mg-more a{cursor:pointer;text-decoration:underline}' +
    '.mg-count{background:#a32020;color:#fff;border-radius:10px;padding:0 .45rem;font-size:.75rem;margin-left:.3rem}' +
    '#payHat .pay-list{display:flex;flex-direction:column;gap:.4rem;margin:.6rem 0}#payHat button{width:100%;text-align:left}.pay-day{display:flex;justify-content:space-between;gap:.5rem;padding:.3rem 0;border-top:1px solid #f0ece4;font-size:.9rem}' +
    '#ownerTools{margin:.4rem 0}#ownerTools details>div{display:flex;flex-direction:column;gap:.3rem;margin-top:.3rem}' +
    'body.wt-owner-tool #ownerTools{display:none}' +
    'body.wt-m-owner #ownerPane > .card{display:flex;flex-direction:column;min-height:calc(100vh - 230px)}body.wt-m-owner #owThread{flex:1;max-height:none!important}' +
    'body.wt-m-owner #app>nav{display:none!important}' +
    'body.wt-m-manager #app>nav{flex-wrap:wrap}' +
    'body.wt-m-owner header strong{text-transform:none;letter-spacing:0}body.wt-m-owner #meName{display:none}' +
    'body.wt-m-owner #ownerPane > .card{min-height:calc(100vh - 250px)}' +
    'body.wt-m-owner #testBar,body.wt-m-owner #app>.bar .links>details.menu{display:none!important}' +
    'body.wt-m-owner #ownerTools{margin:.2rem 0 .4rem}body.wt-m-owner #ownerTools details.menu{display:block}' +
    'body.wt-m-owner #ownerTools details.menu>div{left:0;right:auto;min-width:250px}' +
    '@media (min-width:1000px){#admin>#mgrGroups,#admin>#modeBar{grid-column:1}#admin>#mgrGroups{margin-top:.3rem}}';
  document.head.appendChild(css);

  var GROUPS = [
    { id: 'today', label: 'Today', items: [['live', 'Live'], ['teammap', 'Team map'], ['timeline', 'Timeline']] },
    { id: 'pay', label: 'Time & Pay', items: [['week', 'Week'], ['punches', 'Punches'], ['fixes', 'Hour fixes'], ['payroll', 'Payroll Verify']] },
    { id: 'people', label: 'People', items: [['employees', 'Employees'], ['neighbors', 'Neighbors']] },
    { id: 'routes', label: 'Routes', items: [['routes', 'Routes'], ['undelivered', 'Undelivered']] }
  ];
  var MORE = [['suggestions', 'Suggestions'], ['receipts', 'Receipts'], ['hrq', 'Questions'], ['htime', 'Clock fixes'], ['hpkg', 'Package counts'], ['members', 'Members']];
  var open = { group: '', more: false }, alerts = { n: null, at: 0 };
  var box = document.createElement('div'); box.id = 'mgrGroups';

  function tabsHave(t) { var W = window.WTAdmin; return W && W.tabs.some(function (x) { return x[0] === t; }); }
  function curTab() { var W = window.WTAdmin; return W && W.st ? W.st.tab : ''; }
  function loadAlerts() {
    if (!session() || Date.now() - alerts.at < 60000) return; alerts.at = Date.now();
    api({ action: 'nj_alerts' }).then(function (j) { if (j && j.ok) { alerts.n = (j.alerts || []).length; drawGroups(); } }, function () {});
  }
  function drawGroups() {
    var W = window.WTAdmin; if (!W) return;
    var ct = curTab(), h = '';
    GROUPS.forEach(function (g) {
      var items = g.items.filter(function (i) { return i[0] === 'neighbors' || tabsHave(i[0]); });
      var isOpen = open.group === g.id || (!open.group && items.some(function (i) { return i[0] === ct; }) && !(ct === 'neighbors'));
      if (!open.group && g.id === 'people' && document.body.classList.contains('wt-nb-open')) isOpen = true;
      h += '<button type="button" class="' + (isOpen ? 'navy' : 'ghost') + '" data-mg="' + g.id + '" aria-expanded="' + isOpen + '">' + g.label +
        (g.id === 'today' && alerts.n ? '<span class="mg-count">' + alerts.n + '</span>' : '') + '</button>';
      if (isOpen) h += '<div class="mg-sub">' + items.map(function (i) { return '<button type="button" class="' + (i[0] === ct && !(i[0] !== 'neighbors' && document.body.classList.contains('wt-nb-open')) ? 'navy' : 'ghost') + '" data-mgitem="' + i[0] + '">' + i[1] + '</button>'; }).join('') + '</div>';
    });
    var more = MORE.filter(function (i) { return tabsHave(i[0]); });
    h += '<div class="mg-more"><a data-mg="more">' + (open.more ? 'Less' : 'More') + '</a>' + (open.more ? '<div class="mg-sub">' + more.map(function (i) { return '<button type="button" class="ghost" data-mgitem="' + i[0] + '">' + i[1] + '</button>'; }).join('') + '</div>' : '') + '</div>';
    if (box.innerHTML !== h) box.innerHTML = h;
  }
  function showNeighbors(on) {
    document.body.classList.toggle('wt-nb-open', on);
    var nj = $('njMgr'); if (nj) { nj.hidden = !on; if (on) nj.open = true; }
    var b = $('adBody'); if (b) b.style.display = on ? 'none' : '';
  }
  box.addEventListener('click', function (ev) {
    var g = ev.target.closest('[data-mg]');
    if (g) { if (g.dataset.mg === 'more') open.more = !open.more; else open.group = open.group === g.dataset.mg ? '-' : g.dataset.mg; drawGroups(); return; }
    var it = ev.target.closest('[data-mgitem]'); if (!it) return;
    var t = it.dataset.mgitem;
    if (t === 'neighbors') { showNeighbors(true); drawGroups(); return; }
    showNeighbors(false);
    if (window.WTAdmin) window.WTAdmin.goTab(t);
    drawGroups();
  });

  // ---------- Owner More menu ----------
  var ow = document.createElement('div'); ow.id = 'ownerTools'; ow.hidden = true;
  var owBack = document.createElement('button'); owBack.type = 'button'; owBack.className = 'ghost'; owBack.id = 'ownerToolBack'; owBack.textContent = '← Back to Owner chat'; owBack.hidden = true;
  function isOwner() { var e = raw(); return !!(e && e.owner_mode === true); }
  function drawOwner() {
    var e = raw() || {}, h = '<details class="menu"><summary>More ▾</summary><div>' +
      '<button type="button" class="ghost" data-ow="profile">My profile</button>' +
      '<button type="button" class="ghost" data-ow="usage">Ask Weave usage</button>';
    if (e.role === 'admin' || (e.roles || []).indexOf('admin') !== -1) h += '<button type="button" class="ghost" data-ow="test">Test (clock + driver)</button>' +
      '<button type="button" class="ghost" data-ow="admin:employees">Employees &amp; roles</button>' +
      '<button type="button" class="ghost" data-ow="admin:suggestions">Suggestions</button>' +
      '<button type="button" class="ghost" data-ow="hub">Hub prefill setup</button>' +
      '<button type="button" class="ghost" data-ow="trigger">Install Neighbor overdue check (every 15 min)</button>' +
      '<button type="button" class="ghost" data-ow="install">Install Weave on this phone</button>';
    h += '<button type="button" class="ghost" data-ow="pw">Change password</button><button type="button" class="ghost" data-ow="out">Sign out</button>' +
      '<p class="muted" id="owToolMsg"></p></div></details><div id="ownerExtra"></div>';
    if (ow.innerHTML !== h && !ow.contains(document.activeElement)) ow.innerHTML = h;
  }
  function openAdminTool(tab) {
    window.WT_OWNER_TOOL = true; document.body.classList.add('wt-owner-tool');
    A.render();
    setTimeout(function () { if (window.WTAdmin && tab) window.WTAdmin.goTab(tab); owBack.hidden = false; var adm = $('admin'); if (adm && owBack.parentNode !== adm) adm.insertBefore(owBack, adm.firstChild); }, 50);
  }
  owBack.addEventListener('click', function () { window.WT_OWNER_TOOL = false; document.body.classList.remove('wt-owner-tool'); owBack.hidden = true; A.render(); });
  ow.addEventListener('click', function (ev) {
    var b = ev.target.closest('[data-ow]'); if (!b) return; var a = b.dataset.ow, msg = $('owToolMsg');
    if (a === 'pw') return $('openPw') && $('openPw').click();
    if (a === 'out') return $('signOut') && $('signOut').click();
    if (a === 'test') { var t = $('testEnter'); if (t) { A.setMode && A.setMode('myweave'); t.click(); } return; }
    if (a.indexOf('admin:') === 0) return openAdminTool(a.slice(6));
    if (a === 'profile' || a === 'usage') { var c = $(a === 'profile' ? 'profileCard' : 'usageCard'); if (c) { c.hidden = false; c.open = true; c.scrollIntoView(); } else if (msg) msg.textContent = 'Not available.'; return; }
    if (a === 'install') { try { localStorage.removeItem('weavetime.installTip'); } catch (x) {} if (msg) msg.textContent = 'On iPhone: Share → Add to Home Screen. On Android: browser menu → Install app.'; return; }
    if (a === 'hub') return api({ action: 'admin_hub_prefill_status' }).then(function (j) { if (msg) msg.textContent = j && j.ok ? ('Hub prefill: ' + (j.enabled === true || j.on === true || j.route_prefill === true ? 'on' : 'off')) : ((j && j.error) || 'Status unavailable.'); }, function () { if (msg) msg.textContent = 'No connection.'; });
    if (a === 'trigger') return api({ action: 'admin_install_neighbor_overdue' }).then(function (j) { if (msg) msg.textContent = j && j.ok ? (j.message || 'Overdue check installed.') : ((j && j.error) || 'Not installed.'); }, function () { if (msg) msg.textContent = 'No connection.'; });
  });


  // ---------- Payroll hat (limited payroll managers, e.g. Marcia): Week, Punches, Hour fixes, Payroll Verify ----------
  var pay = document.createElement('div'); pay.id = 'payHat'; pay.hidden = true;
  var payPunches = document.createElement('section'); payPunches.className = 'card'; payPunches.id = 'payPunches'; payPunches.hidden = true;
  var paySt = { item: 'week', wk: null, ws: '' };
  var PAY_ITEMS = [['week', 'Week'], ['punches', 'Punches'], ['fixes', 'Hour fixes'], ['payroll', 'Payroll Verify']];
  function drawPay() {
    var h = '<div class="pay-list">' + PAY_ITEMS.map(function (i) { return '<button type="button" class="' + (paySt.item === i[0] ? 'navy' : 'ghost') + '" data-payitem="' + i[0] + '">' + i[1] + '</button>'; }).join('') + '</div>';
    if (pay.innerHTML !== h) pay.innerHTML = h;
  }
  function clickTab(t) { var b = document.querySelector('#app nav [data-tab="' + t + '"]'); if (b) b.click(); }
  function showPay() {
    if (mode() !== 'payroll') return;
    var it = paySt.item, team = $('team'), appr = $('approvals'), pv = $('payroll');
    if (it === 'week') { if (team && team.hidden) clickTab('team'); }
    else if (team && !team.hidden) team.hidden = true;
    if (it === 'fixes') { if (appr && appr.hidden) clickTab('approvals'); }
    else if (appr && !appr.hidden) appr.hidden = true;
    if (it === 'payroll') { if (pv && pv.hidden) { var pb = $('payrollTab'); if (pb) pb.click(); } }
    payPunches.hidden = it !== 'punches';
    if (it === 'punches') { if (pv && !pv.hidden) { clickTab('team'); if (team) team.hidden = true; } loadPunches(); }
  }
  function dl(x) { return A.dayLabel ? A.dayLabel(x) : x; }
  function loadPunches() {
    if (!session()) return;
    api({ action: 'team_week_report', week_start: paySt.ws }).then(function (j) {
      if (!j || !j.ok) { payPunches.innerHTML = '<h2>Punches</h2><p class="err">' + esc((j && j.error) || 'Not available.') + '</p>'; return; }
      paySt.wk = j;
      var h = '<h2>Punches</h2><div class="team-nav"><button class="ghost sm" type="button" data-paywk="-7">&#8249; Prev</button> <b>Week ' + esc(dl(j.week_start_sun)) + ' – ' + esc(dl(j.week_end_sat)) + '</b> <button class="ghost sm" type="button" data-paywk="7">Next &#8250;</button></div>';
      h += (j.employees || []).map(function (e) {
        return '<details class="wk"><summary><span>' + esc(e.full_name) + '</span><b>' + Number(e.netHours || 0).toFixed(2) + ' h</b></summary>' +
          (e.days || []).map(function (d) { return '<div class="pay-day"><span>' + esc(dl(d.date)) + '</span><span>' + Number(d.netHours || 0).toFixed(2) + ' h · lunch ' + (d.lunchMinutes || 0) + 'm · break ' + (d.breakMinutes || 0) + 'm</span></div>'; }).join('') + '</details>';
      }).join('') || '<p class="muted">No hours this week.</p>';
      h += '<p class="muted">Daily hours worked from each person\'s punches, Central time. Lunch unpaid; breaks paid.</p>';
      payPunches.innerHTML = h;
    }, function () { payPunches.innerHTML = '<h2>Punches</h2><p class="err">No connection.</p>'; });
  }
  pay.addEventListener('click', function (ev) {
    var b = ev.target.closest('[data-payitem]'); if (!b) return;
    paySt.item = b.dataset.payitem; drawPay(); showPay();
  });
  payPunches.addEventListener('click', function (ev) {
    var b = ev.target.closest('[data-paywk]'); if (!b || !paySt.wk) return;
    var d = new Date(paySt.wk.week_start_sun + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + Number(b.dataset.paywk));
    paySt.ws = d.toISOString().slice(0, 10); loadPunches();
  });

  A.on('render', function (sc) {
    var m = mode(), e = raw() || {};
    // Manager grouped sections
    var adm = $('admin'), tabs = $('adTabs');
    if (adm && tabs && !box.parentNode) tabs.parentNode.insertBefore(box, tabs);
    var mgrHere = sc === 'admin' && m === 'manager';
    box.hidden = !mgrHere;
    if (tabs) tabs.style.display = mgrHere ? 'none' : '';
    var mb = $('modeBar'); if (mgrHere && mb && mb.parentNode === box.parentNode && box.previousSibling !== mb) box.parentNode.insertBefore(mb, box);
    if (mgrHere) { drawGroups(); loadAlerts(); } else if (document.body.classList.contains('wt-nb-open')) showNeighbors(false);
    // Payroll hat
    var appP = $('app');
    if (appP && !pay.parentNode) { var barP = appP.querySelector(':scope > .bar'); if (barP) appP.insertBefore(pay, barP.nextSibling); else appP.appendChild(pay); }
    if (appP && !payPunches.parentNode) appP.appendChild(payPunches);
    var payHere = sc === 'app' && m === 'payroll';
    pay.hidden = !payHere;
    if (payHere) { drawPay(); setTimeout(showPay, 0); } else if (!payPunches.hidden) payPunches.hidden = true;
    // Owner
    var app = $('app');
    if (app && !ow.parentNode) { var pane = $('ownerPane'); var links = app.querySelector(':scope > .bar .links'); if (links) links.appendChild(ow); else if (pane) app.insertBefore(ow, pane.nextSibling); else app.appendChild(ow); }
    var ownerHere = sc === 'app' && m === 'owner' && isOwner() && !window.WT_OWNER_TOOL;
    ow.hidden = !ownerHere;
    ['profileCard', 'usageCard'].forEach(function (id) { var c = $(id); if (c && !c.innerHTML && !c.hidden) c.hidden = true; });
    if (ownerHere) { drawOwner(); var pane2 = $('ownerPane'); var card = pane2 && pane2.querySelector('.card'); if (card && tok()) card.classList.add('ow-card'); }
    if (m !== 'owner' && window.WT_OWNER_TOOL) { window.WT_OWNER_TOOL = false; document.body.classList.remove('wt-owner-tool'); owBack.hidden = true; }
    if (window.WT_OWNER_TOOL && sc === 'admin') { owBack.hidden = false; if (adm && owBack.parentNode !== adm) adm.insertBefore(owBack, adm.firstChild); }
  });
  function tok() { try { var s = session(); return s && sessionStorage.getItem('weave-owner-' + String(s.token).slice(-12)); } catch (x) { return ''; } }
})();
