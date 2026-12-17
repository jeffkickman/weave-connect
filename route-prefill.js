/*! © 2026 Jeffery Watson / Watson Agency LLC. All rights reserved. Proprietary and confidential. */
/* weave-fp: build=v15.7-v34 owner=Jeffery Watson / Watson Agency LLC */
/* Weave Time v32 — Hub route prefill card on Start Route. Shows only when the server sent today's Hub list for the chosen route
   (route_today `expected`, server switch route_prefill). No new network calls: the list arrives with route_today, which the phone already makes
   before clock-in. Never touches a punch. Missing or late Hub data = no card, the form works exactly as before. */
(function () {
  'use strict';
  var A = window.WTApp, P = window.WTPrefillCore, D = window.WTD; if (!A || !P || !D) return;
  var esc = A.esc, YEL = '#fff4c2';
  function me() { return A.me() || {}; }
  function db() { return A.db(); }
  function today() { return window.WT && WT.dateKey ? WT.dateKey(Date.now()) : ''; }
  function draft() { var d = db(), k = me().email || '?'; d.routeDrafts = d.routeDrafts || {}; return d.routeDrafts[k] = d.routeDrafts[k] || { start: { totes: [{}, {}, {}] }, finish: {} }; }
  function cache() { var c = db().hubExpected; return c && c.email === me().email ? c : null; }
  // called by driver.js with each route_today reply
  function take(j) {
    if (!j || !j.ok) return;
    if (j.expected && j.expected.routes) db().hubExpected = { email: me().email, at: Date.now(), data: j.expected };
    else delete db().hubExpected;   // server switch off / older server: no card
    A.save(); document.querySelectorAll('[data-drvbox]').forEach(decorate);
  }
  function stateFor(f, e) {   // per-draft Hub state; reset when the route or the Hub capture changes
    var h = f._hub;
    if (!h || h.route !== e.route || h.capture_id !== e.capture_id) {
      h = f._hub = { route: e.route, capture_id: e.capture_id, captured_at_ct: e.captured_at_ct, route_mode: e.route_mode, ticks: P.initialTicks(e),
        bag_ids: (e.bags || []).map(function (b) { return b.bag_id; }), cautions: P.cautions(e), applied: false, filled: {}, kept: [] };
    }
    return h;
  }
  function cardHtml(e, h) {
    var t = (e.captured_at_ct || '').split(' ')[1] || '';
    var shown = (e.bags || []).length ? (e.bags || []).map(function (b) {
      var tk = P.claimed(e, b) ? ' <span class="muted">— another driver listed this one today</span>' : '';
      return '<label style="display:flex;gap:.5rem;align-items:center;font-size:1rem;color:#1a1a1a;margin:.25rem 0"><input type="checkbox" data-hub-bag="' + esc(b.bag_id) + '" style="width:auto"' + (h.ticks[b.bag_id] ? ' checked' : '') + '> <b>' + esc(b.label) + '</b> · ' + esc(String(b.parcels)) + (b.partial ? ' <span class="muted">(partial number)</span>' : '') + tk + '</label>'; }).join('') : '';
    return '<p style="margin:0 0 .3rem"><b>Hub list</b> · ' + esc(e.route) + (t ? ' · ' + esc(t) + ' CT' : '') + (e.hub_otw_count != null ? ' · ' + esc(String(e.hub_otw_count)) + ' expected' : '') + '</p>' +
      h.cautions.map(function (c) { return '<p class="muted" style="margin:.15rem 0;color:#8a6d1f">' + esc(c) + '</p>'; }).join('') + shown +
      (e.loose_count ? '<p style="margin:.25rem 0">Loose packages: <b>' + esc(String(e.loose_count)) + '</b> <span class="muted">(goes in Overflow / loose bags)</span></p>' : '') +
      '<button class="go sm" type="button" data-hub="use" style="margin-top:.3rem">✓ These are my totes</button>' +
      (h.applied ? '<p class="muted" style="margin:.35rem 0 0">Filled from Hub — check the yellow fields and change anything that is wrong.' + (h.kept.length ? ' Kept what you typed for: ' + esc(h.kept.join(', ').replace('start_packages', 'total packages').replace('overflow_count', 'overflow')) + '.' : '') + '</p>' : '');
  }
  function decorate(box) {
    if (!box || !box.querySelector('[data-drv="start"]')) return;
    var f = draft().start, e = P.entryFor(cache(), P.routeOf(f), today()), el = box.querySelector('.wt-hub');
    if (!e) { if (el) el.remove(); return; }
    var h = stateFor(f, e);
    if (!el) {
      el = document.createElement('div'); el.className = 'wt-hub'; el.style.cssText = 'margin:.5rem 0 .8rem;padding:.6rem;border-radius:10px;background:#eef4fb';
      var lab = Array.prototype.filter.call(box.querySelectorAll('label'), function (l) { return /^Totes \/ bags/.test(l.textContent); })[0];
      if (lab) box.insertBefore(el, lab); else { var h2 = box.querySelector('h2'); box.insertBefore(el, h2 ? h2.nextSibling : box.firstChild); }
    }
    var html = cardHtml(e, h); if (el.dataset.k !== html) { el.innerHTML = html; el.dataset.k = html; }
    if (h.applied) {
      ['start_packages', 'overflow_count'].forEach(function (k) { var i = box.querySelector('[data-f="' + k + '"]'); if (i && h.filled[k] !== undefined && i.value === String(h.filled[k])) { i.style.background = YEL; i.title = 'Filled from the Hub list. Check it.'; } });
      (h.filled.totes || []).forEach(function (t, i) { box.querySelectorAll('[data-tote="' + i + '"]').forEach(function (x) { var want = x.dataset.k === 'label' ? t.label : t.packages; if (x.value === String(want)) { x.style.background = YEL; x.title = 'Filled from the Hub list. Check it.'; } }); });
    }
  }
  function apply(box) {
    var f = draft().start, e = P.entryFor(cache(), P.routeOf(f), today()); if (!e) return;
    var h = stateFor(f, e);
    if ((e.bags || []).length && !(e.bags || []).some(function (b) { return h.ticks[b.bag_id]; })) return A.flash('Tick the bags that are in your van first.', true);
    var r = P.fill(f, e, h.ticks, h.applied ? h.filled : null);
    if (h.applied) Object.keys(h.filled).forEach(function (k) { if (r.filled[k] === undefined && r.kept.indexOf(k) === -1) delete h.filled[k]; });   // keep what Hub offered for fields the driver changed (for the log)
    Object.keys(r.filled).forEach(function (k) { h.filled[k] = r.filled[k]; }); h.kept = r.kept; h.applied = true; A.save();
    var y = window.scrollY; if (window.WTDriver) window.WTDriver.mount(box.id, box.dataset.drvbox === 'preview'); decorate(box); window.scrollTo(0, y);
  }
  document.addEventListener('click', function (ev) { var b = ev.target.closest('[data-hub="use"]'); if (!b) return; var box = b.closest('[data-drvbox]'); if (box) apply(box); });
  document.addEventListener('change', function (ev) {
    var t = ev.target; if (!t.dataset || !t.dataset.hubBag) return; var box = t.closest('[data-drvbox]'); if (!box) return;
    var f = draft().start, e = P.entryFor(cache(), P.routeOf(f), today()); if (!e) return;
    var h = stateFor(f, e); h.ticks[t.dataset.hubBag] = t.checked; A.save(); if (h.applied) apply(box); else decorate(box);
  });
  new MutationObserver(function () { document.querySelectorAll('[data-drvbox]').forEach(function (b) { if (b.querySelector('[data-drv="start"]')) decorate(b); }); })
    .observe(document.body, { childList: true, subtree: true });
  window.WTPrefill = { take: take, record: function (f, payload) { return P.record(f && f._hub, payload); } };
})();
