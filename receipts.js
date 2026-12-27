/*! © 2026 Jeffery Watson / Watson Agency LLC. All rights reserved. Proprietary and confidential. */
/* weave-fp: build=v15.8.1-v35b owner=Jeffery Watson / Watson Agency LLC */
/* Weave — Log a receipt (all signed-in staff).
   v33: (1) the phone scans the receipt photo (Tesseract, on the phone) and fills date / amount / merchant / card last 4 / fuel purpose into the form: yellow = filled by the scan, the person only checks and corrects;
   (2) every upload shows a live "Uploading…" banner and ends in a plain green "Uploaded & verified" (the SERVER re-reads its row and every photo, and the phone re-fetches the list), or a red "Not uploaded" with a Try again button.
   A retry reuses the same client id, so it can never create a second receipt. Photos are shrunk on the phone. Pure logic lives in receipts-core.js (unit-tested). */
(function () {
  'use strict';
  var A = window.WTApp, M = window.WTMedia, R = window.WTReceipts; if (!A || !M || !R) return;
  var esc = A.esc, S = A.settings, open = false, status = '', unsupported = false, loaded = 0, owner = '', items = [], jobs = R.JOBS, myCards = [];
  var filled = {}, edited = {}, reviewed = false, photos = [], scan = { state: 'idle' }, up = { state: 'idle' }, highlight = '', checks = {}, tick = 0, topNext = false;
  var UPLOAD_MS = 90000, CHECK_MS = 25000, SCAN_MS = 90000, MAX_PHOTOS = 8;
  var modal = document.createElement('div'); modal.id = 'cardModal'; modal.className = 'modal'; modal.hidden = true; document.body.appendChild(modal);
  var picker = document.createElement('input'); picker.id = 'receiptLegacyPicker'; picker.type = 'file'; picker.accept = 'image/*'; picker.multiple = true; picker.hidden = true; document.body.appendChild(picker);
  function me() { return A.me() || {}; }
  function db() { var d = A.db(); d.cardDrafts = d.cardDrafts || {}; d.cardPref = d.cardPref || {}; return d; }
  function pref() { return db().cardPref[me().email] || {}; }
  function blank() { var p = pref(); return { charge_date: R.todayCt(), amount: '', merchant: '', payment_type: p.payment_type || '', card_id: p.card_id || '', card_last4: p.card_last4 || '', paid_with: p.paid_with || '', purpose: '', job_property: '', note: '', cid: M.newId('cr') }; }
  function draft() { var d = db(), k = me().email; return d.cardDrafts[k] = d.cardDrafts[k] || blank(); }
  function allowed() { var s = db().session || {}; return s.token && !s.authNeeded && !s.mustChangePassword; }
  function testNow() { return !!(A.inTestMode && A.inTestMode() && (me().role !== 'admin' || db().adminTestClock)); }
  function post(b, ms) {   // own fetch (not A.api): a receipt with photos needs longer than the 20 s clock-in limit; same endpoint, same key, same session
    if (!A.endpointReady()) return Promise.reject(new Error('Weave server is not connected yet.'));
    var s = db().session || {}; b.appKey = S.PUNCH_APP_KEY; b.sessionToken = s.token;
    var ctl = window.AbortController ? new AbortController() : null, t = setTimeout(function () { if (ctl) ctl.abort(); }, ms || CHECK_MS);
    var o = { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(b) }; if (ctl) o.signal = ctl.signal;
    return fetch(S.PUNCH_ENDPOINT_URL, o).then(function (r) { return r.json(); }).then(function (j) { clearTimeout(t); return j || { ok: false, error: 'Empty reply' }; }, function (e) { clearTimeout(t); throw e; });
  }
  function call(b) { return post(b, CHECK_MS); }
  function setCards(c) { myCards = c; db().cardCache = db().cardCache || {}; db().cardCache[me().email] = c; A.save(); }
  function applyList(j) { items = j.items || []; if (j.jobs && j.jobs.length) jobs = j.jobs; if (j.my_cards) setCards(j.my_cards); unsupported = false; }
  function load() {
    if (!allowed() || !A.endpointReady()) return Promise.resolve(); loaded = Date.now();
    return call({ action: 'receipt_list' }).then(function (j) {
      if (j.ok) applyList(j);
      else if (/Unknown action/i.test(j.error || '')) unsupported = true;
      else if (j.authError) A.authLost();
      if (open) draw();
    }, function () { if (open) { status = 'Could not load receipts (no connection?). Your draft is safe.'; draw(); } });
  }
  function when(iso) { return R.whenCt(iso); }
  function ys(k) { return filled[k] ? ' style="background:#fff4c2"' : ''; }
  function auto(k) { return filled[k] ? ' <span class="tag na" style="background:#fff4c2;color:#7a5c12">auto-filled — check</span>' : ''; }
  function box(kind, inner) {
    var c = { ok: ['#e3f1e4', '#1b5e20'], bad: ['#f9e3e3', '#a32020'], warn: ['#fff4d6', '#5a4510'], info: ['#e8eef8', '#0B1F3A'] }[kind];
    return '<div role="' + (kind === 'bad' ? 'alert' : 'status') + '" aria-live="polite" data-upbanner="' + kind + '" style="background:' + c[0] + ';color:' + c[1] + ';border:2px solid ' + c[1] + ';border-radius:12px;padding:.8rem;margin:.6rem 0">' + inner + '</div>';
  }
  function photoWord(n) { return n + ' photo' + (n === 1 ? '' : 's'); }
  function upBanner() {
    var u = up, sum = u.sum ? (u.stash ? [esc(u.sum.merchant || 'Merchant not entered'), u.sum.amount ? '$' + esc(u.sum.amount) : 'Amount not entered', esc(u.sum.charge_date)].join(' · ') : esc(u.sum.merchant) + ' · $' + esc(u.sum.amount) + ' · ' + esc(u.sum.charge_date)) : '';
    if (u.state === 'sending') return box('info', '<div style="font-size:1.1rem"><b>Uploading receipt…</b> <span data-upclock></span></div><progress style="width:100%"></progress><div style="font-size:.9rem">' + sum + ' · ' + photoWord(u.nPhotos) + '</div><div class="muted" data-upslow></div>');
    if (u.state === 'checking') return box('info', '<div style="font-size:1.1rem"><b>' + esc(u.msg || 'Confirming it saved…') + '</b> <span data-upclock></span></div><progress style="width:100%"></progress><div style="font-size:.9rem">' + sum + '</div>');
    if (u.state === 'verified') {
      var r = u.result || {};
      return box('ok', '<div style="font-size:1.2rem"><b>✓ Uploaded &amp; verified</b></div><div style="margin:.3rem 0"><b>' + sum + '</b></div>' +
        '<div style="font-size:.9rem">Saved on the server ' + esc(r.saved_at ? when(r.saved_at) : '') + ' · ' + photoWord(r.photos || 0) + ' stored' + (r.duplicate ? ' · (this one had already been saved)' : '') + '</div>' +
        (u.stash ? '<div style="margin:.3rem 0"><b>Needs review</b> — saved for a manager to finish the details. No pay-back request was created.</div>' : '') +
        '<div style="font-size:.85rem">Receipt ID ' + esc(r.receipt_id || '') + '</div>' +
        (lastCopies.length ? '<button class="ghost sm" type="button" data-card="savecopy" style="width:auto;margin-top:.5rem">Save copy to phone</button>' : '') +
        '<div class="row" style="margin-top:.6rem"><button class="go" type="button" data-card="again">Log another receipt</button><button class="ghost" type="button" data-card="close" style="width:auto">Done</button></div>');
    }
    if (u.state === 'unconfirmed') return box('warn', '<div style="font-size:1.1rem"><b>Sent, but not confirmed yet</b></div><div style="font-size:.9rem">' + (u.problems || []).map(esc).join(' ') + '</div><div style="font-size:.85rem">Nothing is lost. Your receipt and photos are still here, and sending again will not make a duplicate.</div>' +
      '<div class="row" style="margin-top:.5rem"><button class="go" type="button" data-card="recheck">Check again</button><button class="ghost" type="button" data-card="' + (u.stash ? 'retry' : 'send') + '" style="width:auto">Send again</button></div>');
    if (u.state === 'failed') return box('bad', '<div style="font-size:1.1rem"><b>✗ Not uploaded</b></div><div style="font-size:.95rem">' + esc(u.msg || 'Something went wrong.') + '</div><div style="font-size:.85rem">Your receipt and photos are still here. Tap Try again — it will not make a duplicate.</div>' +
      '<div class="row" style="margin-top:.5rem"><button class="go" type="button" data-card="' + (u.stash ? 'retry' : 'send') + '">Try again</button></div>');
    return '';
  }
  function scanBanner() {
    if (scan.state === 'busy') return box('info', '<div><b data-scanstat>' + esc(scan.label || 'Scanning receipt…') + '</b></div><progress data-scanbar max="100"' + (scan.pct ? ' value="' + scan.pct + '"' : '') + ' style="width:100%"></progress><div class="muted">You can keep typing — the scan only fills boxes you have not touched.</div>');
    if (scan.state === 'done') return box(scan.n ? 'warn' : 'info', '<div>' + esc(scan.msg) + '</div>');
    if (scan.state === 'error') return box('info', '<div>' + esc(scan.msg) + '</div>');
    return '';
  }
  function paintScan() {
    var s = modal.querySelector('[data-scanstat]'), b = modal.querySelector('[data-scanbar]');
    if (s) s.textContent = scan.label || 'Scanning receipt…'; if (b && scan.pct) b.value = scan.pct;
  }
  function paintClock() {
    var e = modal.querySelector('[data-upclock]'); if (!e || !up.t0) return; var s = Math.round((Date.now() - up.t0) / 1000);
    e.textContent = s + 's'; var sl = modal.querySelector('[data-upslow]'); if (sl) sl.textContent = s >= 15 ? 'Still working — slow connection or several photos. Keep this screen open.' : 'Keep this screen open until you see the green “Uploaded & verified”.';
  }
  function startClock() { clearInterval(tick); tick = setInterval(function () { if (up.state === 'sending' || up.state === 'checking') paintClock(); else clearInterval(tick); }, 1000); paintClock(); }
  function payBlock(f) {
    var html = '<label>Paid with (required)</label>' + R.PAYS.map(function (p) {
      return '<label style="font-size:1rem"><input type="radio" name="payhow" data-cf="payment_type" value="' + p.id + '" style="width:auto"' + (f.payment_type === p.id ? ' checked' : '') + '> ' + esc(p.label) + '</label>';
    }).join('');
    var l4 = function (req) { return '<label>Card last 4 ' + (req ? '(required — type or confirm)' : '(optional)') + auto('card_last4') + '</label><input data-cf="card_last4" inputmode="numeric" maxlength="5" value="' + esc(f.card_last4 || '') + '" placeholder="1234"' + ys('card_last4') + '>'; };
    if (f.payment_type === 'company') {
      html += '<label>Which company card?</label><select data-cf="card_id"><option value="">Choose…</option>' +
        myCards.map(function (c) { return '<option value="' + esc(c.card_id) + '"' + (f.card_id === c.card_id ? ' selected' : '') + '>' + esc(R.cardLabel(c)) + '</option>'; }).join('') +
        '<option value="another"' + (f.card_id === 'another' ? ' selected' : '') + '>Another company card</option></select>' + l4(true);
    } else if (f.payment_type === 'personal') {
      html += '<p class="muted" style="margin:.1rem 0 .3rem">This goes to a manager as a pay-back request.</p>' + l4(false);
    } else if (f.payment_type === 'unsure') html += l4(false);
    return html;
  }
  function itemHtml(x) {
    var n = (x.photo_urls || []).length, hot = x.receipt_id === highlight, ck = checks[x.receipt_id];
    var review = x.status === 'needs_review';
    return '<li' + (review ? ' data-needs-review="1" style="background:#fff4d6;border-left:4px solid #a66b00;padding:.4rem;border-radius:10px"' : hot ? ' style="background:#e3f1e4;border-radius:10px;padding:.4rem"' : '') + '>' + (x.is_test ? '<span class="tag off">TEST</span> ' : '') + '<span class="tag ' + (x.status === 'reviewed' ? 'on' : x.status === 'flagged' ? 'off' : 'na') + '"' + (review ? ' style="background:#ffe08a;color:#5a4510;font-weight:700"' : '') + '>' + esc(review ? 'Needs review' : x.status) + '</span> <b>' + (review && !x.amount ? 'Amount not entered' : '$' + esc(x.amount)) + '</b> · ' + esc(review && !x.merchant ? 'Merchant not entered' : x.merchant) +
      '<div class="muted">' + esc(x.charge_date) + ' · ' + esc(x.payment_type || '') + (x.reimbursement_status ? ' · ' + esc(x.reimbursement_status) : '') + ' · ' + esc(when(x.submitted_at_utc)) + '</div>' +
      '<div>' + esc(x.purpose) + '</div><small class="muted">Receipt ID ' + esc(x.receipt_id) + (x.card_last4 ? ' · ••' + esc(x.card_last4) : '') + '</small>' +
      '<div><span class="tag on">✓ ' + (hot ? 'Verified' : 'On server') + '</span> <span class="muted">' + photoWord(n) + '</span> <button class="ghost sm" type="button" data-card="check" data-rid="' + esc(x.receipt_id) + '" style="width:auto">Check photos</button>' +
      (ck ? ' <span class="' + (ck.ok ? 's-on' : 'err') + '" role="status">' + esc(ck.text) + '</span>' : '') + '</div>' +
      (n ? '<div>' + x.photo_urls.map(function (u, i) { return '<a href="' + esc(u) + '" target="_blank" rel="noopener">Photo ' + (i + 1) + '</a>'; }).join(' · ') + '</div>' : '') + '</li>';
  }
  function draw() {
    if (!open) return;
    var f = draft(), t = testNow(), nFill = Object.keys(filled).length, busy = up.state === 'sending' || up.state === 'checking', done = up.state === 'verified';
    var old = modal.firstChild, keep = old && old.scrollTop || 0, ae = document.activeElement, key = ae && modal.contains(ae) && ae.dataset && ae.dataset.cf, caret = null;
    try { if (key && ae.selectionStart != null) caret = ae.selectionStart; } catch (e) {}
    modal.hidden = false;
    var form = '';
    if (!done) {
      form = (unsupported ? '<p class="banner">Server update needed before receipts can be sent. Your draft stays on this phone.</p>' : '') +
        '<p class="muted" style="margin:.3rem 0">1. Scan the receipt. 2. Check the details. 3. Upload receipt.</p>' +
        '<button class="go" type="button" data-card="photo"' + (busy || photos.length >= MAX_PHOTOS ? ' disabled' : '') + '>Scan receipt</button>' +
        '<button class="ghost" type="button" data-card="pick" style="margin-top:.4rem"' + (busy || photos.length >= MAX_PHOTOS ? ' disabled' : '') + '>Pick from photos</button>' +
        (f.auto_scan ? '<p class="muted" role="status" data-auto-upload>' + esc(autoMessage(f)) + '</p>' : '') +
        (photos.length ? '<button class="ghost sm" type="button" data-card="savecopy" style="width:auto">Save copy to phone</button>' : '') +
        (restoredNotice && photos.length ? '<p class="muted" role="status" data-restored>' + esc(restoredNotice) + '</p>' : '') +
        (storageNote ? '<p class="muted" role="status" data-photo-storage>' + esc(storageNote) + '</p>' : '') +
        (photos.length ? '<div class="row" style="flex-wrap:wrap">' + photos.map(function (p, i) { return '<span><img src="' + p.thumb + '" alt="receipt ' + (i + 1) + '" style="max-width:88px;max-height:110px;border-radius:8px"><button class="ghost sm" type="button" data-card="rmphoto" data-i="' + i + '" style="width:auto"' + (busy ? ' disabled' : '') + '>Remove</button></span>'; }).join('') + '</div>' +
          (scan.state !== 'busy' && photos[0] ? '<button class="ghost sm" type="button" data-card="rescan" style="width:auto">Scan again</button>' : '') : '<p class="muted">Receipt photo is required. You can add up to ' + MAX_PHOTOS + '. Photos are shrunk on this phone.</p>') +
        scanBanner() +
        '<label>Charge date' + auto('charge_date') + '</label><input type="date" data-cf="charge_date" value="' + esc(f.charge_date || '') + '"' + ys('charge_date') + '>' +
        '<label>Amount' + auto('amount') + '</label><input type="number" step="0.01" min="0.01" inputmode="decimal" data-cf="amount" value="' + esc(f.amount || '') + '" placeholder="0.00"' + ys('amount') + '>' +
        '<label>Merchant' + auto('merchant') + '</label><input data-cf="merchant" maxlength="120" value="' + esc(f.merchant || '') + '" placeholder="Store or vendor"' + ys('merchant') + '>' +
        payBlock(f) +
        '<label>What it was for (required)' + auto('purpose') + '</label><input data-cf="purpose" maxlength="500" value="' + esc(f.purpose || '') + '" placeholder="e.g. Office supplies"' + ys('purpose') + '>' +
        '<label>Job / property</label><select data-cf="job_property"><option value="">Choose…</option>' + jobs.map(function (j) { return '<option' + (f.job_property === j ? ' selected' : '') + '>' + esc(j) + '</option>'; }).join('') + '</select>' +
        '<label>Note' + (f.job_property === 'Other' ? ' (required for Other)' : ' (optional)') + '</label><textarea data-cf="note" rows="2" maxlength="1000">' + esc(f.note || '') + '</textarea>' +
        (nFill ? '<p style="color:#7a5c12"><b>Filled by the scan (yellow):</b> ' + Object.keys(filled).map(function (k) { return esc(R.FIELD_LABELS[k] || k) + ' ' + esc(filled[k]); }).join(' · ') + '</p><label style="font-size:1rem"><input type="checkbox" data-card="reviewed" style="width:auto"' + (reviewed ? ' checked' : '') + '> I checked the yellow boxes</label>' : '') +
        (status ? '<p class="muted" role="status">' + esc(status) + '</p>' : '') +
        '<button class="go" type="button" data-card="send"' + (busy ? ' disabled' : '') + '>' + (busy ? 'Uploading…' : (t ? 'Upload TEST receipt' : 'Upload receipt')) + '</button>' +
        (photos.length ? '<div style="margin-top:.7rem"><button class="ghost" type="button" data-card="stash"' + (busy ? ' disabled' : '') + '>Save photo for review</button><p class="muted" style="margin:.3rem 0;font-size:.85rem">Fields look off or in a hurry? Save the photo now so nothing is lost — a manager can finish the details later.</p></div>' : '');
    }
    modal.innerHTML = '<div class="card" style="max-height:90vh;overflow:auto;width:min(100%,520px)"><div class="row" style="justify-content:space-between"><h2 style="margin:0">Log a receipt</h2><button class="ghost sm" type="button" data-card="close" style="width:auto">Close</button></div>' +
      upBanner() + form +
      '<h2 style="margin-top:1rem">My receipts</h2><button class="ghost sm" type="button" data-card="refresh" style="width:auto">Refresh list</button>' +
      (items.length ? '<ul class="pl">' + items.map(itemHtml).join('') + '</ul>' : '<p class="muted">' + (unsupported ? 'Available after the server update.' : 'No receipts submitted yet.') + '</p>') + '</div>';
    var card = modal.firstChild; if (card) card.scrollTop = topNext ? 0 : keep; topNext = false;
    if (key) { var again = modal.querySelector('[data-cf="' + key + '"]'); if (again && again.type !== 'radio') { try { again.focus({ preventScroll: true }); if (caret != null && again.setSelectionRange) again.setSelectionRange(caret, caret); } catch (e) {} } }
    if (busy) paintClock();
  }
  document.addEventListener('input', function (ev) {
    var t = ev.target; if (!t.closest || !t.closest('#cardModal') || !t.dataset.cf) return;
    var f = draft(); f[t.dataset.cf] = t.type === 'checkbox' ? !!t.checked : t.value; edited[t.dataset.cf] = true;
    if (t.dataset.cf === 'card_last4') f.card_last4 = R.last4(t.value);
    if (t.dataset.cf === 'card_id') {
      var c = myCards.filter(function (x) { return x.card_id === f.card_id; })[0];
      if (c) { f.card_last4 = R.last4(c.last4); delete filled.card_last4; }
    }
    var wasYellow = false;
    if (filled[t.dataset.cf] && String(t.value) !== String(filled[t.dataset.cf])) { delete filled[t.dataset.cf]; reviewed = false; wasYellow = true; }   // changing a yellow box counts as checking it
    rememberScan(); A.save(); if (wasYellow || /payment_type|card_id|job_property|paid_with/.test(t.dataset.cf)) draw();   // draw() keeps focus, caret and scroll
  });
  // ----- on-phone photo safekeeping: only when the receipt screen is used -----
  var photoQueue = Promise.resolve(), restoring = null, restoredNotice = '', storageNote = '', preparing = 0;
  var FALLBACK = 'This phone could not save the receipt photo for safekeeping. The photo is still here; keep this screen open until it is uploaded.';
  function saveLocal() { try { A.save(); return true; } catch (e) { return false; } }
  function userPrefix(email) { return 'receipt-draft:' + encodeURIComponent(String(email || '')) + ':'; }
  function photoPrefix(email, cid) { return userPrefix(email) + encodeURIComponent(String(cid || '')) + ':'; }
  function queuePhoto(fn) {
    var next = photoQueue.then(fn);
    photoQueue = next.catch(function () {});
    return next;
  }
  function current(email, f) { return (me().email || '') === email && db().cardDrafts[email] === f; }
  function unique(list) { return list.filter(function (x, i) { return x && list.indexOf(x) === i; }); }
  function keepPhoto(p, email, f) {
    p.key = photoPrefix(email, f.cid) + M.newId('p');
    f.photo_keys = unique((f.photo_keys || []).concat([p.key]));
    saveLocal();
    var record = { email: email, cid: f.cid, blob: p.blob, thumb: p.thumb, order: Date.now(), seq: f.photo_keys.length };
    return queuePhoto(function () { return M.receiptStore.put(p.key, record); }).then(function () {
      p.unsaved = false;
    }, function () {
      p.unsaved = true;
      if (current(email, f)) { storageNote = FALLBACK; draw(); }
    });
  }
  function deleteSaved(keys) {
    keys = unique(keys || []);
    if (!keys.length) return Promise.resolve();
    var d = db();
    d.cardPhotoCleanup = unique((d.cardPhotoCleanup || []).concat(keys));
    saveLocal();
    return queuePhoto(function () {
      return Promise.all(keys.map(function (k) {
        return Promise.resolve().then(function () { return M.receiptStore.del(k); }).then(function () {
          var now = db(); now.cardPhotoCleanup = (now.cardPhotoCleanup || []).filter(function (x) { return x !== k; });
        }, function () { /* retry this authorized cleanup next time the receipt screen opens */ });
      })).then(function () { saveLocal(); });
    });
  }
  function restorePhotos() {
    if (!allowed()) return Promise.resolve();
    var email = me().email || ''; if (!email) return Promise.resolve();
    var f = draft(), id = email + '|' + f.cid;
    if (restoring && restoring.id === id) return restoring.promise;
    var prefix = photoPrefix(email, f.cid);
    var task = { id: id, promise: null };
    restoring = task;
    var cleanup = (db().cardPhotoCleanup || []).slice();
    if (cleanup.length) deleteSaved(cleanup);
    task.promise = queuePhoto(function () {
      return M.receiptStore.keys(userPrefix(email)).then(function (all) {
        all = (all || []).filter(function (k) { return typeof k === 'string' && (db().cardPhotoCleanup || []).indexOf(k) === -1; });
        var keys = all.filter(function (k) { return k.indexOf(prefix) === 0; });
        // Recover a draft if the phone could not write its text fields to localStorage.
        if (!keys.length && !(f.photo_keys || []).length && all.length && current(email, f) && !photos.length) {
          return M.receiptStore.get(all[0]).then(function (first) {
            if (first && first.email === email && first.cid && current(email, f)) {
              f.cid = first.cid; prefix = photoPrefix(email, f.cid);
              return all.filter(function (k) { return k.indexOf(prefix) === 0; });
            }
            return [];
          }).then(readRecords);
        }
        return readRecords(unique((f.photo_keys || []).concat(keys)));
      });
      function readRecords(keys) {
        keys = keys.filter(function (k) { return k.indexOf(prefix) === 0 && (db().cardPhotoCleanup || []).indexOf(k) === -1; });
        return Promise.all(keys.map(function (k) {
          return M.receiptStore.get(k).then(function (v) {
            if (!v || v.email !== email || v.cid !== f.cid || !v.blob) return { key: k, missing: true };
            var ph = { key: k, blob: v.blob, thumb: v.thumb || '', canvas: null, order: v.order || 0, seq: v.seq || 0 };
            if (ph.thumb) return ph;
            return M.restoreImage(v.blob).then(function (im) { ph.thumb = im.thumb; ph.canvas = im.canvas; return ph; }, function () { return ph; });
          });
        }));
      }
    }).then(function (records) {
      if (!current(email, f) || !allowed()) return;
      var added = [];
      (records || []).sort(function (a, b) { return (a.order || 0) - (b.order || 0) || (a.seq || 0) - (b.seq || 0); }).forEach(function (ph) {
        if (ph.missing) {
          if (!photos.some(function (x) { return x.key === ph.key; })) storageNote = 'A saved receipt photo could not be read from this phone. Check the photos before sending.';
          return;
        }
        if (!photos.some(function (x) { return x.key === ph.key; })) added.push(ph);
      });
      if (added.length) {
        photos = added.concat(photos);
        restoredNotice = added.length === 1 ? 'Saved receipt photo restored from this phone.' : 'Saved receipt photos restored from this phone.';
      }
      f.photo_keys = unique(photos.map(function (x) { return x.key; }).concat((f.photo_keys || []).filter(function (k) {
        return (records || []).some(function (r) { return r.key === k && !r.missing; });
      })));
      if (f.scan_filled && !Object.keys(filled).length) { filled = Object.assign({}, f.scan_filled); reviewed = !!f.scan_reviewed; }
      if (photos.length && f.upload_mode === 'review' && up.state === 'idle') {
        up = { state: 'failed', stash: true, msg: 'Your previous save for review was not confirmed.', ref: { client_id: f.cid } };
      }
      saveLocal();
    }, function () {
      if (current(email, f) && (f.photo_keys || []).length) storageNote = 'Saved receipt photos could not be read from this phone. Close this screen and open it again to retry.';
    }).then(function () {
      if (restoring === task) restoring = null;
      if (open) draw();
      if (current(email, f) && f.auto_scan && f.auto_state !== 'saved' && photos.length && up.state === 'idle') autoUpload(email, f);
    });
    return task.promise;
  }
  function openReceipt() { open = true; status = ''; draw(); restorePhotos(); }
  function rememberScan() {
    var f = draft(); f.scan_filled = Object.assign({}, filled); f.scan_reviewed = reviewed;
  }
  // ----- scan (OCR) -----
  function applyScan(text) {
    var got = R.parseReceipt(text), f = draft(), done = [];
    R.SCAN_FIELDS.forEach(function (k) {
      var v = got[k]; if (!v) return;
      var cur = String(f[k] == null ? '' : f[k]);
      var isDefault = (k === 'charge_date' && cur === R.todayCt()) || (k === 'card_last4' && cur === String(pref().card_last4 || ''));   // today's date / the remembered card are only suggestions
      if (edited[k] || (cur && cur !== String(filled[k] || '') && !isDefault)) return;   // never overwrite what the person typed
      f[k] = v; filled[k] = v; done.push(k);
      if (k === 'card_last4' && f.card_id) { var c = myCards.filter(function (x) { return x.card_id === f.card_id; })[0]; if (c && R.last4(c.last4) !== v) f.card_id = ''; }
    });
    reviewed = false; rememberScan(); A.save();
    scan = done.length ? { state: 'done', n: done.length, msg: 'The receipt was scanned. Filled: ' + done.map(function (k) { return R.FIELD_LABELS[k]; }).join(', ') + '. Yellow boxes came from the photo — check each one, fix anything wrong, then tick “I checked the yellow boxes”.' }
      : { state: 'done', n: 0, msg: 'The receipt was scanned but nothing could be read clearly. Please type the date, amount and merchant.' };
  }
  function runScan(canvas) {
    if (!canvas || !M.ocr) { scan = { state: 'idle' }; return Promise.resolve(); }
    var scanEmail = me().email || '', scanDraft = draft();
    scan = { state: 'busy', label: 'Getting the scanner ready…', pct: 0 }; draw();
    return M.ocr(canvas, function (pct) { scan.pct = pct; scan.label = 'Scanning receipt… ' + pct + '%'; paintScan(); },
      { timeoutMs: SCAN_MS, onStatus: function (s) { if (s !== 'recognizing text' && scan.state === 'busy') { scan.label = /language|traineddata/i.test(s) ? 'Downloading the receipt reader (first time only)…' : 'Getting the scanner ready…'; paintScan(); } } })
      .then(function (text) { if (current(scanEmail, scanDraft)) applyScan(text || ''); }, function (e) { if (!current(scanEmail, scanDraft)) return; scan = { state: 'error', msg: ((e && e.message) || 'Could not scan the receipt.') + ' Type the date, amount and merchant instead.' }; })
      .then(function () { draw(); });
  }
  // ----- scanner integration and automatic accounting upload -----
  var autoChain = Promise.resolve(), lastCopies = [], autoStates = {};
  function signingRequired() {
    var g = document.getElementById('esignModal'), s = db().session || {};
    return !!((g && !g.hidden) || (Array.isArray(s.pending_agreements) && s.pending_agreements.length));
  }
  function autoMessage(f) {
    var s = autoStates[f.cid] || f.auto_state || '';
    if (s === 'saved') return 'Uploaded to accounting. Finish the details below, or close this screen to leave it for review.';
    if (s === 'sending') return 'Uploading scan to accounting… You can keep filling in the details.';
    if (s === 'practice') return 'Practice scan — not saved to accounting.';
    if (s === 'failed') return 'Scan not uploaded yet. It stays on this phone; try Upload receipt or Save photo for review.';
    return 'Saving scan…';
  }
  function setAuto(f, email, state) {
    autoStates[f.cid] = state; f.auto_state = state; saveLocal();
    if (current(email, f)) {
      var el = modal.querySelector('[data-auto-upload]');
      if (el) el.textContent = autoMessage(f);
    }
  }
  function scanBody(f, list, full) {
    var known = full ? [] : (f.auto_synced || []);
    var sending = list.filter(function (ph) { return known.indexOf(ph.key) < 0; });
    return Promise.all(sending.map(function (ph) { return M.b64(ph.blob); })).then(function (encoded) {
      return {
        photo_keys: list.map(function (ph) { return ph.key; }),
        upload_keys: sending.map(function (ph) { return ph.key; }),
        photos: encoded
      };
    });
  }
  function autoUpload(email, f) {
    autoChain = autoChain.catch(function () {}).then(function () {
      if (!current(email, f) || !allowed() || signingRequired() || !photos.length) return;
      var list = photos.slice();
      if (list.some(function (ph) { return !ph.key || !ph.blob; })) { setAuto(f,email,'failed'); return; }
      if (f.auto_test === undefined) f.auto_test = testNow();
      if (!!f.auto_test !== testNow()) { setAuto(f,email,'failed'); return; }
      setAuto(f,email,'sending');
      function attempt(full) {
        return scanBody(f,list,full).then(function (part) {
          if (!current(email,f) || !allowed() || signingRequired()) throw new Error('Session changed.');
          var body = { action:'receipt_add', client_id:f.cid, stash_for_review:true, scan_sync:true, is_test:!!f.auto_test };
          Object.assign(body,part);
          return post(body,UPLOAD_MS);
        }).then(function (j) {
          if (j && !j.ok && j.resend_photos && !full) return attempt(true);
          return j;
        });
      }
      return attempt(!f.auto_synced || !f.auto_synced.length).then(function (j) {
        if (j && j.ok && j.practice) { setAuto(f,email,'practice'); return; }
        if (j && j.ok && j.verified) {
          f.auto_synced = list.map(function (ph) { return ph.key; });
          f.auto_receipt_id = j.receipt_id;
          setAuto(f,email,'saved');
          if (current(email,f)) load();
        } else setAuto(f,email,'failed');
      }).catch(function () { setAuto(f,email,'failed'); });
    });
    return autoChain;
  }
  function openScanner(gallery) {
    if (!allowed() || signingRequired() || up.state === 'sending' || up.state === 'checking' || up.state === 'verified') return;
    var remaining = MAX_PHOTOS - photos.length - preparing;
    if (remaining <= 0) { status = 'Up to ' + MAX_PHOTOS + ' photos.'; return draw(); }
    if (!window.WTReceiptScanner) { picker.value=''; picker.click(); return; }
    var email=me().email||'', f=draft();
    window.WTReceiptScanner.open({
      gallery:!!gallery, remaining:remaining,
      onScan:function (p) {
        if (!current(email,f) || !allowed() || signingRequired()) return Promise.reject(new Error('Your session changed. Sign in and scan again.'));
        var wait=restoring?restoring.promise:Promise.resolve();
        preparing++;
        return wait.then(function () {
          if (!current(email,f) || !allowed() || signingRequired()) throw new Error('Your session changed. Sign in and scan again.');
          if (photos.length >= MAX_PHOTOS) throw new Error('Up to ' + MAX_PHOTOS + ' photos.');
          var ph={blob:p.upload,thumb:p.thumb,canvas:p.ocrCanvas};
          var saved=keepPhoto(ph,email,f);
          photos.push(ph);
          f.auto_scan=true;
          if(f.auto_test===undefined)f.auto_test=testNow();
          saveLocal();
          autoUpload(email,f);
          return saved;
        }).then(function () {
          preparing--;
          if(!current(email,f))return;
          status='';draw();
          var need=!(f.amount&&f.merchant&&edited.charge_date);
          if(need)runScan(p.ocrCanvas);
        },function(e){preparing--;throw e;});
      }
    });
  }
  window.addEventListener('online',function(){
    if(!allowed()||signingRequired())return;
    var email=me().email||'',f=db().cardDrafts[email];
    if(f&&f.auto_scan&&f.auto_state!=='saved'&&photos.length&&up.state!=='sending'&&up.state!=='checking'&&up.state!=='verified')autoUpload(email,f);
  });

  picker.addEventListener('change', function () {
    var files = picker.files ? Array.prototype.slice.call(picker.files) : []; if (!files.length) return;
    var email = me().email || '', f = draft();
    files = files.slice(0, Math.max(0, MAX_PHOTOS - photos.length - preparing)); if (!files.length) { status = 'Up to ' + MAX_PHOTOS + ' photos.'; return draw(); }
    preparing += files.length;
    status = 'Getting the photo ready…'; draw();
    var chain = restoring ? restoring.promise : Promise.resolve(), added = [], remaining = files.length;
    function finishedOne() { if (remaining > 0) { remaining--; preparing--; } }
    files.forEach(function (file) {
      chain = chain.then(function () { return M.prepare(file).then(function (p) {
        var ph = { blob: p.upload, thumb: p.thumb, canvas: p.ocrCanvas };
        keepPhoto(ph, email, f);   // start saving before scanning or sending
        if (current(email, f)) { added.push(p); photos.push(ph); }
        finishedOne();
      }); });
    });
    chain.then(function () {
      status = '';
      if (!current(email, f)) return draw();
      if (f.auto_scan) autoUpload(email, f);
      var need = !(f.amount && f.merchant && edited.charge_date);   // everything already typed: no scan needed
      if (!need || !added.length) return draw();
      return runScan(added[0].ocrCanvas);
    }, function (e) {
      while (remaining > 0) finishedOne();
      status = (e && e.message) || 'Could not read that photo.'; draw();
    });
  });
  // ----- upload + verification -----
  function toTop() { topNext = true; }
  function finishUi(kind, msg) { if (!open) A.flash(msg, kind !== 'ok'); }
  function success(j, a) {
    var f = draft(), rid = j.receipt_id || (j.item && j.item.receipt_id) || (a.item && a.item.receipt_id) || '';
    if (!up.stash || f.payment_type) db().cardPref[me().email] = { payment_type: f.payment_type, card_id: f.card_id, card_last4: R.last4(f.card_last4), paid_with: f.paid_with };
    var savedKeys = unique(photos.map(function (p) { return p.key; }));
    lastCopies = photos.map(function (p) { return p.blob; });
    db().cardDrafts[me().email] = blank();
    deleteSaved(savedKeys); saveLocal();
    photos = []; filled = {}; edited = {}; reviewed = false; scan = { state: 'idle' }; status = ''; highlight = rid; restoredNotice = ''; storageNote = '';
    up.state = 'verified'; up.result = { receipt_id: rid, saved_at: j.saved_at || (j.item && j.item.submitted_at_utc) || '', photos: a.photos, duplicate: !!j.duplicate };
    toTop(); draw(); finishUi('ok', 'Receipt ' + rid + ' uploaded & verified' + (testNow() ? ' (TEST)' : '') + '.');
  }
  function confirm(j) {   // the independent check: re-fetch the list from the server and compare with what the server said
    if (up.owner && up.owner !== (me().email || '')) return Promise.resolve();
    up.state = 'checking'; up.msg = 'Saved. Confirming it on the server…'; draw();
    return post({ action: 'receipt_list' }, CHECK_MS).then(function (l) { return l && l.ok ? l : null; }, function () { return null; }).then(function (l) {
      if (l) { applyList(l); }
      var ref = { receipt_id: j.receipt_id || (j.item && j.item.receipt_id) || '', client_id: up.ref.client_id };
      up.ref = ref; up.last = j;
      var a = R.assess(j, l ? l.items : null, ref, up.nPhotos);
      if (up.stash) {
        var listed = l ? R.findSaved(l.items, ref) : null;
        if (!l || !listed) { if (a.problems.indexOf('It is not in your saved receipts list yet.') === -1) a.problems.push('It is not in your saved receipts list yet.'); }
        if (typeof j.file_saved !== 'boolean' || j.row_saved !== true || j.file_saved !== true || Number(j.photo_saved) < up.nPhotos)
          a.problems.push('The server has not confirmed every photo yet.');
        if (!j.item || j.item.status !== 'needs_review' || (listed && listed.status !== 'needs_review'))
          a.problems.push('The server has not confirmed this photo as Needs review.');
        if (a.problems.length) a.state = 'unconfirmed';
      }
      if (a.state === 'verified') return success(j, a);
      up.state = 'unconfirmed'; up.problems = a.problems; toTop(); draw();
      finishUi('bad', 'Receipt sent but not confirmed yet. Open Receipt to check.');
    });
  }
  function recover() {   // no answer: did the server get it anyway? (ask by the phone-made client id)
    up.state = 'checking'; up.msg = 'No answer yet — checking whether it saved…'; draw();
    return post({ action: 'receipt_verify', client_id: up.ref.client_id }, CHECK_MS).then(function (v) {
      if (v.ok || !/Unknown action/i.test(v.error || '')) return v;
      return post({ action: 'receipt_list' }, CHECK_MS).then(function (l) { var it = l.ok ? R.findSaved(l.items, up.ref) : null; return it ? { ok: true, found: true, receipt_id: it.receipt_id, item: it, saved_at: it.submitted_at_utc } : { ok: true, found: false }; });
    }).then(function (v) {
      if (v && v.authError) { A.authLost(); up = { state: 'failed', stash: !!up.stash, msg: 'Sign in again. Your receipt and photos are still here.' }; toTop(); return draw(); }
      if (v && v.ok && v.found) return confirm(v);
      var why = v && v.ok && v.found === false ? 'The server never received it.' : ((v && v.error) || 'Could not reach the server.');
      up.state = 'failed'; up.msg = why + ' Check your connection and try again.'; toTop(); draw(); finishUi('bad', 'Receipt NOT uploaded. Open Receipt and tap Try again.');
    }, function () {
      up.state = 'failed'; up.msg = 'No connection to the server, so we cannot tell if it saved.'; toTop(); draw(); finishUi('bad', 'Receipt NOT confirmed (no connection). Open Receipt and tap Try again.');
    });
  }
  function send(stash) {
    stash = stash === true;
    if (up.state === 'sending' || up.state === 'checking') return;
    if (restoring || preparing) { status = 'Getting your photos ready. Please try again in a moment.'; return draw(); }
    var f = draft(), err = stash ? (photos.length ? '' : 'Add at least one receipt photo.') : R.validate({ charge_date: f.charge_date, amount: f.amount, merchant: f.merchant, payment_type: f.payment_type, paid_with: f.paid_with, card_last4: f.card_last4, purpose: f.purpose, job_property: f.job_property, note: f.note, photos: photos });
    if (err) { status = err; return draw(); }
    if (up.state === 'unconfirmed' || up.state === 'failed') up = { state: 'idle' };
    if (!stash && Object.keys(filled).length && !reviewed) { status = 'Check the yellow boxes, then tick “I checked the yellow boxes”.'; return draw(); }
    f.upload_mode = stash ? 'review' : 'normal'; saveLocal();
    if (typeof navigator !== 'undefined' && navigator.onLine === false) { up = { state: 'failed', stash: stash, msg: 'This phone is offline.' }; toTop(); return draw(); }
    up = { state: 'sending', stash: stash, owner: me().email || '', t0: Date.now(), nPhotos: photos.length, ref: { client_id: f.cid }, sum: { merchant: String(f.merchant || '').trim(), amount: R.money(f.amount) || (stash ? String(f.amount || '') : ''), charge_date: f.charge_date || (stash ? R.todayCt() : '') }, problems: [] };
    status = ''; toTop(); draw(); startClock();
    var sendingEmail = me().email || '', sendingPhotos = photos.slice();
    (f.auto_scan ? autoChain.catch(function () {}) : Promise.resolve()).then(function () {
      return Promise.all(sendingPhotos.map(function (p) { return M.b64(p.blob); }));
    }).then(function (b64s) {
      if (f.auto_scan && (!current(sendingEmail, f) || !allowed() || signingRequired())) return { ok:false, error:'Your session changed. Sign in again.' };
      if (f.auto_scan && !!f.auto_test !== testNow()) return { ok:false, error:'Test mode changed. Restore the previous mode to finish this receipt.' };
      var body = stash ? R.reviewPayload(f, testNow()) : R.payload(f, testNow()); body.action = 'receipt_add'; body.photos = b64s;
      if (f.auto_scan) {
        body.scan_finalize = true;
        body.photo_keys = sendingPhotos.map(function (p) { return p.key; });
        body.upload_keys = body.photo_keys.slice();
      }
      return post(body, UPLOAD_MS).then(function (j) {
        if (!stash || !j || !j.ok) return j;
        return post({ action: 'receipt_verify', client_id: body.client_id }, CHECK_MS).then(function (v) {
          if (v && v.ok && v.found) { v.duplicate = !!j.duplicate; return v; }
          return { ok: true, receipt_id: j.receipt_id, item: j.item, saved_at: j.saved_at, row_saved: false, file_saved: false, photo_saved: 0, photos_expected: b64s.length };
        }, function () {
          return { ok: true, receipt_id: j.receipt_id, item: j.item, saved_at: j.saved_at, row_saved: false, file_saved: false, photo_saved: 0, photos_expected: b64s.length };
        });
      });
    }).then(function (j) {
      if (j.ok) return confirm(j);
      if (/Unknown action/i.test(j.error || '')) { unsupported = true; up = { state: 'failed', stash: stash, msg: 'Server update needed. Your draft is safe on this phone.' }; }
      else if (j.authError) { A.authLost(); up = { state: 'failed', stash: stash, msg: 'Sign in again. Your draft is safe.' }; }
      else up = { state: 'failed', stash: stash, msg: j.busy ? 'Weave is busy saving another entry. Wait a few seconds and try again.' : (j.error || 'Not sent. Please try again.') };
      toTop(); draw(); finishUi('bad', 'Receipt NOT uploaded: ' + up.msg);
    }, function () { return recover(); });
  }
  function recheck() {
    if (!up.last || up.state === 'sending' || up.state === 'checking') return send(!!up.stash);
    startClock();
    if (up.stash) return recover();
    return confirm(up.last);
  }
  function checkOne(rid) {
    checks[rid] = { ok: false, text: 'Checking…' }; draw();
    post({ action: 'receipt_verify', receipt_id: rid }, CHECK_MS).then(function (v) {
      if (!v.ok && /Unknown action/i.test(v.error || '')) { var it = R.findSaved(items, { receipt_id: rid }); checks[rid] = { ok: !!(it && (it.photo_urls || []).length), text: it && (it.photo_urls || []).length ? '✓ Saved with ' + photoWord(it.photo_urls.length) : 'Not found' }; }
      else if (!v.ok) checks[rid] = { ok: false, text: v.error || 'Could not check.' };
      else if (!v.found) checks[rid] = { ok: false, text: '✗ Not found on the server' };
      else checks[rid] = v.verified ? { ok: true, text: '✓ Row and ' + photoWord(v.photo_saved) + ' confirmed on the server' } : { ok: false, text: '⚠ ' + (v.photo_saved || 0) + ' of ' + (v.photos_expected || '?') + ' photos found — tell Jeff' };
      draw();
    }, function () { checks[rid] = { ok: false, text: 'No connection — try again.' }; draw(); });
  }
  document.addEventListener('click', function (ev) {
    var b = ev.target.closest('[data-card]'); if (!b) return; var a = b.dataset.card;
    if (a === 'open') { if (!allowed()) return; openReceipt(); if (Date.now() - loaded > 30000) load(); }
    if (a === 'close') { open = false; modal.hidden = true; if (up.state === 'verified') { up = { state: 'idle' }; lastCopies = []; } }
    if (a === 'again') { lastCopies = []; up = { state: 'idle' }; highlight = ''; toTop(); draw(); }
    if (a === 'photo') openScanner(false);
    if (a === 'pick') openScanner(true);
    if (a === 'savecopy') {
      var copies = up.state === 'verified' ? lastCopies : photos.map(function (p) { return p.blob; });
      if (window.WTReceiptScanner && copies.length) window.WTReceiptScanner.saveCopy(copies);
    }
    if (a === 'rmphoto') {
      if (up.state === 'sending' || up.state === 'checking' || restoring) return;
      if (draft().auto_scan && photos.length === 1) {
        status = 'This scan is being kept for accounting. Close this screen to leave it for review, or finish the receipt details.';
        return draw();
      }
      var removed = photos.splice(+b.dataset.i, 1)[0];
      if (removed && removed.key) {
        var rd = draft(); rd.photo_keys = (rd.photo_keys || []).filter(function (k) { return k !== removed.key; });
        deleteSaved([removed.key]);
      }
      if (!photos.length) restoredNotice = '';
      if (!photos.some(function (p) { return p.unsaved; }) && storageNote === FALLBACK) storageNote = '';
      saveLocal(); draw();
      if (draft().auto_scan && photos.length) autoUpload(me().email || '', draft());
    }
    if (a === 'rescan') {
      var first = photos[0];
      if (first && first.canvas) runScan(first.canvas);
      else if (first) M.restoreImage(first.blob).then(function (im) { first.canvas = im.canvas; if (photos[0] === first) runScan(first.canvas); }, function () { status = 'Could not read that photo.'; draw(); });
    }
    if (a === 'reviewed') { reviewed = b.checked; rememberScan(); saveLocal(); }
    if (a === 'send') send(false);
    if (a === 'retry') send(!!up.stash);
    if (a === 'stash') send(true);
    if (a === 'recheck') recheck();
    if (a === 'check') checkOne(b.dataset.rid);
    if (a === 'refresh') load();
  });
  modal.addEventListener('click', function (ev) { if (ev.target === modal) { open = false; modal.hidden = true; if (up.state === 'verified') up = { state: 'idle' }; } });
  document.addEventListener('keydown', function (ev) { if (ev.key === 'Escape' && open) { open = false; modal.hidden = true; } });
  function upd(sc) {
    var e = me().email || '', ok = (sc === 'app' || sc === 'admin') && allowed();
    if (owner !== e) { if (window.WTReceiptScanner) window.WTReceiptScanner.close(); lastCopies = []; autoStates = {}; restoredNotice = ''; storageNote = ''; restoring = null; owner = e; items = []; myCards = []; photos = []; filled = {}; edited = {}; reviewed = false; loaded = 0; status = ''; unsupported = false; scan = { state: 'idle' }; up = { state: 'idle' }; highlight = ''; checks = {}; }
    document.querySelectorAll('[data-card="open"]').forEach(function (b) { b.hidden = !ok; });
    if (!ok) { if (window.WTReceiptScanner) window.WTReceiptScanner.close(); lastCopies = []; open = false; modal.hidden = true; ask.hidden = true; }
  }
  // Clock-out nudge (Jeff approved 11/29): only for users with an ACTIVE company card assigned to their login email.
  var ask = document.createElement('div'); ask.id = 'cardAsk'; ask.className = 'modal'; ask.hidden = true; document.body.appendChild(ask);
  function activeCards() { var e = me().email, c = myCards.length ? myCards : ((db().cardCache || {})[e] || []); return c.filter(function (x) { return String(x.status || '').toLowerCase() === 'active' && String(x.holder_email || '').toLowerCase() === String(e || '').toLowerCase(); }); }
  function askShow() {
    if (!allowed() || open || !activeCards().length) return;
    ask.innerHTML = '<div class="card"><h2 style="margin-top:0">Did you use a company card today?</h2><p class="muted">If yes, log the receipt now while you have it.</p>' +
      '<button class="go" type="button" data-cardask="yes">Yes, log a receipt</button> <button class="ghost" type="button" data-cardask="no">No</button></div>';
    ask.hidden = false;
  }
  A.on('punched', function (rec) {
    if (!rec || rec.type !== 'clock_out' || !allowed()) return;
    var fresh = loaded && Date.now() - loaded < 600000;
    (fresh ? Promise.resolve() : load()).then(askShow, askShow);
  });
  ask.addEventListener('click', function (ev) {
    var b = ev.target.closest('[data-cardask]');
    if (!b) { if (ev.target === ask) ask.hidden = true; return; }
    ask.hidden = true; if (b.dataset.cardask !== 'yes') return;
    var f = draft(), ac = activeCards(); f.payment_type = 'company';
    if (ac.length === 1) { f.card_id = ac[0].card_id; f.card_last4 = R.last4(ac[0].last4); }
    else if (!ac.some(function (c) { return c.card_id === f.card_id; })) { f.card_id = ''; f.card_last4 = ''; }
    A.save(); openReceipt(); if (Date.now() - loaded > 30000) load();
  });
  A.on('render', upd); upd(A.currentScreen());
})();
