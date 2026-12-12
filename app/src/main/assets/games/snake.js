/* NEON SNAKE - 10 levels, grid snake, target score per level, full campaign */
(function () {
  'use strict';
  var C = Core, VW = C.VW, VH = C.VH;
  var CELL = 24, COLS = 34, ROWS = 18, GX = 44, GY = 96;
  var GW = COLS * CELL, GH = ROWS * CELL;

  // interval = 帧数/步（约 60fps）。20 帧≈0.33秒/步，8 帧≈0.13秒/步，速度合理且递增
  var LEVELS = [
    { name: '苏醒', target: 5, interval: 20, col: '#34d399' },
    { name: '加速', target: 8, interval: 18, col: '#22d3ee' },
    { name: '回旋', target: 11, interval: 16, col: '#38bdf8' },
    { name: '迷宫心', target: 14, interval: 15, col: '#818cf8' },
    { name: '疾行', target: 17, interval: 13, col: '#a78bfa' },
    { name: '蛇影', target: 20, interval: 12, col: '#c084fc' },
    { name: '霓虹雨', target: 24, interval: 11, col: '#f472b6' },
    { name: '极速', target: 28, interval: 10, col: '#fb7185' },
    { name: '盘龙', target: 32, interval: 9, col: '#fbbf24' },
    { name: '终焉之蛇', target: 38, interval: 8, col: '#ef4444' }
  ];

  var state, level, snake, dir, nextDir, food, eaten, tick, score, particles, sceneLevel, frame;
  var obstacles, flash;

  function beginLevel() {
    C.unlockAudio();
    level = sceneLevel;
    var L = LEVELS[level - 1];
    var cy = Math.floor(ROWS / 2), cx = Math.floor(COLS / 2);
    snake = [{ x: cx, y: cy }, { x: cx - 1, y: cy }, { x: cx - 2, y: cy }];
    dir = { x: 1, y: 0 }; nextDir = { x: 1, y: 0 };
    eaten = 0; tick = 0; score = score || 0; particles = []; frame = 0; flash = 0;
    obstacles = [];
    if (level >= 4) {
      var n = Math.min(14, (level - 3) * 3);
      for (var i = 0; i < n; i++) {
        var ox = C.randi(3, COLS - 4), oy = C.randi(2, ROWS - 3);
        if (Math.abs(ox - cx) > 4 || Math.abs(oy - cy) > 3) obstacles.push({ x: ox, y: oy });
      }
    }
    spawnFood();
    state = 'play';
    C.sfx(520, .12, 'triangle', .05, 180);
  }
  function spawnFood() {
    for (var t = 0; t < 200; t++) {
      var x = C.randi(0, COLS - 1), y = C.randi(0, ROWS - 1);
      if (cellFree(x, y)) { food = { x: x, y: y, ph: 0 }; return; }
    }
    food = { x: 2, y: 2, ph: 0 };
  }
  function cellFree(x, y) {
    for (var i = 0; i < snake.length; i++) if (snake[i].x === x && snake[i].y === y) return false;
    for (var i = 0; i < obstacles.length; i++) if (obstacles[i].x === x && obstacles[i].y === y) return false;
    return true;
  }
  function boom(cx, cy, col, n) {
    for (var i = 0; i < n; i++) {
      var a = C.rand(0, 6.283), s = C.rand(.5, 3);
      particles.push({ x: cx, y: cy, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: 1, dec: C.rand(.02, .05), col: col, size: C.rand(2, 5) });
    }
  }
  function levelClear() {
    score += 100 * level;
    C.save.best('snake', score);
    if (level >= 10) { state = 'win'; C.save.set('prog_snake', 10); }
    else { C.save.set('prog_snake', Math.max(parseInt(C.save.get('prog_snake', '0'), 10) || 0, level)); state = 'clear'; }
    C.sfx(880, .3, 'triangle', .06, 440);
  }
  function die() {
    state = 'over';
    flash = 14;
    C.save.set('prog_snake', Math.max(parseInt(C.save.get('prog_snake', '0'), 10) || 0, level - 1));
    C.sfx(140, .5, 'sawtooth', .08, -80);
  }
  function setDir(x, y) {
    if (dir.x === -x && dir.y === -y) return;
    nextDir = { x: x, y: y };
  }
  function step() {
    dir = nextDir;
    var head = { x: snake[0].x + dir.x, y: snake[0].y + dir.y };
    // wall / self / obstacle collision
    if (head.x < 0 || head.y < 0 || head.x >= COLS || head.y >= ROWS) { die(); return; }
    for (var i = 0; i < obstacles.length; i++) if (obstacles[i].x === head.x && obstacles[i].y === head.y) { die(); return; }
    for (var i = 0; i < snake.length - (food && food.x === head.x && food.y === head.y ? 0 : 1); i++)
      if (snake[i].x === head.x && snake[i].y === head.y) { die(); return; }
    snake.unshift(head);
    if (food && food.x === head.x && food.y === head.y) {
      eaten++; score += 10;
      var L = LEVELS[level - 1];
      boom(GX + head.x * CELL + CELL / 2, GY + head.y * CELL + CELL / 2, L.col, 12);
      C.sfx(620 + eaten * 12, .08, 'square', .035, 120);
      if (eaten >= L.target) { levelClear(); return; }
      spawnFood();
    } else snake.pop();
  }
  function update() {
    frame++;
    if (flash > 0) flash--;
    for (var i = particles.length - 1; i >= 0; i--) {
      var p = particles[i]; p.x += p.vx; p.y += p.vy; p.vy += .06; p.life -= p.dec;
      if (p.life <= 0) particles.splice(i, 1);
    }
    if (state !== 'play') return;
    if (C.keyPress('p')) { state = 'paused'; return; }
    if (C.keyDown('a') || C.keyDown('arrowleft')) setDir(-1, 0);
    else if (C.keyDown('d') || C.keyDown('arrowright')) setDir(1, 0);
    else if (C.keyDown('w') || C.keyDown('arrowup')) setDir(0, -1);
    else if (C.keyDown('s') || C.keyDown('arrowdown')) setDir(0, 1);
    // swipe on touch
    var p = C.input.pointer;
    if (p.pressed) { swipeX = p.x; swipeY = p.y; }
    if (p.released && swipeX !== null) {
      var dx = p.x - swipeX, dy = p.y - swipeY;
      if (Math.abs(dx) > Math.abs(dy) && Math.abs(dx) > 20) setDir(dx > 0 ? 1 : -1, 0);
      else if (Math.abs(dy) > 20) setDir(0, dy > 0 ? 1 : -1);
      swipeX = null;
    }
    var L = LEVELS[level - 1];
    if (food) food.ph += .08;
    tick++;
    if (tick >= L.interval) { tick = 0; step(); }
  }
  var swipeX = null, swipeY = null;

  function draw(ctx) {
    C.begin();
    var L = LEVELS[level - 1];
    ctx.fillStyle = '#060a12'; ctx.fillRect(0, 0, VW, VH);
    // playfield
    C.roundRect(GX - 6, GY - 6, GW + 12, GH + 12, 12, '#0a1020', '#1e293b', 2);
    // grid
    ctx.strokeStyle = 'rgba(255,255,255,.025)'; ctx.lineWidth = 1;
    for (var c = 0; c <= COLS; c++) { ctx.beginPath(); ctx.moveTo(GX + c * CELL, GY); ctx.lineTo(GX + c * CELL, GY + GH); ctx.stroke(); }
    for (var r = 0; r <= ROWS; r++) { ctx.beginPath(); ctx.moveTo(GX, GY + r * CELL); ctx.lineTo(GX + GW, GY + r * CELL); ctx.stroke(); }
    // obstacles
    for (var i = 0; i < obstacles.length; i++) {
      var o = obstacles[i];
      C.roundRect(GX + o.x * CELL + 2, GY + o.y * CELL + 2, CELL - 4, CELL - 4, 5, '#3f2a52', '#7c5a9a', 1.5);
    }
    // food
    if (food) {
      var fx = GX + food.x * CELL + CELL / 2, fy = GY + food.y * CELL + CELL / 2;
      var pulse = 1 + Math.sin(food.ph * 2) * .12;
      ctx.save(); ctx.translate(fx, fy); ctx.scale(pulse, pulse);
      ctx.shadowColor = '#fb7185'; ctx.shadowBlur = 16; ctx.fillStyle = '#ff5a8a';
      ctx.beginPath();
      // heart shape
      ctx.moveTo(0, 6); ctx.bezierCurveTo(-10, -2, -8, -10, 0, -5); ctx.bezierCurveTo(8, -10, 10, -2, 0, 6);
      ctx.fill(); ctx.restore();
    }
    // particles
    for (var i = 0; i < particles.length; i++) { var p = particles[i]; ctx.globalAlpha = Math.max(0, p.life); ctx.fillStyle = p.col; ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size); }
    ctx.globalAlpha = 1;
    // snake
    for (var i = snake.length - 1; i >= 0; i--) {
      var s = snake[i], sx = GX + s.x * CELL + 2, sy = GY + s.y * CELL + 2;
      var isHead = i === 0;
      var shade = isHead ? '#ffffff' : L.col;
      var alpha = isHead ? 1 : Math.max(.35, 1 - i / (snake.length + 6));
      ctx.globalAlpha = alpha;
      ctx.save();
      if (isHead) { ctx.shadowColor = L.col; ctx.shadowBlur = 14; }
      C.roundRect(sx, sy, CELL - 4, CELL - 4, isHead ? 7 : 5, shade, null, 0);
      if (isHead) {
        ctx.shadowBlur = 0;
        ctx.fillStyle = '#0a1020';
        var ex = sx + (dir.x > 0 ? CELL - 10 : (dir.x < 0 ? 6 : 8)), ey = sy + (dir.y > 0 ? CELL - 10 : (dir.y < 0 ? 6 : 8));
        ctx.fillRect(dir.x !== 0 ? ex : sx + 6, dir.y !== 0 ? ey : sy + 6, dir.x !== 0 ? 4 : 4, dir.y !== 0 ? 4 : 4);
        if (dir.x !== 0) { ctx.fillRect(ex, sy + 5, 4, 4); ctx.fillRect(ex, sy + CELL - 11, 4, 4); }
        else { ctx.fillRect(sx + 5, ey, 4, 4); ctx.fillRect(sx + CELL - 11, ey, 4, 4); }
      }
      ctx.restore();
    }
    ctx.globalAlpha = 1;
    if (flash > 0) { ctx.fillStyle = 'rgba(255,60,60,' + (flash / 14 * .3) + ')'; ctx.fillRect(GX, GY, GW, GH); }

    // HUD
    C.roundRect(8, 4, VW - 16, 34, 12, 'rgba(6,10,24,.82)', L.col, 1);
    C.text('霓虹贪吃蛇 · 第 ' + level + '/10 关', 22, 21, 18, '#fff', 'left', '900');
    C.text(L.name, 250, 21, 14, L.col, 'left', '700');
    C.text('目标 ' + Math.min(eaten, L.target) + '/' + L.target, VW - 250, 21, 16, '#fb7185', 'left', '800');
    C.text('得分 ' + score, VW - 120, 21, 16, '#fbbf24', 'left', '800');
    C.text('方向键 / WASD / 滑动控制 · P 暂停', VW / 2, VH - 16, 12, '#5f7197', 'center', '600');

    if (state === 'paused') drawPaused(ctx);
    else if (state === 'brief') drawBrief(ctx);
    else if (state === 'clear') drawClear(ctx);
    else if (state === 'over') drawOver(ctx);
    else if (state === 'win') drawWin(ctx);
  }
  function overlay(ctx) { ctx.fillStyle = 'rgba(4,6,18,.88)'; ctx.fillRect(0, 0, VW, VH); }
  function drawBrief(ctx) {
    overlay(ctx); var L = LEVELS[sceneLevel - 1];
    C.text('第 ' + sceneLevel + ' 关', VW / 2, 150, 28, '#8fa3c8', 'center', '800');
    C.text(L.name, VW / 2, 205, 52, L.col, 'center', '900');
    C.text('吃到 ' + L.target + ' 颗心即可过关 · 别撞墙、撞自己或障碍', VW / 2, 262, 17, '#cfe0ff', 'center', '700');
    C.text('方向键 / WASD / 滑动 · 速度会越来越快', VW / 2, 298, 14, '#8fa3c8', 'center', '600');
    if (C.button(VW / 2 - 100, 350, 200, 54, '开始游戏', {})) beginLevel();
    if (C.button(VW / 2 - 80, 420, 160, 38, '返回大厅', { fill: 'rgba(148,163,184,.14)', border: '#64748b', size: 16 })) App.back();
  }
  function drawPaused(ctx) {
    overlay(ctx);
    C.text('已暂停', VW / 2, VH / 2 - 30, 44, '#e8f0ff', 'center', '900');
    if (C.button(VW / 2 - 90, VH / 2 + 24, 180, 50, '继续', {})) state = 'play';
    if (C.button(VW / 2 - 90, VH / 2 + 86, 180, 42, '返回大厅', { fill: 'rgba(148,163,184,.14)', border: '#64748b', size: 16 })) App.back();
  }
  function drawClear(ctx) {
    overlay(ctx);
    C.text('关卡完成', VW / 2, 180, 48, '#34d399', 'center', '900');
    C.text('第 ' + level + ' 关 · ' + LEVELS[level - 1].name + ' 达成', VW / 2, 238, 19, '#e8f0ff', 'center', '700');
    C.text('得分 ' + score, VW / 2, 276, 18, '#fbbf24', 'center', '800');
    if (C.button(VW / 2 - 100, 324, 200, 54, level >= 10 ? '查看结局' : '进入下一关', {})) {
      if (level >= 10) state = 'win'; else { sceneLevel = level + 1; state = 'brief'; }
    }
  }
  function drawOver(ctx) {
    overlay(ctx);
    C.text('游戏结束', VW / 2, 180, 48, '#f87171', 'center', '900');
    C.text('吃到 ' + eaten + '/' + LEVELS[level - 1].target + ' · 第 ' + level + ' 关', VW / 2, 236, 18, '#cfe0ff', 'center', '700');
    if (C.button(VW / 2 - 100, 300, 200, 52, '重试本关', {})) { score = Math.max(0, score - eaten * 10); beginLevel(); }
    if (C.button(VW / 2 - 80, 366, 160, 40, '返回大厅', { fill: 'rgba(148,163,184,.14)', border: '#64748b', size: 16 })) App.back();
  }
  function drawWin(ctx) {
    overlay(ctx);
    C.text('★ 通关 ★', VW / 2, 170, 56, '#fbbf24', 'center', '900');
    C.text('十关全破，霓虹蛇王诞生！', VW / 2, 232, 22, '#e8f0ff', 'center', '800');
    C.text('最终得分 ' + score + ' · 最佳 ' + C.save.getBest('snake'), VW / 2, 278, 18, '#22d3ee', 'center', '800');
    if (C.button(VW / 2 - 100, 340, 200, 52, '返回大厅', {})) App.back();
  }

  App.register('snake', function () {
    return {
      enter: function () {
        // brief 状态主循环也在跑，先初始化所有会被 draw 访问的数组/状态
        level = 1; sceneLevel = 1; score = 0; state = 'brief'; swipeX = null;
        snake = [{ x: 8, y: 9 }]; obstacles = []; particles = []; food = null;
        eaten = 0; tick = 0; frame = 0; flash = 0; dir = { x: 1, y: 0 }; nextDir = { x: 1, y: 0 };
        installTest();
      },
      exit: function () {},
      update: update, draw: draw
    };
  });

  function installTest() {
    window.__SNAKE = {
      ready: true,
      snap: function () { return { state: state, level: level, eaten: eaten, target: LEVELS[level - 1].target, score: score, len: snake ? snake.length : 0, hx: snake ? snake[0].x : -1, hy: snake ? snake[0].y : -1 }; },
      start: function () { if (state === 'brief') beginLevel(); },
      eat: function (n) { var L = LEVELS[level - 1]; eaten = Math.min(L.target, eaten + (n || L.target)); score += (n || L.target) * 10; if (eaten >= L.target) levelClear(); },
      next: function () { if (state === 'clear') { sceneLevel = level + 1; state = 'brief'; } },
      forceDie: function () { die(); }
    };
  }
})();
