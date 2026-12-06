/* Weave Time v21 — modes. One person can be a Driver, an Agent, an Employee (office clock) and later a Member.
   Each mode shows only its own screens. People with one mode never see the switcher.
   How: every module reads the signed-in person through WTApp.me(); here that returns a view whose role/roles
   match the chosen mode (e.g. Driver mode -> role 'driver'), so the driver cards, team tabs, etc. follow the mode.
   Admin accounts are never changed. The server still checks real roles on every request. Loads right after staff.js. */
(function () {
  var A = window.WTApp; if (!A) return;
  var KEY = 'weave-time-mode-v1', ORDER = ['driver', 'agent', 'employee', 'member'];
  var LABEL = { driver: 'Driver', agent: 'Agent', employee: 'Employee', member: 'Member' };
  var MODIFIERS = ['contractor', 'cardholder', 'payroll_verifier'];   // pay type / card / payroll-check flags: they never make a mode of their own
  var raw = A.me, cache = { e: null, m: '', v: null };
  function rolesOf(e) { return e && e.roles && e.roles.length ? e.roles.slice() : (e && e.role ? [e.role] : []); }
  function modesOf(e) {
    var r = rolesOf(e), out = [];
    if (!e || r.indexOf('admin') !== -1) return [];
    if (r.indexOf('driver') !== -1) out.push('driver');
    if (r.indexOf('agent') !== -1) out.push('agent');
    var emp = r.filter(function (x) { return ['driver', 'agent', 'member', 'admin'].indexOf(x) === -1 && MODIFIERS.indexOf(x) === -1; });
    if (emp.length || (!out.length && r.indexOf('member') === -1)) out.push('employee');   // e.g. cardholder,contractor only -> plain clock
    if (r.indexOf('member') !== -1) out.push('member');
    return out;
  }
  function saved() { try { return JSON.parse(localStorage.getItem(KEY) || '{}'); } catch (x) { return {}; } }
  function current(e) {
    var ms = modesOf(e); if (!ms.length) return '';
    var s = saved()[e.email]; return ms.indexOf(s) !== -1 ? s : ms[0];   // default = driver first, same as before v21
  }
  function view(e, m) {
    var r = rolesOf(e), mods = r.filter(function (x) { return MODIFIERS.indexOf(x) !== -1; }), v = {}, k;
    for (k in e) if (Object.prototype.hasOwnProperty.call(e, k)) v[k] = e[k];
    if (m === 'employee') { var emp = r.filter(function (x) { return ['driver', 'agent', 'member'].indexOf(x) === -1 && MODIFIERS.indexOf(x) === -1; });
      v.roles = (emp.length ? emp : ['employee']).concat(mods); v.role = emp[0] || 'employee'; }
    else { v.roles = [m].concat(m === 'member' ? [] : mods); v.role = m; }
    v.realRoles = r; v.mode = m; return v;
  }
  A.me = function () {
    var e = raw(); if (!e) return e;
    var m = current(e); if (!m) return e;
    if (cache.e !== e || cache.m !== m) cache = { e: e, m: m, v: view(e, m) };
    return cache.v;
  };
  A.rawMe = raw;
  A.mode = function () { var e = raw(); return e ? current(e) : ''; };
  A.modes = function () { return modesOf(raw()); };
  A.setMode = function (m) {
    var e = raw(); if (!e || modesOf(e).indexOf(m) === -1) return;
    var s = saved(); s[e.email] = m; try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (x) {}
    cache = { e: null, m: '', v: null };
    var first = document.querySelector('#app nav [data-tab="' + (m === 'member' ? 'member' : 'clock') + '"]');
    if (first) first.click(); else A.render();
    window.scrollTo(0, 0);
  };

  // ---- look: switcher + wide-screen layout (desktop, Chromebook, iPad) ----
  var css = document.createElement('style');
  css.textContent = '.modebar{display:flex;gap:.35rem;margin:0 0 .7rem;background:#e8e1d3;border-radius:12px;padding:.25rem}' +
    '.modebar button{margin:0;padding:.55rem .4rem;font-size:.92rem;background:transparent;color:#0B1F3A}.modebar button.on{background:#0B1F3A;color:#fff}' +
    '.modehint{font-size:.82rem;color:#7a5c12;margin:-.3rem 0 .7rem}' +
    'body.wt-mode-member #app nav,body.wt-mode-member #clock,body.wt-mode-member #week,body.wt-mode-member #history,body.wt-mode-member #team,body.wt-mode-member #teamMap,' +
    'body.wt-mode-member [data-card="open"],body.wt-mode-member #testEnter{display:none!important}' +
    '@media (min-width:900px){main{max-width:1080px}#app nav{max-width:640px}' +
    '#clock:not([hidden]){display:grid!important;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:1rem;align-items:start}#clock>.card{margin:0}' +
    '#clock>.banner{grid-column:1/-1}' +
    '#week:not([hidden]),#history:not([hidden]),#team:not([hidden]),#teamMap:not([hidden]),#agentMembers:not([hidden]),#memberHome:not([hidden]){max-width:none}' +
    '.modebar{max-width:640px}#login,#force,#guest,#guestDone{max-width:520px;margin-left:auto;margin-right:auto}}';
  document.head.appendChild(css);

  var bar = document.createElement('div'); bar.className = 'modebar'; bar.id = 'modeBar'; bar.setAttribute('role', 'tablist'); bar.hidden = true;
  var hint = document.createElement('p'); hint.className = 'modehint'; hint.id = 'modeHint'; hint.hidden = true;
  var memberSec = document.createElement('section'); memberSec.className = 'card'; memberSec.id = 'memberHome'; memberSec.hidden = true;
  function mount() {
    var app = document.getElementById('app'), nav = app && app.querySelector('nav');
    if (!nav || bar.parentNode) return;
    app.insertBefore(bar, nav); app.insertBefore(hint, nav); app.appendChild(memberSec);
  }
  function openRoute(e) {
    return (A.db().routes || []).some(function (r) { return r.email === e.email && !r.preview && !r.finish; });
  }
  bar.addEventListener('click', function (ev) { var b = ev.target.closest('[data-mode]'); if (b && !b.classList.contains('on')) A.setMode(b.dataset.mode); });
  A.on('render', function (sc) {
    mount();
    var e = raw(), ms = sc === 'app' ? modesOf(e) : [], m = ms.length ? current(e) : '';
    ORDER.forEach(function (x) { document.body.classList.toggle('wt-mode-' + x, x === m); });
    bar.hidden = ms.length < 2;
    if (!bar.hidden) bar.innerHTML = ms.map(function (x) { return '<button type="button" role="tab" aria-selected="' + (x === m) + '" data-mode="' + x + '" class="' + (x === m ? 'on' : '') + '">' + LABEL[x] + '</button>'; }).join('');
    hint.hidden = !(ms.indexOf('driver') !== -1 && m !== 'driver' && openRoute(e));
    if (!hint.hidden) hint.textContent = 'Your route is still open. Switch to Driver to finish it.';
    memberSec.hidden = m !== 'member';
    if (m === 'member') memberSec.innerHTML = '<h2>My plan</h2><p class="muted">Coming soon: your plan, your agent, and help finding doctors and medicines your plan covers.</p>';
  });
  window.WTModes = { modesOf: modesOf, view: view };
})();
