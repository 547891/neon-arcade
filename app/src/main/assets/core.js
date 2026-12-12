/* Arena core engine: canvas scaling, input, audio, storage, UI helpers, scene manager */
(function (global) {
  'use strict';

  var VW = 960, VH = 540;

  // ---------- Math helpers ----------
  function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }
  function rand(a, b) { return a + Math.random() * (b - a); }
  function randi(a, b) { return Math.floor(rand(a, b + 1)); }
  function dist2(x1, y1, x2, y2) { var dx = x1 - x2, dy = y1 - y2; return dx * dx + dy * dy; }

  // ---------- Storage ----------
  var save = {
    get: function (k, d) {
      try { var v = localStorage.getItem('arena_' + k); return v === null ? d : v; }
      catch (e) { return d; }
    },
    set: function (k, v) { try { localStorage.setItem('arena_' + k, String(v)); } catch (e) {} },
    best: function (k, v) {
      var b = parseInt(this.get('best_' + k, '0'), 10) || 0;
      if (v > b) { this.set('best_' + k, v); return v; }
      return b;
    },
    getBest: function (k) { return parseInt(this.get('best_' + k, '0'), 10) || 0; }
  };

  // ---------- Audio ----------
  var AC = global.AudioContext || global.webkitAudioContext, actx = null;
  function unlockAudio() {
    if (AC && !actx) { try { actx = new AC(); } catch (e) {} }
    if (actx && actx.state === 'suspended') { try { actx.resume(); } catch (e) {} }
  }
  function sfx(freq, dur, type, vol, slide) {
    if (!actx) return;
    try {
      var o = actx.createOscillator(), g = actx.createGain(), t = actx.currentTime;
      o.type = type || 'square';
      o.frequency.setValueAtTime(freq, t);
      if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t + dur);
      g.gain.setValueAtTime(vol || 0.05, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(g); g.connect(actx.destination);
      o.start(t); o.stop(t + dur + 0.02);
    } catch (e) {}
  }
  function tone(freq, dur, vol) { sfx(freq, dur, 'sine', vol || 0.06); }

  // ---------- WebGL 3D (Three.js) ----------
  var glCanvas = null, renderer = null, threeOK = false, hudMode = false;
  var glResizeCbs = [];
  function initGL(cv) {
    glCanvas = cv;
    if (!global.THREE) { console.warn('THREE not loaded'); return; }
    try {
      renderer = new THREE.WebGLRenderer({ canvas: cv, antialias: true, alpha: false, powerPreference: 'high-performance' });
      renderer.setPixelRatio(Math.min(global.devicePixelRatio || 1, 1.5));
      renderer.shadowMap.enabled = true;
      renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      if (THREE.sRGBEncoding !== undefined) renderer.outputEncoding = THREE.sRGBEncoding;
      threeOK = true;
    } catch (e) { console.error('WebGL init failed:', e && e.message); renderer = null; }
    resizeGL();
    global.addEventListener('resize', resizeGL);
  }
  function resizeGL() {
    if (!renderer) return;
    var w = global.innerWidth || 960, h = global.innerHeight || 540;
    renderer.setSize(w, h, false);
    for (var i = 0; i < glResizeCbs.length; i++) { try { glResizeCbs[i](w, h); } catch (e) {} }
  }
  function render3D(scene, camera) {
    if (!renderer || !scene || !camera) return;
    try { renderer.render(scene, camera); } catch (e) { console.error('render3D:', e && e.message); }
  }
  function set3D(on) {
    hudMode = !!on;
    if (glCanvas) glCanvas.style.display = on ? 'block' : 'none';
  }
  // 清透明底，仅重设变换 —— 用于 3D 场景之上的 HUD（露出底层 WebGL）
  function beginHUD() {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.setTransform(scale, 0, 0, scale, ox, oy);
  }

  // ---------- Canvas / view ----------
  var canvas, ctx, scale = 1, ox = 0, oy = 0, dpr = 1;
  var resizeCbs = [];
  function resize() {
    if (!canvas) return;
    dpr = Math.min(global.devicePixelRatio || 1, 2);
    var ww = global.innerWidth || 960, hh = global.innerHeight || 540;
    canvas.width = Math.floor(ww * dpr);
    canvas.height = Math.floor(hh * dpr);
    canvas.style.width = ww + 'px';
    canvas.style.height = hh + 'px';
    scale = Math.min(canvas.width / VW, canvas.height / VH);
    ox = (canvas.width - VW * scale) / 2;
    oy = (canvas.height - VH * scale) / 2;
    for (var i = 0; i < resizeCbs.length; i++) resizeCbs[i]();
  }
  function init(cv) {
    canvas = cv; ctx = canvas.getContext('2d');
    global.addEventListener('resize', resize);
    resize();
  }
  function toLogic(clientX, clientY) {
    return { x: (clientX * dpr - ox) / scale, y: (clientY * dpr - oy) / scale };
  }
  function begin() {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#05060f';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.setTransform(scale, 0, 0, scale, ox, oy);
  }

  // ---------- Input ----------
  var input = {
    keys: {}, pressed: {},
    pointer: { x: 0, y: 0, down: false, pressed: false, released: false }
  };
  function initInput() {
    global.addEventListener('keydown', function (e) {
      var k = (e.key || '').toLowerCase();
      if (!input.keys[k]) input.pressed[k] = true;
      input.keys[k] = true;
      if (['arrowleft', 'arrowright', 'arrowup', 'arrowdown', ' ', 'spacebar'].indexOf(k) >= 0 && e.preventDefault) e.preventDefault();
      unlockAudio();
    });
    global.addEventListener('keyup', function (e) { input.keys[(e.key || '').toLowerCase()] = false; });
    function pos(e) {
      var t = (e.touches && e.touches[0]) || (e.changedTouches && e.changedTouches[0]) || e;
      if (t && typeof t.clientX === 'number') {
        var p = toLogic(t.clientX, t.clientY);
        input.pointer.x = p.x; input.pointer.y = p.y;
      }
    }
    canvas.addEventListener('touchstart', function (e) { pos(e); input.pointer.down = true; input.pointer.pressed = true; unlockAudio(); if (e.cancelable) e.preventDefault(); }, { passive: false });
    canvas.addEventListener('touchmove', function (e) { pos(e); if (e.cancelable) e.preventDefault(); }, { passive: false });
    canvas.addEventListener('touchend', function (e) { pos(e); input.pointer.down = false; input.pointer.released = true; if (e.cancelable) e.preventDefault(); }, { passive: false });
    canvas.addEventListener('touchcancel', function (e) { input.pointer.down = false; input.pointer.released = true; });
    canvas.addEventListener('mousedown', function (e) { pos(e); input.pointer.down = true; input.pointer.pressed = true; unlockAudio(); });
    canvas.addEventListener('mousemove', function (e) { if (input.pointer.down) pos(e); });
    global.addEventListener('mouseup', function () { input.pointer.down = false; input.pointer.released = true; });
  }
  function keyDown(k) { return !!input.keys[k]; }
  function keyPress(k) { return !!input.pressed[k]; }
  function anyKey() { for (var k in input.pressed) if (input.pressed[k]) return true; return input.pointer.pressed; }
  function inRect(x, y, w, h) {
    var p = input.pointer;
    return p.x >= x && p.x <= x + w && p.y >= y && p.y <= y + h;
  }
  function hit(x, y, w, h, usePress) {
    return inRect(x, y, w, h) && (usePress ? input.pointer.pressed : input.pointer.down);
  }
  function endFrame() {
    input.pressed = {};
    input.pointer.pressed = false;
    input.pointer.released = false;
  }

  // ---------- Draw helpers ----------
  function text(str, x, y, size, color, align, weight) {
    ctx.font = (weight || '700') + ' ' + size + 'px system-ui,-apple-system,"Microsoft YaHei",sans-serif';
    ctx.textAlign = align || 'left';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = color || '#fff';
    ctx.fillText(str, x, y);
  }
  function roundRect(x, y, w, h, r, fill, stroke, lw) {
    r = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
    if (stroke) { ctx.lineWidth = lw || 2; ctx.strokeStyle = stroke; ctx.stroke(); }
  }
  function panel(x, y, w, h, fill, stroke) {
    roundRect(x, y, w, h, 18, fill || 'rgba(8,14,34,.92)', stroke || 'rgba(120,170,255,.35)', 2);
  }
  // Draw a button; returns true when tapped this frame
  function button(x, y, w, h, label, opts) {
    opts = opts || {};
    var hot = hit(x, y, w, h, true) || (opts.key && keyPress(opts.key));
    var hover = inRect(x, y, w, h) && input.pointer.down;
    var bg = hover ? (opts.activeFill || 'rgba(56,189,248,.42)') : (opts.fill || 'rgba(56,189,248,.2)');
    var bd = opts.border || '#38bdf8';
    roundRect(x, y, w, h, opts.radius || 26, bg, bd, 2);
    text(label, x + w / 2, y + h / 2 + 1, opts.size || 22, opts.color || '#fff', 'center', '800');
    return hot;
  }
  function progressBar(x, y, w, h, pct, color, bg) {
    roundRect(x, y, w, h, h / 2, bg || 'rgba(255,255,255,.12)');
    var fw = Math.max(0, Math.min(1, pct)) * w;
    if (fw > 1) roundRect(x, y, fw, h, h / 2, color || '#22d3ee');
  }

  // ---------- 3D helper: shared geometry/material caches + model builders ----------
  var geoCache = {}, matCache = {};
  function boxGeo(w, h, d) { var k = 'b' + w + '_' + h + '_' + d; return geoCache[k] || (geoCache[k] = new THREE.BoxGeometry(w, h, d)); }
  function standard(color, opts) {
    opts = opts || {};
    var k = 'm' + color + '_' + (opts.emissive || 0) + '_' + (opts.rough || .7) + '_' + (opts.metal || .1) + '_' + (opts.flat ? 1 : 0);
    if (matCache[k]) return matCache[k];
    var m = new THREE.MeshStandardMaterial({
      color: color, roughness: opts.rough === undefined ? .7 : opts.rough,
      metalness: opts.metal === undefined ? .1 : opts.metal,
      flatShading: !!opts.flat
    });
    if (opts.emissive) { m.emissive = new THREE.Color(opts.emissive); m.emissiveIntensity = opts.ei || .6; }
    if (opts.transparent) { m.transparent = true; m.opacity = opts.opacity === undefined ? .6 : opts.opacity; }
    return (matCache[k] = m);
  }
  // 造一个带描边发光感的基础网格（几何体+材质），可传 parent
  function mesh(geo, mat, x, y, z, parent) {
    var m = new THREE.Mesh(geo, mat);
    if (x !== undefined) m.position.set(x, y, z);
    m.castShadow = true; m.receiveShadow = true;
    if (parent) parent.add(m);
    return m;
  }

  var Core = {
    VW: VW, VH: VH, THREE: global.THREE,
    init: init, resize: resize, onResize: function (f) { resizeCbs.push(f); },
    initGL: initGL, resizeGL: resizeGL, render3D: render3D, set3D: set3D, beginHUD: beginHUD,
    onResize3D: function (f) { glResizeCbs.push(f); },
    get threeOK() { return threeOK; }, get hudMode() { return hudMode; },
    get renderer() { return renderer; },
    boxGeo: boxGeo, standard: standard, mesh: mesh,
    begin: begin, toLogic: toLogic,
    input: input, initInput: initInput, keyDown: keyDown, keyPress: keyPress, anyKey: anyKey,
    hit: hit, inRect: inRect, hitRect: inRect,
    endFrame: endFrame,
    sfx: sfx, tone: tone, unlockAudio: unlockAudio,
    save: save,
    text: text, roundRect: roundRect, panel: panel, button: button, progressBar: progressBar,
    clamp: clamp, rand: rand, randi: randi, dist2: dist2,
    get ctx() { return ctx; }, get canvas() { return canvas; },
    get scale() { return scale; }, get ox() { return ox; }, get oy() { return oy; }, get dpr() { return dpr; }
  };

  // ---------- Scene manager ----------
  var scenes = {}, current = null, currentName = '', transition = null;
  function register(name, factory) { scenes[name] = factory; }
  function go(name, params) {
    if (!scenes[name]) { console.error('No scene: ' + name); return; }
    if (current && current.exit) { try { current.exit(); } catch (e) { console.error(e); } }
    currentName = name;
    current = scenes[name](App);
    if (current && current.enter) { try { current.enter(params || {}); } catch (e) { console.error(e); } }
  }
  function back() { go('hub'); }
  function update(dt) { if (current && current.update) current.update(dt); }
  function draw() { if (current && current.draw) current.draw(Core.ctx); }
  function start(name) { go(name); }

  var App = {
    register: register, go: go, back: back, start: start, update: update, draw: draw,
    get current() { return current; }, get currentName() { return currentName; },
    Core: Core
  };

  global.Core = Core;
  global.App = App;
})(window);
