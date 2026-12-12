/* NEON STRIKE - 10 levels, each with a boss, full campaign */
(function () {
  'use strict';
  var C = Core, VW = C.VW, VH = C.VH;

  var LEVELS = [
    { name: '近地轨道', en: 'LOW ORBIT', quota: 8,  bossHp: 26, spd: 1.00, col: '#22d3ee' },
    { name: '小行星带', en: 'ASTEROID BELT', quota: 10, bossHp: 36, spd: 1.10, col: '#38bdf8' },
    { name: '木星风暴', en: 'JUPITER STORM', quota: 12, bossHp: 48, spd: 1.20, col: '#818cf8' },
    { name: '土星环带', en: 'SATURN RINGS', quota: 14, bossHp: 60, spd: 1.30, col: '#a78bfa' },
    { name: '深空走廊', en: 'DEEP CORRIDOR', quota: 16, bossHp: 74, spd: 1.40, col: '#c084fc' },
    { name: '猎户星云', en: 'ORION NEBULA', quota: 18, bossHp: 90, spd: 1.50, col: '#f472b6' },
    { name: '黑洞边缘', en: 'EVENT HORIZON', quota: 20, bossHp: 108, spd: 1.62, col: '#fb7185' },
    { name: '虫洞跃迁', en: 'WORMHOLE', quota: 22, bossHp: 128, spd: 1.74, col: '#fbbf24' },
    { name: '未知星域', en: 'UNKNOWN SECTOR', quota: 24, bossHp: 150, spd: 1.86, col: '#34d399' },
    { name: '母舰核心', en: 'MOTHERSHIP CORE', quota: 26, bossHp: 180, spd: 2.00, col: '#f43f5e' }
  ];

  var state, level, lives, score, combo, comboTimer, frame, spawnTick, shootTick;
  var player, bullets, enemies, ebullets, particles, stars, boss, bossTimer, quota, killed;
  var pointerX = null, paused = false;

  function initArrays() {
    bullets = []; enemies = []; ebullets = []; particles = [];
    boss = null; bossTimer = 0; pointerX = null;
  }
  function resetStars() {
    stars = [];
    for (var i = 0; i < 90; i++) stars.push({ x: Math.random() * VW, y: Math.random() * VH, s: Math.random() * 1.8 + .4, v: Math.random() * 1.6 + .5, h: Math.random() * .5 + .5 });
  }
  function beginLevel() {
    C.unlockAudio();
    var L = LEVELS[level - 1];
    quota = L.quota; killed = 0;
    player = { x: VW / 2, y: VH - 64, r: 20, inv: 0, tilt: 0 };
    lives = 3; combo = 0; comboTimer = 0; frame = 0; spawnTick = 0; shootTick = 0;
    bullets = []; enemies = []; ebullets = []; particles = []; boss = null; bossTimer = 0;
    paused = false;
    state = 'play';
    C.sfx(440, .12, 'triangle', .05, 220);
  }
  function spawnEnemy() {
    var L = LEVELS[level - 1], roll = Math.random(), type, vy, hp, r, col, pts;
    if (roll < .55) { type = 'scout'; vy = 1.7 + level * .16; hp = 1; r = 14; col = L.col; pts = 10; }
    else if (roll < .86) { type = 'zig'; vy = 1.4 + level * .14; hp = 2; r = 17; col = '#a78bfa'; pts = 20; }
    else { type = 'tank'; vy = 1.0 + level * .1; hp = 4 + Math.floor(level / 3); r = 25; col = '#f472b6'; pts = 40; }
    enemies.push({ x: 60 + Math.random() * (VW - 120), y: -40, vy: vy * (L.spd / (1 + level * .16)) * (1 + level * .16),
      hp: hp, maxhp: hp, r: r, type: type, col: col, pts: pts, phase: Math.random() * 6.28, fire: 50 + Math.random() * 90 });
  }
  function spawnBoss() {
    var L = LEVELS[level - 1];
    boss = { x: VW / 2, y: -70, r: 52, hp: L.bossHp, maxhp: L.bossHp, col: L.col, phase: 0, fire: 90, dir: 1, entered: false };
    C.sfx(180, .5, 'sawtooth', .07, 120);
  }
  function killBoss() {
    if (!boss) return;
    boom(boss.x, boss.y, boss.col, 70);
    score += 200 + level * 50;
    boss = null;
    C.sfx(120, .6, 'sawtooth', .08, -70);
    state = 'clear';
    if (score > C.save.getBest('neon')) C.save.best('neon', score);
  }
  function advance() {
    if (level >= 10) {
      state = 'win';
      C.save.set('prog_neon', 10);
      C.save.best('neon', score);
      return;
    }
    level++;
    state = 'brief';
  }
  function boom(x, y, col, n) {
    for (var i = 0; i < (n || 16); i++) {
      var a = Math.random() * 6.283, sp = Math.random() * 3.4 + .6;
      particles.push({ x: x, y: y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 1, dec: .012 + Math.random() * .02, col: col, size: Math.random() * 3 + 1.4 });
    }
  }
  function playerHit() {
    if (player.inv > 0 || state !== 'play') return;
    lives--; combo = 0; player.inv = 90; boom(player.x, player.y, '#f87171', 24);
    C.sfx(120, .35, 'sawtooth', .08, -70);
    if (lives <= 0) { state = 'over'; if (score > C.save.getBest('neon')) C.save.best('neon', score); }
  }
  function addScore(pts) {
    combo++; comboTimer = 110;
    score += pts + (combo >= 3 ? Math.floor(combo / 3) * 5 : 0);
  }

  function update() {
    frame++;
    for (var i = 0; i < stars.length; i++) {
      var s = stars[i]; s.y += s.v * (state === 'play' && !paused ? 1 : .35);
      if (s.y > VH) { s.y = -4; s.x = Math.random() * VW; }
    }
    if (state !== 'play' || paused) { updateParticles(); return; }
    var L = LEVELS[level - 1];

    var dir = (C.keyDown('d') || C.keyDown('arrowright') ? 1 : 0) - (C.keyDown('a') || C.keyDown('arrowleft') ? 1 : 0);
    if (dir) player.x += dir * 7.5;
    else if (pointerX !== null) player.x += (pointerX - player.x) * .18;
    player.x = C.clamp(player.x, player.r + 6, VW - player.r - 6);
    player.tilt += (dir * .3 - player.tilt) * .15;
    if (player.inv > 0) player.inv--;

    shootTick++;
    if (shootTick % 8 === 0) {
      bullets.push({ x: player.x - 9, y: player.y - 14, vy: -12 });
      bullets.push({ x: player.x + 9, y: player.y - 14, vy: -12 });
      if (level >= 3) bullets.push({ x: player.x, y: player.y - 20, vy: -14 });
      C.sfx(680, .045, 'square', .016, 160);
    }

    if (!boss && killed < quota) {
      spawnTick++;
      var gap = Math.max(20, 56 - level * 2);
      if (spawnTick >= gap) { spawnTick = 0; spawnEnemy(); if (level >= 4 && Math.random() < .35) spawnEnemy(); }
    }
    if (killed >= quota && !boss) { bossTimer++; if (bossTimer > 50) spawnBoss(); }

    for (var i = bullets.length - 1; i >= 0; i--) { var b = bullets[i]; b.y += b.vy; if (b.y < -20) bullets.splice(i, 1); }

    for (var i = enemies.length - 1; i >= 0; i--) {
      var e = enemies[i]; e.y += e.vy;
      if (e.type === 'zig') e.x += Math.sin(frame * .05 + e.phase) * 1.6;
      e.x = C.clamp(e.x, e.r, VW - e.r);
      e.fire--;
      if (e.type === 'tank' && e.fire <= 0 && e.y > 0 && e.y < VH * .7) {
        ebullets.push({ x: e.x, y: e.y + e.r, vx: (player.x - e.x) / 55, vy: 3.4, r: 5 });
        e.fire = 100 + Math.random() * 70;
      }
      if (e.y > VH + e.r) { enemies.splice(i, 1); combo = 0; playerHit(); continue; }
      var hit = false;
      for (var j = bullets.length - 1; j >= 0; j--) {
        var b = bullets[j], dx = b.x - e.x, dy = b.y - e.y;
        if (dx * dx + dy * dy < (e.r + 6) * (e.r + 6)) {
          bullets.splice(j, 1); e.hp--; boom(b.x, b.y, e.col, 4);
          if (e.hp <= 0) { boom(e.x, e.y, e.col, e.type === 'tank' ? 30 : 18); addScore(e.pts); killed++; C.sfx(e.type === 'tank' ? 150 : 420, .12, 'triangle', .05, -60); enemies.splice(i, 1); }
          else C.sfx(520, .04, 'square', .02, -80);
          hit = true; break;
        }
      }
      if (hit) continue;
      var pdx = e.x - player.x, pdy = e.y - player.y;
      if (pdx * pdx + pdy * pdy < (e.r + player.r) * (e.r + player.r)) { boom(e.x, e.y, e.col, 18); enemies.splice(i, 1); playerHit(); }
    }

    if (boss) {
      if (!boss.entered) { boss.y += 2.4; if (boss.y >= 90) boss.entered = true; }
      else {
        boss.phase += .02; boss.x = VW / 2 + Math.sin(boss.phase) * (VW / 2 - 90);
        boss.fire--;
        if (boss.fire <= 0) {
          var base = Math.atan2(player.y - boss.y, player.x - boss.x);
          var shots = 3 + Math.floor(level / 3);
          for (var s = 0; s < shots; s++) {
            var a = base + (s - (shots - 1) / 2) * .22;
            ebullets.push({ x: boss.x, y: boss.y + 20, vx: Math.cos(a) * 4.2, vy: Math.sin(a) * 4.2, r: 7, col: boss.col });
          }
          boss.fire = Math.max(42, 90 - level * 4);
          C.sfx(200, .12, 'sawtooth', .04, 80);
        }
      }
      for (var j = bullets.length - 1; j >= 0; j--) {
        var b = bullets[j], dx = b.x - boss.x, dy = b.y - boss.y;
        if (dx * dx + dy * dy < (boss.r + 6) * (boss.r + 6)) {
          bullets.splice(j, 1); boss.hp--; boom(b.x, b.y, boss.col, 3);
          if (boss.hp <= 0) { killBoss(); break; }
        }
      }
      if (boss) {
        var dx2 = boss.x - player.x, dy2 = boss.y - player.y;
        if (dx2 * dx2 + dy2 * dy2 < (boss.r + player.r - 8) * (boss.r + player.r - 8)) playerHit();
      }
    }

    for (var i = ebullets.length - 1; i >= 0; i--) {
      var eb = ebullets[i]; eb.x += eb.vx; eb.y += eb.vy;
      var dx = eb.x - player.x, dy = eb.y - player.y;
      if (dx * dx + dy * dy < (player.r + eb.r) * (player.r + eb.r)) { ebullets.splice(i, 1); playerHit(); continue; }
      if (eb.y > VH + 20 || eb.y < -30 || eb.x < -20 || eb.x > VW + 20) ebullets.splice(i, 1);
    }
    if (comboTimer > 0) { comboTimer--; if (comboTimer === 0 && combo > 0) { combo = 0; } }
    updateParticles();
  }
  function updateParticles() {
    for (var i = particles.length - 1; i >= 0; i--) {
      var p = particles[i]; p.x += p.vx; p.y += p.vy; p.vx *= .97; p.vy *= .97; p.life -= p.dec;
      if (p.life <= 0) particles.splice(i, 1);
    }
  }

  function draw(ctx) {
    C.begin();
    var L = LEVELS[level - 1];
    var g = ctx.createLinearGradient(0, 0, 0, VH);
    g.addColorStop(0, '#0a1040'); g.addColorStop(.6, '#080a24'); g.addColorStop(1, '#05060f');
    ctx.fillStyle = g; ctx.fillRect(0, 0, VW, VH);
    for (var i = 0; i < stars.length; i++) { var s = stars[i]; ctx.globalAlpha = s.h; ctx.fillStyle = '#cfe0ff'; ctx.fillRect(s.x, s.y, s.s, s.s); }
    ctx.globalAlpha = 1;
    ctx.strokeStyle = 'rgba(56,189,248,.05)'; ctx.lineWidth = 1;
    for (var x = 0; x < VW; x += 60) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, VH); ctx.stroke(); }
    for (var y = 0; y < VH; y += 60) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(VW, y); ctx.stroke(); }

    if (state === 'play' || state === 'clear') {
      for (var i = 0; i < particles.length; i++) { var p = particles[i]; ctx.globalAlpha = Math.max(0, p.life); ctx.fillStyle = p.col; ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size); }
      ctx.globalAlpha = 1;
      for (var i = 0; i < bullets.length; i++) { var b = bullets[i]; ctx.shadowColor = '#67e8f9'; ctx.shadowBlur = 10; ctx.fillStyle = '#a5f3fc'; ctx.fillRect(b.x - 2, b.y - 12, 4, 18); ctx.shadowBlur = 0; }
      for (var i = 0; i < ebullets.length; i++) { var eb = ebullets[i]; ctx.shadowColor = eb.col || '#f472b6'; ctx.shadowBlur = 12; ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(eb.x, eb.y, eb.r, 0, 6.283); ctx.fill(); ctx.shadowBlur = 0; }
      for (var i = 0; i < enemies.length; i++) drawEnemy(ctx, enemies[i]);
      if (boss) drawBoss(ctx, boss, L);
      if (player) drawPlayer(ctx, player);
    }

    // HUD
    C.text('关卡 ' + level + '/10', 18, 24, 20, '#e8f0ff', 'left', '900');
    C.text(L.name, 18, 50, 13, L.col, 'left', '700');
    C.text('得分 ' + score, VW - 18, 24, 20, '#22d3ee', 'right', '900');
    C.text('生命 ' + hearts(lives), VW - 18, 50, 16, '#f472b6', 'right', '800');
    if (combo >= 3) C.text('COMBO x' + combo, VW / 2, 26, 18, '#fbbf24', 'center', '900');
    if (state === 'play' || state === 'clear') {
      C.text(boss ? 'BOSS 战' : ('击落 ' + Math.min(killed, quota) + '/' + quota), VW / 2, 66, 14, boss ? '#f87171' : '#9fb2d4', 'center', '800');
      C.progressBar(VW / 2 - 120, 78, 240, 7, boss ? (1 - boss.hp / boss.maxhp) : (killed / quota), boss ? '#f87171' : '#22d3ee');
    }
    if (paused && state === 'play') {
      ctx.fillStyle = 'rgba(5,6,15,.62)'; ctx.fillRect(0, 0, VW, VH);
      C.text('已暂停', VW / 2, VH / 2 - 10, 44, '#e8f0ff', 'center', '900');
      if (C.button(VW / 2 - 80, VH / 2 + 30, 160, 46, '继续', {})) paused = false;
      if (C.button(VW / 2 - 80, VH / 2 + 88, 160, 42, '返回大厅', { fill: 'rgba(148,163,184,.15)', border: '#64748b', size: 17 })) App.back();
    }

    if (state === 'brief') drawBrief(ctx, L);
    else if (state === 'clear') drawClear(ctx, L);
    else if (state === 'over') drawOver(ctx);
    else if (state === 'win') drawWin(ctx);

    if (state === 'play' && C.keyPress('p')) paused = !paused;
  }

  function hearts(n) { var s = ''; for (var i = 0; i < 3; i++) s += i < n ? '♥' : '♡'; return s; }
  function drawEnemy(ctx, e) {
    ctx.save(); ctx.translate(e.x, e.y); ctx.shadowColor = e.col; ctx.shadowBlur = 14;
    ctx.fillStyle = e.col; ctx.beginPath();
    if (e.type === 'tank') ctx.rect(-e.r, -e.r * .7, e.r * 2, e.r * 1.4);
    else if (e.type === 'zig') { ctx.moveTo(0, -e.r); ctx.lineTo(e.r, 0); ctx.lineTo(0, e.r); ctx.lineTo(-e.r, 0); ctx.closePath(); }
    else { ctx.moveTo(0, e.r); ctx.lineTo(e.r, -e.r); ctx.lineTo(-e.r, -e.r); ctx.closePath(); }
    ctx.fill(); ctx.shadowBlur = 0;
    ctx.fillStyle = '#08101f'; ctx.fillRect(-7, -4, 14, 8);
    if (e.hp < e.maxhp) { ctx.fillStyle = '#ffffff44'; ctx.fillRect(-e.r, -e.r - 9, e.r * 2, 4); ctx.fillStyle = '#f87171'; ctx.fillRect(-e.r, -e.r - 9, e.r * 2 * (e.hp / e.maxhp), 4); }
    ctx.restore();
  }
  function drawBoss(ctx, b, L) {
    ctx.save(); ctx.translate(b.x, b.y);
    ctx.shadowColor = b.col; ctx.shadowBlur = 30; ctx.fillStyle = b.col;
    ctx.beginPath();
    ctx.moveTo(0, -b.r); ctx.lineTo(b.r, -b.r * .2); ctx.lineTo(b.r * .7, b.r); ctx.lineTo(-b.r * .7, b.r); ctx.lineTo(-b.r, -b.r * .2); ctx.closePath(); ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#0a0f22'; ctx.fillRect(-30, -14, 60, 20);
    ctx.fillStyle = '#f43f5e'; ctx.fillRect(-22, -8, 44, 8);
    ctx.fillStyle = '#fff'; ctx.fillRect(-24, -42, 48, 5);
    ctx.fillStyle = b.col; ctx.fillRect(-24, -42, 48 * (b.hp / b.maxhp), 5);
    ctx.restore();
    C.text('母舰守卫', b.x, b.y - 58, 13, '#f87171', 'center', '800');
  }
  function drawPlayer(ctx, p) {
    ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.tilt);
    if (p.inv > 0 && Math.floor(frame / 4) % 2 === 0) ctx.globalAlpha = .4;
    ctx.shadowColor = '#22d3ee'; ctx.shadowBlur = 20; ctx.fillStyle = '#38bdf8';
    ctx.beginPath(); ctx.moveTo(0, -24); ctx.lineTo(16, 18); ctx.lineTo(0, 9); ctx.lineTo(-16, 18); ctx.closePath(); ctx.fill();
    ctx.shadowBlur = 0; ctx.fillStyle = '#e0f2fe'; ctx.fillRect(-4, -10, 8, 12);
    var flame = 10 + Math.random() * 8; ctx.fillStyle = '#fb923c'; ctx.beginPath(); ctx.moveTo(-7, 16); ctx.lineTo(0, 16 + flame); ctx.lineTo(7, 16); ctx.closePath(); ctx.fill();
    ctx.restore();
  }
  function overlay(ctx) { ctx.fillStyle = 'rgba(4,6,18,.86)'; ctx.fillRect(0, 0, VW, VH); }
  function drawBrief(ctx, L) {
    overlay(ctx);
    C.text('第 ' + level + ' 关', VW / 2, 150, 30, '#8fa3c8', 'center', '800');
    C.text(L.name, VW / 2, 205, 54, L.col, 'center', '900');
    C.text(L.en, VW / 2, 246, 16, '#64748b', 'center', '700');
    C.text('击落 ' + L.quota + ' 架敌机 → 击败母舰守卫', VW / 2, 300, 18, '#cfe0ff', 'center', '700');
    C.text('拖动 / A D 移动 · 自动开火 · P 暂停', VW / 2, 334, 14, '#7b8db3', 'center', '600');
    if (C.button(VW / 2 - 100, 380, 200, 54, '开始任务', {})) beginLevel();
    if (C.button(VW / 2 - 80, 450, 160, 38, '返回大厅', { fill: 'rgba(148,163,184,.14)', border: '#64748b', size: 16 })) App.back();
  }
  function drawClear(ctx, L) {
    overlay(ctx);
    C.text('关卡完成', VW / 2, 190, 48, '#34d399', 'center', '900');
    C.text('第 ' + level + ' 关 ' + L.name + ' 已肃清', VW / 2, 244, 18, '#cfe0ff', 'center', '700');
    C.text('当前得分 ' + score, VW / 2, 284, 20, '#22d3ee', 'center', '800');
    if (C.button(VW / 2 - 100, 330, 200, 54, level >= 10 ? '查看结局' : '进入下一关', {})) advance();
  }
  function drawOver(ctx) {
    overlay(ctx);
    C.text('任务失败', VW / 2, 190, 48, '#f87171', 'center', '900');
    C.text('得分 ' + score + ' · 第 ' + level + ' 关', VW / 2, 244, 18, '#cfe0ff', 'center', '700');
    if (C.button(VW / 2 - 100, 300, 200, 52, '重试本关', {})) beginLevel();
    if (C.button(VW / 2 - 80, 366, 160, 40, '返回大厅', { fill: 'rgba(148,163,184,.14)', border: '#64748b', size: 16 })) App.back();
  }
  function drawWin(ctx) {
    overlay(ctx);
    var pulse = .5 + .5 * Math.sin(frame * .06);
    C.text('★ 通关 ★', VW / 2, 150, 56, '#fbbf24', 'center', '900');
    C.text('母舰核心已摧毁，银河重归宁静', VW / 2, 210, 20, '#e8f0ff', 'center', '700');
    C.text('最终得分 ' + score, VW / 2, 258, 26, '#22d3ee', 'center', '900');
    C.text('最佳记录 ' + C.save.getBest('neon'), VW / 2, 296, 16, '#8fa3c8', 'center', '700');
    ctx.globalAlpha = pulse;
    C.text('10 / 10 关卡全部完成', VW / 2, 340, 18, '#34d399', 'center', '800');
    ctx.globalAlpha = 1;
    if (C.button(VW / 2 - 100, 380, 200, 52, '返回大厅', {})) App.back();
  }

  // pointer move
  function onMove(e) {
    if (state !== 'play') return;
    var t = (e.touches && e.touches[0]) || e;
    if (t && typeof t.clientX === 'number') pointerX = C.toLogic(t.clientX, t.clientY).x;
  }

  App.register('neon', function () {
    return {
      enter: function () {
        initArrays(); resetStars();
        level = 1; score = 0; lives = 3; state = 'brief'; frame = 0; paused = false;
        var cv = C.canvas;
        cv.ontouchstart = function (e) { onMove(e); if (e.cancelable) e.preventDefault(); };
        cv.ontouchmove = function (e) { onMove(e); if (e.cancelable) e.preventDefault(); };
        cv.ontouchend = function () { pointerX = null; };
        cv.onmousedown = onMove;
        cv.onmousemove = function (e) { if (C.input.pointer.down) onMove(e); };
        cv.onmouseup = function () { pointerX = null; };
        installTest();
      },
      exit: function () {
        var cv = C.canvas;
        cv.ontouchstart = cv.ontouchmove = cv.ontouchend = cv.onmousedown = cv.onmousemove = cv.onmouseup = null;
      },
      update: update,
      draw: draw
    };
  });

  function installTest() {
    window.__NEON = {
      ready: true,
      snap: function () { return { state: state, level: level, lives: lives, killed: killed, quota: quota, bossHp: boss ? boss.hp : 0, score: score, px: player ? Math.round(player.x) : -1 }; },
      start: function () { if (state === 'brief') beginLevel(); },
      clearQuota: function () { killed = quota; },
      spawnBoss: function () { if (!boss) spawnBoss(); },
      killBoss: function () { if (boss) { boss.hp = 1; var saved = boss; boss = null; boom(saved.x, saved.y, saved.col, 20); state = 'clear'; } },
      next: function () { if (state === 'clear') advance(); },
      die: function () { lives = 1; playerHit(); playerHit(); }
    };
  }
})();
