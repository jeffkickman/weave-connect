/*! © 2026 Jeffery Watson / Watson Agency LLC. All rights reserved. Proprietary and confidential. */
/* weave-fp: build=v15.7-v34 owner=Jeffery Watson / Watson Agency LLC */
/* Weave v34 (staged, server 15.7) — Ask Weave in every mode, My Weave direct messages, broadcasts. All OFF unless the server says so
   (Script Properties ASK_WEAVE_ON, DM_ON, BROADCAST_ON, AGENT_BROADCAST_ON). Nothing here touches the clock-in code or stores messages on the phone.
   Ask Weave: same chat window as Owner mode (text + mic), one thread per mode. Messages: one-to-one, in-app inbox with unread badge.
   Broadcasts: Managers send to everyone or a group; received broadcasts show in My Weave with an Unsubscribe link. In-app only. */
(function () {
  'use strict';
  var A = window.WTApp; if (!A) return;
  var S = A.settings, esc = A.esc, $ = function (id) { return document.getElementById(id); };
  function raw() { return A.rawMe ? A.rawMe() : A.me(); }
  function mode() { return A.mode ? A.mode() : ''; }
  function session() { var s = A.db().session; return s && s.token && !s.authNeeded && A.endpointReady() ? s : null; }
  function api(body) { var s = session(); if (!s) return Promise.reject(new Error('offline')); var b = { appKey: S.PUNCH_APP_KEY, sessionToken: s.token }, k;
    for (k in body) b[k] = body[k]; return A.api(b).then(function (j) { if (j && !j.ok && j.authError) A.authLost(); return j || {}; }); }
  var flags = null, asked = '', counts = { dm: 0, bc: 0 };
  function loadFlags() { var e = raw(); if (!e || !session()) return; var key = e.email; if (asked === key) return; asked = key;
    api({ action: 'comms_status' }).then(function (j) { flags = j && j.ok ? j : {}; A.render(); if (flags.dm) refreshCounts(); }, function () { asked = ''; }); }
  function refreshCounts() {
    if (flags && flags.dm) api({ action: 'dm_inbox' }).then(function (j) { if (j.ok) { counts.dm = j.unread || 0; paintBadge(); } });
    if (flags && flags.broadcast) api({ action: 'bc_inbox' }).then(function (j) { if (j.ok) { counts.bc = j.unread || 0; paintBadge(); } });
  }

  // ---------- shared chat window (Ask Weave) ----------
  function chatHtml(id, title, items, st) {
    var SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    return '<div class="card"><h2>' + esc(title) + '</h2><div class="cwThread" id="' + id + 'Thread" style="max-height:50vh;overflow:auto;display:flex;flex-direction:column;gap:.5rem">' +
      (items === null ? '<p class="muted">Loading…</p>' : !items.length ? '<p class="muted">No requests yet.</p>' : items.map(function (it) {
        return '<div style="align-self:flex-end;background:#0B1F3A;color:#fff;border-radius:12px;padding:.5rem .7rem;max-width:85%">' + esc(it.text) + '</div>' +
          '<div style="align-self:flex-start;background:#e8e1d3;border-radius:12px;padding:.5rem .7rem;max-width:85%">' + (it.status === 'queued' ? '<span class="muted">Queued…</span>' : it.status === 'failed' ? '<span class="muted">Could not be answered</span>' : esc(it.reply)) +
          ((it.data || []).length ? '<ul class="pl">' + it.data.map(function (d) { return '<li>' + esc(d.label || d.route || d.name || d.type || '') + '</li>'; }).join('') + '</ul>' : '') +
          (it.result_link ? ' <a href="' + esc(it.result_link) + '" target="_blank" rel="noopener">Open result</a>' : '') + '</div>'; }).join('')) +
      '</div><form data-cw="' + id + '" style="margin-top:.6rem"><div class="row"><textarea id="' + id + 'Text" rows="2" maxlength="4000" placeholder="Ask Weave…" style="flex:1"></textarea>' +
      '<button type="button" class="ghost" data-mic="' + id + '" style="width:auto;margin-top:0" aria-label="Speak"' + (SR ? '' : ' disabled') + '>🎤</button></div>' +
      '<button class="go" type="submit"' + (st.busy ? ' disabled' : '') + '>Send</button>' + '<label class="chk" style="border:0;font-size:.85rem"><input type="checkbox" id="' + id + 'Low"' + (st.low ? ' checked' : '') + '>Low priority (answered in a batch)</label>' +
      (st.err ? '<p class="err">' + esc(st.err) + '</p>' : '') + '</form></div>';
  }
  var rec = null;
  document.addEventListener('click', function (ev) {
    var b = ev.target.closest && ev.target.closest('[data-mic]'); if (!b) return;
    var SR = window.SpeechRecognition || window.webkitSpeechRecognition; if (!SR) return;
    if (rec) { try { rec.stop(); } catch (x) {} return; }
    var t = $(b.dataset.mic + 'Text'); rec = new SR(); rec.lang = 'en-US'; rec.interimResults = false;
    rec.onresult = function (e) { var s = ''; for (var i = 0; i < e.results.length; i++) s += e.results[i][0].transcript; if (t) t.value = (t.value ? t.value + ' ' : '') + s.trim(); };
    rec.onend = function () { rec = null; b.textContent = '🎤'; }; rec.onerror = rec.onend; b.textContent = '■'; try { rec.start(); } catch (x) { rec.onend(); }
  });

  var askBtn = document.createElement('button'); askBtn.type = 'button'; askBtn.id = 'askWeaveBtn'; askBtn.className = 'ghost'; askBtn.textContent = 'Ask Weave'; askBtn.hidden = true;
  var askModal = document.createElement('div'); askModal.className = 'modal'; askModal.id = 'askModal'; askModal.hidden = true; document.body.appendChild(askModal);
  var ask = { open: false, mode: '', items: null, busy: false, err: '' }, askPoll = null;
  function drawAsk() {
    if (!ask.open) { askModal.hidden = true; return; }
    askModal.hidden = false;
    var t = $('askText'), draft = t ? t.value : '';
    ask.low = !!($('askLow') && $('askLow').checked); askModal.innerHTML = '<div style="width:min(100%,520px)">' + chatHtml('ask', 'Ask Weave · ' + ((window.WTModes && WTModes.label[ask.mode]) || ask.mode), ask.items, ask) + '<button class="ghost" type="button" data-ask="close">Close</button></div>';
    if ($('askText')) $('askText').value = draft;
    var th = $('askThread'); if (th) th.scrollTop = th.scrollHeight;
  }
  function loadAsk() { api({ action: 'ask_thread', mode: ask.mode }).then(function (j) { ask.items = j.ok ? (j.items || []) : []; if (!j.ok) ask.err = j.error || ''; drawAsk(); schedAsk(); }); }
  function schedAsk() { clearTimeout(askPoll); if (!ask.open || !(ask.items || []).some(function (i) { return i.status === 'queued'; })) return;
    askPoll = setTimeout(function () { api({ action: 'ask_thread', mode: ask.mode }).then(function (j) { if (j.ok) { ask.items = j.items || []; drawAsk(); } schedAsk(); }, schedAsk); }, 5000); }
  askBtn.addEventListener('click', function () { ask = { open: true, mode: mode(), items: null, busy: false, err: '' }; drawAsk(); loadAsk(); });
  askModal.addEventListener('click', function (ev) { if (ev.target === askModal || (ev.target.closest && ev.target.closest('[data-ask="close"]'))) { ask.open = false; clearTimeout(askPoll); drawAsk(); } });
  askModal.addEventListener('submit', function (ev) {
    ev.preventDefault(); var text = ($('askText') || {}).value || ''; text = text.trim(); if (!text || ask.busy) return;
    ask.busy = true; ask.err = '';
    api({ action: 'ask_weave', mode: ask.mode, text: text, low_priority: !!($('askLow') && $('askLow').checked), client_id: 'aq-' + Date.now() + '-' + Math.random().toString(36).slice(2, 8) }).then(function (j) {
      ask.busy = false; if (!j.ok) { ask.err = j.error || 'Not sent.'; drawAsk(); return; }
      if ($('askText')) $('askText').value = ''; ask.items = (ask.items || []).concat([{ request_id: j.request_id, text: text, status: j.status === 'answered' ? 'answered' : 'queued', reply: j.reply || '' }]); drawAsk(); schedAsk();
    }, function () { ask.busy = false; ask.err = 'No connection. Not sent.'; drawAsk(); });
  });

  // ---------- My Weave: Messages + broadcasts received ----------
  var msgBtn = document.createElement('button'); msgBtn.type = 'button'; msgBtn.id = 'msgBtn'; msgBtn.className = 'ghost'; msgBtn.hidden = true;
  var bcCard = document.createElement('div'); bcCard.className = 'card'; bcCard.id = 'bcInbox'; bcCard.hidden = true;
  var dm = { open: false, view: 'inbox', inbox: null, people: null, with: '', thread: null, err: '', busy: false };
  var dmModal = document.createElement('div'); dmModal.className = 'modal'; dmModal.id = 'dmModal'; dmModal.hidden = true; document.body.appendChild(dmModal);
  function paintBadge() {
    var n = counts.dm + counts.bc; msgBtn.innerHTML = 'Messages' + (n ? ' <span class="chip" id="msgBadge" style="background:#a32020;color:#fff">' + n + '</span>' : '');
  }
  function drawDm() {
    dmModal.hidden = !dm.open; if (!dm.open) return;
    var h = '<div class="card" style="max-height:90vh;overflow:auto;width:min(100%,520px)">';
    if (dm.view === 'inbox') {
      h += '<h2>Messages</h2>';
      if (flags && flags.dm) {
        h += '<button class="go" type="button" data-dm="new">New message</button>';
        h += !dm.inbox ? '<p class="muted">Loading…</p>' : !dm.inbox.threads.length ? '<p class="muted">No messages yet.</p>' : '<ul class="pl">' + dm.inbox.threads.map(function (t) {
          return '<li><button type="button" class="ghost" style="text-align:left" data-dm="open" data-with="' + esc(t.email) + '"><b>' + esc(t.name) + '</b>' + (t.unread ? ' <span class="chip" style="background:#a32020;color:#fff">' + t.unread + ' new</span>' : '') + '<div class="muted">' + esc(t.last) + '</div></button></li>'; }).join('') + '</ul>';
      }
      if (bcIn && bcIn.items && bcIn.items.length) h += '<h2 style="margin-top:.8rem">Announcements</h2><ul class="pl">' + bcIn.items.map(function (m) { return '<li><b>' + esc(m.from_name) + '</b> <span class="muted">' + esc(m.created_local_ct) + '</span><div>' + esc(m.text) + '</div></li>'; }).join('') + '</ul>' +
        '<button class="ghost sm" type="button" data-dm="unsub">Unsubscribe from announcements</button>';
    } else if (dm.view === 'new') {
      h += '<h2>New message</h2><label for="dmTo">To (one person)</label><select id="dmTo"><option value="">Pick a person</option>' + (dm.people || []).map(function (p) { return '<option value="' + esc(p.email) + '">' + esc(p.name) + '</option>'; }).join('') + '</select>' +
        '<label for="dmText">Message</label><textarea id="dmText" rows="3" maxlength="2000"></textarea><button class="go" type="button" data-dm="sendnew">Send</button><button class="ghost" type="button" data-dm="back">Back</button>';
    } else {
      var nm = ((dm.inbox && dm.inbox.threads.filter(function (t) { return t.email === dm.with; })[0]) || {}).name || dm.with;
      h += '<h2>' + esc(nm) + '</h2><div id="dmThread" style="max-height:50vh;overflow:auto;display:flex;flex-direction:column;gap:.4rem">' + (!dm.thread ? '<p class="muted">Loading…</p>' : dm.thread.map(function (m) {
        return '<div style="align-self:' + (m.mine ? 'flex-end;background:#0B1F3A;color:#fff' : 'flex-start;background:#e8e1d3') + ';border-radius:12px;padding:.45rem .7rem;max-width:85%">' + esc(m.text) + '</div>'; }).join('')) + '</div>' +
        '<label for="dmReply">Reply</label><textarea id="dmReply" rows="2" maxlength="2000"></textarea><button class="go" type="button" data-dm="reply">Send</button><button class="ghost" type="button" data-dm="back">Back</button>';
    }
    if (dm.err) h += '<p class="err">' + esc(dm.err) + '</p>';
    dmModal.innerHTML = h + '<button class="ghost" type="button" data-dm="close">Close</button></div>';
  }
  var bcIn = null;
  function loadInbox() {
    if (flags && flags.dm) api({ action: 'dm_inbox' }).then(function (j) { dm.inbox = j.ok ? j : { threads: [] }; counts.dm = (j.ok && j.unread) || 0; paintBadge(); drawDm(); });
    if (flags && flags.broadcast) api({ action: 'bc_inbox' }).then(function (j) { bcIn = j.ok ? j : { items: [] }; drawDm(); });
  }
  function openThread(with_) { dm.view = 'thread'; dm.with = with_; dm.thread = null; dm.err = ''; drawDm();
    api({ action: 'dm_read', with: with_ }).then(function (j) { dm.thread = j.ok ? j.items : []; drawDm(); refreshCounts(); loadInbox(); var t = $('dmThread'); if (t) t.scrollTop = t.scrollHeight; }); }
  function sendDm(to, text, done) {
    if (!to) { dm.err = 'Pick one person.'; drawDm(); return; } if (!text.trim()) { dm.err = 'Write a message.'; drawDm(); return; }
    dm.busy = true;
    api({ action: 'dm_send', to: to, text: text.trim(), client_id: 'dm-' + Date.now() + '-' + Math.random().toString(36).slice(2, 8) }).then(function (j) { dm.busy = false; if (!j.ok) { dm.err = j.error || 'Not sent.'; drawDm(); return; } done(); },
      function () { dm.busy = false; dm.err = 'No connection. Not sent.'; drawDm(); });
  }
  msgBtn.addEventListener('click', function () { dm = { open: true, view: 'inbox', inbox: null, people: null, with: '', thread: null, err: '', busy: false }; drawDm(); loadInbox(); });
  dmModal.addEventListener('click', function (ev) {
    var b = ev.target.closest && ev.target.closest('[data-dm]'); if (!b) { if (ev.target === dmModal) { dm.open = false; drawDm(); } return; }
    var a = b.dataset.dm; dm.err = '';
    if (a === 'close') { dm.open = false; drawDm(); return; }
    if (a === 'back') { dm.view = 'inbox'; drawDm(); loadInbox(); return; }
    if (a === 'new') { dm.view = 'new'; drawDm(); api({ action: 'dm_people' }).then(function (j) { dm.people = j.ok ? j.people : []; drawDm(); }); return; }
    if (a === 'open') { openThread(b.dataset.with); return; }
    if (a === 'sendnew') { var to = $('dmTo').value, tx = $('dmText').value; sendDm(to, tx, function () { openThread(to); }); return; }
    if (a === 'reply') { var w = dm.with, t2 = $('dmReply').value; sendDm(w, t2, function () { $('dmReply').value = ''; openThread(w); }); return; }
    if (a === 'unsub') { api({ action: 'bc_optout' }).then(function (j) { dm.err = j.ok ? 'You are unsubscribed from announcements.' : (j.error || ''); drawDm(); }); }
  });

  // ---------- Manager: send a broadcast ----------
  var bcPane = document.createElement('section'); bcPane.className = 'card wtpanel'; bcPane.id = 'bcSend'; bcPane.hidden = true;
  var bs = { opts: null, msg: '', err: '' };
  var GL = { everyone: 'Everyone', drivers: 'Drivers', agents: 'Agents', employees: 'Employees', neighbors: 'Neighbors', managers: 'Managers' };
  function drawBs() {
    if (bcPane.hidden) return;
    var o = bs.opts; if (!o) { bcPane.innerHTML = '<h2>Announcement</h2><p class="muted">Loading…</p>'; return; }
    var aud = (o.groups || []).map(function (g) { return '<option value="' + g + '">' + GL[g] + '</option>'; });
    if (o.my_book) aud.push('<option value="my_book">My book (members)</option>');
    bcPane.innerHTML = '<h2>Announcement</h2><p class="muted">In-app only. No texts or emails.</p><label for="bcAud">Send to</label><select id="bcAud">' + aud.join('') + '</select>' +
      (o.my_book ? '<div id="bcCatBox" hidden><label for="bcCat">Category</label><select id="bcCat"><option value="">Choose</option><option value="service">Service</option><option value="reminder">Reminder</option><option value="plan-change">Plan-change notice</option></select></div>' : '') +
      '<label for="bcText">Message</label><textarea id="bcText" rows="3" maxlength="2000"></textarea><button class="go" type="button" id="bcGo">Send announcement</button>' +
      (bs.msg ? '<p class="banner">' + esc(bs.msg) + '</p>' : '') + (bs.err ? '<p class="err">' + esc(bs.err) + '</p>' : '');
  }
  bcPane.addEventListener('change', function (ev) { if (ev.target.id === 'bcAud' && $('bcCatBox')) $('bcCatBox').hidden = ev.target.value !== 'my_book'; });
  bcPane.addEventListener('click', function (ev) {
    if (ev.target.id !== 'bcGo') return; bs.msg = ''; bs.err = '';
    var body = { action: 'bc_send', audience: $('bcAud').value, text: $('bcText').value }; if ($('bcCat')) body.category = $('bcCat').value;
    api(body).then(function (j) { if (!j.ok) bs.err = j.error || 'Not sent.'; else { bs.msg = 'Sent to ' + j.recipients + ' ' + (j.recipients === 1 ? 'person' : 'people') + ' in the app.'; } drawBs(); if (j.ok && $('bcText')) $('bcText').value = ''; });
  });


  // ---------- profile (My Weave: own; Owner: any) + usage meter (Owner, Manager) ----------
  var profCard = document.createElement('details'); profCard.className = 'card wtpanel'; profCard.id = 'profileCard'; profCard.hidden = true;
  var pf = { p: null, msg: '', err: '', people: null, who: '' };
  function drawProf() {
    if (profCard.hidden) return;
    var open = profCard.open, p = pf.p;
    profCard.innerHTML = '<summary><b>My profile</b></summary>' + (!p ? '<p class="muted">Loading…</p>' :
      (pf.people ? '<label for="pfWho">Person</label><select id="pfWho"><option value="">Me</option>' + pf.people.map(function (x) { return '<option value="' + esc(x.email) + '"' + (x.email === pf.who ? ' selected' : '') + '>' + esc(x.name) + '</option>'; }).join('') + '</select>' : '') +
      '<label for="pfName">Preferred name</label><input id="pfName" maxlength="60" value="' + esc(p.preferred_name) + '">' +
      '<p class="muted">Hats: ' + esc(p.modes.split(',').map(function (m) { return (window.WTModes && WTModes.label[m]) || m; }).join(', ')) + '</p>' +
      '<label for="pfPref">Preferences</label><textarea id="pfPref" rows="2" maxlength="300" placeholder="Short, no health or ID details">' + esc(p.preferences) + '</textarea>' +
      '<p class="muted">Recent activity (built by Weave): ' + esc(p.activity_summary) + '</p>' +
      '<div class="row"><button class="ghost" type="button" data-pf="clear">Clear preferences</button><button class="go" type="button" data-pf="save">Save</button></div>') +
      (pf.msg ? '<p class="banner">' + esc(pf.msg) + '</p>' : '') + (pf.err ? '<p class="err">' + esc(pf.err) + '</p>' : '');
    profCard.open = open;
  }
  function loadProf() { var b = { action: 'profile_get' }; if (pf.who) b.email = pf.who; api(b).then(function (j) { if (j.ok) { pf.p = j.profile; if (j.people) pf.people = j.people; } else pf.err = j.error || ''; drawProf(); }); }
  profCard.addEventListener('toggle', function () { if (profCard.open && !pf.p) loadProf(); });
  profCard.addEventListener('change', function (ev) { if (ev.target.id === 'pfWho') { pf.who = ev.target.value; pf.p = null; pf.msg = pf.err = ''; loadProf(); } });
  profCard.addEventListener('click', function (ev) {
    var b = ev.target.closest('[data-pf]'); if (!b) return; pf.msg = pf.err = '';
    var body = b.dataset.pf === 'clear' ? { action: 'profile_clear' } : { action: 'profile_save', preferred_name: $('pfName').value, preferences: $('pfPref').value };
    if (pf.who) body.email = pf.who;
    api(body).then(function (j) { if (!j.ok) pf.err = j.error || 'Not saved.'; else { pf.msg = b.dataset.pf === 'clear' ? 'Preferences cleared.' : 'Saved.'; } loadProfKeep(); }, function () { pf.err = 'No connection.'; drawProf(); });
  });
  function loadProfKeep() { var b = { action: 'profile_get' }; if (pf.who) b.email = pf.who; api(b).then(function (j) { if (j.ok) pf.p = j.profile; drawProf(); }); }

  var useCard = document.createElement('details'); useCard.className = 'card wtpanel'; useCard.id = 'usageCard'; useCard.hidden = true;
  var us = { d: null };
  function drawUse() {
    if (useCard.hidden) return; var d = us.d, open = useCard.open;
    useCard.innerHTML = '<summary><b>Ask Weave usage</b></summary>' + (!d ? '<p class="muted">Loading…</p>' : '<p class="muted">Assistant relay: ' + (d.paused ? 'PAUSED' : 'on') + '</p>' +
      (!d.people.length ? '<p class="muted">No asks this week.</p>' : '<div style="overflow:auto"><table class="ad-tbl" style="width:100%;font-size:.82rem;border-collapse:collapse"><tr><th align="left">Person</th><th>Today</th><th>Instant</th><th>Relayed</th><th>Week</th><th>Cap</th></tr>' +
      d.people.map(function (x) { return '<tr><td>' + esc(x.name) + '</td><td align="center">' + x.today_asks + '</td><td align="center">' + x.today_instant + '</td><td align="center">' + x.today_relayed + '</td><td align="center">' + x.week_asks + '</td><td align="center">' + (x.cap === null ? 'none' : x.cap) + '</td></tr>'; }).join('') + '</table></div>'));
    useCard.open = open;
  }
  useCard.addEventListener('toggle', function () { if (useCard.open) api({ action: 'ask_usage' }).then(function (j) { us.d = j.ok ? j : { people: [], paused: false }; drawUse(); }); });

  A.on('render', function (sc) {
    loadFlags();
    var app = $('app'), admin = $('admin'), m = mode(), on = sc === 'app' || sc === 'admin';
    var host = sc === 'admin' ? admin : app;
    if (host && askBtn.parentNode !== host) host.appendChild(askBtn);
    askBtn.hidden = !(on && flags && flags.ask_weave && m && m !== 'owner');
    var th = document.getElementById('myThread');
    if (m === 'thread' && th) { if (msgBtn.parentNode !== th) th.appendChild(msgBtn); }   // v34: Messages live in My Thread (works for the Owner too, whose My Thread sits outside #app)
    else if (app && msgBtn.parentNode !== app) { var nav = app.querySelector('nav'); app.insertBefore(msgBtn, nav); }
    var mine = (sc === 'app' || sc === 'admin') && (m === 'myweave' || m === 'thread');   // v34: My Weave folded into My Thread
    msgBtn.hidden = !(mine && flags && (flags.dm || flags.broadcast));
    paintBadge();
    if (admin && bcPane.parentNode !== admin || app && !bcPane.parentNode) { (admin || app).appendChild(bcPane); }
    var mgr = on && m === 'manager' && flags && flags.broadcast && (flags.can_broadcast || flags.agent_broadcast);
    var wasBs = !bcPane.hidden; bcPane.hidden = !mgr;
    if (mgr) { if (!bs.opts) api({ action: 'bc_options' }).then(function (j) { bs.opts = j.ok ? j : { groups: [] }; drawBs(); }); drawBs(); }
    if (ask.open && (!on || ask.mode !== m)) { ask.open = false; drawAsk(); }
    var e = raw() || {}, app2 = $('app'), adm2 = $('admin');
    if (app2 && !profCard.parentNode) app2.appendChild(profCard);
    var ownerHere = m === 'owner' && e.owner_mode === true;
    if (ownerHere && app2 && profCard.parentNode !== app2) app2.appendChild(profCard);
    profCard.hidden = !(sc === 'app' && (m === 'myweave' || ownerHere));
    var uh = sc === 'admin' ? adm2 : app2;
    if (uh && useCard.parentNode !== uh) uh.appendChild(useCard);
    useCard.hidden = !(on && flags && flags.ask_weave && (m === 'manager' && e.manager_mode === true || ownerHere));
    if (!useCard.hidden) drawUse();
  });
  window.WTComms = { flags: function () { return flags; } };
})();
