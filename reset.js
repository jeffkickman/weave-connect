/*! © 2026 Jeffery Watson / Watson Agency LLC. All rights reserved. Proprietary and confidential. */
/* weave-fp: build=v15.8-v35 owner=Jeffery Watson / Watson Agency LLC */
/* Weave v35 (staged, server 15.8) - "Can't sign in?" self-service password reset.
   1. The person types their name or email. The reply is always the same, whether or not an account matched.
   2. The server emails a one-time link (30 minutes) ONLY to the email already on file for that account.
   3. The link (staff.html?reset=TOKEN) shows that account's sign-in email and lets them choose a new password.
   No step needs Jeff. Nothing typed here is ever used as the email destination. */
(function () {
  'use strict';
  var A = window.WTApp, S = A.settings, $ = function (id) { return document.getElementById(id); };
  var SAME = 'If we have an account for you, we sent a link to the email on file. Check your email and spam.';
  var tok = '', email = '', view = '';   // view: '' | 'req' | 'pw'
  var ALL = ['login', 'force', 'guest', 'guestDone', 'app', 'admin'];
  function err(id, msg) { var el = $(id); el.textContent = msg || ''; el.hidden = !msg; }
  function busy(btn, on, label) { btn.disabled = on; if (label) btn.textContent = label; }
  function call(body) { body.appKey = S.PUNCH_APP_KEY; return A.api(body); }
  function show(which) {   // show one reset card and hide every normal screen
    view = which;
    ALL.forEach(function (id) { if ($(id)) $(id).hidden = true; });
    $('resetReq').hidden = which !== 'req'; $('resetPw').hidden = which !== 'pw';
    window.scrollTo(0, 0);
  }
  function leave() { view = ''; $('resetReq').hidden = true; $('resetPw').hidden = true; tok = ''; }
  function toSignIn(msg) {
    leave();
    if (email) { $('lEmail').value = email; try { var db = A.db(); db.lastEmail = email; A.save(); } catch (x) {} }
    $('lPass').value = '';
    A.setScreen('login'); if (msg) A.flash(msg); $('lPass').focus();
  }
  // The normal screen code hides only its own screens; keep the reset cards in step with it.
  A.on('render', function () { if (!view) { $('resetReq').hidden = true; $('resetPw').hidden = true; } else { ALL.forEach(function (id) { if ($(id)) $(id).hidden = true; }); } });

  // ===== request a link =====
  function openRequest() {
    $('rrForm').hidden = false; $('rrDone').hidden = true; err('rrErr', '');
    $('rrId').value = ($('lEmail').value || '').trim();
    show('req'); $('rrId').focus();
  }
  $('cantSignIn').onclick = openRequest;
  $('rrBack').onclick = function () { leave(); A.setScreen('login'); };
  $('resetReqForm').onsubmit = function (ev) {
    ev.preventDefault(); err('rrErr', '');
    var id = $('rrId').value.trim(), btn = $('rrSend');
    if (!id) return err('rrErr', 'Enter your name or email.');
    busy(btn, true, 'Sending…');
    call({ action: 'reset_request', loginId: id }).then(function (j) {
      busy(btn, false, 'Email me a reset link');
      if (j && j.error === 'Unknown action.') return err('rrErr', 'Password reset is not available yet.');
      $('rrId').value = '';
      $('rrMsg').textContent = SAME;   // always the same message, whatever the server found
      $('rrForm').hidden = true; $('rrDone').hidden = false;
    }, function () { busy(btn, false, 'Email me a reset link'); err('rrErr', 'Could not reach the Weave server. Check your connection and try again.'); });
  };

  // ===== open the link and set a new password =====
  function bad(msg) { $('rpWait').hidden = true; $('rpForm').hidden = true; $('rpDone').hidden = true; $('rpBad').hidden = false; $('rpBadMsg').textContent = msg; }
  function openLink(t) {
    tok = t; show('pw');
    $('rpWait').hidden = false; $('rpForm').hidden = true; $('rpBad').hidden = true; $('rpDone').hidden = true;
    call({ action: 'reset_check', token: tok }).then(function (j) {
      $('rpWait').hidden = true;
      if (!j.ok) return bad(j.error || 'This reset link did not work.');
      email = j.email || ''; $('rpEmail').textContent = email; $('rpUser').value = email;
      $('rpForm').hidden = false; $('rpNew').focus();
    }, function () { bad('Could not reach the Weave server. Check your connection and open the link again.'); });
  }
  $('resetPwForm').onsubmit = function (ev) {
    ev.preventDefault(); err('rpErr', '');
    var np = $('rpNew').value, problem = WT.passwordProblem(np, $('rpConfirm').value), btn = $('rpSave');
    if (problem) return err('rpErr', problem);
    if (np.length < 8) return err('rpErr', 'Password must be at least 8 characters.');
    busy(btn, true, 'Saving…');
    call({ action: 'reset_finish', token: tok, newPassword: np }).then(function (j) {
      busy(btn, false, 'Save new password');
      if (!j.ok) { if (j.code === 'bad_link') return bad(j.error); return err('rpErr', j.error || 'Could not save the new password.'); }
      email = j.email || email; tok = '';
      $('rpNew').value = $('rpConfirm').value = '';
      try { var db = A.db(); if (db.session && db.session.employee && db.session.employee.email === email) { db.session = null; A.save(); } } catch (x) {}
      $('rpForm').hidden = true; $('rpDone').hidden = false;
    }, function () { busy(btn, false, 'Save new password'); err('rpErr', 'Could not reach the Weave server. Check your connection and try again.'); });
  };
  $('rpSignIn').onclick = function () { toSignIn('Your password is saved. Sign in with your new password.'); };
  $('rpAgain').onclick = function () { openRequest(); };

  var q = new URLSearchParams(location.search), t = q.get('reset');
  if (t) {
    if (window.history && history.replaceState) history.replaceState(null, '', location.pathname);   // take the token out of the address bar
    openLink(t);
  }
})();
