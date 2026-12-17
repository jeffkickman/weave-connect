/* © 2026 Jeffery Watson / Watson Agency LLC. All rights reserved. Proprietary and confidential. */
/* weave-fp: build=v15.7-v34 owner=Jeffery Watson / Watson Agency LLC */
/* Weave v34 (staged) — Crew hat (Jeff, Dec 16): for hourly and office staff. My hours this week, Past punches, Request an hour fix,
   Receipts (Scan receipt) and Today's tasks. No separate clock hat: the My Time bar stays pinned above every hat. */
(function () {
  'use strict';
  var A = window.WTApp; if (!A) return;
  function mode() { return A.mode ? A.mode() : ''; }
  function app() { return document.getElementById('app'); }
  function box(id, before) {
    var b = document.getElementById(id);
    if (!b) { b = document.createElement('section'); b.className = 'card'; b.id = id; if (before && before.parentNode) before.parentNode.insertBefore(b, before); else app().appendChild(b); }
    return b;
  }
  function draw() {
    var on = mode() === 'crew' && A.currentScreen && (A.currentScreen() === 'app' || A.currentScreen() === 'admin');
    var week = document.getElementById('week'), hist = document.getElementById('history');
    var top = document.getElementById('crewBox'), tasks = document.getElementById('crewTasks');
    if (!on) { if (top) top.hidden = true; if (tasks) tasks.hidden = true; return; }
    if (!app() || !week) return;
    top = box('crewBox', week);
    top.hidden = false;
    if (!top.dataset.built) {
      top.dataset.built = '1';
      top.innerHTML = '<h2 style="margin-top:0">Crew</h2><div class="crew-row">' +
        '<button type="button" class="ghost" id="crewScan">Scan receipt</button>' +
        '<button type="button" class="ghost" id="crewFix">Request an hour fix</button></div>';
    }
    var h = week.querySelector('h2'); if (h && h.textContent !== 'My hours this week') h.textContent = 'My hours this week';
    var hh = hist && hist.querySelector('h2'); if (hh && hh.textContent !== 'Past punches') hh.textContent = 'Past punches';
    if (hist) {
      tasks = document.getElementById('crewTasks');
      if (!tasks) { tasks = document.createElement('section'); tasks.className = 'card'; tasks.id = 'crewTasks'; hist.parentNode.insertBefore(tasks, hist.nextSibling);
        tasks.innerHTML = '<h2>Today\'s tasks</h2><p class="muted" id="crewTasksEmpty">No tasks for today.</p>'; }
      tasks.hidden = false;
    }
  }
  document.addEventListener('click', function (ev) {
    var id = ev.target && ev.target.id;
    if (id === 'crewScan') { var b = document.querySelector('[data-card="open"]'); if (b) { b.hidden = false; b.click(); } }
    if (id === 'crewFix') {
      var w = document.getElementById('week'); if (!w) return;
      var f = document.getElementById('hourFixes'); (f && f.children.length ? f : w).scrollIntoView({ behavior: 'smooth', block: 'start' });
      var inp = f && f.querySelector('input,select,button'); if (inp) try { inp.focus({ preventScroll: true }); } catch (x) {}
    }
  });
  A.on('render', function () { setTimeout(draw, 0); });
})();
