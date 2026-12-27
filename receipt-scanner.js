/*! © 2026 Jeffery Watson / Watson Agency LLC. All rights reserved. Proprietary and confidential. */
/* weave-fp: build=v15.8.3-v35d owner=Jeffery Watson / Watson Agency LLC */
/* Weave — in-app receipt camera, edge detection, corner adjustment and perspective correction. */
(function (root) {
  'use strict';
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function fullQuad() { return [{ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 1, y: 1 }, { x: 0, y: 1 }]; }
  function cross(a, b, c) { return (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x); }
  function area(q) {
    var s = 0;
    for (var i = 0; i < q.length; i++) { var a = q[i], b = q[(i + 1) % q.length]; s += a.x * b.y - b.x * a.y; }
    return s / 2;
  }
  function validQuad(q) {
    if (!Array.isArray(q) || q.length !== 4) return false;
    for (var i = 0; i < 4; i++) {
      var p = q[i];
      if (!p || !isFinite(p.x) || !isFinite(p.y) || p.x < 0 || p.x > 1 || p.y < 0 || p.y > 1) return false;
      if (cross(q[i], q[(i + 1) % 4], q[(i + 2) % 4]) <= 0.00001) return false;
    }
    return area(q) >= 0.01;
  }
  function hull(points) {
    var p = points.slice().sort(function (a, b) { return a.x - b.x || a.y - b.y; });
    if (p.length < 3) return p;
    var lo = [], hi = [], i;
    for (i = 0; i < p.length; i++) {
      while (lo.length >= 2 && cross(lo[lo.length - 2], lo[lo.length - 1], p[i]) <= 0) lo.pop();
      lo.push(p[i]);
    }
    for (i = p.length - 1; i >= 0; i--) {
      while (hi.length >= 2 && cross(hi[hi.length - 2], hi[hi.length - 1], p[i]) <= 0) hi.pop();
      hi.push(p[i]);
    }
    lo.pop(); hi.pop(); return lo.concat(hi);
  }
  function quadFromHull(h) {
    if (h.length < 4) return null;
    // Find the largest triangle, then add the point that adds the most area.
    var best = -1, a = 0, b = 1, c = 2, i, j;
    // Limit work for noisy outlines.
    if (h.length > 80) {
      var reduced = [];
      for (i = 0; i < 80; i++) reduced.push(h[Math.floor(i * h.length / 80)]);
      h = reduced;
    }
    var far = function (p, q) { return (p.x - q.x) * (p.x - q.x) + (p.y - q.y) * (p.y - q.y); };
    a = 0;
    for (i = 1; i < h.length; i++) if (h[i].x + h[i].y < h[a].x + h[a].y) a = i;
    b = a;
    for (i = 0; i < h.length; i++) if (far(h[a], h[i]) > far(h[a], h[b])) b = i;
    for (i = 0; i < h.length; i++) {
      var ar = Math.abs(cross(h[a], h[b], h[i]));
      if (ar > best) { best = ar; c = i; }
    }
    var tri = [a, b, c].sort(function (x, y) { return x - y; });
    best = -1; var insert = -1, point = -1;
    for (i = 0; i < 3; i++) {
      var s = tri[i], e = i === 2 ? tri[0] + h.length : tri[i + 1];
      for (j = s + 1; j < e; j++) {
        var v = Math.abs(cross(h[s], h[j % h.length], h[e % h.length]));
        if (v > best) { best = v; insert = i + 1; point = j % h.length; }
      }
    }
    if (point < 0) return null;
    tri.splice(insert, 0, point);
    var q = tri.map(function (k) { return { x: h[k].x, y: h[k].y }; });
    if (area(q) < 0) q.reverse();
    // Start at the corner nearest the top-left, preserving clockwise order.
    var start = 0;
    for (i = 1; i < 4; i++) if (q[i].x + q[i].y < q[start].x + q[start].y) start = i;
    return q.slice(start).concat(q.slice(0, start));
  }
  function otsu(hist, n) {
    var sum = 0, i;
    for (i = 0; i < 256; i++) sum += i * hist[i];
    var w = 0, sb = 0, best = -1, threshold = 127;
    for (i = 0; i < 256; i++) {
      w += hist[i]; if (!w) continue;
      var wf = n - w; if (!wf) break;
      sb += i * hist[i];
      var d = sb / w - (sum - sb) / wf, between = w * wf * d * d;
      if (between > best) { best = between; threshold = i; }
    }
    return threshold;
  }
  function detectEdges(image) {
    var w = image && image.width, h = image && image.height, data = image && image.data;
    if (!w || !h || !data || w < 3 || h < 3) return { found: false, corners: fullQuad() };
    var n = w * h, gray = new Uint8Array(n), grad = new Float32Array(n), hist = new Array(256).fill(0), i, x, y;
    for (i = 0; i < n; i++) {
      gray[i] = Math.round(0.299 * data[i * 4] + 0.587 * data[i * 4 + 1] + 0.114 * data[i * 4 + 2]);
      hist[gray[i]]++;
    }
    for (y = 1; y < h - 1; y++) for (x = 1; x < w - 1; x++) {
      i = y * w + x;
      var gx = -gray[i-w-1] - 2*gray[i-1] - gray[i+w-1] + gray[i-w+1] + 2*gray[i+1] + gray[i+w+1];
      var gy = -gray[i-w-1] - 2*gray[i-w] - gray[i-w+1] + gray[i+w-1] + 2*gray[i+w] + gray[i+w+1];
      grad[i] = Math.min(255, Math.sqrt(gx * gx + gy * gy) / 4);
    }
    var t = otsu(hist, n), thresholds = [t, clamp(t + 25, 0, 250), clamp(t - 25, 0, 250)];
    var bestScore = 0, bestQuad = null;
    thresholds.forEach(function (threshold, ti) {
      if (thresholds.indexOf(threshold) !== ti) return;
      var seen = new Uint8Array(n), queue = new Int32Array(n);
      for (var start = 0; start < n; start++) {
        if (seen[start] || gray[start] <= threshold) continue;
        var head = 0, tail = 0, bright = 0, edge = 0, border = 0;
        var rowsMin = new Int32Array(h).fill(w), rowsMax = new Int32Array(h).fill(-1);
        seen[start] = 1; queue[tail++] = start;
        while (head < tail) {
          var k = queue[head++], px = k % w, py = (k / w) | 0;
          bright += gray[k];
          if (px < rowsMin[py]) rowsMin[py] = px;
          if (px > rowsMax[py]) rowsMax[py] = px;
          if (px === 0 || py === 0 || px === w - 1 || py === h - 1) border++;
          var boundary = false;
          if (px > 0) { var l = k - 1; if (gray[l] > threshold) { if (!seen[l]) { seen[l] = 1; queue[tail++] = l; } } else boundary = true; }
          if (px < w - 1) { var r = k + 1; if (gray[r] > threshold) { if (!seen[r]) { seen[r] = 1; queue[tail++] = r; } } else boundary = true; }
          if (py > 0) { var u = k - w; if (gray[u] > threshold) { if (!seen[u]) { seen[u] = 1; queue[tail++] = u; } } else boundary = true; }
          if (py < h - 1) { var d = k + w; if (gray[d] > threshold) { if (!seen[d]) { seen[d] = 1; queue[tail++] = d; } } else boundary = true; }
          if (boundary) edge += grad[k];
        }
        if (tail < n * 0.06 || tail > n * 0.96) continue;
        var points = [];
        for (var yy = 0; yy < h; yy++) if (rowsMax[yy] >= 0) {
          points.push({ x: rowsMin[yy] / (w - 1), y: yy / (h - 1) });
          if (rowsMax[yy] !== rowsMin[yy]) points.push({ x: rowsMax[yy] / (w - 1), y: yy / (h - 1) });
        }
        var q = quadFromHull(hull(points));
        if (!validQuad(q)) continue;
        var qa = area(q), fill = (tail / n) / qa;
        if (fill < 0.55) continue;
        var score = qa * Math.min(1, fill) * (0.5 + bright / tail / 510) * (1 + Math.min(2, edge / Math.max(1, 2 * (w + h)) / 40));
        score *= 1 / (1 + border / (w + h) * 3);
        if (score > bestScore) { bestScore = score; bestQuad = q; }
      }
    });
    return bestQuad ? { found: true, corners: bestQuad } : { found: false, corners: fullQuad() };
  }

  // Homography from normalized destination coordinates to normalized source coordinates.
  function homography(q) {
    if (!validQuad(q)) throw new Error('Adjust the corners so they do not cross.');
    var dst = fullQuad(), m = [];
    for (var i = 0; i < 4; i++) {
      var u = dst[i].x, v = dst[i].y, x = q[i].x, y = q[i].y;
      m.push([u, v, 1, 0, 0, 0, -x*u, -x*v, x]);
      m.push([0, 0, 0, u, v, 1, -y*u, -y*v, y]);
    }
    for (var c = 0; c < 8; c++) {
      var pivot = c;
      for (var r = c + 1; r < 8; r++) if (Math.abs(m[r][c]) > Math.abs(m[pivot][c])) pivot = r;
      if (Math.abs(m[pivot][c]) < 1e-12) throw new Error('Could not straighten these corners.');
      var tmp = m[c]; m[c] = m[pivot]; m[pivot] = tmp;
      var div = m[c][c];
      for (var k = c; k < 9; k++) m[c][k] /= div;
      for (r = 0; r < 8; r++) if (r !== c) {
        var f = m[r][c];
        for (k = c; k < 9; k++) m[r][k] -= f * m[c][k];
      }
    }
    return m.map(function (row) { return row[8]; }).concat([1]);
  }
  function project(H, u, v) {
    var z = H[6] * u + H[7] * v + H[8];
    return { x: (H[0]*u + H[1]*v + H[2]) / z, y: (H[3]*u + H[4]*v + H[5]) / z };
  }
  function outputSize(q, w, h, max) {
    var dist = function (a, b) { return Math.hypot((a.x-b.x)*(w-1), (a.y-b.y)*(h-1)) + 1; };
    var ow = Math.max(dist(q[0], q[1]), dist(q[3], q[2]));
    var oh = Math.max(dist(q[0], q[3]), dist(q[1], q[2]));
    var k = Math.min(1, (max || 1800) / Math.max(ow, oh));
    return { width: Math.max(1, Math.round(ow*k)), height: Math.max(1, Math.round(oh*k)) };
  }
  function warp(image, q, max) {
    var H = homography(q), w = image.width, h = image.height, size = outputSize(q, w, h, max);
    var ow = size.width, oh = size.height, out = new Uint8ClampedArray(ow * oh * 4), src = image.data;
    for (var y = 0; y < oh; y++) {
      var v = oh === 1 ? 0 : y / (oh - 1);
      for (var x = 0; x < ow; x++) {
        var u = ow === 1 ? 0 : x / (ow - 1);
        var z = H[6]*u + H[7]*v + 1;
        var sx = clamp((H[0]*u + H[1]*v + H[2]) / z, 0, 1) * (w - 1);
        var sy = clamp((H[3]*u + H[4]*v + H[5]) / z, 0, 1) * (h - 1);
        var x0 = Math.floor(sx), y0 = Math.floor(sy), x1 = Math.min(w-1, x0+1), y1 = Math.min(h-1, y0+1);
        var fx = sx-x0, fy = sy-y0, o = (y*ow+x)*4;
        for (var c = 0; c < 3; c++) {
          var top = src[(y0*w+x0)*4+c]*(1-fx) + src[(y0*w+x1)*4+c]*fx;
          var bot = src[(y1*w+x0)*4+c]*(1-fx) + src[(y1*w+x1)*4+c]*fx;
          out[o+c] = top*(1-fy) + bot*fy;
        }
        out[o+3] = 255;
      }
    }
    return { width: ow, height: oh, data: out };
  }
  function enhance(image) {
    var d = image.data, hist = new Uint32Array(256), n = image.width * image.height, i;
    for (i = 0; i < n; i++) hist[Math.round(.299*d[i*4] + .587*d[i*4+1] + .114*d[i*4+2])]++;
    var low = 0, high = 255, sum = 0;
    for (i = 0; i < 256; i++) { sum += hist[i]; if (sum >= n*.02) { low = i; break; } }
    sum = 0;
    for (i = 255; i >= 0; i--) { sum += hist[i]; if (sum >= n*.02) { high = i; break; } }
    var range = Math.max(80, high-low);
    for (i = 0; i < n; i++) for (var c = 0; c < 3; c++) {
      var p = d[i*4+c], stretched = (p-low)*255/range;
      d[i*4+c] = clamp(p*.65 + stretched*.35, 0, 255);
    }
    return image;
  }
  function downloadName(date) {
    var d = date || new Date();
    var parts;
    try {
      parts = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Chicago', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(d);
      var o = {}; parts.forEach(function (p) { o[p.type] = p.value; });
      return 'receipt-' + o.year + '-' + o.month + '-' + o.day + '.jpg';
    } catch (e) { return 'receipt-' + d.toISOString().slice(0,10) + '.jpg'; }
  }
  function saveCopy(blobs) {
    blobs = Array.isArray(blobs) ? blobs : [blobs];
    blobs.forEach(function (blob, i) {
      if (!blob) return;
      var url = URL.createObjectURL(blob), a = document.createElement('a'), name = downloadName();
      if (i) name = name.replace('.jpg', '-' + (i+1) + '.jpg');
      a.href = url; a.download = name; a.hidden = true; document.body.appendChild(a); a.click(); a.remove();
      setTimeout(function () { URL.revokeObjectURL(url); }, 30000);
    });
  }

  var active = null;
  function close() { if (active) active.close(); }
  function gated() {
    var g = document.getElementById('esignModal');
    return !!(g && !g.hidden);
  }
  function openScanner(opts) {
    opts = opts || {};
    close();
    if (gated()) return;
    if (!document.getElementById('receiptScannerCss')) {
      var css = document.createElement('style'); css.id = 'receiptScannerCss';
      css.textContent =
        '#receiptScanner{position:fixed;inset:0;z-index:90000;background:#101820;color:#fff;display:flex;flex-direction:column;padding:env(safe-area-inset-top,0) 0 env(safe-area-inset-bottom,0);font:inherit}' +
        '#receiptScanner[hidden],#receiptScanner [hidden]{display:none!important}' +
        '#receiptScanner *{box-sizing:border-box}#receiptScanner .rs-head{display:flex;align-items:center;justify-content:space-between;padding:12px 16px;gap:8px}' +
        '#receiptScanner h2{margin:0;font-size:1.2rem;color:#fff}#receiptScanner .rs-stage{position:relative;flex:1;min-height:0;display:flex;align-items:center;justify-content:center;padding:12px;overflow:hidden}' +
        '#receiptScanner .rs-frame{position:relative;max-width:100%;max-height:100%;line-height:0;margin:16px}' +
        '#receiptScanner video,#receiptScanner canvas{display:block;max-width:calc(100vw - 56px);max-height:calc(100dvh - 290px);width:auto;height:auto;object-fit:contain}' +
        '#receiptScanner .rs-guide{position:absolute;inset:5% 15%;border:2px solid rgba(255,255,255,.85);border-radius:8px;box-shadow:0 0 0 999px rgba(0,0,0,.18);pointer-events:none}' +
        '#receiptScanner .rs-overlay{position:absolute;inset:0;width:100%;height:100%;max-width:none;max-height:none;touch-action:none}' +
        '#receiptScanner .rs-corner{position:absolute;width:48px;height:48px;min-width:48px;margin:0;padding:0;border:0;background:transparent;transform:translate(-50%,-50%);touch-action:none;cursor:grab;border-radius:50%}' +
        '#receiptScanner .rs-corner:after{content:"";position:absolute;inset:12px;border:3px solid #fff;background:#1769aa;border-radius:50%;box-shadow:0 1px 5px #000}' +
        '#receiptScanner .rs-corner:focus-visible{outline:3px solid #ffda44}' +
        '#receiptScanner .rs-foot{padding:10px 16px 18px;text-align:center;background:#101820}' +
        '#receiptScanner .rs-msg{font-size:.95rem;margin:0 0 12px;color:#fff;min-height:1.3em}' +
        '#receiptScanner .rs-actions{display:flex;flex-wrap:wrap;justify-content:center;align-items:center;gap:8px;max-width:560px;margin:auto}' +
        '#receiptScanner button{font:inherit;min-height:44px;padding:10px 14px;border-radius:10px;border:1px solid #718096;background:#263444;color:#fff;width:auto;cursor:pointer}' +
        '#receiptScanner button.rs-primary{background:#fff;color:#101820;font-weight:700;border-color:#fff}' +
        '#receiptScanner button.rs-capture{width:100%;max-width:360px;min-height:60px;font-size:1.15rem}' +
        '#receiptScanner button:disabled{opacity:.45;cursor:default}' +
        '#receiptScanner button.rs-corner{padding:0;border:0;background:transparent}';
      document.head.appendChild(css);
    }
    var previousFocus = document.activeElement;
    var el = document.createElement('div'); el.id = 'receiptScanner'; el.setAttribute('role','dialog'); el.setAttribute('aria-modal','true'); el.setAttribute('aria-label','Scan receipt');
    el.innerHTML = '<div class="rs-head"><h2>Scan receipt</h2><button type="button" data-rs="torch" hidden>Turn on flash</button><button type="button" data-rs="cancel">Cancel</button></div>' +
      '<div class="rs-stage"><div class="rs-frame"><video autoplay playsinline muted></video><canvas class="rs-photo" hidden></canvas><div class="rs-guide"></div><canvas class="rs-overlay" hidden></canvas></div></div>' +
      '<div class="rs-foot"><p class="rs-msg" role="status" aria-live="polite">Starting camera…</p><div class="rs-actions"></div></div>';
    document.body.appendChild(el);
    var video = el.querySelector('video'), photo = el.querySelector('.rs-photo'), overlay = el.querySelector('.rs-overlay'), guide = el.querySelector('.rs-guide');
    var frame = el.querySelector('.rs-frame'), msg = el.querySelector('.rs-msg'), actions = el.querySelector('.rs-actions'), torchBtn = el.querySelector('[data-rs="torch"]');
    var stream = null, closed = false, generation = 0, corners = fullQuad(), handles = [], dragging = -1, torch = false, mode = 'camera', queue = [], busy = false;
    var gallery = document.createElement('input'), native = document.createElement('input');
    gallery.type = native.type = 'file'; gallery.accept = native.accept = 'image/*';
    gallery.multiple = true; native.setAttribute('capture','environment');
    gallery.hidden = native.hidden = true; gallery.id = 'receiptScannerGallery'; native.id = 'receiptScannerNative';
    el.appendChild(gallery); el.appendChild(native);

    function stop() {
      generation++;
      if (stream) { stream.getTracks().forEach(function (tr) { try { tr.stop(); } catch (e) {} }); stream = null; }
      video.srcObject = null; torch = false; torchBtn.hidden = true; torchBtn.textContent = 'Turn on flash';
    }
    function finish() {
      if (closed) return;
      closed = true; stop();
      document.removeEventListener('keydown', keydown, true);
      document.removeEventListener('visibilitychange', visibility);
      window.removeEventListener('pagehide', finish);
      if (observer) observer.disconnect();
      el.remove(); active = null;
      try { if (previousFocus && previousFocus.focus) previousFocus.focus({preventScroll:true}); } catch (e) {}
    }
    var observer = null;
    if (window.MutationObserver) {
      observer = new MutationObserver(function () { if (gated()) finish(); });
      observer.observe(document.body, {subtree:true, attributes:true, attributeFilter:['hidden'], childList:true});
    }
    active = { close: finish };
    function keydown(ev) {
      if (ev.key === 'Escape') { ev.preventDefault(); ev.stopImmediatePropagation(); finish(); }
      else if (ev.key === 'Tab') {
        var list = Array.prototype.filter.call(el.querySelectorAll('button'), function (b) { return !b.disabled && b.offsetParent !== null; });
        if (!list.length) return;
        if (ev.shiftKey && document.activeElement === list[0]) { ev.preventDefault(); list[list.length-1].focus(); }
        else if (!ev.shiftKey && document.activeElement === list[list.length-1]) { ev.preventDefault(); list[0].focus(); }
      }
    }
    function visibility() {
      if (document.hidden && mode === 'camera' && stream) {
        stop(); fallback('Camera paused. Use the phone camera or pick from photos.', false);
      }
    }
    document.addEventListener('keydown', keydown, true);
    document.addEventListener('visibilitychange', visibility);
    window.addEventListener('pagehide', finish);

    function button(label, action, cls) {
      var b = document.createElement('button'); b.type = 'button'; b.textContent = label; b.dataset.rs = action;
      if (cls) b.className = cls;
      b.addEventListener('click', function () { act(action); });
      actions.appendChild(b); return b;
    }
    function clearHandles() { handles.forEach(function (h) { h.remove(); }); handles = []; dragging = -1; }
    function fallback(text, launch) {
      mode = 'fallback'; video.hidden = true; photo.hidden = true; overlay.hidden = true; guide.hidden = true; clearHandles();
      msg.textContent = text; actions.innerHTML = '';
      button('Use phone camera','native','rs-primary rs-capture');
      button('Pick from photos','gallery');
      if (launch) { try { native.click(); } catch (e) {} }
    }
    function startCamera() {
      stop(); clearHandles(); mode = 'camera';
      photo.hidden = true; overlay.hidden = true; video.hidden = false; guide.hidden = false;
      actions.innerHTML = '';
      var capture = button('Capture','capture','rs-primary rs-capture'); capture.disabled = true;
      button('Pick from photos','gallery');
      var md = navigator.mediaDevices;
      if (!md || typeof md.getUserMedia !== 'function') {
        fallback('Live camera is not available here. Use your phone camera or pick from photos.', true); return;
      }
      msg.textContent = 'Starting camera…';
      var gen = generation;
      var promise;
      try { promise = md.getUserMedia({video:{facingMode:{ideal:'environment'},width:{ideal:1920}}}); }
      catch (e) { fallback('Could not open the live camera. Use your phone camera or pick from photos.', true); return; }
      Promise.resolve(promise).then(function (s) {
        if (closed || gen !== generation) { s.getTracks().forEach(function (tr) { tr.stop(); }); return; }
        stream = s; video.srcObject = s;
        var track = s.getVideoTracks()[0];
        try {
          var caps = track && track.getCapabilities ? track.getCapabilities() : {};
          torchBtn.hidden = !caps.torch;
        } catch (e) { torchBtn.hidden = true; }
        var ready = function () {
          if (closed || gen !== generation) return;
          capture.disabled = !(video.videoWidth && video.videoHeight);
          msg.textContent = 'Place the whole receipt inside the frame.';
        };
        video.onloadedmetadata = ready;
        var play = video.play(); if (play && play.catch) play.catch(function () {});
        if (video.readyState >= 1) ready();
      }, function () {
        if (closed || gen !== generation) return;
        fallback('Camera access was denied or is unavailable. Use your phone camera or pick from photos.', true);
      });
    }
    function draw() {
      var rect = photo.getBoundingClientRect();
      var w = Math.max(1, Math.round(rect.width)), h = Math.max(1, Math.round(rect.height));
      if (overlay.width !== w || overlay.height !== h) { overlay.width = w; overlay.height = h; }
      var c = overlay.getContext('2d'); c.clearRect(0,0,w,h);
      c.fillStyle = 'rgba(0,0,0,.35)'; c.beginPath(); c.rect(0,0,w,h);
      corners.forEach(function (p,i) { if (!i) c.moveTo(p.x*w,p.y*h); else c.lineTo(p.x*w,p.y*h); });
      c.closePath(); c.fill('evenodd');
      c.beginPath(); corners.forEach(function (p,i) { if (!i) c.moveTo(p.x*w,p.y*h); else c.lineTo(p.x*w,p.y*h); }); c.closePath();
      c.strokeStyle = validQuad(corners) ? '#62d6ff' : '#ff6b6b'; c.lineWidth = 2; c.stroke();
      handles.forEach(function (b,i) { b.style.left = (corners[i].x*100)+'%'; b.style.top = (corners[i].y*100)+'%'; });
      var use = actions.querySelector('[data-rs="use"]'); if (use) use.disabled = busy || !validQuad(corners);
    }
    function move(ev) {
      if (dragging < 0 || busy) return;
      var rect = photo.getBoundingClientRect(); if (!rect.width || !rect.height) return;
      corners[dragging] = {x:clamp((ev.clientX-rect.left)/rect.width,0,1),y:clamp((ev.clientY-rect.top)/rect.height,0,1)};
      draw();
    }
    function showImage(canvas) {
      stop(); clearHandles(); mode = 'adjust'; busy = false;
      photo.width = canvas.width; photo.height = canvas.height;
      photo.getContext('2d').drawImage(canvas,0,0);
      video.hidden = true; photo.hidden = false; guide.hidden = true; overlay.hidden = false;
      var small = document.createElement('canvas'), k = Math.min(1,240/Math.max(canvas.width,canvas.height));
      small.width = Math.max(3,Math.round(canvas.width*k)); small.height = Math.max(3,Math.round(canvas.height*k));
      var sc = small.getContext('2d'); sc.drawImage(canvas,0,0,small.width,small.height);
      var found = detectEdges(sc.getImageData(0,0,small.width,small.height));
      corners = found.corners.map(function (p) { return {x:p.x,y:p.y}; });
      msg.textContent = found.found ? 'Check the corners. Drag any corner if part of the receipt is cut off.' : 'Edges were not clear. Drag the corners or use the full photo.';
      actions.innerHTML = '';
      button('Use scan','use','rs-primary');
      button('Adjust corners','adjust');
      button('Use full photo','full');
      button('Retake','retake');
      ['Top left','Top right','Bottom right','Bottom left'].forEach(function (name,i) {
        var b = document.createElement('button'); b.type='button'; b.className='rs-corner'; b.dataset.corner=String(i); b.setAttribute('aria-label',name+' corner');
        b.addEventListener('pointerdown',function(ev){ if(busy)return; ev.preventDefault(); dragging=i; try{b.setPointerCapture(ev.pointerId);}catch(e){} });
        b.addEventListener('pointermove',function(ev){ if(dragging===i){ev.preventDefault();move(ev);} });
        b.addEventListener('pointerup',function(ev){ if(dragging===i){move(ev);dragging=-1;} });
        b.addEventListener('pointercancel',function(){dragging=-1;});
        b.addEventListener('touchstart',function(ev){if(busy)return;ev.preventDefault();dragging=i;},{passive:false});
        b.addEventListener('touchmove',function(ev){if(dragging===i&&ev.touches.length){ev.preventDefault();move(ev.touches[0]);}},{passive:false});
        b.addEventListener('touchend',function(ev){if(dragging===i){ev.preventDefault();if(ev.changedTouches.length)move(ev.changedTouches[0]);dragging=-1;}},{passive:false});
        b.addEventListener('touchcancel',function(){dragging=-1;});
        b.addEventListener('keydown',function(ev){
          var delta={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[ev.key];
          if(!delta||busy)return;ev.preventDefault();
          var step=ev.shiftKey?.02:.005;
          corners[i]={x:clamp(corners[i].x+delta[0]*step,0,1),y:clamp(corners[i].y+delta[1]*step,0,1)};draw();
        });
        frame.appendChild(b); handles.push(b);
      });
      draw();
      requestAnimationFrame(function(){if(!closed&&mode==='adjust')draw();});
    }
    function loadFile(file) {
      return new Promise(function(resolve,reject){
        var url=URL.createObjectURL(file), im=new Image();
        im.onload=function(){
          try{
            var w=im.naturalWidth||im.width,h=im.naturalHeight||im.height;
            if(!w||!h)throw new Error('That photo could not be read.');
            var k=Math.min(1,2000/Math.max(w,h)),c=document.createElement('canvas');
            c.width=Math.max(1,Math.round(w*k));c.height=Math.max(1,Math.round(h*k));
            c.getContext('2d').drawImage(im,0,0,c.width,c.height);resolve(c);
          }catch(e){reject(e);}finally{URL.revokeObjectURL(url);}
        };
        im.onerror=function(){URL.revokeObjectURL(url);reject(new Error('That file is not a photo this phone can read.'));};
        im.src=url;
      });
    }
    function nextFile() {
      if(!queue.length){finish();return;}
      var file=queue.shift();
      stop();
      loadFile(file).then(function(c){if(!closed)showImage(c);},function(e){
        if(closed)return;
        fallback(e.message||'Could not read that photo.',false);
      });
    }
    function picked(input) {
      var files=input.files?Array.prototype.slice.call(input.files):[];
      input.value='';
      if(!files.length||closed)return;
      queue=files.slice(0,Math.max(1,opts.remaining||1));nextFile();
    }
    gallery.addEventListener('change',function(){picked(gallery);});
    native.addEventListener('change',function(){picked(native);});
    function blob(c,q){return new Promise(function(resolve,reject){c.toBlob(function(b){if(b)resolve(b);else reject(new Error('Could not save that scan.'));},'image/jpeg',q);});}
    function scaled(c,max){
      var k=Math.min(1,max/Math.max(c.width,c.height)),o=document.createElement('canvas');
      o.width=Math.max(1,Math.round(c.width*k));o.height=Math.max(1,Math.round(c.height*k));
      o.getContext('2d').drawImage(c,0,0,o.width,o.height);return o;
    }
    function use(full) {
      if(busy||mode!=='adjust')return;
      var q=full?fullQuad():corners;
      if(!validQuad(q)){msg.textContent='Adjust the corners so they do not cross.';return;}
      busy=true;msg.textContent='Saving scan…';
      Array.prototype.forEach.call(actions.querySelectorAll('button'),function(b){b.disabled=true;});
      setTimeout(function(){
        if(closed)return;
        try{
          var src=photo.getContext('2d').getImageData(0,0,photo.width,photo.height);
          var result=enhance(warp(src,q,1800)),c=document.createElement('canvas');
          c.width=result.width;c.height=result.height;
          var out=c.getContext('2d').createImageData(c.width,c.height);out.data.set(result.data);c.getContext('2d').putImageData(out,0,0);
          blob(scaled(c,1600),.85).then(function(b){
            if(closed)return;
            if(gated()){finish();return;}
            return Promise.resolve(opts.onScan({upload:b,ocrCanvas:c,thumb:scaled(c,240).toDataURL('image/jpeg',.6)})).then(function(){
              if(closed)return;
              if(queue.length)nextFile();else finish();
            });
          }).catch(function(e){failed(e);});
        }catch(e){failed(e);}
      },20);
    }
    function failed(e){
      busy=false;msg.textContent=(e&&e.message)||'Could not save that scan.';
      Array.prototype.forEach.call(actions.querySelectorAll('button'),function(b){b.disabled=false;});draw();
    }
    function act(a){
      if(closed||busy)return;
      if(a==='capture'){
        if(!video.videoWidth||!video.videoHeight)return;
        var k=Math.min(1,2000/Math.max(video.videoWidth,video.videoHeight)),c=document.createElement('canvas');
        c.width=Math.round(video.videoWidth*k);c.height=Math.round(video.videoHeight*k);
        c.getContext('2d').drawImage(video,0,0,c.width,c.height);showImage(c);
      }else if(a==='gallery'){gallery.value='';gallery.click();}
      else if(a==='native'){native.value='';native.click();}
      else if(a==='adjust'){msg.textContent='Drag the four corners to include the whole receipt.';if(handles[0])handles[0].focus({preventScroll:true});}
      else if(a==='full')use(true);
      else if(a==='use')use(false);
      else if(a==='retake')startCamera();
    }
    el.querySelector('[data-rs="cancel"]').addEventListener('click',finish);
    torchBtn.addEventListener('click',function(){
      if(!stream)return;
      var track=stream.getVideoTracks()[0],next=!torch;
      try{
        Promise.resolve(track.applyConstraints({advanced:[{torch:next}]})).then(function(){
          torch=next;torchBtn.textContent=torch?'Turn off flash':'Turn on flash';
        },function(){msg.textContent='Flash is not available.';});
      }catch(e){msg.textContent='Flash is not available.';}
    });
    var resize=function(){if(closed){window.removeEventListener('resize',resize);return;}if(mode==='adjust')draw();};
    window.addEventListener('resize',resize);
    if(opts.gallery){
      fallback('Pick a receipt photo.',false);
      try{gallery.click();}catch(e){}
    }else startCamera();
    el.querySelector('[data-rs="cancel"]').focus({preventScroll:true});
  }
  var api={detectEdges:detectEdges,validQuad:validQuad,fullQuad:fullQuad,homography:homography,project:project,warp:warp,enhance:enhance,outputSize:outputSize,downloadName:downloadName,saveCopy:saveCopy,open:openScanner,close:close};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;
  root.WTReceiptScanner=api;
})(typeof window!=='undefined'?window:globalThis);
