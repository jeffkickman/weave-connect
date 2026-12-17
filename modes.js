/*! © 2026 Jeffery Watson / Watson Agency LLC. All rights reserved. Proprietary and confidential. */
/* weave-fp: build=v15.7-v34 owner=Jeffery Watson / Watson Agency LLC */
/* Weave v34 (staged, server 15.7) — ONE mode dropdown at the top (Jeff, Dec 15, 2026). Replaces the role tab row.
   Every person gets "My Weave" (personal: the single Time Clock with a work-type dropdown, my hours, receipts, close-all) plus the modes
   assigned to them: Employee (work tools), Driver (routes / packages), Agent (member lookup only), Neighbor (new), Manager (new mode list:
   team, map, approvals, HR / Payroll Verify; only Jeff, Beverly and Marcia, by the server flag manager_mode), Owner (Jeff only, server flag
   owner_mode, password re-confirm), Member and Admin (kept as before).
   How: unchanged from v32 — modules read the person through WTApp.me(), which returns a view whose role/roles match the chosen mode, and a
   body class (wt-m-<mode>) hides the screens of the other modes. The server still checks real roles on every request. Clock-in code unchanged.
   The old buttons stay in the DOM (hidden) so nothing that looked for them breaks; the visible control is the <select id="modePick">. */
