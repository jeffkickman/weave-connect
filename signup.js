/*! © 2026 Jeffery Watson / Watson Agency LLC. All rights reserved. Proprietary and confidential. */
/* weave-fp: build=v15.7-v34 owner=Jeffery Watson / Watson Agency LLC */
/* Weave Time — "New here?" self sign-up (v13+ server; v22: friendlier errors, help line on every step, one password box). Only emails on the Google Chat sign-up list can join.
   Steps: email -> 6-digit code (emailed to that address) -> name, cell, what you do, your own password -> signed in.
   A setup link from the phone assistant (?setup=…&e=…) skips straight to the last step. Hidden until the server supports it. */
(function () {
  'use strict';
  var A = window.WTApp, S = A.settings, $ = function (id) { return document.getElementById(id); };
  var PHONE = '334-892-3848', st = { email: '', token: '', role: '' }, probed = false;
  var box = document.createElement('div'); box.className = 'modal'; box.id = 'suModal'; box.hidden = true;
  box.innerHTML = '<div class="card"><h2>Set up your account</h2>' +
    '<div id="su1"><p class="muted">Use the email you use in our Google Chat.</p><label for="suEmail">Email</label>' +
    '<input id="suEmail" type="email" autocomplete="email" inputmode="email" autocapitalize="none" spellcheck="false">' +
    '<button class="go" id="suSend" type="button">Email me a code</button></div>' +
    '<div id="su2" hidden><p class="muted" id="suSentTo"></p><label for="suCode">6-digit code</label>' +
    '<input id="suCode" inputmode="numeric" autocomplete="one-time-code" maxlength="12" placeholder="123456">' +
    '<button class="go" id="suVerify" type="button">Next</button><button class="ghost sm" id="suResend" type="button">Send a new code</button></div>' +
    '<form id="su3" hidden><p class="muted" id="suFor"></p><label for="suName">First and last name</label><input id="suName" autocomplete="name">' +
    '<label for="suPhone">Cell phone</label><input id="suPhone" type="tel" autocomplete="tel" inputmode="tel" placeholder="334-555-1234">' +
    '<label>What do you do?</label><div class="row" id="suRoles"><button type="button" class="ghost" data-r="driver">Driver</button>' +
    '<button type="button" class="ghost" data-r="office">Office</button><button type="button" class="ghost" data-r="agent">Agent</button></div>' +
    '<label for="suPw">Make up a password (at least 8 letters or numbers)</label><input id="suPw" type="password" autocomplete="new-password">' +
    '<button class="go" id="suMake" type="submit">Create my account</button></form>' +
    '<div id="su4" hidden><p class="status s-on">You\'re all set.</p>' +
    '<p>Want the AI phone assistant too? Call <a href="tel:+13348923848">' + PHONE + '</a> and tell it who you are.</p>' +
    '<button class="go" id="suDone" type="button">Start using Weave</button></div>' +
    '<p class="err" id="suErr" hidden></p><p class="muted" id="suHelp">Stuck? Reply in our Google Chat, or call <a href="tel:+13348923848">' + PHONE + '</a>, and we\'ll help you finish.</p>' +
    '<button class="ghost sm" id="suClose" type="button">Back to Sign in</button></div>';
  document.body.appendChild(box);
  function friendly(m) {   // server/Google errors in plain words
    m = String(m || '');
    if (/not on the sign-up list/i.test(m)) return 'We don\'t have that email yet. Try the email you use in our Google Chat. Still stuck? Call ' + PHONE + '.';
    if (/MailApp|send_mail|sendEmail|Mail not|permission|authori[sz]|Exception|quota|Service invoked/i.test(m)) return 'We couldn\'t email your code right now. Reply in our Google Chat or call ' + PHONE + ' and we\'ll set you up.';
    return m;
  }
  function err(msg) { msg = friendly(msg); $('suErr').textContent = msg || ''; $('suErr').hidden = !msg; }
  function step(n) { [1, 2, 3, 4].forEach(function (i) { $('su' + i).hidden = i !== n; }); $('suClose').hidden = n === 4; err(''); }
  function busy(btn, on, label) { btn.disabled = on; btn.textContent = label; }
  function call(body) { body.appKey = S.PUNCH_APP_KEY; return A.api(body); }
  function net() { err('Could not reach the Weave server. Check your connection and try again.'); }
  function open(n) { box.hidden = false; step(n || 1); }
  function close() { box.hidden = true; st = { email: '', token: '', role: '' }; $('suCode').value = $('suPw').value = ''; }
  function toSignIn(email, msg) { close(); $('lEmail').value = email; A.setScreen('login'); A.flash(msg || 'You already have an account. Sign in below.'); $('lPass').focus(); }
  function pickRole(r) { st.role = r; Array.prototype.forEach.call($('suRoles').children, function (b) { b.className = b.getAttribute('data-r') === r ? 'go' : 'ghost'; }); }
  function toForm(j) {
    st.token = j.token || st.token; $('suFor').textContent = 'Setting up ' + st.email;
    if (j.full_name && !$('suName').value) $('suName').value = j.full_name;
    if (j.phone && !$('suPhone').value) $('suPhone').value = j.phone;
    pickRole(j.role || st.role); step(3);
  }
  function send(btn, label) {
    var email = $('suEmail').value.trim().toLowerCase(); err('');
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return err('Enter your email.');
    busy(btn, true, 'Sending…');
    call({ action: 'signup_start', email: email }).then(function (j) {
      busy(btn, false, label);
      if (j.code === 'has_account') return toSignIn(email, j.error);
      if (!j.ok && j.code !== 'wait') return err(j.error || 'Could not send a code.');
      st.email = email; $('suSentTo').textContent = 'We emailed a 6-digit code to ' + email + '. Check spam if you don\'t see it.';
      step(2); if (!j.ok) err(j.error); $('suCode').focus();
    }, function () { busy(btn, false, label); net(); });
  }
  $('suSend').onclick = function () { send($('suSend'), 'Email me a code'); };
  $('suResend').onclick = function () { send($('suResend'), 'Send a new code'); };
  $('suVerify').onclick = function () {
    var code = $('suCode').value.replace(/\D/g, ''), btn = $('suVerify');
    if (code.length !== 6) return err('Enter the 6-digit code from the email.');
    busy(btn, true, 'Checking…');
    call({ action: 'signup_verify', email: st.email, code: code }).then(function (j) {
      busy(btn, false, 'Next'); if (!j.ok) return err(j.error || 'That code did not work.'); toForm(j);
    }, function () { busy(btn, false, 'Next'); net(); });
  };
  $('suCode').oninput = function () { if (this.value.replace(/\D/g, '').length === 6) $('suVerify').click(); };
  $('suRoles').onclick = function (ev) { var b = ev.target.closest('button'); if (b) pickRole(b.getAttribute('data-r')); };
  $('su3').onsubmit = function (ev) {
    ev.preventDefault(); err('');
    var name = $('suName').value.trim().replace(/\s+/g, ' '), phone = $('suPhone').value.replace(/\D/g, '').replace(/^1(?=\d{10}$)/, ''), pw = $('suPw').value, btn = $('suMake');
    if (name.split(' ').length < 2) return err('Enter your first and last name.');
    if (phone.length !== 10) return err('Enter your 10-digit cell number.');
    if (!st.role) return err('Tap Driver, Office, or Agent.');
    if (pw.length < 8) return err('Password must be at least 8 characters.');
    busy(btn, true, 'Creating…');
    call({ action: 'signup_finish', email: st.email, token: st.token, full_name: name, phone: phone, role: st.role, password: pw }).then(function (j) {
      busy(btn, false, 'Create my account');
      if (j.code === 'has_account') return toSignIn(st.email, j.error);
      if (!j.ok) return err(j.error || 'Could not create the account.');
      var db = A.db();
      db.session = { token: j.sessionToken, expiresAt: j.expiresAt, mustChangePassword: false, employee: j.employee, authNeeded: false, pending_agreements: Array.isArray(j.pending_agreements) ? j.pending_agreements : [], signed_agreements: Array.isArray(j.signed_agreements) ? j.signed_agreements : [] };
      db.lastEmail = j.employee.email; db.testMode = { email: j.employee.email, on: false }; A.save();
      $('suPw').value = ''; step(4); A.render();
    }, function () { busy(btn, false, 'Create my account'); net(); });
  };
  $('suDone').onclick = function () { close(); A.render(); };
  $('suClose').onclick = close;
  if ($('toSignup')) $('toSignup').onclick = function () { $('suEmail').value = $('lEmail').value.trim(); open(1); };
  // Show "New here?" only once the server answers sign-up requests (older servers reply "Unknown action.").
  function probe() {
    if (probed || !A.endpointReady() || !$('toSignup')) return; probed = true;
    call({ action: 'signup_start', email: '' }).then(function (j) { if (j && j.error !== 'Unknown action.') $('toSignup').hidden = false; }, function () { probed = false; });
  }
  A.on('render', function (sc) { if (sc === 'login') probe(); });
  if (A.currentScreen() === 'login') probe();
  // One-tap setup link from the phone assistant email: staff.html?setup=TOKEN&e=EMAIL
  var q = new URLSearchParams(location.search), tok = q.get('setup'), em = (q.get('e') || '').trim().toLowerCase();
  if (tok && em) {
    if (window.history && history.replaceState) history.replaceState(null, '', location.pathname);
    st.email = em; $('suEmail').value = em; open(1);
    call({ action: 'signup_link_check', email: em, token: tok }).then(function (j) {
      if (!j.ok) return err(j.error || 'This setup link did not work. Tap "Email me a code" instead.');
      st.token = tok; toForm(j);
    }, net);
  }
  window.WTSignup = { open: open };
})();
