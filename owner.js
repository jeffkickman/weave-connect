/*! © 2026 Jeffery Watson / Watson Agency LLC. All rights reserved. Proprietary and confidential. */
/* weave-fp: build=v15.7-v34 owner=Jeffery Watson / Watson Agency LLC */
/* Weave v34 (staged, server 15.7) — Owner mode (Jeff only; the server flag owner_mode decides, and the server refuses everyone else).
   Opening Owner asks for the password again once per sign-in session (server action owner_unlock; the unlock token is kept in sessionStorage only).
   Chat window: text box + mic (browser speech-to-text), scrolling thread of requests and replies. owner_ask queues a request; owner_poll checks for replies. */
(function () {
  'use strict';
  var A = window.WTApp; if (!A) return;
  var S = A.settings, esc = A.esc, $ = function (id) { return document.getElementById(id); };
  var pane = document.createElement('section'); pane.className = 'wtpanel'; pane.id = 'ownerPane'; pane.hidden = true;
  var st = { items: null, err: '', busy: false, listening: false }, pollT = null;
  function raw() { return A.rawMe ? A.rawMe() : A.me(); }
  function mode() { return A.mode ? A.mode() : ''; }
  function session() { var s = A.db().session; return s && s.token && !s.authNeeded && A.endpointReady() ? s : null; }
  function tokKey() { var s = session(); return 'weave-owner-' + (s ? String(s.token).slice(-12) : ''); }
  function tok() { try { return sessionStorage.getItem(tokKey()) || ''; } catch (x) { return ''; } }
  function setTok(t) { try { if (t) sessionStorage.setItem(tokKey(), t); else sessionStorage.removeItem(tokKey()); } catch (x) {} }
  function api(body) { var s = session(); if (!s) return Promise.reject(new Error('offline')); var b = { appKey: S.PUNCH_APP_KEY, sessionToken: s.token, owner_token: tok() }, k;
    for (k in body) b[k] = body[k]; return A.api(b).then(function (j) { if (j && j.ownerLocked) { setTok(''); draw(); } return j || {}; }); }
  function draw() {
    if (pane.hidden) return;
    var h = '';
    if (!tok()) {
      h = '<div class="card"><h2>Owner</h2><p class="muted">Confirm your password to open the Owner hat.</p><form id="owForm"><input type="text" autocomplete="username" hidden>' +
        '<label for="owPass">Password</label><input id="owPass" type="password" autocomplete="current-password"><p class="err" id="owErr"' + (st.err ? '' : ' hidden') + '>' + esc(st.err) + '</p>' +
        '<button class="go" type="submit">Open Owner</button></form></div>';
    } else {
      var SR = window.SpeechRecognition || window.webkitSpeechRecognition;
      h = '<div class="card"><h2>Owner chat</h2><div id="owThread" style="max-height:55vh;overflow:auto;display:flex;flex-direction:column;gap:.5rem">' +
        (st.items === null ? '<p class="muted">Loading…</p>' : !st.items.length ? '<p class="muted">No requests yet.</p>' : st.items.map(function (it) {
          return '<div class="ow-q" style="align-self:flex-end;background:#0B1F3A;color:#fff;border-radius:12px;padding:.5rem .7rem;max-width:85%">' + esc(it.text) + '</div>' +
            '<div class="ow-a" style="align-self:flex-start;background:#e8e1d3;border-radius:12px;padding:.5rem .7rem;max-width:85%">' + (it.reply ? esc(it.reply) : '<span class="muted">' + (it.status === 'failed' ? 'Could not be answered' : 'Queued…') + '</span>') +
            (it.result_link ? ' <a href="' + esc(it.result_link) + '" target="_blank" rel="noopener">Open result</a>' : '') + '</div>'; }).join('')) +
        '</div><form id="owAsk" style="margin-top:.6rem"><div class="row"><textarea id="owText" rows="2" maxlength="4000" placeholder="Ask or tell Weave…" style="flex:1"></textarea>' +
        '<button type="button" id="owMic" class="ghost" style="width:auto;margin-top:0" aria-label="Speak"' + (SR ? '' : ' disabled title="Speech not supported in this browser"') + '>' + (st.listening ? '■' : '🎤') + '</button></div>' +
        '<button class="go" type="submit"' + (st.busy ? ' disabled' : '') + '>Send</button>' + (st.err ? '<p class="err">' + esc(st.err) + '</p>' : '') + '</form></div>';
    }
    var t = $('owText'), draft = t ? t.value : '';
    pane.innerHTML = h;
    if ($('owText')) $('owText').value = draft;
    var th = $('owThread'); if (th) th.scrollTop = th.scrollHeight;
  }
  function loadThread() { api({ action: 'owner_thread' }).then(function (j) { if (j.ok) { st.items = j.items || []; draw(); schedulePoll(); } }); }
  function schedulePoll() {
    clearTimeout(pollT); if (pane.hidden || !tok() || !(st.items || []).some(function (i) { return i.status === 'queued'; })) return;
    pollT = setTimeout(function () {
      var ids = st.items.filter(function (i) { return i.status === 'queued'; }).map(function (i) { return i.request_id; });
      api({ action: 'owner_poll', request_ids: ids }).then(function (j) { if (j.ok) { (j.items || []).forEach(function (u) { st.items = st.items.map(function (i) { return i.request_id === u.request_id ? u : i; }); }); draw(); } schedulePoll(); }, schedulePoll);
    }, 5000);
  }
  pane.addEventListener('submit', function (ev) {
    ev.preventDefault();
    if (ev.target.id === 'owForm') {
      var p = $('owPass').value; st.err = '';
      api({ action: 'owner_unlock', password: p }).then(function (j) { if (!j.ok) { st.err = j.error || 'Could not open.'; draw(); return; } setTok(j.owner_token); st.err = ''; draw(); loadThread(); },
        function () { st.err = 'No connection.'; draw(); });
      return;
    }
    if (ev.target.id === 'owAsk') {
      var text = $('owText').value.trim(); if (!text || st.busy) return;
      st.busy = true; st.err = '';
      api({ action: 'owner_ask', text: text, client_id: 'ow-' + Date.now() + '-' + Math.random().toString(36).slice(2, 8) }).then(function (j) {
        st.busy = false; if (!j.ok) { st.err = j.error || 'Not sent.'; draw(); return; }
        if ($('owText')) $('owText').value = ''; st.items = (st.items || []).concat([{ request_id: j.request_id, text: text, status: j.status, reply: '' }]); draw(); schedulePoll();
      }, function () { st.busy = false; st.err = 'No connection. Not sent.'; draw(); });
    }
  });
  var rec = null;
  pane.addEventListener('click', function (ev) {
    if (!ev.target.closest('#owMic')) return;
    var SR = window.SpeechRecognition || window.webkitSpeechRecognition; if (!SR) return;
    if (rec) { try { rec.stop(); } catch (x) {} return; }
    rec = new SR(); rec.lang = 'en-US'; rec.interimResults = false;
    rec.onresult = function (e) { var s = ''; for (var i = 0; i < e.results.length; i++) s += e.results[i][0].transcript; var t = $('owText'); if (t) t.value = (t.value ? t.value + ' ' : '') + s.trim(); };
    rec.onend = function () { rec = null; st.listening = false; var b = $('owMic'); if (b) b.textContent = '🎤'; };
    rec.onerror = rec.onend; st.listening = true; $('owMic').textContent = '■';
    try { rec.start(); } catch (x) { rec.onend(); }
  });
  A.on('render', function (sc) {
    var app = $('app'); if (app && !pane.parentNode) app.appendChild(pane);
    var show = sc === 'app' && mode() === 'owner' && !!(raw() && raw().owner_mode === true);
    var was = !pane.hidden; pane.hidden = !show;
    if (!show) { clearTimeout(pollT); return; }
    if (!was) { st.err = ''; draw(); if (tok()) loadThread(); } else draw();
  });
})();
