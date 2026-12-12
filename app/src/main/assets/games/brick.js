/* 幻彩打砖块 3D — 真 WebGL 3D 弹球，透视场景，精致建模，破碎粒子，10 关 */
(function (global) {
  'use strict';
  var THREE = global.THREE, C = global.Core;
  var LEVELS = [
    { name: '初识弹跳', rows: 3, cols: 7, spd: 6,  layout: 0, sky: 0x0a0e28 },
    { name: '交错之墙', rows: 4, cols: 7, spd: 6.5,layout: 1, sky: 0x0d0a30 },
    { name: '菱形阵列', rows: 4, cols: 8, spd: 7,  layout: 2, sky: 0x100a34 },
    { name: '彩虹阶梯', rows: 5, cols: 8, spd: 7.5,layout: 3, sky: 0x140a38 },
    { name: '中空堡垒', rows: 5, cols: 9, spd: 8,  layout: 4, sky: 0x0a1038 },
    { name: '双翼展开', rows: 5, cols: 9, spd: 8.5,layout: 5, sky: 0x160a34 },
    { name: '棋盘迷阵', rows: 6, cols: 9, spd: 9,  layout: 6, sky: 0x1a0a30 },
    { name: '锯齿风暴', rows: 6, cols: 10,spd: 9.5,layout: 7, sky: 0x10083a },
    { name: '守护之环', rows: 6, cols: 10,spd: 10, layout: 8, sky: 0x1c0838 },
    { name: '终焉之墙', rows: 7, cols: 10,spd: 10.5,layout: 9, sky: 0x240638 }
  ];
  var scene, camera, renderer, ambient, sun, stars, floor, frameMesh;
  var state = 'brief', level = 1, lives = 3, score = 0, frame = 0;
  var bricks = [], ball = null, paddle = null, particles = [], powerups = [];
  var ballStuck = true, pw = 3.0, ballSpd = 6, message = '', messageT = 0, shake = 0;
  var paddleX = 0, touchPaddle = null;
  var testHook = null;
  var geo = {}, mat = {};
  var COLORS = [0xf472b6, 0xa78bfa, 0x38bdf8, 0x34d399, 0xfbbf24, 0xfb7185, 0x60a5fa, 0x4ade80];

  function GB(w, h, d) { var k = 'g' + w + '_' + h + '_' + d; return geo[k] || (geo[k] = new THREE.BoxGeometry(w, h, d)); }
  function GS(r) { return geo['s' + r] || (geo['s' + r] = new THREE.SphereGeometry(r, 16, 12)); }
  function M(color, em, opt) {
    var k = 'm' + color + '_' + (em || 0) + '_' + (opt || 0);
    if (mat[k]) return mat[k];
    var o = { color: color, metalness: 0.35, roughness: 0.35 };
    if (em) { o.emissive = new THREE.Color(em); o.emissiveIntensity = 0.6; }
    if (opt === 1) { o.transparent = true; o.opacity = 0.6; }
    return (mat[k] = new THREE.MeshStandardMaterial(o));
  }
  function rnd(a, b) { return a + Math.random() * (b - a); }

  function initScene() {
    scene = new THREE.Scene();
    camera = new THREE.PerspectiveCamera(52, 1, 0.1, 120);
    renderer = C.renderer;
    ambient = new THREE.AmbientLight(0x8090c0, 0.7); scene.add(ambient);
    sun = new THREE.DirectionalLight(0xffffff, 1.0); sun.position.set(6, 12, 10); scene.add(sun);
    var p = new THREE.DirectionalLight(0xf472b6, 0.5); p.position.set(-8, -4, 6); scene.add(p);
    // 星空背景
    var pts = new Float32Array(500 * 3);
    for (var i = 0; i < 500; i++) { pts[i * 3] = rnd(-40, 40); pts[i * 3 + 1] = rnd(-25, 25); pts[i * 3 + 2] = rnd(-40, -5); }
    var pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.BufferAttribute(pts, 3));
    stars = new THREE.Points(pg, new THREE.PointsMaterial({ color: 0xcfe0ff, size: 0.25, transparent: true, opacity: 0.8 }));
    scene.add(stars);
    // 地板（发光网格感）
    floor = new THREE.Mesh(GB(30, 0.4, 26), M(0x0f1836, 0x08122e));
    floor.position.set(0, -8, 2); floor.receiveShadow = true; scene.add(floor);
    var edges = new THREE.GridHelper(30, 20, 0x3b82f6, 0x1e3a8a);
    edges.position.set(0, -7.75, 2); edges.material.transparent = true; edges.material.opacity = 0.3; scene.add(edges);
    // 边框
    frameMesh = new THREE.Group();
    add(frameMesh, GB(0.4, 0.6, 26), M(0x22d3ee, 0x0a6a8a), -13, -7, 2);
    add(frameMesh, GB(0.4, 0.6, 26), M(0x22d3ee, 0x0a6a8a), 13, -7, 2);
    scene.add(frameMesh);
    // 挡板
    paddle = new THREE.Group();
    add(paddle, GB(3.4, 0.5, 0.9), M(0x38bdf8, 0x0a5a9a), 0, 0, 0);
    add(paddle, GB(3.6, 0.12, 1.0), M(0x7dd3fc, 0x38bdf8), 0, 0.3, 0);
    add(paddle, GS(0.12), M(0xe0f2fe, 0x7dd3fc), -1.5, 0.05, 0.5);
    add(paddle, GS(0.12), M(0xe0f2fe, 0x7dd3fc), 1.5, 0.05, 0.5);
    scene.add(paddle);
    // 球
    ball = new THREE.Mesh(GS(0.42), M(0xfef08a, 0xfbbf24));
    scene.add(ball);
    onResize();
    if (!C._brickResizeBound) { C.onResize3D(onResize); C._brickResizeBound = true; }
  }
  function add(g, geometry, material, x, y, z) { var m = new THREE.Mesh(geometry, material); m.position.set(x || 0, y || 0, z || 0); g.add(m); return m; }
  function onResize() { if (camera) { camera.aspect = (global.innerWidth || 960) / (global.innerHeight || 540); camera.updateProjectionMatrix(); } }
  function applyLevelLook() { scene.background = new THREE.Color(LEVELS[level - 1].sky); scene.fog = new THREE.Fog(LEVELS[level - 1].sky, 30, 90); }

  function buildBricks() {
    for (var i = 0; i < bricks.length; i++) scene.remove(bricks[i].mesh);
    bricks = [];
    var L = LEVELS[level - 1], bw = 1.55, bh = 0.7, gap = 0.12;
    var totalW = L.cols * (bw + gap), startX = -totalW / 2 + bw / 2;
    for (var r = 0; r < L.rows; r++) for (var c = 0; c < L.cols; c++) {
      if (!cellExists(L.layout, r, c, L.rows, L.cols)) continue;
      var col = COLORS[(r + c + level) % COLORS.length];
      var mesh = new THREE.Mesh(GB(bw, bh, 0.8), M(col, col));
      var x = startX + c * (bw + gap), y = 6 - r * (bh + gap);
      mesh.position.set(x, y, -3); scene.add(mesh);
      var hp = (L.layout >= 5 && (r + c) % 4 === 0) ? 2 : 1;
      bricks.push({ mesh: mesh, x: x, y: y, hp: hp, color: col, alive: true });
    }
  }
  function cellExists(layout, r, c, rows, cols) {
    switch (layout) {
      case 0: return true;
      case 1: return (r + c) % 2 === 0;
      case 2: return Math.abs(c - (cols - 1) / 2) + r <= Math.ceil(cols / 2) + 1;
      case 3: return c >= r - 1 && c <= cols - r;
      case 4: return !(r > 1 && r < rows - 1 && c > 1 && c < cols - 2);
      case 5: return c < 2 || c >= cols - 2 || r === 0;
      case 6: return (r + c) % 2 === 0 || r % 2 === 0;
      case 7: return !(c === Math.floor(cols / 2) && r % 2 === 1);
      case 8: return !(r === Math.floor(rows / 2) && c > 1 && c < cols - 2);
      default: return true;
    }
  }
  function startLevel() {
    clearEntities(); buildBricks();
    ballSpd = LEVELS[level - 1].spd; state = 'play';
    paddleX = 0; paddle.position.set(0, -6, 6);
    ballStuck = true; ball.position.set(0, -5.2, 6);
    applyLevelLook(); toast('第 ' + level + ' 关 · ' + LEVELS[level - 1].name);
  }
  function clearEntities() {
    var i; for (i = 0; i < bricks.length; i++) scene.remove(bricks[i].mesh);
    for (i = 0; i < particles.length; i++) scene.remove(particles[i].mesh);
    for (i = 0; i < powerups.length; i++) scene.remove(powerups[i].mesh);
    bricks = []; particles = []; powerups = [];
  }
  function toast(m) { message = m; messageT = 100; }
  function launch() { if (ballStuck) { ballStuck = false; ball.userData.vx = rnd(-0.4, 0.4) * ballSpd; ball.userData.vy = ballSpd; C.sfx(520, 0.1, 'triangle', 0.05, 200); } }
  function burst(x, y, z, color, n) {
    for (var i = 0; i < (n || 10); i++) {
      var m = new THREE.Mesh(GB(0.16, 0.16, 0.16), M(color, color));
      m.position.set(x, y, z); scene.add(m);
      particles.push({ mesh: m, x: x, y: y, z: z, vx: rnd(-4, 4), vy: rnd(-4, 4), vz: rnd(-2, 2), life: 30, max: 30 });
    }
  }
  function hitBrick(b) {
    b.hp--;
    if (b.hp <= 0) {
      b.alive = false; scene.remove(b.mesh);
      score += 10; burst(b.x, b.y, -3, b.color, 12);
      C.sfx(360 + Math.random() * 200, 0.08, 'square', 0.04);
      if (Math.random() < 0.09) spawnPowerup(b.x, b.y);
    } else { b.mesh.material = M(b.color, b.color); C.sfx(220, 0.06, 'triangle', 0.04); }
  }
  function spawnPowerup(x, y) {
    var m = new THREE.Mesh(GS(0.3), M(0x34d399, 0x34d399));
    m.position.set(x, y, -3); scene.add(m);
    powerups.push({ mesh: m, x: x, y: y });
  }
  function applyPowerup() { pw = 4.6; paddle.scale.x = 1.35; toast('挡板加宽！'); C.sfx(680, 0.2, 'sine', 0.06, 200); setTimeout(function () { pw = 3.0; if (paddle) paddle.scale.x = 1; }, 8000); }

  function update(dt) {
    frame++;
    if (state === 'brief' || state === 'win' || state === 'clear' || state === 'over') {
      if (stars) { stars.rotation.z += 0.0005; }
      if (messageT > 0) messageT--;
      camera.position.set(0, 2, 22); camera.lookAt(0, 0.5, 0);
      return;
    }
    // play
    var k = C.input.keys;
    if (k['a'] || k['arrowleft']) paddleX -= 12 * dt;
    if (k['d'] || k['arrowright']) paddleX += 12 * dt;
    if (touchPaddle !== null) paddleX = touchPaddle;
    paddleX = C.clamp(paddleX, -11, 11);
    paddle.position.x = paddleX;
    if (ballStuck) { ball.position.set(paddleX, -5.2, 6); if (C.keyPress(' ') || C.keyPress('enter')) launch(); }
    else {
      var vx = ball.userData.vx, vy = ball.userData.vy;
      ball.position.x += vx * dt; ball.position.y += vy * dt;
      var bx = ball.position.x, by = ball.position.y;
      if (bx < -12.4) { bx = -12.4; vx = Math.abs(vx); }
      if (bx > 12.4) { bx = 12.4; vx = -Math.abs(vx); }
      if (by > 8.5) { by = 8.5; vy = -Math.abs(vy); }
      if (by < -8) { // 掉出
        lives--; shake = 8; C.sfx(140, 0.2, 'sawtooth', 0.06, -60);
        if (lives <= 0) { state = 'over'; C.save.set('prog_brick', Math.max(parseInt(C.save.get('prog_brick', '0'), 10) || 0, level - 1)); }
        else { ballStuck = true; ball.position.set(paddleX, -5.2, 6); ball.userData.vx = 0; ball.userData.vy = 0; }
      }
      // 挡板碰撞
      if (vy < 0 && by <= -5.4 && by > -6.3 && Math.abs(bx - paddleX) < pw / 2 + 0.4) {
        vy = Math.abs(vy); var off = (bx - paddleX) / (pw / 2); vx = off * ballSpd * 0.8;
        var sp = Math.sqrt(vx * vx + vy * vy), cap = ballSpd * 1.5;
        if (sp > cap) { vx = vx / sp * cap; vy = vy / sp * cap; }
        by = -5.4; C.sfx(280, 0.06, 'sine', 0.04);
      }
      // 砖块碰撞
      for (var i = 0; i < bricks.length; i++) {
        var b = bricks[i]; if (!b.alive) continue;
        if (Math.abs(bx - b.x) < 0.95 && Math.abs(by - b.y) < 0.58) {
          var overlapX = 0.95 - Math.abs(bx - b.x), overlapY = 0.58 - Math.abs(by - b.y);
          if (overlapX < overlapY) vx = -vx; else vy = -vy;
          hitBrick(b); break;
        }
      }
      ball.position.set(bx, by, 6); ball.userData.vx = vx; ball.userData.vy = vy;
      // 道具
      for (var pi = powerups.length - 1; pi >= 0; pi--) {
        var pu = powerups[pi]; pu.y -= 4 * dt; pu.mesh.position.y = pu.y;
        if (pu.y < -6 && Math.abs(pu.x - paddleX) < 1.8) { applyPowerup(); scene.remove(pu.mesh); powerups.splice(pi, 1); }
        else if (pu.y < -9) { scene.remove(pu.mesh); powerups.splice(pi, 1); }
      }
      // 清关判定
      var remain = 0; for (var r = 0; r < bricks.length; r++) if (bricks[r].alive) remain++;
      if (remain === 0 && state === 'play') {
        state = 'clear'; C.save.best('brick', score); C.sfx(560, 0.3, 'triangle', 0.07, 300);
        if (level >= 10) { state = 'win'; C.save.set('prog_brick', 10); }
      }
    }
    for (var qi = particles.length - 1; qi >= 0; qi--) {
      var p = particles[qi];
      p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.life--;
      p.mesh.position.set(p.x, p.y, p.z); p.mesh.scale.setScalar(Math.max(0.01, p.life / p.max));
      if (p.life <= 0) { scene.remove(p.mesh); particles.splice(qi, 1); }
    }
    camera.position.set(shake ? rnd(-0.2, 0.2) : 0, 2, 22);
    camera.lookAt(0, 0.5, 0);
    if (shake > 0) shake -= 0.5;
  }

  function drawHUD(ctx) {
    C.text('幻彩打砖块 3D', 20, 30, 22, '#f9a8d4', 'left', '900');
    C.text('第 ' + level + '/10 关', 20, 56, 14, '#c4b5fd', 'left', '700');
    C.panel(C.VW / 2 - 100, 14, 200, 36, 'rgba(8,12,30,.65)', 'rgba(244,114,182,.4)');
    C.text('SCORE ' + score, C.VW / 2, 32, 17, '#fbbf24', 'center', '800');
    C.text(new Array(Math.max(0, lives) + 1).join('♥ '), C.VW - 20, 30, 20, '#fb7185', 'right', '800');
    if (state === 'play') {
      var remain = 0; for (var i = 0; i < bricks.length; i++) if (bricks[i].alive) remain++;
      C.text('剩余砖块 ' + remain + '/' + bricks.length, C.VW / 2, 62, 13, '#cfe0ff', 'center', '700');
      if (ballStuck) C.text('点击屏幕 / 空格 发球', C.VW / 2, C.VH - 100, 15, '#7dd3fc', 'center', '700');
    }
    if (C.button(C.VW - 92, 46, 72, 34, '返回', { size: 13, fill: 'rgba(120,120,150,.25)', border: 'rgba(180,190,220,.5)' })) { C.sfx(300, 0.08); App.go('hub'); return; }
    ctx.save();
    if (state === 'brief') {
      C.panel(C.VW / 2 - 220, C.VH / 2 - 100, 440, 200, 'rgba(8,12,34,.9)', '#f472b6', 2);
      C.text('第 ' + level + ' 关', C.VW / 2, C.VH / 2 - 62, 22, '#f9a8d4', 'center', '800');
      C.text(LEVELS[level - 1].name, C.VW / 2, C.VH / 2 - 22, 32, '#eaf2ff', 'center', '900');
      C.text('目标：击碎全部砖块', C.VW / 2, C.VH / 2 + 16, 16, '#c8d8f0', 'center', '600');
      if (C.button(C.VW / 2 - 100, C.VH / 2 + 46, 200, 46, '开始', { key: 'enter', fill: 'rgba(244,114,182,.3)', border: '#f472b6' })) { C.unlockAudio(); startLevel(); }
    } else if (state === 'clear') {
      C.panel(C.VW / 2 - 200, C.VH / 2 - 90, 400, 180, 'rgba(8,20,40,.92)', '#34d399', 2);
      C.text('★ 关卡完成 ★', C.VW / 2, C.VH / 2 - 45, 30, '#6ee7b7', 'center', '900');
      C.text('得分 ' + score, C.VW / 2, C.VH / 2 - 5, 17, '#eaf2ff', 'center', '700');
      if (C.button(C.VW / 2 - 100, C.VH / 2 + 30, 200, 46, '下一关', { key: 'enter', fill: 'rgba(52,211,153,.25)', border: '#34d399' })) { level++; state = 'brief'; }
    } else if (state === 'win') {
      C.panel(C.VW / 2 - 240, C.VH / 2 - 110, 480, 220, 'rgba(8,20,40,.94)', '#fbbf24', 3);
      C.text('★ 全部通关 ★', C.VW / 2, C.VH / 2 - 65, 30, '#fde047', 'center', '900');
      C.text('你击碎了全部 10 关的砖块', C.VW / 2, C.VH / 2 - 22, 16, '#eaf2ff', 'center', '600');
      C.text('最终得分 ' + score, C.VW / 2, C.VH / 2 + 12, 18, '#fbbf24', 'center', '800');
      if (C.button(C.VW / 2 - 100, C.VH / 2 + 50, 200, 46, '返回游戏厅', { fill: 'rgba(251,191,36,.25)', border: '#fbbf24' })) App.go('hub');
    } else if (state === 'over') {
      C.panel(C.VW / 2 - 200, C.VH / 2 - 90, 400, 180, 'rgba(40,8,20,.92)', '#fb7185', 2);
      C.text('游戏结束', C.VW / 2, C.VH / 2 - 45, 30, '#fb7185', 'center', '900');
      C.text('得分 ' + score + ' · 第 ' + level + ' 关', C.VW / 2, C.VH / 2 - 5, 16, '#eaf2ff', 'center', '600');
      if (C.button(C.VW / 2 - 100, C.VH / 2 + 30, 200, 46, '重新挑战', { fill: 'rgba(251,113,133,.3)', border: '#fb7185' })) { lives = 3; score = 0; level = 1; state = 'brief'; }
    }
    if (messageT > 0 && state === 'play') { ctx.globalAlpha = Math.min(1, messageT / 30); C.text(message, C.VW / 2, 88, 14, '#cfe0ff', 'center', '700'); }
    ctx.restore();
  }

  function bindTouch() {
    var cv = C.canvas;
    if (cv._brickTouchBound) return; cv._brickTouchBound = true;
    cv.addEventListener('touchstart', function (e) {
      var tt = e.changedTouches[0], L = C.toLogic(tt.clientX, tt.clientY);
      if (state === 'play') {
        if (ballStuck) launch();
        else touchPaddle = C.clamp((L.x - C.VW / 2) / (C.VW / 2) * 11, -11, 11);
      }
      if (e.cancelable) e.preventDefault();
    }, { passive: false });
    cv.addEventListener('touchmove', function (e) {
      if (state === 'play' && !ballStuck) { var tt = e.changedTouches[0], L = C.toLogic(tt.clientX, tt.clientY); touchPaddle = C.clamp((L.x - C.VW / 2) / (C.VW / 2) * 11, -11, 11); }
      if (e.cancelable) e.preventDefault();
    }, { passive: false });
    function end(e) { touchPaddle = null; if (e.cancelable) e.preventDefault(); }
    cv.addEventListener('touchend', end, { passive: false }); cv.addEventListener('touchcancel', end, { passive: false });
  }

  global.App.register('brick', function () {
    return {
      enter: function () {
        if (!scene) initScene();
        C.set3D(true);
        state = 'brief'; level = 1; lives = 3; score = 0; frame = 0; shake = 0;
        message = ''; messageT = 0; ballStuck = true; pw = 3.0; if (paddle) paddle.scale.x = 1;
        clearEntities(); applyLevelLook(); bindTouch(); installTest();
      },
      exit: function () { global.__BRICK = null; },
      update: update,
      draw: function (ctx) { if (!scene) return; C.render3D(scene, camera); C.beginHUD(); drawHUD(ctx); }
    };
  });

  function installTest() {
    global.__BRICK = {
      ready: true,
      snap: function () {
        var remain = 0; for (var i = 0; i < bricks.length; i++) if (bricks[i].alive) remain++;
        return { state: state, level: level, lives: lives, score: score, remain: remain, total: bricks.length,
          stuck: ballStuck, bx: ball ? ball.position.x : 0, by: ball ? ball.position.y : 0, frame: frame, threeOK: !!renderer };
      },
      start: function () { startLevel(); },
      launch: function () { launch(); },
      clearAll: function () { for (var i = 0; i < bricks.length; i++) if (bricks[i].alive) { bricks[i].alive = false; scene.remove(bricks[i].mesh); } score += 100; if (state === 'play') { state = 'clear'; if (level >= 10) { state = 'win'; C.save.set('prog_brick', 10); } } },
      next: function () { if (level >= 10) { state = 'win'; C.save.set('prog_brick', 10); } else { level++; state = 'brief'; } },
      setLevel: function (n) { level = C.clamp(n | 0, 1, 10); }
    };
  }
})(window);
