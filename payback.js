/* © 2026 Jeffery Watson / Watson Agency LLC. All rights reserved. Proprietary and confidential. */
/* weave-fp: build=v15.8.1-v35b owner=Jeffery Watson / Watson Agency LLC */
/* Weave v34 (staged) — Manager / Owner "Pay-back requests" in Time & Pay (Jeff, Dec 16).
   Receipts where the person ticked "Pay me back (I paid with my own money)". Approve or deny; the approver is recorded. */
(function () {
  'use strict';
  var A = window.WTApp; if (!A) return;
  var box = null, data = null, at = 0, msg = '';
  function api(b) { var d = A.db(), s = d && d.session; if (!s) return Promise.reject(new Error('offline')); b = Object.assign({ appKey: A.settings && A.settings.PUNCH_APP_KEY, sessionToken: s.token }, b); return A.api ? A.api(b) : Promise.reject(new Error('offline')); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return '&#' + c.charCodeAt(0) + ';'; }); }
  function money(a) { var n = Number(a); return isFinite(n) ? '$' + n.toFixed(2) : esc(a); }
  function label(s) { return s === 'approved' ? 'Approved' : s === 'denied' ? 'Denied' : 'Waiting'; }
  function row(x, pending) {
    var photo = String(x.photo_urls || '').split('\n')[0];
    return '<div class="ps-row" data-pb="' + esc(x.receipt_id) + '"><b>' + esc(x.name) + '</b> · ' + money(x.amount) + ' · ' + esc(x.merchant) + (x.is_test === 'TRUE' ? ' · TEST' : '') +
      '<br><span class="muted">' + esc(x.charge_date) + (x.purpose ? ' · ' + esc(x.purpose) : '') + (photo && /^https:\/\//.test(photo) ? ' · <a href="' + esc(photo) + '" target="_blank" rel="noopener">Photo</a>' : '') + '</span>' +
      (pending ? '<br><button type="button" class="ghost sm" data-pbd="approve">Approve</button> <button type="button" class="ghost sm" data-pbd="deny">Deny</button>'
        : '<br><span class="muted">' + label(x.status) + (x.approver ? ' · ' + esc(x.approver) : '') + '</span>') + '</div>';
  }
  function paint() {
    if (!box) return;
    var allPending = (data && data.pending) || [], dd = (data && data.decided) || [];
    var review = ((data && data.needs_review) || []).concat(allPending.filter(function (x) { return x.receipt_status === 'needs_review' || x.status === 'needs_review'; }));
    var p = allPending.filter(function (x) { return x.receipt_status !== 'needs_review' && x.status !== 'needs_review'; });
    box.innerHTML = '<h3>Pay-back requests' + (p.length ? ' (' + p.length + ')' : '') + '</h3>' +
      (msg ? '<p class="muted">' + esc(msg) + '</p>' : '') +
      (p.length ? p.map(function (x) { return row(x, true); }).join('') : '<p class="muted">No pay-back requests waiting.</p>') +
      (review.length ? '<section id="paybackNeedsReview" style="margin-top:.8rem;background:#fff4d6;border:2px solid #c58b00;border-radius:10px;padding:.6rem"><h3 style="margin-top:0">Receipts that need review (' + review.length + ')</h3>' +
        '<p class="muted">Saved photos only. No pay-back until the receipt details are finished in Receipts.</p>' +
        review.map(function (x) {
          var photos = String(x.photo_urls || '').split('\n').filter(function (u) { return /^https:\/\//.test(u); });
          return '<div class="ps-row" data-needs-review="' + esc(x.receipt_id) + '"><span class="tag" style="background:#ffe08a;color:#5a4510;font-weight:700">Needs review</span> <b>' + esc(x.name) + '</b> · ' +
            (x.amount ? (isFinite(Number(x.amount)) ? money(x.amount) : esc(x.amount)) : 'Amount not entered') + ' · ' + esc(x.merchant || 'Merchant not entered') + (x.is_test === 'TRUE' ? ' · TEST' : '') +
            '<br><span class="muted">' + esc(x.charge_date) + photos.map(function (u, i) { return ' · <a href="' + esc(u) + '" target="_blank" rel="noopener">Photo ' + (i + 1) + '</a>'; }).join('') + '</span></div>';
        }).join('') + '</section>' : '') +
      (dd.length ? '<details><summary>Decided (' + dd.length + ')</summary>' + dd.map(function (x) { return row(x, false); }).join('') + '</details>' : '');
  }
  function load() { api({ action: 'payback_list' }).then(function (j) { data = j && j.ok ? j : { pending: [], decided: [] }; paint(); }).catch(function () {}); }
  function draw() {
    var admin = document.getElementById('admin'), m = A.rawMe ? A.rawMe() : A.me(); if (!admin || !m) return;
    var mode = (document.body.className.match(/wt-m-([a-z]+)/) || [])[1] || '', tab = window.WTAdmin && WTAdmin.st ? String(WTAdmin.st.tab || '') : '';
    var mgr = (mode === 'manager' || mode === 'owner') && (m.manager_mode === true || m.owner_mode === true);
    var time = mgr && /^(week|punches|time)/.test(tab);
    if (!time) { if (box) box.hidden = true; return; }
    if (!box) { box = document.createElement('section'); box.className = 'card'; box.id = 'paybackBox'; admin.appendChild(box); }
    box.hidden = false;
    if (Date.now() - at > 60000) { at = Date.now(); load(); } else paint();
  }
  document.addEventListener('click', function (ev) {
    var b = ev.target, dec = b && b.getAttribute && b.getAttribute('data-pbd'); if (!dec) return;
    var r = b.closest('[data-pb]'); if (!r) return;
    b.disabled = true;
    api({ action: 'payback_decide', receipt_id: r.dataset.pb, decision: dec }).then(function (j) { msg = j && j.ok ? (dec === 'approve' ? 'Approved.' : 'Denied.') : ((j && j.error) || 'Not saved.'); load(); }).catch(function () { msg = 'Not saved. Try again.'; paint(); });
  });
  A.on('render', function () { setTimeout(draw, 0); });
  document.addEventListener('click', function () { setTimeout(draw, 50); });   // admin tabs do not re-render the app
  // ===== Company cardholders: Receipts reminder in their hat; Manager "Company card receipts" by person =====
  var ch = null, chAt = 0, rem = null, ccBox = null, ccData = null, ccAt = 0;
  function drawReminder() {
    var m = A.rawMe ? A.rawMe() : A.me(); var mode = (document.body.className.match(/wt-m-([a-z]+)/) || [])[1] || '';
    var hats = ['agent', 'crew', 'driver', 'manager', 'owner'];
    var show = !!m && ch === true && hats.indexOf(mode) !== -1;
    if (!m) { if (rem) rem.hidden = true; return; }
    if (ch === null && Date.now() - chAt > 60000) { chAt = Date.now(); api({ action: 'cardholder_status' }).then(function (j) { ch = !!(j && j.ok && j.cardholder); drawReminder(); }).catch(function () {}); }
    if (!show) { if (rem) rem.hidden = true; return; }
    if (!rem) {
      rem = document.createElement('div'); rem.id = 'cardReminder'; rem.setAttribute('role', 'note');
      rem.style.cssText = 'margin:.5rem .8rem;padding:.5rem .7rem;border:1px solid #e3dccf;border-radius:10px;background:#fff;font-size:.9rem;display:flex;gap:.5rem;align-items:center';
      rem.innerHTML = '<span style="flex:1">Company card: upload a receipt for every company card purchase.</span><button type="button" class="ghost sm" id="cardRemScan" style="width:auto;margin:0">Scan receipt</button>';
      var bar = document.getElementById('myTimeBar');
      if (bar) bar.insertAdjacentElement('afterend', rem); else document.body.insertBefore(rem, document.body.firstChild);
    }
    var scr = A.currentScreen ? A.currentScreen() : '';
    rem.hidden = !(scr === 'app' || scr === 'admin');
  }
  function ccPaint() {
    if (!ccBox) return;
    var ppl = (ccData && ccData.people) || [];
    ccBox.innerHTML = '<h3>Company card receipts</h3>' +
      '<p class="muted" style="font-size:.82rem">' + esc((ccData && ccData.missing_hook) || 'Card charges are not imported yet. Once they are, charges with no matching receipt show here as missing.') + '</p>' +
      (ppl.length ? ppl.map(function (p) {
        return '<details class="ps-row"><summary><b>' + esc(p.name) + '</b>' + (p.cardholder ? ' · cardholder' : '') + ' · ' + esc(p.receipt_count) + ' receipt' + (p.receipt_count === 1 ? '' : 's') +
          (p.last_receipt_date ? ' · last ' + esc(p.last_receipt_date) : '') + (p.charges_imported ? ' · missing ' + esc(p.missing_count) : '') + '</summary>' +
          ((p.receipts || []).length ? p.receipts.map(function (x) { if (x.status === 'needs_review') return '<div data-needs-review="' + esc(x.receipt_id) + '" style="background:#fff4d6;border-left:4px solid #c58b00;padding:.3rem"><b>Needs review</b> · ' + esc(x.charge_date) + ' · ' + (x.amount ? '$' + esc(x.amount) : 'Amount not entered') + ' · ' + esc(x.merchant || 'Merchant not entered') + (x.card_last4 ? ' · card ' + esc(x.card_last4) : '') + '</div>';
          return '<div class="muted">' + esc(x.charge_date) + ' · $' + esc(x.amount) + ' · ' + esc(x.merchant) + (x.card_last4 ? ' · card ' + esc(x.card_last4) : '') + '</div>'; }).join('') : '<div class="muted">No company card receipts uploaded.</div>') + '</details>';
      }).join('') : '<p class="muted">No company cardholders or company card receipts yet.</p>');
  }
  function drawCC() {
    var admin = document.getElementById('admin'), m = A.rawMe ? A.rawMe() : A.me(); if (!admin || !m) return;
    var mode = (document.body.className.match(/wt-m-([a-z]+)/) || [])[1] || '', tab = window.WTAdmin && WTAdmin.st ? String(WTAdmin.st.tab || '') : '';
    var mgr = (mode === 'manager' || mode === 'owner') && (m.manager_mode === true || m.owner_mode === true);
    var on = mgr && (/^(week|punches|time)/.test(tab) || /receipt/.test(tab));
    if (!on) { if (ccBox) ccBox.hidden = true; return; }
    if (!ccBox) { ccBox = document.createElement('section'); ccBox.className = 'card'; ccBox.id = 'companyCardBox'; admin.appendChild(ccBox); }
    ccBox.hidden = false;
    if (Date.now() - ccAt > 60000) { ccAt = Date.now(); api({ action: 'company_card_receipts' }).then(function (j) { ccData = j && j.ok ? j : { people: [] }; ccPaint(); }).catch(function () {}); } else ccPaint();
  }
  document.addEventListener('click', function (ev) {
    if (ev.target && ev.target.id === 'cardRemScan') { var b = document.querySelector('[data-card="open"]'); if (b) b.click(); }
  });
  A.on('render', function () { setTimeout(function () { drawReminder(); drawCC(); }, 0); });
  document.addEventListener('click', function () { setTimeout(function () { drawReminder(); drawCC(); }, 50); });

})();
