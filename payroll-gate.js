/* Weave Time v27 — Payroll entry point (tiny, always loaded). Shows a "Payroll" tab ONLY to people whose real roles include
   payroll_verifier (Marcia, Jeff). Managers do not get it. Makes NO server call and loads nothing until the tab is opened;
   then it loads payroll-verify.js once. The server re-checks payroll_verifier on every payroll request. */
(function () {
  'use strict';
  var A = window.WTApp; if (!A) return;
  var $ = function (id) { return document.getElementById(id); };
  var st = { on: false, loading: null, adminAdded: false };
  function realRoles() { var e = (A.rawMe ? A.rawMe() : A.me()) || {}; return e.roles && e.roles.length ? e.roles : (e.role ? [e.role] : []); }
  function canSee() { return realRoles().indexOf('payroll_verifier') !== -1; }
  function loadScreen() {
    if (window.WTPayroll) return Promise.resolve(window.WTPayroll);
    if (st.loading) return st.loading;
    st.loading = new Promise(function (ok, bad) {
      var s = document.createElement('script'); s.src = 'payroll-verify.js?v=30';
      s.onload = function () { ok(window.WTPayroll); }; s.onerror = function () { st.loading = null; bad(new Error('Could not load the payroll screen.')); };
      document.head.appendChild(s);
    });
    return st.loading;
  }
  function open(el, opts) {
    if (!el) return;
    if (!window.WTPayroll) el.innerHTML = '<p class="muted">Loading payroll…</p>';
    loadScreen().then(function (P) { P.mount(el, opts || {}); }, function (e) { el.innerHTML = '<p class="err">' + A.esc(e.message) + '</p>'; });
  }
  function mountApp() {
    var app = $('app'), nav = app && app.querySelector('nav');
    if (!nav || $('payrollTab')) return;
    var b = document.createElement('button'); b.id = 'payrollTab'; b.type = 'button'; b.dataset.tab = 'payroll'; b.textContent = 'Payroll'; b.hidden = true; nav.appendChild(b);
    var sec = document.createElement('section'); sec.className = 'card'; sec.id = 'payroll'; sec.hidden = true; sec.innerHTML = '<div id="payrollBody"></div>'; app.appendChild(sec);
  }
  document.addEventListener('click', function (ev) {   // capture: runs before staff.js re-renders for the tab change
    var t = ev.target.closest('[data-tab]'); if (t && A.currentScreen() === 'app') st.on = t.dataset.tab === 'payroll';
  }, true);
  function addAdminTab() {
    var W = window.WTAdmin; if (st.adminAdded || !W || !W.tabs || !canSee()) return; st.adminAdded = true;
    W.tabs.push(['payroll', 'Payroll']);
    W.views.payroll = function () { return '<div class="ad-card" id="pvAdmin"></div>'; };
    W.views.payrollAfter = function () { open($('pvAdmin'), { admin: true }); };
    W.draw();
  }
  A.on('render', function (sc) {
    mountApp();
    var tab = $('payrollTab'), sec = $('payroll'), see = canSee();
    if (sc === 'login') { st.on = false; st.adminAdded = false; if (window.WTPayroll) window.WTPayroll.reset(); }
    if (sc === 'admin') addAdminTab();
    if (tab) { tab.hidden = !(sc === 'app' && see); tab.className = st.on ? 'navy' : 'ghost'; }
    if (st.on && !(sc === 'app' && see)) st.on = false;
    if (sec) { var was = !sec.hidden; sec.hidden = !(sc === 'app' && st.on); if (!sec.hidden && !was) open($('payrollBody'), { test: A.inTestMode && A.inTestMode() }); }
  });
  window.WTPayrollGate = { canSee: canSee, open: open };
})();
