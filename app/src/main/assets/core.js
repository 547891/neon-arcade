/* Arena core engine (2D): canvas scaling, input, audio, storage, drawing helpers, scene manager */
(function (global) {
  'use strict';

  var VW = 960, VH = 540;

  // ---------- Math helpers ----------
  function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }
  function rand(a, b) { return a + Math.random() * (b - a); }
  function randi(a, b) { return Math.floor(rand(a, b + 1)); }
  function dist2(x1, y1, x2, y2) { var dx = x1 - x2, dy = y1 - y2; return dx * dx + dy * dy; }
  function lerp(a, b, t) { return a + (b - a) * t; }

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
    pointer: { x: 0, y: 0, down: false, pressed: false, released: false },
    touches: {}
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
  function glowText(str, x, y, size, color, align, weight, glow, blur) {
    ctx.save();
    ctx.font = (weight || '800') + ' ' + size + 'px system-ui,-apple-system,"Microsoft YaHei",sans-serif';
    ctx.textAlign = align || 'center'; ctx.textBaseline = 'middle';
    ctx.shadowColor = glow || color; ctx.shadowBlur = blur || 16;
    ctx.fillStyle = color || '#fff';
    ctx.fillText(str, x, y);
    ctx.restore();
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
  function button(x, y, w, h, label, opts) {
    opts = opts || {};
    var hot = hit(x, y, w, h, true) || (opts.key && keyPress(opts.key));
    var hover = inRect(x, y, w, h) && input.pointer.down;
    var bg = hover ? (opts.activeFill || 'rgba(56,189,248,.42)') : (opts.fill || 'rgba(56,189,248,.2)');
    var bd = opts.border || '#38bdf8';
    ctx.save();
    ctx.shadowColor = bd; ctx.shadowBlur = hover ? 18 : 8;
    roundRect(x, y, w, h, opts.radius || 26, bg, bd, 2);
    ctx.restore();
    text(label, x + w / 2, y + h / 2 + 1, opts.size || 22, opts.color || '#fff', 'center', '800');
    return hot;
  }
  function progressBar(x, y, w, h, pct, color, bg) {
    roundRect(x, y, w, h, h / 2, bg || 'rgba(255,255,255,.12)');
    var fw = Math.max(0, Math.min(1, pct)) * w;
    if (fw > 1) {
      ctx.save(); ctx.shadowColor = color || '#22d3ee'; ctx.shadowBlur = 8;
      roundRect(x, y, fw, h, h / 2, color || '#22d3ee'); ctx.restore();
    }
  }
  // 发光圆点/球
  function glowDot(x, y, r, color, glow) {
    ctx.save();
    ctx.shadowColor = glow || color; ctx.shadowBlur = r * 2.2;
    ctx.fillStyle = color;
    ctx.beginPath(); ctx.arc(x, y, r, 0, 6.2832); ctx.fill();
    ctx.restore();
  }
  // 星空背景（可复用）
  function starfield(ctx, stars, dt) {
    for (var i = 0; i < stars.length; i++) {
      var s = stars[i]; s.y += s.v; s.tw += .04;
      if (s.y > VH) { s.y = -3; s.x = Math.random() * VW; }
      ctx.globalAlpha = s.h * (.6 + .4 * Math.sin(s.tw));
      ctx.fillStyle = '#dbeafe'; ctx.fillRect(s.x, s.y, s.s, s.s);
    }
    ctx.globalAlpha = 1;
  }
  function makeStars(n) {
    var a = [];
    for (var i = 0; i < (n || 120); i++) a.push({ x: Math.random()*VW, y: Math.random()*VH, s: Math.random()*2+.5, v: Math.random()*.6+.15, h: Math.random()*.5+.3, tw: Math.random()*6.28 });
    return a;
  }

  var Core = {
    VW: VW, VH: VH,
    init: init, resize: resize, onResize: function (f) { resizeCbs.push(f); },
    begin: begin, toLogic: toLogic,
    input: input, initInput: initInput, keyDown: keyDown, keyPress: keyPress, anyKey: anyKey,
    hit: hit, inRect: inRect, hitRect: inRect,
    endFrame: endFrame,
    sfx: sfx, tone: tone, unlockAudio: unlockAudio,
    save: save,
    text: text, glowText: glowText, roundRect: roundRect, panel: panel, button: button, progressBar: progressBar,
    glowDot: glowDot, starfield: starfield, makeStars: makeStars,
    clamp: clamp, rand: rand, randi: randi, dist2: dist2, lerp: lerp,
    get ctx() { return ctx; }, get canvas() { return canvas; },
    get scale() { return scale; }, get ox() { return ox; }, get oy() { return oy; }, get dpr() { return dpr; }
  };

  // ---------- Scene manager ----------
  var scenes = {}, current = null, currentName = '';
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
