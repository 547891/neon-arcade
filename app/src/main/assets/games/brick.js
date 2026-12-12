/* BRICK BREAKER - 10 levels, paddle + ball, unique layouts, full campaign */
(function () {
  'use strict';
  var C = Core, VW = C.VW, VH = C.VH;
  var COLS = 12, ROWS = 8, BW = 60, BH = 26, GAP = 4;
  var BX = Math.floor((VW - (COLS * (BW + GAP) - GAP)) / 2), BY = 80;

  var LEVELS = [
    { name: '启程', rows: 3, pattern: 'solid', ballSpd: 5.2, col: '#22d3ee' },
    { name: '彩虹桥', rows: 4, pattern: 'rainbow', ballSpd: 5.5, col: '#a78bfa' },
    { name: '棋盘', rows: 4, pattern: 'checker', ballSpd: 5.8, col: '#f472b6' },
    { name: '金字塔', rows: 5, pattern: 'pyramid', ballSpd: 6.0, col: '#fbbf24' },
    { name: '钻石', rows: 5, pattern: 'diamond', ballSpd: 6.3, col: '#34d399' },
    { name: '双翼', rows: 5, pattern: 'wings', ballSpd: 6.6, col: '#60a5fa' },
    { name: '迷宫', rows: 6, pattern: 'maze', ballSpd: 6.9, col: '#c084fc' },
    { name: '波浪', rows: 6, pattern: 'wave', ballSpd: 7.2, col: '#fb7185' },
    { name: '要塞', rows: 7, pattern: 'fortress', ballSpd: 7.5, col: '#f97316' },
    { name: '终焉核心', rows: 7, pattern: 'core', ballSpd: 8.0, col: '#ef4444', hp: 2 }
  ];

  var state, level, bricks, ball, paddle, lives, score, particles, powerups, stars;
  var combo, frame, launch, shake, sceneLevel;

  function buildBricks(L) {
    bricks = [];
    var hpMax = L.hp || 1;
    for (var r = 0; r < L.rows; r++) for (var c = 0; c < COLS; c++) {
      var on = false;
      var p = L.pattern;
      if (p === 'solid') on = true;
      else if (p === 'rainbow') on = true;
      else if (p === 'checker') on = (r + c) % 2 === 0;
      else if (p === 'pyramid') on = c >= r && c < COLS - r;
      else if (p === 'diamond') on = Math.abs(c - (COLS - 1) / 2) + Math.abs(r - (L.rows - 1) / 2) <= (L.rows + COLS) / 4 + 1;
      else if (p === 'wings') on = c < 3 || c > COLS - 4 || (r > 1 && c >= 4 && c <= 7);
      else if (p === 'maze') on = (r % 2 === 0) || (c % 3 === 0);
      else if (p === 'wave') on = Math.abs(c - (COLS - 1) / 2) < (L.rows - r) * .9 + 1;
      else if (p === 'fortress') on = !(r === 2 && (c === 2 || c === 3 || c === 8 || c === 9)) && !(r === 3 && (c === 1 || c === 10));
      else if (p === 'core') on = true;
      if (!on) continue;
      var col = p === 'rainbow' ? 'hsl(' + ((c * 30 + r * 45) % 360) + ',80%,62%)' : hslShift(L.col, r, L.rows);
      var hp = hpMax;
      if (p === 'core' && r < 2) hp = 3;
      bricks.push({ x: BX + c * (BW + GAP), y: BY + r * (BH + GAP), w: BW, h: BH, hp: hp, maxhp: hp, col: col, alive: true });
    }
  }
  function hslShift(hex, r, rows) {
    // simple lighten toward white with depth
    var num = parseInt(hex.slice(1), 16), rr = (num >> 16) & 255, g = (num >> 8) & 255, b = num & 255;
    var t = r / Math.max(1, rows - 1) * .35;
    rr = Math.round(rr + (255 - rr) * t); g = Math.round(g + (255 - g) * t); b = Math.round(b + (255 - b) * t);
    return 'rgb(' + rr + ',' + g + ',' + b + ')';
  }
  function beginLevel() {
    C.unlockAudio();
    level = sceneLevel;
    var L = LEVELS[level - 1];
    buildBricks(L);
    paddle = { x: VW / 2, y: VH - 42, w: 110, h: 14 };
    ball = { x: paddle.x, y: paddle.y - 10, vx: 0, vy: 0, r: 8, stuck: true };
    lives = 3; combo = 0; particles = []; powerups = []; frame = 0; shake = 0;
    launch = false;
    state = 'play';
    C.sfx(520, .14, 'triangle', .05, 200);
  }
  function launchBall() {
    if (!ball.stuck) return;
    ball.stuck = false;
    var L = LEVELS[level - 1];
    var a = -Math.PI / 2 + C.rand(-.35, .35);
    ball.vx = Math.cos(a) * L.ballSpd; ball.vy = Math.sin(a) * L.ballSpd;
    C.sfx(680, .08, 'square', .04, 120);
  }
  function boom(x, y, col, n) {
    for (var i = 0; i < n; i++) {
      var a = C.rand(0, 6.283), s = C.rand(.5, 3);
      particles.push({ x: x, y: y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: 1, dec: C.rand(.02, .05), col: col, size: C.rand(1.5, 4) });
    }
  }
  function loseLife() {
    lives--;
    combo = 0; shake = 10;
    C.sfx(160, .4, 'sawtooth', .07, -80);
    if (lives <= 0) { state = 'over'; C.save.set('prog_brick', Math.max(parseInt(C.save.get('prog_brick', '0'), 10) || 0, level - 1)); }
    else { ball.x = paddle.x; ball.y = paddle.y - 10; ball.vx = 0; ball.vy = 0; ball.stuck = true; }
  }
  function levelClear() {
    score += 100 * level + lives * 25;
    C.save.best('brick', score);
    if (level >= 10) { state = 'win'; C.save.set('prog_brick', 10); }
    else { C.save.set('prog_brick', Math.max(parseInt(C.save.get('prog_brick', '0'), 10) || 0, level)); state = 'clear'; }
    C.sfx(880, .3, 'triangle', .06, 440);
  }

  function update() {
    frame++;
    if (shake > .4) shake *= .84;
    for (var i = 0; i < stars.length; i++) { var s = stars[i]; s.y += s.v; if (s.y > VH) { s.y = -2; s.x = C.rand(0, VW); } }
    if (state !== 'play') { updateParticles(); return; }
    if (C.keyPress('p')) { state = 'paused'; return; }
    // paddle: keyboard + pointer
    var pv = C.input.pointer;
    if (C.keyDown('a') || C.keyDown('arrowleft')) paddle.x -= 8;
    if (C.keyDown('d') || C.keyDown('arrowright')) paddle.x += 8;
    if (pv.down && pv.y > VH * .5) paddle.x = pv.x;
    paddle.x = C.clamp(paddle.x, paddle.w / 2 + 4, VW - paddle.w / 2 - 4);

    if (ball.stuck) {
      ball.x = paddle.x; ball.y = paddle.y - 10;
      if (pv.pressed || C.keyPress(' ') || C.keyPress('enter')) launchBall();
    } else {
      // substep movement for collision stability
      var steps = Math.max(1, Math.ceil(Math.sqrt(ball.vx * ball.vx + ball.vy * ball.vy) / 4));
      for (var st = 0; st < steps; st++) {
        ball.x += ball.vx / steps; ball.y += ball.vy / steps;
        // walls
        if (ball.x - ball.r < 0) { ball.x = ball.r; ball.vx = Math.abs(ball.vx); C.sfx(300, .03, 'square', .02); }
        if (ball.x + ball.r > VW) { ball.x = VW - ball.r; ball.vx = -Math.abs(ball.vx); C.sfx(300, .03, 'square', .02); }
        if (ball.y - ball.r < 0) { ball.y = ball.r; ball.vy = Math.abs(ball.vy); C.sfx(300, .03, 'square', .02); }
        // paddle
        if (ball.vy > 0 && ball.y + ball.r >= paddle.y - paddle.h / 2 && ball.y < paddle.y + paddle.h / 2 &&
            Math.abs(ball.x - paddle.x) < paddle.w / 2 + ball.r) {
          ball.y = paddle.y - paddle.h / 2 - ball.r - 1;
          var rel = C.clamp((ball.x - paddle.x) / (paddle.w / 2), -1, 1);
          var spd = Math.sqrt(ball.vx * ball.vx + ball.vy * ball.vy);
          var a = -Math.PI / 2 + rel * 1.05;
          ball.vx = Math.cos(a) * spd; ball.vy = Math.sin(a) * spd;
          C.sfx(420, .05, 'triangle', .03, 100);
        }
        // bricks
        for (var i = 0; i < bricks.length; i++) {
          var b = bricks[i]; if (!b.alive) continue;
          if (ball.x + ball.r > b.x && ball.x - ball.r < b.x + b.w && ball.y + ball.r > b.y && ball.y - ball.r < b.y + b.h) {
            // resolve by smallest overlap
            var ovX = Math.min(ball.x + ball.r - b.x, b.x + b.w - (ball.x - ball.r));
            var ovY = Math.min(ball.y + ball.r - b.y, b.y + b.h - (ball.y - ball.r));
            if (ovX < ovY) ball.vx = -ball.vx; else ball.vy = -ball.vy;
            b.hp--;
            combo++;
            if (b.hp <= 0) {
              b.alive = false; score += 10 + Math.floor(combo / 5) * 2;
              boom(b.x + b.w / 2, b.y + b.h / 2, b.col, 9);
              if (Math.random() < .09) spawnPowerup(b.x + b.w / 2, b.y + b.h / 2);
              C.sfx(500 + Math.random() * 200, .06, 'square', .025, 80);
            } else { boom(b.x + b.w / 2, b.y + b.h / 2, '#fff', 4); C.sfx(340, .04, 'square', .02); }
            break;
          }
        }
        if (ball.y - ball.r > VH) { loseLife(); break; }
      }
    }
    // powerups fall
    for (var i = powerups.length - 1; i >= 0; i--) {
      var pw = powerups[i]; pw.y += 2.4;
      if (pw.y + 14 > paddle.y - paddle.h / 2 && pw.y - 14 < paddle.y + paddle.h / 2 && Math.abs(pw.x - paddle.x) < paddle.w / 2 + 14) {
        if (pw.kind === 'expand') paddle.w = 150;
        else if (pw.kind === 'multi') { ball.vx *= 1.18; ball.vy *= 1.18; }
        else if (pw.kind === 'life') lives++;
        toast(pw.label); C.sfx(760, .15, 'sine', .05, 240);
        powerups.splice(i, 1); continue;
      }
      if (pw.y > VH + 20) powerups.splice(i, 1);
    }
    // clear check
    var remain = bricks.filter(function (b) { return b.alive; }).length;
    if (remain === 0) levelClear();
    updateParticles();
    if (messageT > 0) messageT--;
  }
  var message = '', messageT = 0;
  function toast(t) { message = t; messageT = 90; }
  function spawnPowerup(x, y) {
    var kinds = ['expand', 'multi', 'life'], k = kinds[C.randi(0, 2)];
    powerups.push({ x: x, y: y, kind: k, label: k === 'expand' ? '加宽' : (k === 'multi' ? '加速' : '+1命') });
  }
  function updateParticles() {
    for (var i = particles.length - 1; i >= 0; i--) {
      var p = particles[i]; p.x += p.vx; p.y += p.vy; p.vy += .05; p.life -= p.dec;
      if (p.life <= 0) particles.splice(i, 1);
    }
  }

  function draw(ctx) {
    C.begin();
    var L = LEVELS[level - 1];
    var g = ctx.createLinearGradient(0, 0, 0, VH);
    g.addColorStop(0, '#0a0c28'); g.addColorStop(1, '#05060f');
    ctx.fillStyle = g; ctx.fillRect(0, 0, VW, VH);
    for (var i = 0; i < stars.length; i++) { var s = stars[i]; ctx.globalAlpha = s.h * .5; ctx.fillStyle = L.col; ctx.fillRect(s.x, s.y, s.s, s.s); }
    ctx.globalAlpha = 1;
    ctx.save();
    if (shake > .4) ctx.translate(C.rand(-shake, shake), C.rand(-shake, shake));
    for (var i = 0; i < bricks.length; i++) {
      var b = bricks[i]; if (!b.alive) continue;
      C.roundRect(b.x, b.y, b.w, b.h, 5, b.col, 'rgba(255,255,255,.35)', 1);
      ctx.fillStyle = 'rgba(255,255,255,.28)'; ctx.fillRect(b.x + 3, b.y + 3, b.w - 6, 4);
      if (b.maxhp > 1) {
        ctx.fillStyle = 'rgba(0,0,0,.3)'; ctx.fillRect(b.x + 6, b.y + b.h - 7, b.w - 12, 3);
        ctx.fillStyle = '#fff'; ctx.fillRect(b.x + 6, b.y + b.h - 7, (b.w - 12) * (b.hp / b.maxhp), 3);
      }
    }
    for (var i = 0; i < powerups.length; i++) {
      var pw = powerups[i];
      C.roundRect(pw.x - 14, pw.y - 12, 28, 24, 6, 'rgba(251,191,36,.3)', '#fbbf24', 2);
      C.text(pw.label, pw.x, pw.y, 11, '#fff', 'center', '800');
    }
    for (var i = 0; i < particles.length; i++) { var p = particles[i]; ctx.globalAlpha = Math.max(0, p.life); ctx.fillStyle = p.col; ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size); }
    ctx.globalAlpha = 1;
    if (state !== 'over' && state !== 'win') {
      C.roundRect(paddle.x - paddle.w / 2, paddle.y - paddle.h / 2, paddle.w, paddle.h, 7, '#38bdf8', '#7dd3fc', 2);
      ctx.save(); ctx.shadowColor = L.col; ctx.shadowBlur = 16; ctx.fillStyle = '#fff';
      ctx.beginPath(); ctx.arc(ball.x, ball.y, ball.r, 0, 6.283); ctx.fill(); ctx.restore();
    }
    ctx.restore();
    // HUD
    C.text('幻彩打砖块 · 第 ' + level + '/10 关', 18, 22, 18, '#fff', 'left', '900');
    C.text(L.name, 18, 44, 13, L.col, 'left', '700');
    C.text('得分 ' + score, VW - 18, 22, 18, '#fbbf24', 'right', '900');
    C.text('生命 ' + hearts(lives), VW - 18, 44, 15, '#f472b6', 'right', '800');
    if (combo >= 5) C.text('COMBO x' + combo, VW / 2, 30, 16, '#22d3ee', 'center', '800');
    if (ball.stuck && state === 'play') C.text('点击 / 空格 发球', VW / 2, VH - 90, 16, '#cfe0ff', 'center', '700');
    if (messageT > 0) { ctx.globalAlpha = Math.min(1, messageT / 30); C.text(message, VW / 2, VH - 70, 18, '#fbbf24', 'center', '800'); ctx.globalAlpha = 1; }

    if (state === 'paused') drawPaused(ctx);
    else if (state === 'brief') drawBrief(ctx);
    else if (state === 'clear') drawClear(ctx);
    else if (state === 'over') drawOver(ctx);
    else if (state === 'win') drawWin(ctx);
  }
  function hearts(n) { var s = ''; for (var i = 0; i < 3; i++) s += i < n ? '♥' : '♡'; return s; }
  function overlay(ctx) { ctx.fillStyle = 'rgba(4,6,18,.88)'; ctx.fillRect(0, 0, VW, VH); }
  function drawBrief(ctx) {
    overlay(ctx); var L = LEVELS[sceneLevel - 1];
    C.text('第 ' + sceneLevel + ' 关', VW / 2, 150, 28, '#8fa3c8', 'center', '800');
    C.text(L.name, VW / 2, 205, 52, L.col, 'center', '900');
    C.text('打碎全部砖块即可过关 · 接住弹球别让它掉落', VW / 2, 262, 17, '#cfe0ff', 'center', '700');
    C.text('拖动 / A D 控制挡板 · 点击发球 · 金色道具别错过', VW / 2, 298, 14, '#8fa3c8', 'center', '600');
    if (C.button(VW / 2 - 100, 350, 200, 54, '开始挑战', {})) beginLevel();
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
    C.text('第 ' + level + ' 关 · ' + LEVELS[level - 1].name + ' 已清空', VW / 2, 238, 19, '#e8f0ff', 'center', '700');
    C.text('得分 ' + score, VW / 2, 276, 18, '#fbbf24', 'center', '800');
    if (C.button(VW / 2 - 100, 324, 200, 54, level >= 10 ? '查看结局' : '进入下一关', {})) {
      if (level >= 10) state = 'win'; else { sceneLevel = level + 1; state = 'brief'; }
    }
  }
  function drawOver(ctx) {
    overlay(ctx);
    C.text('游戏结束', VW / 2, 180, 48, '#f87171', 'center', '900');
    C.text('得分 ' + score + ' · 第 ' + level + ' 关', VW / 2, 236, 18, '#cfe0ff', 'center', '700');
    if (C.button(VW / 2 - 100, 300, 200, 52, '重试本关', {})) beginLevel();
    if (C.button(VW / 2 - 80, 366, 160, 40, '返回大厅', { fill: 'rgba(148,163,184,.14)', border: '#64748b', size: 16 })) App.back();
  }
  function drawWin(ctx) {
    overlay(ctx);
    C.text('★ 通关 ★', VW / 2, 170, 56, '#fbbf24', 'center', '900');
    C.text('10 关全部击破，砖块之王诞生！', VW / 2, 232, 22, '#e8f0ff', 'center', '800');
    C.text('最终得分 ' + score + ' · 最佳 ' + C.save.getBest('brick'), VW / 2, 278, 18, '#22d3ee', 'center', '800');
    if (C.button(VW / 2 - 100, 340, 200, 52, '返回大厅', {})) App.back();
  }

  App.register('brick', function () {
    return {
      enter: function () {
        stars = []; for (var i = 0; i < 70; i++) stars.push({ x: C.rand(0, VW), y: C.rand(0, VH), s: C.rand(.5, 2), v: C.rand(.15, .5), h: C.rand(.3, .7) });
        level = 1; sceneLevel = 1; score = 0; state = 'brief';
        // brief 状态主循环也在跑，初始化所有会被 draw 访问的数组/状态
        particles = []; powerups = []; combo = 0; frame = 0; shake = 0; message = ''; messageT = 0;
        var L = LEVELS[0]; buildBricks(L);
        paddle = { x: VW / 2, y: VH - 42, w: 110, h: 14 };
        ball = { x: VW / 2, y: VH - 52, vx: 0, vy: 0, r: 8, stuck: true };
        installTest();
      },
      exit: function () {},
      update: update, draw: draw
    };
  });

  function installTest() {
    window.__BRICK = {
      ready: true,
      snap: function () { return { state: state, level: level, lives: lives, score: score, remain: bricks.filter(function (b) { return b.alive; }).length, total: bricks.length, bx: Math.round(ball.x), by: Math.round(ball.y), stuck: ball.stuck }; },
      start: function () { if (state === 'brief') beginLevel(); },
      clearAll: function () { for (var i = 0; i < bricks.length; i++) if (bricks[i].alive) { bricks[i].alive = false; boom(bricks[i].x, bricks[i].y, bricks[i].col, 3); } },
      next: function () { if (state === 'clear') { sceneLevel = level + 1; state = 'brief'; } },
      forceLose: function () { lives = 1; loseLife(); }
    };
  }
})();
