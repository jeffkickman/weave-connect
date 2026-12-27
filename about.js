/*! © 2026 Jeffery Watson / Watson Agency LLC. All rights reserved. Proprietary and confidential. */
/* weave-fp: build=v15.8.2-v35c owner=Jeffery Watson / Watson Agency LLC */
/* About Weave, creator credit, ownership notices. No secrets here. */
(function () {
  'use strict';
  var COPY = '\u00a9 2026 Jeffery Watson \u00b7 Watson Agency LLC \u00b7 All rights reserved';
  if (!window.__weaveNotice) {
    window.__weaveNotice = 1;
    try { console.log('%cWeave\u2122 is proprietary software \u00a9 2026 Jeffery Watson / Watson Agency LLC. Copying, reverse engineering or unauthorized access is prohibited.', 'color:#0B1F3A;background:#C4A35A;font-weight:700;padding:4px 8px;border-radius:4px'); } catch (x) {}
  }
  var css = document.createElement('style');
  css.textContent = '.wv-foot{font-size:.72rem;color:#5c6570;text-align:center;margin:.8rem 0 .2rem;line-height:1.45}.wv-foot p{margin:.1rem 0}' +
    '.wv-about-link{background:none;border:0;padding:0;margin:0;font:inherit;color:inherit;text-decoration:underline;cursor:pointer;width:auto}' +
    '#aboutWeave{position:fixed;inset:0;background:rgba(11,31,58,.45);z-index:80;display:flex;align-items:center;justify-content:center;padding:1rem}#aboutWeave[hidden]{display:none}' +
    '#aboutWeave .aw{background:#fff;color:#1a1a1a;border-radius:14px;max-width:24rem;width:100%;padding:1.1rem 1.2rem;box-shadow:0 10px 30px rgba(0,0,0,.25)}#aboutWeave h2{margin:.1rem 0 .6rem}#aboutWeave p{margin:.45rem 0;font-size:.92rem}' +
    '#aboutWeave ul{margin:.3rem 0 .5rem;padding-left:1.1rem;font-size:.88rem;color:#5c6570}#aboutWeave .aw-close{margin-top:.6rem;width:100%}';
  document.head.appendChild(css);

  var dlg = document.createElement('div'); dlg.id = 'aboutWeave'; dlg.hidden = true; dlg.setAttribute('role', 'dialog'); dlg.setAttribute('aria-modal', 'true'); dlg.setAttribute('aria-labelledby', 'awTitle');
  dlg.innerHTML = '<div class="aw"><h2 id="awTitle">About Weave\u2122</h2>' +
    '<p>Weave was created by Jeffery Watson, Watson Agency LLC.</p>' +
    '<p>\u00a9 2026 Jeffery Watson \u00b7 Watson Agency LLC</p>' +
    '<p>Weave\u2122 and its Hats design are proprietary to Watson Agency LLC. All rights reserved.</p>' +
    '<ul><li>Weave\u2122</li><li>Weave Hats\u2122</li><li>Weave Time\u2122</li><li>Weave Connect\u2122</li><li>Weave Neighbors\u2122</li></ul>' +
    '<p class="muted" style="font-size:.8rem">Build v15.8.2 \u00b7 phone v35c</p>' +
    '<button type="button" class="navy aw-close" id="awClose">Close</button></div>';
  document.body.appendChild(dlg);
  function openAbout() { dlg.hidden = false; var m = document.getElementById('hatMenu'); if (m) m.hidden = true; document.querySelectorAll('details.menu[open]').forEach(function (d) { d.open = false; }); }
  function closeAbout() { dlg.hidden = true; }
  dlg.addEventListener('click', function (ev) { if (ev.target === dlg || ev.target.id === 'awClose') closeAbout(); });
  document.addEventListener('keydown', function (ev) { if (ev.key === 'Escape' && !dlg.hidden) closeAbout(); });

  function link(label) { var b = document.createElement('button'); b.type = 'button'; b.className = 'wv-about-link'; b.textContent = label || 'About Weave'; b.addEventListener('click', openAbout); return b; }
  function foot(cls) { var d = document.createElement('div'); d.className = 'wv-foot ' + (cls || ''); d.innerHTML = '<p>Created by Jeffery Watson</p><p>' + COPY + '</p><p></p>'; d.lastChild.appendChild(link()); return d; }

  // Sign-in screen
  var login = document.getElementById('login');
  if (login) {
    var au = document.createElement('p'); au.className = 'muted'; au.id = 'authOnly'; au.style.cssText = 'font-size:.75rem;text-align:center;margin:.5rem 0 0'; au.textContent = 'Authorized users only.';
    login.appendChild(au);
    login.appendChild(foot('wv-login-foot'));
  }
  var h1 = document.querySelector('header strong');
  // Sign-in title gets the TM mark; work screens keep the plain header.
  function titleMark() { if (!h1) return; var onLogin = login && !login.hidden; if (onLogin && h1.textContent === 'WEAVE') h1.textContent = 'Weave\u2122'; }
  if (window.MutationObserver && h1) new MutationObserver(titleMark).observe(h1, { childList: true, characterData: true, subtree: true });
  if (login && window.MutationObserver) new MutationObserver(titleMark).observe(login, { attributes: true, attributeFilter: ['hidden'] });
  setTimeout(titleMark, 0);

  // More menu entry
  var menu = document.querySelector('details.menu > div');
  if (menu) { var b = document.createElement('button'); b.type = 'button'; b.className = 'ghost'; b.id = 'aboutOpen'; b.textContent = 'About Weave'; b.addEventListener('click', openAbout); menu.appendChild(b); }
  // Help footer line (bottom of the app)
  var main = document.querySelector('main'); if (main) main.appendChild(foot('wv-help-foot'));

  // Hat dropdown entry
  function hatAbout() {
    var hm = document.getElementById('hatMenu'); if (!hm || hm.querySelector('#hatAbout')) return;
    var b = document.createElement('button'); b.type = 'button'; b.id = 'hatAbout'; b.className = 'hat-opt'; b.textContent = 'About Weave';
    b.style.borderTop = '1px solid #eee8dc'; b.addEventListener('click', function (ev) { ev.stopPropagation(); openAbout(); }); hm.appendChild(b);
  }
  var hm = document.getElementById('hatMenu');
  if (hm && window.MutationObserver) new MutationObserver(hatAbout).observe(hm, { childList: true });
  hatAbout();
  window.WTAbout = { open: openAbout };
})();
