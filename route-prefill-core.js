/*! © 2026 Jeffery Watson / Watson Agency LLC. All rights reserved. Proprietary and confidential. */
/* weave-fp: build=v15.7-v34 owner=Jeffery Watson / Watson Agency LLC */
/* Weave Time v32 — Hub route prefill, pure logic (no DOM). Tests: tools/test-route-prefill-core.js.
   The server sends today's Hub "expected" list per route through route_today. Bags start UNTICKED unless Weave knows the route has one driver
   (route_mode 'single'); today the server never claims that before a route starts, so drivers tick their own bags. Values the driver typed are never overwritten. */
(function (root) {
  'use strict';
  function blank(v) { return v === undefined || v === null || String(v).trim() === ''; }
  function routeOf(f) { return f.route === 'Other' ? String(f.routeOther || '').trim() : String(f.route || '').trim(); }
  function entryFor(cache, route, today) {
    if (!cache || !cache.data || cache.data.date_ct !== today || !route) return null;
    return (cache.data.routes || []).filter(function (r) { return r.route === route && r.store_identified !== false && (r.bags || []).length + (r.loose_count || 0) > 0; })[0] || null;
  }
  function claimed(e, b) { return (e.claimed_labels || []).indexOf(b.label) !== -1; }
  function initialTicks(e) {   // shared or unknown -> unticked (safer); only a route Weave knows has one driver starts ticked
    var t = {}; (e.bags || []).forEach(function (b) { t[b.bag_id] = e.route_mode === 'single' && !claimed(e, b); }); return t;
  }
  function cautions(e) {
    var c = [];
    if (e.same_list_as && e.same_list_as.length) c.push('Hub showed this same list for ' + e.same_list_as.join(', ') + ' too. Check the bag numbers on your totes before you tick them.');
    if (e.route_mode === 'shared') c.push((e.others_started === 1 ? 'Another driver has' : e.others_started + ' other drivers have') + ' started ' + e.route + ' today. Tick only the bags in your van.');
    else if (e.route_mode !== 'single') c.push('Tick the bags that are in your van.');
    if (!e.complete) c.push('Hub list may be incomplete — count anything not listed.');
    if ((e.bags || []).some(function (b) { return b.partial; })) c.push('One bag number was only partly readable on Hub.');
    return c;
  }
  function picked(e, ticks) { return (e.bags || []).filter(function (b) { return !!ticks[b.bag_id]; }); }
  function sameTotes(a, b) {
    var n = function (l) { return JSON.stringify((l || []).filter(function (t) { return !blank(t.label) || !blank(t.packages); }).map(function (t) { return [String(t.label || '').trim(), String(t.packages == null ? '' : t.packages).trim()]; })); };
    return n(a) === n(b);
  }
  function totesEmpty(l) { return !(l || []).some(function (t) { return !blank(t.label) || !blank(t.packages); }); }
  // Fill the start draft f from the ticked bags. prev = what Hub filled last time (so re-ticking can update it). Returns { filled, kept }.
  function fill(f, e, ticks, prev) {
    prev = prev || {}; var bags = picked(e, ticks), filled = {}, kept = [], loose = e.loose_count || 0;
    var mine = (f.totes || []).length && !totesEmpty(f.totes) && !(prev.totes && sameTotes(f.totes, prev.totes));
    if (mine) kept.push('totes');
    else if (bags.length) { f.totes = bags.map(function (b) { return { label: b.label, packages: String(b.parcels) }; }); filled.totes = f.totes.map(function (t) { return { label: t.label, packages: t.packages }; }); }
    else if (prev.totes) f.totes = [{}, {}, {}];
    function put(k, v) {
      var free = blank(f[k]) || (prev[k] !== undefined && String(f[k]) === String(prev[k]));
      if (!free) { kept.push(k); return; }
      if (v === null) { if (prev[k] !== undefined) f[k] = ''; return; }
      f[k] = String(v); filled[k] = String(v);
    }
    put('overflow_count', loose > 0 ? loose : (bags.length ? 0 : null));
    put('start_packages', bags.length || loose ? bags.reduce(function (a, b) { return a + (+b.parcels || 0); }, 0) + loose : null);
    return { filled: filled, kept: kept };
  }
  // What goes with route_start so the server can log prefilled vs submitted. Null when Hub did not fill anything for this route.
  function record(h, payload) {
    if (!h || !h.applied || !h.capture_id || h.route !== payload.route_name) return null;
    var b = h.bag_ids || [];
    return { capture_id: h.capture_id, captured_at_ct: h.captured_at_ct || '', route_mode: h.route_mode || '', confirmed: true,
      bags_ticked: b.filter(function (id) { return h.ticks[id]; }), bags_unticked: b.filter(function (id) { return !h.ticks[id]; }), caution: (h.cautions || []).join(' ').slice(0, 200),
      prefilled: { totes: h.filled.totes ? h.filled.totes.map(function (t) { return { label: t.label, packages: +t.packages }; }) : undefined,
        start_packages: h.filled.start_packages === undefined ? undefined : +h.filled.start_packages, overflow_count: h.filled.overflow_count === undefined ? undefined : +h.filled.overflow_count } };
  }
  var api = { routeOf: routeOf, entryFor: entryFor, initialTicks: initialTicks, cautions: cautions, fill: fill, record: record, claimed: claimed, sameTotes: sameTotes };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.WTPrefillCore = api;
})(typeof window !== 'undefined' ? window : this);