(function () {
  var A = window.WTApp; if (!A) return;
  var KEY = 'weave-time-mode-v1';
  var PERSONAL = 'My Weave';   // personal mode name (pending Jeff's confirmation; change here)
  var ORDER = ['thread', 'crew', 'driver', 'agent', 'neighbor', 'payroll', 'manager', 'owner', 'member'];   // v34: no Admin hat; Employee folded into My Weave; Payroll hat for limited payroll managers
  var LABEL = { thread: 'My Thread', crew: 'Crew', myweave: PERSONAL, manager: 'Manager', driver: 'Driver', employee: 'Employee', agent: 'Agent', neighbor: 'Neighbor', payroll: 'Payroll', owner: 'Owner', member: 'Member', admin: 'Admin' };
  var FULL = { thread: 'My Thread', crew: 'Weave Crew', myweave: PERSONAL, manager: 'Weave Manager', driver: 'Weave Driver', employee: 'Weave Employee', agent: 'Weave Agent', neighbor: 'Weave Neighbor', payroll: 'Weave Payroll', owner: 'Weave Owner', member: 'Weave Member', admin: 'Weave Admin' };
  var SUB = { thread: 'My profile · Preferences · History', crew: 'My hours · Past punches · Receipts · Tasks', myweave: 'Time clock · My hours · Receipts', manager: 'Team · Map · Approvals · Payroll Verify', driver: 'Routes · Packages', employee: 'Work tools', agent: 'Find a member · Agent of record', payroll: 'Week · Punches · Hour fixes · Payroll Verify', neighbor: 'People served · Community work · Tasks', owner: 'Ask Weave', member: 'My plan', admin: 'Employees & roles · Suggestions · Test' };
  var MODIFIERS = ['contractor', 'cardholder', 'payroll_verifier', 'punch_corrector'];
  var HRAPP = ['hrq', 'htime', 'hpkg', 'approvals', 'payroll'];
  var APP = { myweave: ['clock', 'week', 'history'], driver: ['clock'], employee: [], manager: ['team', 'map'].concat(HRAPP), agent: ['members'], neighbor: [], payroll: [], owner: [], member: [], thread: [] };
  var SECT = { myweave: ['clock', 'week', 'history'], driver: ['clock'], employee: [], manager: ['team', 'teamMap', 'approvals', 'payroll', 'hrPane'], agent: ['agentMembers'], neighbor: [], payroll: [], owner: [], member: ['memberHome'], thread: [] };
  var ALLSECT = ['clock', 'week', 'history', 'team', 'teamMap', 'approvals', 'payroll', 'hrPane', 'agentMembers', 'memberHome'];
  var HRADM = ['hrq', 'htime', 'hpkg', 'punches', 'fixes', 'payroll'];
  var ADM = { manager: ['live', 'teammap', 'week', 'timeline', 'routes', 'undelivered', 'receipts'].concat(HRADM), agent: ['members'] };
  var raw = A.me, cache = { e: null, m: '', v: null };
  function rolesOf(e) { return e && e.roles && e.roles.length ? e.roles.slice() : (e && e.role ? [e.role] : []); }
  function isAdm(e) { return rolesOf(e).indexOf('admin') !== -1; }
  function empRoles(r) { return r.filter(function (x) { return ['driver', 'agent', 'member', 'admin', 'neighbor'].indexOf(x) === -1 && MODIFIERS.indexOf(x) === -1; }); }
  function modesOf(e) {
    if (!e) return [];
    var r = rolesOf(e), adm = isAdm(e), has = { thread: 1 }, emp = empRoles(r);
    if (crewFor(e)) has.crew = 1;   // v34 Crew hat: pay basis hourly, contractor (hourly) or salary; always for the Owner
    var full = adm || fullMgr(e);
    if (e.manager_mode === true && (full || !payrollAccess(e))) has.manager = 1;   // server flag; limited managers (Marcia) get the Payroll hat instead of a stripped Manager
    if (!full && payrollAccess(e)) has.payroll = 1;
    if (r.indexOf('driver') !== -1 || adm) has.driver = 1;
    if (r.indexOf('agent') !== -1) has.agent = 1;
    if (e.neighbor_mode === true) has.neighbor = 1;
    if (e.owner_mode === true) has.owner = 1;
    if (e.owner_mode === true && adm) { has.crew = 1; has.driver = has.agent = has.neighbor = has.payroll = has.manager = has.owner = 1; }   // the Owner always sees all seven hats
    if (r.indexOf('member') !== -1) has.member = 1;
    return ORDER.filter(function (x) { return has[x]; });
  }
  // Crew: automatic from pay basis. Basis comes from mytime_status (saved per person so the hat is there on the next open).
  var CREW_BASES = ['hourly', 'contractor_hourly', 'salary'];
  function crewFor(e) {
    if (!e) return false;
    if (e.owner_mode === true) return true;
    var b = e.pay_basis; if (!b) { try { b = localStorage.getItem('weave.payBasis.' + e.email) || ''; } catch (x) { b = ''; } }
    return CREW_BASES.indexOf(b) !== -1;
  }
  function setBasis(email, b) {
    var e = raw(); if (!e || !b) return;
    var changed = e.pay_basis !== b; e.pay_basis = b; try { localStorage.setItem('weave.payBasis.' + e.email, b); } catch (x) {}
    if (changed) A.render();
  }
  function payrollAccess(e) { var r = rolesOf(e); return r.indexOf('payroll_verifier') !== -1 || r.indexOf('punch_corrector') !== -1; }
  function fullMgr(e) { return !!e && !isAdm(e) && e.manager_full === true && e.manager_mode === true; }
  function isTestTab(e, m) { return isAdm(e) && (m === 'driver' || m === 'myweave'); }   // admins have no real clock: TEST clock only
  function saved() { try { return JSON.parse(localStorage.getItem(KEY) || '{}'); } catch (x) { return {}; } }
  function current(e) {
    var ms = modesOf(e); if (!ms.length) return '';
    var s = saved()[e.email]; if (s === 'hr') s = 'manager'; if (s === 'employee' || s === 'myweave') s = 'thread'; if (s === 'manager' && ms.indexOf('manager') === -1 && ms.indexOf('payroll') !== -1) s = 'payroll'; if (s === 'admin') s = e.owner_mode === true ? 'owner' : 'myweave'; if (ms.indexOf(s) !== -1) return s;
    return 'thread';   // everyone opens on their personal mode
  }
  function view(e, m) {
    var r = rolesOf(e), mods = r.filter(function (x) { return MODIFIERS.indexOf(x) !== -1; }), v = {}, k;
    for (k in e) if (Object.prototype.hasOwnProperty.call(e, k)) v[k] = e[k];
    if (m === 'employee' && !isAdm(e)) { var emp = empRoles(r); v.roles = (emp.length ? emp : ['employee']).concat(mods); v.role = emp[0] || 'employee'; }
    else if (m === 'myweave') {   // the one clock: drivers keep their driver clock behaviour (Start my day, van mileage)
      var dr = r.indexOf('driver') !== -1 && !isAdm(e); v.role = dr ? 'driver' : 'employee';
      v.roles = (dr ? ['driver'] : ['employee']).concat(r.filter(function (x) { return x !== 'driver' && x !== 'employee' && x !== 'agent' && x !== 'manager'; }), []);
      if (r.indexOf('agent') !== -1 && !dr) v.roles.push('agent'); if (isAdm(e)) { v.roles = r.slice(); v.role = 'admin'; }
    }
    else if (m === 'payroll') { v.roles = r.slice(); v.role = e.role; }   // Payroll hat: screens use the person's real payroll / manager access; the server still checks every request
    else if (m === 'crew') { v.roles = r.slice(); v.role = e.role; }   // Crew keeps the person's real identity
    else if (m === 'driver') { v.roles = ['driver'].concat(mods); v.role = 'driver'; }
    else { v.roles = [m].concat(m === 'member' ? [] : mods); v.role = m; }
    v.realRoles = r; v.mode = m; if (isTestTab(e, m)) v.testTab = true; return v;
  }
  A.me = function () {
    var e = raw(); if (!e) return e;
    var m = current(e); if (!m || (isAdm(e) && !isTestTab(e, m))) return e;   // admin console modes keep the real admin identity
    if (cache.e !== e || cache.m !== m) cache = { e: e, m: m, v: view(e, m) };
    return cache.v;
  };
  A.rawMe = raw;
  A.mode = function () { var e = raw(); return e ? current(e) : ''; };
  A.modes = function () { return modesOf(raw()); };
  function syncConsole(e, m) {
    var want = !!(e && fullMgr(e) && m === 'manager'); if (!!window.WT_MGR_CONSOLE === want) return false; window.WT_MGR_CONSOLE = want; return true;
  }
  (function () { var e = raw(); if (e) syncConsole(e, current(e)); })();
  function syncClock(e, m) {
    if (!isAdm(e)) return false; var want = isTestTab(e, m), d = A.db();
    if (!!d.adminTestClock === want) return false; d.adminTestClock = want; A.save(); return true;
  }
  A.setMode = function (m) {
    var e = raw(); if (!e || modesOf(e).indexOf(m) === -1) return;
    var s = saved(); s[e.email] = m; try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (x) {}
    cache = { e: null, m: '', v: null }; syncClock(e, m); syncConsole(e, m);
    var f = A.currentScreen() === 'app' && (APP[m] || [])[0], first = f && document.querySelector('#app nav [data-tab="' + f + '"]');
    if (first && !first.hidden) first.click(); else A.render();
    window.scrollTo(0, 0);
  };
  document.addEventListener('click', function (ev) {
    var id = ev.target && ev.target.id, e = raw(); if (!e || !isAdm(e)) return;
    if (id === 'tcBack' && isTestTab(e, current(e))) { var s = saved(); s[e.email] = 'manager'; try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (x) {} cache = { e: null, m: '', v: null }; }
    if (id === 'tcOpen') { var s2 = saved(); s2[e.email] = 'myweave'; try { localStorage.setItem(KEY, JSON.stringify(s2)); } catch (x) {} cache = { e: null, m: '', v: null }; }
  }, true);

  // ---- look ----
  function hideApp(m) {
    var b = 'body.wt-m-' + m + (m === 'agent' ? '.wt-agent-tools' : ''), tabs = APP[m] || [], sel = '#app nav [data-tab]' + tabs.map(function (t) { return ':not([data-tab="' + t + '"])'; }).join('');
    var secs = ALLSECT.filter(function (x) { return (SECT[m] || []).indexOf(x) === -1; }).map(function (x) { return b + ' #' + x; });
    return b + ' ' + sel + (secs.length ? ',' + secs.join(',') : '') + '{display:none!important}';
  }
  function hideAdm(m) {
    return 'body.wt-m-' + m + ' #adTabs [data-adtab]' + ADM[m].map(function (t) { return ':not([data-adtab="' + t + '"])'; }).join('') + '{display:none!important}';
  }
  var css = document.createElement('style');
  css.textContent = 'header{position:relative}.modebar{position:absolute;top:calc(env(safe-area-inset-top) + .7rem);right:.8rem;display:flex;align-items:center;gap:.35rem;margin:0;z-index:3}.modebar[hidden]{display:none}header strong,header p{display:block;padding-right:calc(var(--mh-w, 11rem) + 1.4rem);overflow-wrap:anywhere}' +
    '@media (max-width:400px){header strong,header p{padding-right:calc(var(--mh-w, 11rem) + 1.2rem)}}' +
    '.modebar .ml{font-size:.8rem;color:#fff;font-weight:700;letter-spacing:.04em}' +
    '.modebar select{flex:0 1 auto;width:auto;max-width:9.5rem;margin:0;padding:.45rem .5rem;font-size:.9rem;font-weight:700;color:#0B1F3A;background:#fff;border:1px solid #cfc8bb;border-radius:12px}' +
    '.modebar .legacy{display:none!important}.hat-native{position:absolute!important;width:1px!important;height:1px!important;opacity:0;pointer-events:none;overflow:hidden;clip:rect(0 0 0 0)}' +
    'header{position:sticky;top:0;z-index:30}' +
    '.myhats{display:flex;align-items:center;gap:.3rem;margin:0;width:auto;padding:.38rem .55rem;font:inherit;font-size:.82rem;font-weight:700;color:#0B1F3A;background:#fff;border:1px solid #cfc8bb;border-radius:12px;white-space:nowrap;cursor:pointer}' +
    '.myhats svg{width:20px;height:20px;flex:none;fill:#0B1F3A}.myhats .mh-cur{font-weight:600;max-width:5.5rem;overflow:hidden;text-overflow:ellipsis}.myhats .mh-car{font-size:.7rem}' +
    '#hatMenu button.hat-opt{display:flex;align-items:center;gap:.55rem}#hatMenu .hat-opt svg{width:22px;height:22px;flex:none;fill:#0B1F3A}#hatMenu .hat-opt svg.jester{fill:#f59e0b}' +
    '.myhats.own-live svg{fill:#16a34a}.myhats.own-test svg{fill:#f59e0b}' +
    '#hatMenu{position:absolute;top:calc(100% + .3rem);right:0;min-width:12rem;background:#fff;color:#0B1F3A;border:1px solid #cfc8bb;border-radius:12px;box-shadow:0 8px 24px rgba(0,0,0,.18);padding:.35rem;z-index:40}' +
    '#hatMenu[hidden]{display:none}#hatMenu button.hat-opt{display:block;width:100%;margin:0;padding:.55rem .7rem;text-align:left;font:inherit;font-weight:600;background:none;border:0;border-radius:8px;color:#0B1F3A}#hatMenu button.hat-opt[aria-selected="true"]{background:#eef2f7}' +
    '#hatSwitch{display:flex;margin:.15rem .15rem .4rem;border:1px solid #cfc8bb;border-radius:10px;overflow:hidden;touch-action:pan-y}#hatSwitch button{flex:1;margin:0;padding:.5rem;border:0;border-radius:0;font:inherit;font-weight:800;background:#f6f4ef;color:#5c6570}' +
    '#hatSwitch button[data-hs="live"][aria-pressed="true"]{background:#16a34a;color:#fff}#hatSwitch button[data-hs="test"][aria-pressed="true"]{background:#f59e0b;color:#1f1300}' +
    '#hatConfirm{margin:.1rem .15rem .4rem;padding:.4rem;border-radius:8px;background:#fff7e6;font-size:.82rem}#hatConfirm[hidden]{display:none}#hatConfirm button{margin:.2rem .2rem 0 0;padding:.35rem .6rem;font-size:.82rem}' +
    '#ownerTestStripe{position:fixed;top:0;left:0;right:0;height:4px;background:#f59e0b;z-index:60}#ownerTestStripe[hidden]{display:none}' +
    '.flash{pointer-events:none}' +
    '.modehint{font-size:.82rem;color:#7a5c12;margin:-.3rem 0 .7rem}' +
    ['myweave', 'driver', 'employee', 'manager', 'agent', 'neighbor', 'owner', 'member'].map(hideApp).join('') + ['manager'].map(hideAdm).join('') +
    [].concat(ADM.manager, ADM.agent).map(function (x) { return 'body.wt-m-admin #adTabs [data-adtab="' + x + '"]'; }).join(',') + '{display:none!important}' +
    'body.wt-m-member #app nav,body.wt-m-member [data-card="open"],body.wt-m-member #testEnter{display:none!important}' +
    'body:not(.wt-m-agent):not(.wt-m-crew):not(.wt-m-driver):not(.wt-m-manager):not(.wt-m-owner) #app [data-card="open"],body:not(.wt-m-manager):not(.wt-m-owner) #admin [data-card="open"]{display:none!important}' +   // v34 Dec 16: Scan receipt in Agent, Crew, Driver, Manager, Owner
    'body.wt-m-driver #clock>.card:not(#drvCard):not(#undCard),body.wt-m-driver #clock>.banner{display:none!important}' +   // Driver = routes / packages only; the clock lives in My Weave
    'body.wt-m-thread #clock{display:none!important}' +
    'body.wt-m-crew #clock,body.wt-m-crew #myThread,body.wt-m-crew #drvCard{display:none!important}body.wt-m-crew #week[hidden],body.wt-m-crew #history[hidden]{display:block!important}body.wt-m-crew #app nav{display:none!important}' +
    'body.wt-m-crew #admin{display:none!important}body.wt-m-crew #app[hidden]{display:block!important}' +
    '#crewBox{margin:.6rem 0}#crewBox .crew-row{display:flex;flex-direction:column;gap:.4rem}' +
    'body.wt-m-thread #admin{display:none!important}body.wt-m-thread #app[hidden]{display:block!important}' +   // v34: the Owner's My Thread shows the personal screen, not the admin console   // v34: clock lives in the My Time bar
    'body.wt-m-agent #clock,body.wt-m-agent #week,body.wt-m-agent #history,body.wt-m-agent #app nav{display:none!important}' +
    'body.wt-m-driver #app nav{display:none!important}' +
    'body.wt-m-myweave #drvCard,body.wt-m-myweave #undCard{display:none!important}' +
    'body.wt-m-myweave #app nav [data-tab="clock"]{}' +
    'body.wt-m-payroll #app nav,body.wt-m-payroll #clock,body.wt-m-payroll #week,body.wt-m-payroll #history,body.wt-m-payroll #teamMap,body.wt-m-payroll #hrPane,body.wt-m-payroll #employeeTools,body.wt-m-neighbor #app nav,body.wt-m-owner #app nav{display:none!important}' +
    'body.wt-admin-agent #adTabs,body.wt-admin-agent #adBody{display:none!important}' +
    '.wtpanel .card{margin-bottom:1rem}.wtpanel label{display:block}.chip{display:inline-block;font-size:.75rem;padding:.1rem .45rem;border-radius:6px;background:#e8e1d3;color:#0B1F3A;font-weight:700;margin-right:.3rem}' +
    '.chk{display:flex;gap:.6rem;align-items:flex-start;padding:.55rem 0;border-top:1px solid #f0ece4}.chk input{width:auto;margin-top:.2rem}' +
    '@media (min-width:900px){main{max-width:1080px}#app nav{max-width:640px}' +
    '#clock:not([hidden]){display:grid!important;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:1rem;align-items:start}#clock>.card{margin:0}' +
    '#clock>.banner{grid-column:1/-1}' +
    '#week:not([hidden]),#history:not([hidden]),#team:not([hidden]),#teamMap:not([hidden]),#agentMembers:not([hidden]),#memberHome:not([hidden]),#hrPane:not([hidden]){max-width:none}' +
    '.modebar{max-width:760px}#login,#force,#guest,#guestDone{max-width:520px;margin-left:auto;margin-right:auto}}' +
    '@media (min-width:1000px){body main,body.wide main{max-width:1360px !important}' +
    '#app:not([hidden]),#admin:not([hidden]){display:grid;grid-template-columns:230px minmax(0,1fr);column-gap:1.25rem;align-items:start;grid-auto-flow:row dense}' +
    '#app>*{grid-column:2}#app>#testBar,#app>.bar{grid-column:1/-1}' +
    '#app>#modeBar,#app>#modeHint,#app>nav{grid-column:1}' +
    '#admin>*{grid-column:2}#admin>.bar{grid-column:1/-1}#admin>#modeBar,#admin>#adTabs{grid-column:1}' +
    '#app>nav,#admin>#adTabs{display:flex;flex-direction:column;gap:.3rem;max-width:none;margin:.6rem 0 0}' +
    '#app>nav button,#admin>#adTabs button{width:100%;text-align:left;flex:0 0 auto}' +
    '#adBody .ad-tbl{font-size:.92rem}#agentMembers ul.pl{display:grid;grid-template-columns:repeat(auto-fill,minmax(320px,1fr));gap:.5rem}' +
    '#hrPane,#agentMembers,#adBody{min-width:0}}';
  document.head.appendChild(css);

  var bar = document.createElement('div'); bar.className = 'modebar'; bar.id = 'modeBar'; bar.hidden = true;
  var hint = document.createElement('p'); hint.className = 'modehint'; hint.id = 'modeHint'; hint.hidden = true;
  var memberSec = document.createElement('section'); memberSec.className = 'card'; memberSec.id = 'memberHome'; memberSec.hidden = true;
  var empSec = document.createElement('section'); empSec.className = 'card wtpanel'; empSec.id = 'employeeTools'; empSec.hidden = true;
  empSec.innerHTML = '<h2>Work tools</h2><p class="muted">Your time clock, hours and receipts are in ' + PERSONAL + '.</p>' +
    '<button class="ghost" type="button" data-idea="open">Suggest an idea</button>';
  function mount(sc) {
    var hdr = document.querySelector('header');
    if (hdr && bar.parentNode !== hdr) hdr.appendChild(bar);
    if (!memberSec.parentNode) document.getElementById('app').appendChild(memberSec);
    if (!empSec.parentNode) document.getElementById('app').appendChild(empSec);
    var app = document.getElementById('app'), nav = app && app.querySelector('nav');
    if (app && hint.parentNode !== app && nav) app.insertBefore(hint, nav);
  }

  function openRoute(e) { return (A.db().routes || []).some(function (r) { return r.email === e.email && !r.preview && !r.finish; }); }
  function vis(el) { return !!(el && !el.hidden && (el.offsetWidth || el.offsetHeight)); }
  function land(sc, m) {
    var tb = document.getElementById('tcBack'); if (tb && tb.textContent !== 'Back to Manager') tb.textContent = 'Back to Manager';
    if (sc === 'app') {
      var tabs = Array.prototype.slice.call(document.querySelectorAll('#app nav [data-tab]')).filter(vis);
      if (!tabs.length || tabs.some(function (b) { return /\bnavy\b/.test(b.className); })) return;
      var first = (APP[m] || []).map(function (t) { return tabs.filter(function (b) { return b.dataset.tab === t; })[0]; }).filter(Boolean)[0]; if (first) first.click();
    } else if (sc === 'admin') {
      var W = window.WTAdmin; if (!W || !W.st || m === 'agent') return;
      var all = [].concat(ADM.manager, ADM.agent);
      var ok = W.tabs.map(function (t) { return t[0]; }).filter(function (t) { return m === 'admin' ? all.indexOf(t) === -1 : (ADM[m] || []).indexOf(t) !== -1; });
      if (m === 'manager') ok.sort(function (a, b) { return ADM.manager.indexOf(a) - ADM.manager.indexOf(b); });
      if (ok.length && ok.indexOf(W.st.tab) === -1) W.goTab(ok[0]);
    }
  }
  bar.addEventListener('change', function (ev) { if (ev.target && ev.target.id === 'modePick') A.setMode(ev.target.value); });
  bar.addEventListener('click', function (ev) { var b = ev.target.closest('[data-mode]'); if (b && !b.classList.contains('on')) A.setMode(b.dataset.mode); });
  var timer = null, lastSig = '';
  function brand(sc, m) {
    var h = document.querySelector('header strong');
    if (h) { var he = raw() || {}, t = (sc === 'app' || sc === 'admin') && m ? ((he.full_name || he.email || '') + ' · ' + LABEL[m]) : 'WEAVE'; var ht = t; if (h.textContent !== ht) h.textContent = ht; } if (h) h.style.textTransform = ((sc === 'app' || sc === 'admin') && m) ? 'none' : ''; if (h) h.style.letterSpacing = ((sc === 'app' || sc === 'admin') && m) ? '0' : '';
    var hp = document.querySelector('header p');
    if (hp) { var sub = (sc === 'app' || sc === 'admin') && m ? SUB[m] : 'Clock in / out · Lunch & breaks · Weekly hours'; if (hp.textContent !== sub) hp.textContent = sub; }
    var an = document.getElementById('adName');
    if (an && sc === 'admin' && m && ['manager', 'agent', 'admin'].indexOf(m) !== -1) { var who = (raw() || {}), base = who.full_name || who.email || ''; var w = base + ' · ' + FULL[m].replace(/^Weave /, ''); if (an.textContent !== w) an.textContent = w; }
    var mn = document.getElementById('meName');
    if (mn && m === 'owner') { var ow = (raw() || {}), ob = ow.full_name || ow.email || ''; if (mn.textContent !== ob + ' · Owner') mn.textContent = ob + ' · Owner'; }
  }
  A.on('render', function (sc) {
    mount(sc);
    var e = raw(), ms = sc === 'app' || sc === 'admin' ? modesOf(e) : [], m = ms.length ? current(e) : '';
    if (m && (sc === 'app' || sc === 'admin' || sc === 'login') && syncClock(e, m)) { setTimeout(A.render, 0); }
    if (syncConsole(sc === 'login' ? null : e, m)) { setTimeout(A.render, 0); }
    brand(sc, m);
    var ownerView = !!(e && e.owner_mode === true && m === 'owner'); if (!!window.WT_OWNER_VIEW !== ownerView) { window.WT_OWNER_VIEW = ownerView; setTimeout(A.render, 0); }
    document.body.classList.toggle('wt-admin-agent', sc === 'admin' && m === 'agent');
    document.body.classList.toggle('wt-mgr-full', !!window.WT_MGR_CONSOLE);
    ORDER.concat(['hr', 'admin']).forEach(function (x) { document.body.classList.toggle('wt-m-' + x, x === m); document.body.classList.toggle('wt-mode-' + x, x === m); });
    bar.hidden = ms.length < 1;
    if (!bar.hidden) {
      var sig = ms.join(',') + '|' + m + '|' + (e && e.email);
      if (sig !== lastSig || !bar.querySelector('#modePick')) {
        lastSig = sig;
        bar.innerHTML = '<button type="button" id="myHatsBtn" class="myhats" aria-haspopup="listbox" aria-expanded="false" aria-label="My Hats"></button><select id="modePick" class="hat-native" aria-label="Hat" tabindex="-1" aria-hidden="true">' + ms.map(function (x) { return '<option value="' + x + '" data-mode="' + x + '"' + (x === m ? ' selected' : '') + '>' + LABEL[x] + (isTestTab(e, x) ? ' (TEST)' : '') + '</option>'; }).join('') + '</select>' +
          '<span class="legacy" hidden>' + ms.map(function (x) { return '<button type="button" data-mode="' + x + '" class="' + (x === m ? 'on' : '') + '">' + (ownerTest(e) ? JESTER.replace('<svg ', '<svg class="jester" ') : (ICONS[x] || ICONS.myweave)) + '<span>' + LABEL[x] + '</span></button>'; }).join('') + '</span>';
      }
    }
    paintHats(e, m, ms);
    hint.hidden = !(sc === 'app' && ms.indexOf('driver') !== -1 && m !== 'driver' && m !== 'myweave' && !isAdm(e) && openRoute(e));
    if (!hint.hidden) hint.textContent = 'Your route is still open. Switch to Driver to finish it.';
    memberSec.hidden = m !== 'member';
    if (m === 'member') memberSec.innerHTML = '<h2>My info</h2><p class="muted">Coming soon.</p>';
    empSec.hidden = !(sc === 'app' && m === 'employee');
    clearTimeout(timer); timer = setTimeout(function () { if (m) land(sc, m); brand(sc, m); }, 0);
  });
  (function () { var an = document.getElementById('adName'); if (!an || !window.MutationObserver) return;
    new MutationObserver(function () { var e = raw(), m = e ? current(e) : ''; if (m) brand(A.currentScreen(), m); }).observe(an, { childList: true, characterData: true, subtree: true }); })();
  // ---- My Hats button + menu (v34). Everyone: LIVE | TEST switch at the top of the menu ----
  function svg(d) { return '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="' + d + '"/></svg>'; }
  var ICONS = {
    crew: svg('M6 13c0-4.5 2.5-8 6-8s6 3.5 6 8H6zM6 13c4 .2 10 .8 15 3.2-.6 1-2 1.3-3.4.9C13.5 15.8 9 15.3 6 15z'),               // ball cap (Crew)
    thread: svg('M4 14c0-5 3.5-9 8-9s8 4 8 9c0 .8-.4 1.2-1.2 1.2H5.2C4.4 15.2 4 14.8 4 14zM2.5 16h19v2.2h-19z'),                       // bucket hat
    myweave: svg('M6 13c0-4.5 2.5-8 6-8s6 3.5 6 8H6zM6 13c4 .2 10 .8 15 3.2-.6 1-2 1.3-3.4.9C13.5 15.8 9 15.3 6 15z'),               // ball cap
    driver: svg('M6 13c0-4.5 2.5-8 6-8s6 3.5 6 8H6zM12 5.2v7.6M8.5 6.5l1 6M15.5 6.5l-1 6M6 13c4 .2 10 .8 15 3.2-.6 1-2 1.3-3.4.9C13.5 15.8 9 15.3 6 15z'), // trucker cap
    agent: svg('M7 13V8c0-3 2-4.5 5-4.5S17 5 17 8v5c2 .2 4.5.8 4.5 1.8 0 1.2-4.2 2.2-9.5 2.2S2.5 16 2.5 14.8C2.5 13.8 5 13.2 7 13z'),  // fedora
    neighbor: svg('M5 14c0-5 3-9 7-9s7 4 7 9H5zM4 14h16v3.5H4zM11 3.2a1.3 1.3 0 1 0 2 0'),                                          // knit beanie
    payroll: svg('M3 12.5c3-1.5 6-2 9-2s6 .5 9 2c-1 2.5-4.5 3.5-9 3.5s-8-1-9-3.5zM8 10.6c.5-3 2-4.6 4-4.6s3.5 1.6 4 4.6z'),         // green visor
    manager: svg('M5 14c0-5 3-8.5 7-8.5s7 3.5 7 8.5H5zM2.5 14.5h19V17h-19zM11 5.6h2v5h-2z'),                                       // hard hat
    owner: svg('M7 13V5.5c0-1 .6-1.5 1.5-1.5h7c.9 0 1.5.5 1.5 1.5V13c2 .3 4 .8 4 1.8 0 1.2-4 2.2-9 2.2s-9-1-9-2.2c0-1 2-1.5 4-1.8z'), // top hat
    member: svg('M6 13c0-4.5 2.5-8 6-8s6 3.5 6 8H6zM6 13c4 .2 10 .8 15 3.2-.6 1-2 1.3-3.4.9C13.5 15.8 9 15.3 6 15z')
  };
  var JESTER = svg('M5 14c0-3 1-6 2.5-8.5C8 7 9 8 12 4c3 4 4 3 4.5 1.5C18 8 19 11 19 14H5zM3 14.5h18V17H3zM6.2 3.2a1.3 1.3 0 1 0 .1 0M17.8 3.2a1.3 1.3 0 1 0 .1 0M12 1.6a1.2 1.2 0 1 0 .1 0');
  var menu = document.createElement('div'); menu.id = 'hatMenu'; menu.hidden = true; menu.setAttribute('role', 'listbox'); bar.appendChild(menu);
  var stripe = document.createElement('div'); stripe.id = 'ownerTestStripe'; stripe.hidden = true; document.body.appendChild(stripe);
  var OKEY = 'weave.ownerTestLive', PKEY = 'weave.practiceTest', pendingLive = false, menuSig = '';
  function todayKey() { var d = new Date(); return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate(); }
  function isOwner(e) { return !!e && e.owner_mode === true && isAdm(e); }
  function ownerTest(e) {
    if (!e) return false;
    if (isOwner(e)) { try { return localStorage.getItem(OKEY + '.' + e.email) !== 'live'; } catch (x) { return true; } }   // default TEST: the server always records Owner punches as TEST
    try { var v = JSON.parse(localStorage.getItem(PKEY + '.' + e.email) || 'null'); return !!(v && v.on && v.day === todayKey()); } catch (x) { return false; }   // everyone else starts LIVE each day
  }
  function serverPractice(on) { try { if (A.api) A.api({ action: 'practice_set', on: !!on, appKey: A.settings && A.settings.PUNCH_APP_KEY, sessionToken: A.db().session && A.db().session.token }).catch(function () {}); } catch (x) {} }
  function setOwnerTest(on) {
    var e = raw(); if (!e) return;
    try {
      if (isOwner(e)) localStorage.setItem(OKEY + '.' + e.email, on ? 'test' : 'live');
      else { localStorage.setItem(PKEY + '.' + e.email, JSON.stringify({ on: !!on, day: todayKey() })); serverPractice(on); }
    } catch (x) {}
    pendingLive = false; menuSig = ''; paintHats(e, current(e), modesOf(e)); applyOwnerTest(e);
  }
  function applyOwnerTest(e) {
    if (!e) { stripe.hidden = true; document.body.classList.remove('owner-test', 'owner-live'); return; }
    var t = ownerTest(e); stripe.hidden = !t;
    document.body.classList.toggle('owner-test', t); document.body.classList.toggle('owner-live', !t);
    document.body.classList.toggle('wt-practice', t && !isOwner(e));
  }
  function paintHats(e, m, ms) {
    var btn = bar.querySelector('#myHatsBtn'); if (!btn) return;
    if (!m && e) m = current(e);
    if (menu.parentNode !== bar) bar.appendChild(menu);
    var signed = !!e, t = ownerTest(e);
    var icon = t ? JESTER : (ICONS[m] || ICONS.myweave);
    var bh = icon + '<span>My Hats</span><span class="mh-cur">· ' + (LABEL[m] || '') + '</span><span class="mh-car" aria-hidden="true">▾</span>';
    if (btn.innerHTML !== bh) btn.innerHTML = bh;
    var hw = Math.ceil(btn.getBoundingClientRect().width); if (hw) document.documentElement.style.setProperty('--mh-w', hw + 'px');   // header text keeps clear of the My Hats button
    btn.dataset.hatIcon = t ? 'jester' : m;
    btn.classList.toggle('own-live', signed && !t); btn.classList.toggle('own-test', signed && t);
    var sig = ms.join(',') + '|' + m + '|' + signed + '|' + t + '|' + pendingLive + '|' + isOwner(e);
    if (sig !== menuSig || !menu.childNodes.length) {
      menuSig = sig;
      menu.innerHTML = (signed ? '<div id="hatSwitch" role="group" aria-label="Test or Live"><button type="button" data-hs="live" aria-pressed="' + (!t) + '">LIVE</button><button type="button" data-hs="test" aria-pressed="' + t + '">TEST</button></div>' +
        '<div id="hatConfirm"' + (pendingLive ? '' : ' hidden') + '>Switch to LIVE?' + (isOwner(e) ? ' Owner punches are still saved as TEST by the server.' : '') + ' <button type="button" id="hatLiveYes" class="navy">Yes, go LIVE</button><button type="button" id="hatLiveNo" class="ghost">Cancel</button></div>' : '') +
        ms.map(function (x) { return '<button type="button" class="hat-opt" role="option" data-hat="' + x + '" aria-selected="' + (x === m) + '">' + (ownerTest(e) ? JESTER.replace('<svg ', '<svg class="jester" ') : (ICONS[x] || ICONS.myweave)) + '<span>' + LABEL[x] + '</span></button>'; }).join('');
    }
    applyOwnerTest(e);
  }
  function openMenu(o) { menu.hidden = !o; var b = bar.querySelector('#myHatsBtn'); if (b) b.setAttribute('aria-expanded', String(!!o)); if (!o && pendingLive) { pendingLive = false; menuSig = ''; } }
  function wantState(test) {
    var e = raw(); if (!e) return;
    if (!test && ownerTest(e)) { pendingLive = true; menuSig = ''; paintHats(e, current(e), modesOf(e)); return; }   // TEST -> LIVE needs one-tap confirm
    setOwnerTest(test);
  }
  bar.addEventListener('click', function (ev) {
    var el = ev.target.closest ? ev.target.closest('#myHatsBtn,[data-hat],[data-hs],#hatLiveYes,#hatLiveNo') : null; if (!el) return;
    if (el.id === 'myHatsBtn') { openMenu(menu.hidden); return; }
    if (el.dataset.hat) { openMenu(false); A.setMode(el.dataset.hat); return; }
    if (el.dataset.hs) { wantState(el.dataset.hs === 'test'); return; }
    if (el.id === 'hatLiveYes') { setOwnerTest(false); return; }
    if (el.id === 'hatLiveNo') { pendingLive = false; menuSig = ''; var e = raw(); paintHats(e, current(e), modesOf(e)); }
  });
  document.addEventListener('click', function (ev) { if (!menu.hidden && !bar.contains(ev.target)) openMenu(false); });
  document.addEventListener('click', function (ev) {   // sign-out returns to LIVE
    if (ev.target && ev.target.id === 'signOut') { var e = raw(); if (e && !isOwner(e)) { try { localStorage.removeItem(PKEY + '.' + e.email); } catch (x) {} } }
  }, true);
  // Payroll guard: Clock In while in TEST asks first (in-page, never blocks the page).
  var ask = document.createElement('div'); ask.id = 'practiceAsk'; ask.hidden = true; ask.setAttribute('role', 'dialog');
  ask.innerHTML = '<div class="pa"><p>You\'re practicing, this won\'t count. Switch to LIVE?</p><button type="button" class="navy" id="paLive">Switch to LIVE</button> <button type="button" class="ghost" id="paStay">Keep practicing</button></div>';
  document.body.appendChild(ask);
  var askCss = document.createElement('style'); askCss.textContent = '#practiceAsk{position:fixed;inset:0;background:rgba(11,31,58,.45);z-index:90;display:flex;align-items:center;justify-content:center;padding:1rem}#practiceAsk[hidden]{display:none}#practiceAsk .pa{background:#fff;border-radius:14px;padding:1rem 1.1rem;max-width:22rem;width:100%}#practiceAsk button{margin:.3rem .3rem 0 0}'; document.head.appendChild(askCss);
  var askBtn = null;
  document.addEventListener('click', function (ev) {
    var b = ev.target.closest && ev.target.closest('[data-act="clock_in"],[data-flow="start"],[data-flow="plain"]'); if (!b || b.dataset.wtPracticeOk) return;
    var e = raw(); if (!e || !ownerTest(e)) return;
    ev.preventDefault(); ev.stopImmediatePropagation();
    askBtn = b; ask.hidden = false;
  }, true);
  ask.addEventListener('click', function (ev) {
    var id = ev.target && ev.target.id; if (id !== 'paLive' && id !== 'paStay') return;
    ask.hidden = true; var b = askBtn; askBtn = null; if (!b) return;
    if (id === 'paLive') setOwnerTest(false);
    b.dataset.wtPracticeOk = '1'; b.click(); delete b.dataset.wtPracticeOk;
  });
  document.addEventListener('keydown', function (ev) { if (ev.key === 'Escape' && !menu.hidden) openMenu(false); });
  (function () {   // swipe left / right on the switch row inside the open menu only
    var x0 = null, y0 = null;
    menu.addEventListener('touchstart', function (ev) { var r = ev.target.closest && ev.target.closest('#hatSwitch'); if (!r || !ev.touches[0]) { x0 = null; return; } x0 = ev.touches[0].clientX; y0 = ev.touches[0].clientY; }, { passive: true });
    menu.addEventListener('touchend', function (ev) {
      if (x0 === null) return; var t = ev.changedTouches[0], dx = t.clientX - x0, dy = t.clientY - y0; x0 = null;
      if (Math.abs(dx) < 40 || Math.abs(dy) > Math.abs(dx)) return;
      var e = raw(); if (!e) return; wantState(dx > 0 ? false : true);   // swipe right -> LIVE (asks confirm), left -> TEST
    }, { passive: true });
  })();
  window.WTModes = { setBasis: setBasis, crewFor: crewFor, inTest: function () { return ownerTest(raw()); }, ownerTest: function () { return ownerTest(raw()); }, modesOf: modesOf, view: view, app: APP, admin: ADM, label: LABEL };
})();
