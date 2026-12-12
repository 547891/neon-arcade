/* 霓虹贪吃蛇 3D — 真 WebGL 3D 网格贪吃蛇，精致蛇身建模，斜俯视，10 关 */
(function (global) {
  'use strict';
  var THREE = global.THREE, C = global.Core;
  var LEVELS = [
    { name: '苏醒',   target: 6,  interval: 14, col: 0x34d399, obstacles: 0, sky: 0x081826 },
    { name: '加速',   target: 9,  interval: 12, col: 0x22d3ee, obstacles: 0, sky: 0x0a1428 },
    { name: '回旋',   target: 12, interval: 11, col: 0x38bdf8, obstacles: 4, sky: 0x0c1230 },
    { name: '迷宫心', target: 15, interval: 10, col: 0x818cf8, obstacles: 8, sky: 0x0e1038 },
    { name: '疾行',   target: 18, interval: 9,  col: 0xa78bfa, obstacles: 10,sky: 0x120e3a },
    { name: '蛇影',   target: 22, interval: 8,  col: 0xc084fc, obstacles: 14,sky: 0x160c3c },
    { name: '霓虹雨', target: 26, interval: 7,  col: 0xf472b6, obstacles: 16,sky: 0x1a0a38 },
    { name: '极速',   target: 30, interval: 6,  col: 0xfb7185, obstacles: 20,sky: 0x1e0836 },
    { name: '盘龙',   target: 34, interval: 5,  col: 0xfbbf24, obstacles: 24,sky: 0x220634 },
    { name: '终焉之蛇',target: 40, interval: 4,  col: 0xef4444, obstacles: 28,sky: 0x260430 }
  ];
  var GRID = 20, CELL = 1.0;
  var scene, camera, renderer, ambient, sun, board, gridHelper, starField;
  var state = 'brief', level = 1, score = 0, frame = 0, tick = 0, interval = 14;
  var snake = [], dir = { x: 1, y: 0 }, nextDir = { x: 1, y: 0 }, food = null, obstacles = [];
  var snakeMeshes = [], foodMesh, obsMeshes = [], particles = [];
  var message = '', messageT = 0, shake = 0;
  var testHook = null;
  var geo = {}, mat = {};
  var swipeStart = null;

  function rnd(a, b) { return a + Math.random() * (b - a); }
  function GC() { return geo['cube'] || (geo['cube'] = new THREE.BoxGeometry(0.82, 0.82, 0.82)); }
  function GS(r, s) { var k = 's' + r + '_' + s; return geo[k] || (geo[k] = new THREE.SphereGeometry(r, s || 12, (s || 12) - 2)); }
  function M(color, em, opt) {
    var k = 'm' + color + '_' + (em || 0) + '_' + (opt || 0);
    if (mat[k]) return mat[k];
    var o = { color: color, metalness: 0.3, roughness: 0.35, flatShading: true };
    if (em) { o.emissive = new THREE.Color(em); o.emissiveIntensity = 0.6; }
    if (opt === 1) { o.transparent = true; o.opacity = 0.5; }
    return (mat[k] = new THREE.MeshStandardMaterial(o));
  }
  function wx(gx) { return (gx - (GRID - 1) / 2) * CELL; }
  function wz(gy) { return (gy - (GRID - 1) / 2) * CELL; }

  function initScene() {
    scene = new THREE.Scene();
    camera = new THREE.PerspectiveCamera(52, 1, 0.1, 120);
    renderer = C.renderer;
    ambient = new THREE.AmbientLight(0x8090c0, 0.7); scene.add(ambient);
    sun = new THREE.DirectionalLight(0xffffff, 1.0); sun.position.set(8, 18, 12); scene.add(sun);
    var p = new THREE.DirectionalLight(0x34d399, 0.45); p.position.set(-10, 6, -10); scene.add(p);
    // 棋盘
    board = new THREE.Mesh(new THREE.BoxGeometry(GRID + 1, 0.5, GRID + 1), M(0x0d1630, 0x060c1e));
    board.position.y = -0.4; board.receiveShadow = true; scene.add(board);
    gridHelper = new THREE.GridHelper(GRID, GRID, 0x22d3ee, 0x164e63);
    gridHelper.position.y = -0.12; gridHelper.material.transparent = true; gridHelper.material.opacity = 0.45; scene.add(gridHelper);
    // 发光边框
    var half = GRID / 2;
    [[0, half], [0, -half], [half, 0], [-half, 0]].forEach(function (e) {
      var m = new THREE.Mesh(new THREE.BoxGeometry(e[0] === 0 ? GRID + 0.6 : 0.3, 0.3, e[1] === 0 ? GRID + 0.6 : 0.3), M(0x22d3ee, 0x0e7490));
      m.position.set(e[0], 0, e[1]); scene.add(m);
    });
    // 星空
    var pts = new Float32Array(400 * 3);
    for (var i = 0; i < 400; i++) { pts[i * 3] = rnd(-40, 40); pts[i * 3 + 1] = rnd(-10, 40); pts[i * 3 + 2] = rnd(-40, 40); }
    var pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.BufferAttribute(pts, 3));
    starField = new THREE.Points(pg, new THREE.PointsMaterial({ color: 0xbfe0ff, size: 0.25, transparent: true, opacity: 0.7 }));
    scene.add(starField);
    onResize();
    if (!C._snakeResizeBound) { C.onResize3D(onResize); C._snakeResizeBound = true; }
  }
  function onResize() { if (camera) { camera.aspect = (global.innerWidth || 960) / (global.innerHeight || 540); camera.updateProjectionMatrix(); } }
  function applyLevelLook() { scene.background = new THREE.Color(LEVELS[level - 1].sky); scene.fog = new THREE.Fog(LEVELS[level - 1].sky, 24, 70); }

  function clearEntities() {
    var i;
    for (i = 0; i < snakeMeshes.length; i++) scene.remove(snakeMeshes[i]);
    for (i = 0; i < obsMeshes.length; i++) scene.remove(obsMeshes[i]);
    for (i = 0; i < particles.length; i++) scene.remove(particles[i].mesh);
    if (foodMesh) { scene.remove(foodMesh); foodMesh = null; }
    snakeMeshes = []; obsMeshes = []; particles = []; snake = []; obstacles = [];
  }
  function makeSegment(head, col) {
    var g = new THREE.Group();
    var body = new THREE.Mesh(GC(), M(col, col)); g.add(body);
    if (head) {
      // 蛇头：眼睛 + 舌头
      var e1 = new THREE.Mesh(GS(0.11, 10), M(0xffffff, 0xffffff)); e1.position.set(-0.22, 0.22, 0.42); g.add(e1);
      var e2 = new THREE.Mesh(GS(0.11, 10), M(0xffffff, 0xffffff)); e2.position.set(0.22, 0.22, 0.42); g.add(e2);
      var b1 = new THREE.Mesh(GS(0.06, 8), M(0x141018)); b1.position.set(-0.22, 0.22, 0.5); g.add(b1);
      var b2 = new THREE.Mesh(GS(0.06, 8), M(0x141018)); b2.position.set(0.22, 0.22, 0.5); g.add(b2);
    }
    return g;
  }
  function startLevel() {
    clearEntities();
    interval = LEVELS[level - 1].interval; tick = 0; score = 0; state = 'play';
    var col = LEVELS[level - 1].col;
    // 初始蛇
    snake = [{ x: 8, y: 10 }, { x: 7, y: 10 }, { x: 6, y: 10 }];
    dir = { x: 1, y: 0 }; nextDir = { x: 1, y: 0 };
    for (var i = 0; i < snake.length; i++) { var seg = makeSegment(i === 0, col); seg.position.set(wx(snake[i].x), 0.4, wz(snake[i].y)); scene.add(seg); snakeMeshes.push(seg); }
    // 障碍
    var oc = LEVELS[level - 1].obstacles;
    for (var o = 0; o < oc; o++) {
      var ox, oy, tries = 0;
      do { ox = 2 + ((Math.random() * (GRID - 4)) | 0); oy = 2 + ((Math.random() * (GRID - 4)) | 0); tries++; }
      while (tries < 20 && (nearSnake(ox, oy) || (ox > 5 && ox < 10 && oy === 10)));
      obstacles.push({ x: ox, y: oy });
      var om = new THREE.Mesh(GC(), M(0x475569, 0x1e293b)); om.position.set(wx(ox), 0.4, wz(oy)); scene.add(om); obsMeshes.push(om);
    }
    spawnFood(); applyLevelLook(); toast('第 ' + level + ' 关 · ' + LEVELS[level - 1].name);
  }
  function nearSnake(x, y) { for (var i = 0; i < snake.length; i++) if (snake[i].x === x && snake[i].y === y) return true; return false; }
  function spawnFood() {
    var fx, fy, tries = 0;
    do { fx = ((Math.random() * GRID) | 0); fy = ((Math.random() * GRID) | 0); tries++; }
    while (tries < 60 && (nearSnake(fx, fy) || isObstacle(fx, fy)));
    food = { x: fx, y: fy };
    if (!foodMesh) { foodMesh = new THREE.Group(); var core = new THREE.Mesh(GS(0.36, 14), M(0xfb7185, 0xfb7185)); foodMesh.add(core); var ring = new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.06, 6, 16), M(0xfde047, 0xfacc15)); ring.rotation.x = Math.PI / 2; foodMesh.add(ring); scene.add(foodMesh); }
    foodMesh.position.set(wx(fx), 0.5, wz(fy));
  }
  function isObstacle(x, y) { for (var i = 0; i < obstacles.length; i++) if (obstacles[i].x === x && obstacles[i].y === y) return true; return false; }
  function toast(m) { message = m; messageT = 100; }
  function burst(x, z, color, n) {
    for (var i = 0; i < (n || 10); i++) {
      var m = new THREE.Mesh(GS(0.1, 6), M(color, color));
      m.position.set(x, 0.5, z); scene.add(m);
      particles.push({ mesh: m, x: x, y: 0.5, z: z, vx: rnd(-3, 3), vy: rnd(1, 4), vz: rnd(-3, 3), life: 25, max: 25 });
    }
  }
  function changeDir(nx, ny) { if (nx === -dir.x && ny === -dir.y) return; nextDir = { x: nx, y: ny }; }

  function step() {
    dir = nextDir;
    var nx = snake[0].x + dir.x, ny = snake[0].y + dir.y;
    // 死亡判定
    if (nx < 0 || nx >= GRID || ny < 0 || ny >= GRID || nearSnake(nx, ny) || isObstacle(nx, ny)) {
      state = 'over'; shake = 10; C.sfx(140, 0.25, 'sawtooth', 0.06, -80);
      C.save.set('prog_snake', Math.max(parseInt(C.save.get('prog_snake', '0'), 10) || 0, level - 1));
      return;
    }
    var ate = food && nx === food.x && ny === food.y;
    snake.unshift({ x: nx, y: ny });
    var col = LEVELS[level - 1].col;
    var seg = makeSegment(true, col); seg.position.set(wx(nx), 0.4, wz(ny)); scene.add(seg); snakeMeshes.unshift(seg);
    // 旧头改成身体（简化：重建头部眼睛状态——这里保持头造型在所有节上会略重，但视觉更精致）
    if (!ate) { var tail = snakeMeshes.pop(); scene.remove(tail); snake.pop(); }
    else {
      score++; burst(wx(nx), wz(ny), 0xfb7185, 12); C.sfx(440 + score * 12, 0.08, 'sine', 0.05, 100);
      if (score >= LEVELS[level - 1].target) {
        state = 'clear'; C.save.best('snake', score); C.sfx(560, 0.3, 'triangle', 0.07, 300);
        if (level >= 10) { state = 'win'; C.save.set('prog_snake', 10); }
        return;
      }
      spawnFood();
    }
  }

  function update(dt) {
    frame++;
    if (state === 'brief' || state === 'clear' || state === 'win' || state === 'over') {
      if (starField) starField.rotation.y += 0.0006;
      if (foodMesh) foodMesh.rotation.y += 0.03;
      if (messageT > 0) messageT--;
      return;
    }
    tick++;
    if (tick >= interval) { tick = 0; step(); }
    // 键盘输入
    var k = C.input.keys;
    if (k['arrowup'] || k['w']) changeDir(0, -1);
    else if (k['arrowdown'] || k['s']) changeDir(0, 1);
    else if (k['arrowleft'] || k['a']) changeDir(-1, 0);
    else if (k['arrowright'] || k['d']) changeDir(1, 0);
    // 平滑插值蛇身位置
    for (var i = 0; i < snakeMeshes.length && i < snake.length; i++) {
      var tx = wx(snake[i].x), tz = wz(snake[i].y);
      snakeMeshes[i].position.x += (tx - snakeMeshes[i].position.x) * 0.5;
      snakeMeshes[i].position.z += (tz - snakeMeshes[i].position.z) * 0.5;
      snakeMeshes[i].scale.setScalar(i === 0 ? 1.05 : 1);
    }
    if (foodMesh) { foodMesh.rotation.y += 0.03; foodMesh.position.y = 0.5 + Math.sin(frame * 0.1) * 0.12; }
    for (var pi = particles.length - 1; pi >= 0; pi--) {
      var p = particles[pi];
      p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.life--;
      p.mesh.position.set(p.x, p.y, p.z); p.mesh.scale.setScalar(Math.max(0.01, p.life / p.max));
      if (p.life <= 0) { scene.remove(p.mesh); particles.splice(pi, 1); }
    }
    camera.position.set(shake ? rnd(-0.3, 0.3) : 0, 17 + (shake ? rnd(-0.2, 0.2) : 0), 19);
    camera.lookAt(0, 0, 0);
    if (shake > 0) shake -= 0.5;
  }

  function drawHUD(ctx) {
    C.text('霓虹贪吃蛇 3D', 20, 30, 22, '#6ee7b7', 'left', '900');
    C.text('第 ' + level + '/10 关', 20, 56, 14, '#a7f3d0', 'left', '700');
    C.panel(C.VW / 2 - 110, 14, 220, 36, 'rgba(8,12,30,.65)', 'rgba(52,211,153,.4)');
    C.text('长度 ' + (snake.length || 3) + ' / ' + LEVELS[level - 1].target, C.VW / 2, 32, 17, '#fbbf24', 'center', '800');
    var pct = score / LEVELS[level - 1].target;
    C.progressBar(C.VW / 2 - 110, 54, 220, 7, pct, LEVELS[level - 1].col);
    if (state === 'play') C.text('方向键 / WASD / 滑动转向', C.VW / 2, C.VH - 30, 13, '#8fa3c8', 'center', '600');
    if (C.button(C.VW - 92, 46, 72, 34, '返回', { size: 13, fill: 'rgba(120,120,150,.25)', border: 'rgba(180,190,220,.5)' })) { C.sfx(300, 0.08); App.go('hub'); return; }
    ctx.save();
    if (state === 'brief') {
      C.panel(C.VW / 2 - 220, C.VH / 2 - 100, 440, 200, 'rgba(8,12,34,.9)', '#34d399', 2);
      C.text('第 ' + level + ' 关', C.VW / 2, C.VH / 2 - 62, 22, '#6ee7b7', 'center', '800');
      C.text(LEVELS[level - 1].name, C.VW / 2, C.VH / 2 - 22, 32, '#eaf2ff', 'center', '900');
      C.text('目标：吃满 ' + LEVELS[level - 1].target + ' 个能量豆', C.VW / 2, C.VH / 2 + 16, 16, '#c8d8f0', 'center', '600');
      if (C.button(C.VW / 2 - 100, C.VH / 2 + 46, 200, 46, '开始', { key: 'enter', fill: 'rgba(52,211,153,.3)', border: '#34d399' })) { C.unlockAudio(); startLevel(); }
    } else if (state === 'clear') {
      C.panel(C.VW / 2 - 200, C.VH / 2 - 90, 400, 180, 'rgba(8,20,40,.92)', '#34d399', 2);
      C.text('★ 关卡完成 ★', C.VW / 2, C.VH / 2 - 45, 30, '#6ee7b7', 'center', '900');
      C.text('长度 ' + snake.length, C.VW / 2, C.VH / 2 - 5, 17, '#eaf2ff', 'center', '700');
      if (C.button(C.VW / 2 - 100, C.VH / 2 + 30, 200, 46, '下一关', { key: 'enter', fill: 'rgba(52,211,153,.25)', border: '#34d399' })) { level++; state = 'brief'; }
    } else if (state === 'win') {
      C.panel(C.VW / 2 - 240, C.VH / 2 - 110, 480, 220, 'rgba(8,20,40,.94)', '#fbbf24', 3);
      C.text('★ 全部通关 ★', C.VW / 2, C.VH / 2 - 65, 30, '#fde047', 'center', '900');
      C.text('你吞下了全部 10 关的能量豆', C.VW / 2, C.VH / 2 - 22, 16, '#eaf2ff', 'center', '600');
      C.text('最终长度 ' + snake.length, C.VW / 2, C.VH / 2 + 12, 18, '#fbbf24', 'center', '800');
      if (C.button(C.VW / 2 - 100, C.VH / 2 + 50, 200, 46, '返回游戏厅', { fill: 'rgba(251,191,36,.25)', border: '#fbbf24' })) App.go('hub');
    } else if (state === 'over') {
      C.panel(C.VW / 2 - 200, C.VH / 2 - 90, 400, 180, 'rgba(40,8,20,.92)', '#fb7185', 2);
      C.text('游戏结束', C.VW / 2, C.VH / 2 - 45, 30, '#fb7185', 'center', '900');
      C.text('长度 ' + snake.length + ' · 第 ' + level + ' 关', C.VW / 2, C.VH / 2 - 5, 16, '#eaf2ff', 'center', '600');
      if (C.button(C.VW / 2 - 100, C.VH / 2 + 30, 200, 46, '重新挑战', { fill: 'rgba(251,113,133,.3)', border: '#fb7185' })) { level = 1; state = 'brief'; }
    }
    if (messageT > 0 && state === 'play') { ctx.globalAlpha = Math.min(1, messageT / 30); C.text(message, C.VW / 2, 84, 14, '#cfe0ff', 'center', '700'); }
    ctx.restore();
  }

  function bindTouch() {
    var cv = C.canvas;
    if (cv._snakeTouchBound) return; cv._snakeTouchBound = true;
    cv.addEventListener('touchstart', function (e) { var tt = e.changedTouches[0]; swipeStart = { x: tt.clientX, y: tt.clientY }; if (e.cancelable) e.preventDefault(); }, { passive: false });
    cv.addEventListener('touchmove', function (e) {
      if (!swipeStart || state !== 'play') return;
      var tt = e.changedTouches[0], dx = tt.clientX - swipeStart.x, dy = tt.clientY - swipeStart.y;
      if (Math.abs(dx) > 24 || Math.abs(dy) > 24) {
        if (Math.abs(dx) > Math.abs(dy)) changeDir(dx > 0 ? 1 : -1, 0);
        else changeDir(0, dy > 0 ? 1 : -1);
        swipeStart = { x: tt.clientX, y: tt.clientY };
      }
      if (e.cancelable) e.preventDefault();
    }, { passive: false });
    function end() { swipeStart = null; }
    cv.addEventListener('touchend', end, { passive: false }); cv.addEventListener('touchcancel', end, { passive: false });
  }

  global.App.register('snake', function () {
    return {
      enter: function () {
        if (!scene) initScene();
        C.set3D(true);
        state = 'brief'; level = 1; score = 0; frame = 0; tick = 0; shake = 0;
        message = ''; messageT = 0; clearEntities(); applyLevelLook(); bindTouch(); installTest();
      },
      exit: function () { global.__SNAKE = null; },
      update: update,
      draw: function (ctx) { if (!scene) return; C.render3D(scene, camera); C.beginHUD(); drawHUD(ctx); }
    };
  });

  function installTest() {
    global.__SNAKE = {
      ready: true,
      snap: function () { return { state: state, level: level, eaten: score, target: LEVELS[level - 1].target, score: score,
        len: snake.length, hx: snake[0] ? snake[0].x : 0, hy: snake[0] ? snake[0].y : 0, frame: frame, threeOK: !!renderer }; },
      start: function () { startLevel(); },
      eat: function () {
        if (state !== 'play' || !food) return;
        // 直接把蛇头移到食物处并触发一次 step 逻辑：简化为直接加分+增长
        snake.unshift({ x: food.x, y: food.y }); var seg = makeSegment(true, LEVELS[level - 1].col);
        seg.position.set(wx(food.x), 0.4, wz(food.y)); scene.add(seg); snakeMeshes.unshift(seg);
        score++; burst(wx(food.x), wz(food.y), 0xfb7185, 8);
        if (score >= LEVELS[level - 1].target) { state = 'clear'; if (level >= 10) { state = 'win'; C.save.set('prog_snake', 10); } }
        else spawnFood();
      },
      next: function () { if (level >= 10) { state = 'win'; C.save.set('prog_snake', 10); } else { level++; state = 'brief'; } },
      setLevel: function (n) { level = C.clamp(n | 0, 1, 10); },
      turn: function (dx, dy) { changeDir(dx, dy); }
    };
  }
})(window);
