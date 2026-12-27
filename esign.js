/*! © 2026 Jeffery Watson / Watson Agency LLC. All rights reserved. Proprietary and confidential. */
/* weave-fp: build=v15.8.2-v35c owner=Jeffery Watson / Watson Agency LLC */
/* Mandatory role-based in-Weave e-sign gate + profile Signed Agreements viewer + Manager summary. */
(function () {
  'use strict';
  var A = window.WTApp; if (!A) return;
  var S = A.settings;
  var modal = null, viewModal = null, mgrBox = null, profileBox = null, openId = null, busy = false;

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }
  function catalog(id) { return (window.WTAgreements && window.WTAgreements[id]) || null; }

  function injectCss() {
    if (document.getElementById('wtEsignCss')) return;
    var st = document.createElement('style');
    st.id = 'wtEsignCss';
    st.textContent =
      '#esignModal,#esignViewModal{position:fixed;inset:0;z-index:99999;background:rgba(11,31,58,.86);display:flex;align-items:center;justify-content:center;padding:12px;box-sizing:border-box}' +
      '#esignModal[hidden],#esignViewModal[hidden]{display:none !important}' +
      '.es-card{background:#fff;color:#0f172a;width:100%;max-width:680px;max-height:94vh;border-radius:14px;display:flex;flex-direction:column;overflow:hidden;box-shadow:0 20px 50px rgba(0,0,0,.35)}' +
      '.es-head{display:flex;align-items:flex-start;justify-content:space-between;gap:12px;padding:14px 16px;background:#0B1F3A;color:#fff}' +
      '.es-head h2{margin:0;font-size:1.05rem;line-height:1.3}' +
      '.es-step{font-size:.78rem;color:#cbd5e1;margin-bottom:3px;font-weight:600;letter-spacing:.02em;text-transform:uppercase}' +
      '.es-out{background:transparent;border:1px solid rgba(255,255,255,.35);color:#fff;border-radius:8px;padding:5px 10px;font-size:.8rem;cursor:pointer;white-space:nowrap}' +
      '.es-body{flex:1;overflow-y:auto;padding:14px 16px;background:#f8fafc;border-top:1px solid #e2e8f0;border-bottom:1px solid #e2e8f0;-webkit-overflow-scrolling:touch}' +
      '.es-text{white-space:pre-wrap;font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif;font-size:.88rem;line-height:1.52;color:#1e293b;margin:0;background:#fff;border:1px solid #e2e8f0;border-radius:10px;padding:14px}' +
      '.es-foot{padding:14px 16px;background:#fff;display:flex;flex-direction:column;gap:10px}' +
      '.es-chk{display:flex;align-items:flex-start;gap:10px;font-size:.88rem;line-height:1.4;color:#0f172a;cursor:pointer}' +
      '.es-chk input{margin-top:3px;width:18px;height:18px;flex:0 0 auto}' +
      '.es-lbl{font-size:.82rem;font-weight:600;color:#334155;display:block;margin-bottom:4px}' +
      '.es-in{width:100%;box-sizing:border-box;padding:10px 12px;border:1px solid #cbd5e1;border-radius:8px;font-size:1rem}' +
      '.es-err{color:#b91c1c;background:#fef2f2;border:1px solid #fecaca;border-radius:8px;padding:8px 10px;font-size:.85rem}' +
      '.es-btn{width:100%;padding:12px 16px;border:none;border-radius:10px;background:#0B1F3A;color:#fff;font-size:1rem;font-weight:700;cursor:pointer}' +
      '.es-btn:disabled{opacity:.6;cursor:not-allowed}' +
      '.es-row{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:8px 0;border-top:1px solid #e2e8f0}' +
      '.es-row:first-of-type{border-top:none}' +
      '.es-badge{display:inline-block;font-size:.74rem;font-weight:700;padding:2px 8px;border-radius:999px}' +
      '.es-ok{background:#dcfce7;color:#166534}.es-pend{background:#fef3c7;color:#92400e}';
    document.head.appendChild(st);
  }

  function ensureModal() {
    if (modal) return modal;
    injectCss();
    modal = document.createElement('div');
    modal.id = 'esignModal';
    modal.hidden = true;
    modal.setAttribute('role', 'dialog');
    modal.setAttribute('aria-modal', 'true');
    modal.setAttribute('aria-labelledby', 'esTitle');
    modal.innerHTML =
      '<div class="es-card">' +
        '<div class="es-head">' +
          '<div><div id="esStep" class="es-step"></div><h2 id="esTitle"></h2></div>' +
          '<button type="button" id="esSignOut" class="es-out">Sign out</button>' +
        '</div>' +
        '<div class="es-body"><pre id="esText" class="es-text"></pre></div>' +
        '<form id="esForm" class="es-foot" novalidate>' +
          '<label class="es-chk"><input type="checkbox" id="esAgree"><span>I have read and agree to this agreement and intend my typed name below to be my legally binding electronic signature.</span></label>' +
          '<div><label class="es-lbl" for="esName">Full Legal Name</label><input type="text" id="esName" class="es-in" autocomplete="name" placeholder="Type your full legal name"></div>' +
          '<div id="esErr" class="es-err" hidden></div>' +
          '<button type="submit" id="esSubmit" class="es-btn">Sign &amp; Agree</button>' +
        '</form>' +
      '</div>';
    document.body.appendChild(modal);

    // Non-dismissible: ignore backdrop clicks and block Escape while open
    modal.addEventListener('click', function (ev) {
      if (ev.target === modal) { ev.preventDefault(); ev.stopPropagation(); }
    });
    document.addEventListener('keydown', function (ev) {
      if (modal && !modal.hidden && ev.key === 'Escape') {
        ev.preventDefault();
        ev.stopPropagation();
      }
    }, true);

    modal.querySelector('#esSignOut').onclick = function () {
      hideModal();
      if (typeof A.signOut === 'function') A.signOut();
      else {
        var b = document.getElementById('signOut');
        if (b) b.click();
      }
    };

    modal.querySelector('#esForm').onsubmit = function (ev) {
      ev.preventDefault();
      if (busy) return;
      var db = A.db(), sess = db && db.session;
      if (!sess || !sess.token) return;
      var pending = Array.isArray(sess.pending_agreements) ? sess.pending_agreements : [];
      var item = pending[0];
      if (!item) { hideModal(); return; }

      var errEl = modal.querySelector('#esErr');
      var setErr = function (m) { errEl.textContent = m || ''; errEl.hidden = !m; };
      setErr('');

      var agreed = modal.querySelector('#esAgree').checked;
      var typedName = modal.querySelector('#esName').value.trim();
      if (!agreed) return setErr('Please check the box to confirm you read and agree to this agreement.');
      if (typedName.length < 2) return setErr('Please type your full legal name (at least 2 characters).');

      var cat = catalog(item.id);
      var btn = modal.querySelector('#esSubmit');
      busy = true; btn.disabled = true; btn.textContent = 'Saving signature…';

      A.api({
        action: 'agreement_sign',
        appKey: S.PUNCH_APP_KEY,
        sessionToken: sess.token,
        agreement_id: item.id,
        agreement_version: item.version,
        agreement_sha256: item.sha256,
        agreement_text: cat ? cat.text : '',
        typed_name: typedName,
        agreed: true,
        user_agent: (navigator && navigator.userAgent) ? navigator.userAgent : ''
      }).then(function (j) {
        busy = false; btn.disabled = false; btn.textContent = 'Sign & Agree';
        if (!j || !j.ok) return setErr((j && j.error) || 'Could not save your signature. Please try again.');
        sess.pending_agreements = Array.isArray(j.pending_agreements) ? j.pending_agreements : [];
        sess.signed_agreements = Array.isArray(j.signed_agreements) ? j.signed_agreements : (sess.signed_agreements || []);
        A.save();
        if (sess.pending_agreements.length > 0) {
          openId = null;
          syncGate();
        } else {
          hideModal();
          A.flash('Agreement signed and saved to your Weave profile.');
          A.render();
        }
      }, function () {
        busy = false; btn.disabled = false; btn.textContent = 'Sign & Agree';
        setErr('Could not reach the Weave server. Check your connection and try again.');
      });
    };

    return modal;
  }

  function hideModal() {
    if (modal) modal.hidden = true;
    openId = null;
    document.body.style.overflow = '';
  }

  function syncGate(sc) {
    var db = A.db(), sess = db && db.session;
    var curSc = sc || (A.currentScreen && A.currentScreen());
    var su = document.getElementById('signupModal');
    if (su && !su.hidden) { hideModal(); return; }
    if (!sess || sess.authNeeded || sess.mustChangePassword || (curSc !== 'app' && curSc !== 'admin')) {
      hideModal();
      return;
    }
    var pending = Array.isArray(sess.pending_agreements) ? sess.pending_agreements : [];
    if (!pending.length) {
      hideModal();
      return;
    }
    var item = pending[0];
    var m = ensureModal();
    if (openId !== item.id + '::' + item.version || m.hidden) {
      openId = item.id + '::' + item.version;
      var cat = catalog(item.id);
      var stepEl = m.querySelector('#esStep');
      stepEl.textContent = pending.length > 1 ? ('Agreement 1 of ' + pending.length + ' · Required to continue') : 'Required agreement';
      m.querySelector('#esTitle').textContent = item.title || (cat && cat.title) || item.id;
      m.querySelector('#esText').textContent = (cat && cat.text) ? cat.text : 'Agreement text unavailable offline. Please reload with an internet connection.';
      m.querySelector('#esAgree').checked = false;
      m.querySelector('#esName').value = '';
      var errEl = m.querySelector('#esErr'); errEl.textContent = ''; errEl.hidden = true;
      var bodyEl = m.querySelector('.es-body'); if (bodyEl) bodyEl.scrollTop = 0;
    }
    m.hidden = false;
    document.body.style.overflow = 'hidden';
  }

  // ===== Read-only viewer for signed agreements on the user's Weave profile =====
  function openViewer(rec) {
    injectCss();
    if (!viewModal) {
      viewModal = document.createElement('div');
      viewModal.id = 'esignViewModal';
      viewModal.hidden = true;
      viewModal.innerHTML =
        '<div class="es-card">' +
          '<div class="es-head">' +
            '<div><div id="esvMeta" class="es-step"></div><h2 id="esvTitle"></h2></div>' +
            '<button type="button" id="esvClose" class="es-out">Close</button>' +
          '</div>' +
          '<div class="es-body"><pre id="esvText" class="es-text"></pre></div>' +
        '</div>';
      document.body.appendChild(viewModal);
      viewModal.querySelector('#esvClose').onclick = function () { viewModal.hidden = true; };
      viewModal.addEventListener('click', function (ev) { if (ev.target === viewModal) viewModal.hidden = true; });
    }
    var cat = catalog(rec.agreement_id);
    viewModal.querySelector('#esvTitle').textContent = rec.agreement_title || (cat && cat.title) || rec.agreement_id;
    viewModal.querySelector('#esvMeta').textContent = 'Signed by ' + (rec.typed_name || '') + ' · ' + (rec.signed_at_ct || rec.signed_at_utc || '');
    viewModal.querySelector('#esvText').textContent = (cat && cat.text) ? cat.text : 'Signed record ID: ' + rec.sign_id;
    viewModal.hidden = false;
  }

  function drawProfileSigned() {
    var tv = document.getElementById('threadView'); if (!tv || tv.hidden) return;
    var db = A.db(), sess = db && db.session; if (!sess) return;
    var signed = Array.isArray(sess.signed_agreements) ? sess.signed_agreements : [];
    if (!profileBox) {
      profileBox = document.createElement('section');
      profileBox.className = 'card';
      profileBox.id = 'profileSignedAgreements';
    }
    if (profileBox.parentNode !== tv) tv.appendChild(profileBox);
    profileBox.innerHTML = '<h3>Signed agreements</h3>' + (signed.length ? signed.map(function (r, idx) {
      return '<div class="es-row">' +
        '<div><strong>' + esc(r.agreement_title) + '</strong><div class="muted" style="font-size:.82rem">Signed as ' + esc(r.typed_name) + ' · ' + esc(r.signed_at_ct || r.signed_at_utc) + '</div></div>' +
        '<button type="button" class="ghost sm" data-esview="' + idx + '">View</button>' +
      '</div>';
    }).join('') : '<p class="muted">No agreements signed yet.</p>');
  }

  document.addEventListener('click', function (ev) {
    var b = ev.target && ev.target.closest && ev.target.closest('[data-esview]');
    if (!b) return;
    var db = A.db(), signed = (db && db.session && db.session.signed_agreements) || [];
    var rec = signed[Number(b.dataset.esview)];
    if (rec) openViewer(rec);
  });

  // ===== Manager > People: Signed agreements summary =====
  function drawManagerSummary() {
    var admin = document.getElementById('admin'); if (!admin) return;
    var me = A.rawMe && A.rawMe();
    if (!me || !(me.manager_mode === true || me.role === 'admin')) return;
    if (!mgrBox) {
      mgrBox = document.createElement('section');
      mgrBox.className = 'card';
      mgrBox.id = 'mgrEsignCard';
      admin.appendChild(mgrBox);
    }
    var people = A.mode && A.mode() === 'manager' && window.WTAdmin && WTAdmin.st && /people|employees|neighbors/.test(String(WTAdmin.st.tab || ''));
    mgrBox.hidden = !people;
    if (!people) return;
    var db = A.db(), sess = db && db.session;
    if (!sess || !sess.token) return;
    A.api({ action: 'agreement_list', appKey: S.PUNCH_APP_KEY, sessionToken: sess.token, scope: 'all' }).then(function (j) {
      if (!j || !j.ok || !Array.isArray(j.staff)) { mgrBox.hidden = true; return; }
      var withReq = j.staff.filter(function (s) { return s.required_count > 0; });
      var done = withReq.filter(function (s) { return s.pending_count === 0; }).length;
      var pend = withReq.length - done;
      mgrBox.innerHTML = '<h3>Signed agreements</h3>' +
        '<p class="muted" style="margin-top:0">' + done + ' complete · ' + pend + ' pending</p>' +
        (withReq.length ? withReq.map(function (s) {
          var badge = s.pending_count === 0
            ? '<span class="es-badge es-ok">Signed</span>'
            : '<span class="es-badge es-pend">Pending</span>';
          var detail = s.pending_count === 0 && s.signed && s.signed[0]
            ? esc(s.signed[0].signed_at_ct || s.signed[0].signed_at_utc)
            : esc((s.pending_titles || []).join(', '));
          return '<div class="es-row"><div><strong>' + esc(s.full_name) + '</strong> <span class="muted">(' + esc(s.pay_basis || s.role) + ')</span><div class="muted" style="font-size:.8rem">' + detail + '</div></div>' + badge + '</div>';
        }).join('') : '<p class="muted">No staff agreements required.</p>');
    }, function () {});
  }

  A.on('render', function (sc) {
    syncGate(sc);
    setTimeout(drawProfileSigned, 0);
    setTimeout(drawManagerSummary, 0);
  });

  window.WTEsign = { sync: syncGate };
  syncGate();
})();
