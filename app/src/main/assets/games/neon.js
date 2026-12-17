/* 霓虹突袭 — 纯 2D 太空射击，10 关 + 关底母舰 BOSS，弹幕/连击/道具 */
(function (global) {
  'use strict';
  var C = global.Core;
  var LEVELS = [
    { name: '序章·巡航', quota: 8,  spd: 90,  types: ['scout'], sky: '#070c22' },
    { name: '侦察编队', quota: 10, spd: 105, types: ['scout', 'scout', 'serpent'], sky: '#0a0c2a' },
    { name: '蛇形突袭', quota: 12, spd: 120, types: ['scout', 'serpent', 'serpent'], sky: '#0d0a30' },
    { name: '重甲来袭', quota: 13, spd: 130, types: ['scout', 'serpent', 'heavy'], sky: '#120a2e' },
    { name: '交叉火力', quota: 15, spd: 140, types: ['serpent', 'heavy', 'scout'], sky: '#0a1038' },
    { name: '深空伏击', quota: 16, spd: 150, types: ['serpent', 'heavy', 'heavy'], sky: '#140a34' },
    { name: '精英舰群', quota: 18, spd: 160, types: ['scout', 'serpent', 'heavy'], sky: '#1a0a30' },
    { name: '火线突破', quota: 20, spd: 170, types: ['serpent', 'heavy', 'heavy'], sky: '#10083a' },
    { name: '母舰护卫', quota: 22, spd: 180, types: ['heavy', 'serpent', 'heavy'], sky: '#1c0838' },
    { name: '终局·母舰', quota: 0,  spd: 185, types: ['scout'], sky: '#20063a', boss: true }
  ];
  var state = 'brief', level = 1, lives = 3, killed = 0, quota = 8, score = 0, combo = 0, comboT = 0;
  var px = 480, py = 450, frame = 0, spawnT = 40, shake = 0, message = '', messageT = 0;
  var enemies = [], bullets = [], ebullets = [], particles = [], stars = [], powerups = [];
  var boss = null, invuln = 0, weapon = 0, weaponT = 0;
  var touchActive = false, tX = 480, tY = 450;

  function rnd(a, b) { return a + Math.random() * (b - a); }
  function toast(m) { message = m; messageT = 110; }

  function startLevel() {
    enemies = []; bullets = []; ebullets = []; particles = []; powerups = [];
    quota = LEVELS[level - 1].quota; killed = 0; spawnT = 30; state = 'play';
    px = 480; py = 450; invuln = 90; weapon = 0; weaponT = 0; boss = null;
    if (LEVELS[level - 1].boss) { boss = { hp: 180, maxhp: 180, x: 480, y: 120, t: 0, fire: 70 }; }
    toast('第 ' + level + ' 关 · ' + LEVELS[level - 1].name);
  }

  function spawnEnemy() {
    var types = LEVELS[level - 1].types, type = types[(Math.random() * types.length) | 0];
    var hp = type === 'heavy' ? 5 : (type === 'serpent' ? 2 : 1);
    enemies.push({ type: type, x: rnd(60, 900), y: -30, hp: hp, maxhp: hp, t: rnd(0, 6.28), phase: rnd(0, 6.28), r: type === 'heavy' ? 24 : (type === 'serpent' ? 16 : 13) });
  }
  function shoot() {
    var sp = weapon > 0 ? 1 : 0;
    if (sp === 0) bullets.push({ x: px, y: py - 20, vx: 0, vy: -620, r: 5, dmg: 1, kind: 'p' });
    else { bullets.push({ x: px - 12, y: py - 16, vx: -40, vy: -640, r: 5, dmg: 1, kind: 'p' }); bullets.push({ x: px + 12, y: py - 16, vx: 40, vy: -640, r: 5, dmg: 1, kind: 'p' }); }
    if (frame % 4 === 0) C.sfx(720, .05, 'square', .02, -260);
  }
  function bossShoot(bx, by) {
    var dx = px - bx, dy = py - by, d = Math.sqrt(dx*dx + dy*dy) || 1;
    ebullets.push({ x: bx, y: by, vx: dx/d*210, vy: dy/d*210, r: 7, life: 260 });
  }
  function burst(x, y, color, n, spd) {
    n = n || 12; spd = spd || 160;
    for (var i = 0; i < n; i++) {
      var a = rnd(0, 6.283), s = rnd(.3, 1) * spd;
      particles.push({ x: x, y: y, vx: Math.cos(a)*s, vy: Math.sin(a)*s, life: rnd(18, 34), max: 34, color: color, r: rnd(1.5, 3.5) });
    }
  }
  function hitPlayer() {
    if (state !== 'play' || invuln > 0) return;
    lives--; invuln = 100; shake = 14; combo = 0; C.sfx(140, .28, 'sawtooth', .07, -80);
    burst(px, py, '#38bdf8', 22, 200);
    if (lives <= 0) { state = 'over'; C.save.set('prog_neon', Math.max(parseInt(C.save.get('prog_neon', '0'), 10) || 0, level - 1)); }
  }
  function killEnemy(e, i) {
    enemies.splice(i, 1); killed++; combo++; comboT = 90;
    var pts = (e.type === 'heavy' ? 50 : (e.type === 'serpent' ? 30 : 15)) * (1 + Math.floor(combo / 5));
    score += pts;
    burst(e.x, e.y, e.type === 'heavy' ? '#f59e0b' : (e.type === 'serpent' ? '#a78bfa' : '#f472b6'), e.type === 'heavy' ? 20 : 12);
    C.sfx(320, .09, 'triangle', .05, 200);
    // 掉落道具
    if (Math.random() < .12) powerups.push({ x: e.x, y: e.y, vy: 90, kind: Math.random() < .5 ? 'w' : 'h', t: 0 });
    checkClear();
  }
  function checkClear() {
    if (LEVELS[level - 1].boss) return;
    if (killed >= quota && state === 'play') { state = 'clear'; C.save.best('neon', score); C.sfx(520, .3, 'triangle', .07, 300); }
  }
  function killBoss() {
    if (!boss) return;
    for (var i = 0; i < 5; i++) burst(boss.x + rnd(-60,60), boss.y + rnd(-30,30), i%2?'#fde047':'#f472b6', 24, 220);
    boss = null; score += 1200; C.save.best('neon', score);
    state = level >= 10 ? 'win' : 'clear'; if (level >= 10) C.save.set('prog_neon', 10);
    shake = 18; C.sfx(660, .5, 'triangle', .09, 300);
  }

  function update(dt) {
    frame++;
    if (messageT > 0) messageT--;
    if (comboT > 0) { comboT--; if (comboT === 0) combo = 0; }
    if (shake > 0) shake -= .7;
    for (var si = 0; si < stars.length; si++) { stars[si].y += stars[si].v * (state==='play'?2:1); if (stars[si].y > 540) { stars[si].y = -2; stars[si].x = Math.random()*960; } }

    if (state !== 'play') return;
    if (invuln > 0) invuln--;
    if (weaponT > 0) { weaponT--; if (weaponT === 0) weapon = 0; }

    var k = C.input.keys, spd = 420 * dt;
    if (k['a'] || k['arrowleft']) px -= spd;
    if (k['d'] || k['arrowright']) px += spd;
    if (k['w'] || k['arrowup']) py -= spd;
    if (k['s'] || k['arrowdown']) py += spd;
    if (touchActive) { px = tX; py = tY; }
    px = C.clamp(px, 30, 930); py = C.clamp(py, 120, 510);

    if (frame % (weapon > 0 ? 5 : 8) === 0) shoot();

    var lspd = LEVELS[level - 1].spd;
    if (!LEVELS[level - 1].boss) {
      spawnT -= dt * 60;
      if (spawnT <= 0 && killed + enemies.length < quota) { spawnEnemy(); spawnT = Math.max(20, 62 - level * 4); }
    }
    // 敌机
    for (var ei = enemies.length - 1; ei >= 0; ei--) {
      var e = enemies[ei]; e.y += lspd * dt; e.t += .05;
      if (e.type === 'serpent') e.x += Math.sin(e.t + e.phase) * 1.4;
      if (e.type === 'heavy' && frame % 50 === 0) { ebullets.push({ x: e.x, y: e.y, vx: 0, vy: 190, r: 6, life: 260 }); }
      if (e.y > 560) { enemies.splice(ei, 1); hitPlayer(); continue; }
    }
    // 我方子弹
    for (var bi = bullets.length - 1; bi >= 0; bi--) {
      var b = bullets[bi]; b.x += b.vx*dt; b.y += b.vy*dt;
      if (b.y < -20) { bullets.splice(bi, 1); continue; }
      var hit = false;
      for (var e2 = enemies.length - 1; e2 >= 0; e2--) {
        var en = enemies[e2];
        if (Math.abs(en.x-b.x) < en.r+b.r && Math.abs(en.y-b.y) < en.r+b.r) {
          en.hp -= b.dmg; bullets.splice(bi, 1); hit = true;
          burst(b.x, b.y, '#fef08a', 4, 90);
          if (en.hp <= 0) killEnemy(en, e2);
          break;
        }
      }
      if (hit) continue;
      if (boss && Math.abs(b.x-boss.x) < 78 && Math.abs(b.y-boss.y) < 40) {
        boss.hp -= b.dmg; bullets.splice(bi, 1);
        burst(b.x, b.y, '#fde047', 3, 80);
        if (boss.hp <= 0) killBoss();
      }
    }
    // 敌方子弹
    for (var eb = ebullets.length - 1; eb >= 0; eb--) {
      var q = ebullets[eb]; q.x += q.vx*dt; q.y += q.vy*dt; q.life -= dt*60;
      if (q.life <= 0 || q.y > 560) { ebullets.splice(eb, 1); continue; }
      if (Math.abs(q.x-px) < q.r+14 && Math.abs(q.y-py) < q.r+14) { hitPlayer(); ebullets.splice(eb, 1); }
    }
    // BOSS
    if (boss) {
      boss.t += .02; boss.x = 480 + Math.sin(boss.t) * 300;
      boss.fire -= dt * 60;
      if (boss.fire <= 0 && state === 'play') { bossShoot(boss.x - 70, boss.y + 30); bossShoot(boss.x + 70, boss.y + 30); if (level === 10 && Math.random() < .4) bossShoot(boss.x, boss.y + 40); boss.fire = 58; }
    }
    // 道具
    for (var ui = powerups.length - 1; ui >= 0; ui--) {
      var u = powerups[ui]; u.y += u.vy*dt; u.t += .06;
      if (u.y > 560) { powerups.splice(ui, 1); continue; }
      if (Math.abs(u.x-px) < 22 && Math.abs(u.y-py) < 22) {
        if (u.kind === 'w') { weapon = 1; weaponT = 500; toast('火力升级！双发'); }
        else { lives = Math.min(5, lives+1); toast('生命 +1'); }
        powerups.splice(ui, 1); C.sfx(880, .12, 'sine', .06, 200);
      }
    }
    // 粒子
    for (var pi = particles.length - 1; pi >= 0; pi--) {
      var p2 = particles[pi]; p2.x += p2.vx*dt; p2.y += p2.vy*dt; p2.life -= dt*60;
      if (p2.life <= 0) particles.splice(pi, 1);
    }
  }

  function drawShip(ctx) {
    ctx.save(); ctx.translate(px, py);
    ctx.shadowColor = '#38bdf8'; ctx.shadowBlur = 18;
    // 尾焰
    var fl = 14 + Math.sin(frame*.6)*6;
    ctx.fillStyle = 'rgba(56,189,248,.7)';
    ctx.beginPath(); ctx.moveTo(-8, 14); ctx.lineTo(0, 14+fl); ctx.lineTo(8, 14); ctx.closePath(); ctx.fill();
    // 机身
    ctx.fillStyle = '#38bdf8';
    ctx.beginPath(); ctx.moveTo(0,-24); ctx.lineTo(16,16); ctx.lineTo(6,10); ctx.lineTo(-6,10); ctx.lineTo(-16,16); ctx.closePath(); ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#0c4a6e'; ctx.fillRect(-4, -10, 8, 14);
    ctx.fillStyle = '#e0f2fe'; ctx.beginPath(); ctx.arc(0, -6, 4, 0, 6.283); ctx.fill();
    // 机翼
    ctx.fillStyle = '#7dd3fc'; ctx.fillRect(-18, 8, 8, 6); ctx.fillRect(10, 8, 8, 6);
    ctx.restore();
  }
  function drawEnemy(ctx, e) {
    ctx.save(); ctx.translate(e.x, e.y);
    var col = e.type === 'heavy' ? '#f59e0b' : (e.type === 'serpent' ? '#a78bfa' : '#f472b6');
    ctx.shadowColor = col; ctx.shadowBlur = 12; ctx.fillStyle = col;
    if (e.type === 'scout') {
      ctx.beginPath(); ctx.moveTo(0, 16); ctx.lineTo(14, -12); ctx.lineTo(0, -6); ctx.lineTo(-14, -12); ctx.closePath(); ctx.fill();
    } else if (e.type === 'serpent') {
      ctx.beginPath(); ctx.moveTo(0, 18); ctx.lineTo(12, -10); ctx.lineTo(0, -4); ctx.lineTo(-12, -10); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#7c3aed'; ctx.fillRect(-18, -2, 8, 5); ctx.fillRect(10, -2, 8, 5);
    } else {
      ctx.fillRect(-24, -16, 48, 30);
      ctx.fillStyle = '#b45309'; ctx.fillRect(-30, -6, 60, 8);
      ctx.fillStyle = '#fde68a'; ctx.beginPath(); ctx.arc(0, 0, 6, 0, 6.283); ctx.fill();
    }
    ctx.shadowBlur = 0; ctx.fillStyle = '#fff';
    ctx.beginPath(); ctx.arc(-5, e.type==='heavy'?6:2, 2.5, 0, 6.283); ctx.fill();
    ctx.beginPath(); ctx.arc(5, e.type==='heavy'?6:2, 2.5, 0, 6.283); ctx.fill();
    ctx.restore();
  }
  function drawBoss(ctx) {
    if (!boss) return;
    ctx.save(); ctx.translate(boss.x, boss.y);
    ctx.shadowColor = '#f472b6'; ctx.shadowBlur = 24;
    ctx.fillStyle = '#9d174d'; ctx.fillRect(-110, -34, 220, 68);
    ctx.fillStyle = '#be185d'; ctx.fillRect(-130, -12, 260, 20);
    ctx.fillStyle = '#f472b6'; ctx.beginPath(); ctx.arc(0, 0, 30, 0, 6.283); ctx.fill();
    ctx.shadowBlur = 0; ctx.fillStyle = '#fecdd3'; ctx.beginPath(); ctx.arc(0, 0, 14, 0, 6.283); ctx.fill();
    ctx.fillStyle = '#fde047'; ctx.beginPath(); ctx.arc(0, -44, 12, 0, 6.283); ctx.fill();
    for (var s = -1; s <= 1; s += 2) {
      ctx.fillStyle = '#4c1d95'; ctx.fillRect(s*88-14, -20, 28, 40);
      ctx.shadowColor='#a78bfa'; ctx.shadowBlur=14; ctx.fillStyle='#a78bfa'; ctx.beginPath(); ctx.arc(s*88, 0, 10, 0, 6.283); ctx.fill(); ctx.shadowBlur=0;
    }
    ctx.restore();
  }

  function drawHUD(ctx) {
    C.text('霓虹突袭', 20, 26, 21, '#e8f0ff', 'left', '900');
    C.text('第 ' + level + '/10 关', 20, 52, 13, '#8ab4ff', 'left', '700');
    C.panel(480-100, 12, 200, 34, 'rgba(8,12,30,.7)', 'rgba(140,180,255,.4)');
    C.text('SCORE ' + score, 480, 29, 16, '#fbbf24', 'center', '800');
    C.text(new Array(Math.max(0, lives)+1).join('♥ '), 940, 26, 18, '#fb7185', 'right', '800');
    if (combo >= 3) C.glowText('COMBO ×' + combo, 940, 54, 15, '#fbbf24', 'right', '800', '#f59e0b', 10);
    if (LEVELS[level-1].boss) {
      if (boss) { C.progressBar(480-190, 56, 380, 9, boss.hp/boss.maxhp, '#f43f5e'); C.text('母舰核心', 480, 78, 12, '#fecdd3', 'center', '700'); }
    } else {
      C.progressBar(20, 70, 170, 7, killed/quota, '#22d3ee');
      C.text('击落 ' + killed + '/' + quota, 20, 88, 11, '#9fd8ff', 'left', '700');
    }
    if (C.button(874, 42, 66, 30, '返回', { size: 12, fill: 'rgba(120,120,150,.25)', border: 'rgba(180,190,220,.5)' })) { App.go('hub'); return; }
    if (weapon > 0) C.text('★ 双发火力', 20, 108, 12, '#7dd3fc', 'left', '700');

    if (state === 'brief') {
      C.panel(480-240, 270-115, 480, 230, 'rgba(8,12,34,.93)', '#22d3ee', 2);
      C.text('第 ' + level + ' 关', 480, 270-76, 20, '#7dd3fc', 'center', '800');
      C.glowText(LEVELS[level-1].name, 480, 270-34, 32, '#eaf2ff', 'center', '900', '#38bdf8', 14);
      var d = LEVELS[level-1].boss ? '最终任务：击毁敌方母舰核心' : ('任务目标：击落 ' + quota + ' 架敌机');
      C.text(d, 480, 270+10, 15, '#b8c8e8', 'center', '600');
      C.text('移动：WASD / 方向键 / 触屏　自动射击', 480, 270+38, 12, '#7f93b8', 'center', '600');
      if (C.button(480-100, 270+62, 200, 44, '开始任务', { key: 'enter', fill: 'rgba(56,189,248,.3)' })) { C.unlockAudio(); startLevel(); }
    } else if (state === 'clear') {
      C.panel(480-210, 270-95, 420, 190, 'rgba(8,20,40,.94)', '#34d399', 2);
      C.glowText('★ 关卡完成 ★', 480, 270-52, 28, '#6ee7b7', 'center', '900', '#34d399', 14);
      C.text('本关得分 ' + score, 480, 270-10, 16, '#eaf2ff', 'center', '700');
      if (C.button(480-100, 270+32, 200, 44, '进入下一关', { key: 'enter', fill: 'rgba(52,211,153,.25)', border: '#34d399' })) { level++; state = 'brief'; }
    } else if (state === 'win') {
      C.panel(480-260, 270-125, 520, 250, 'rgba(8,20,40,.95)', '#fbbf24', 3);
      C.glowText('★ 通关！母舰已被击毁 ★', 480, 270-80, 26, '#fde047', 'center', '900', '#fbbf24', 16);
      C.text('你完成了全部 10 关，银河重归宁静', 480, 270-34, 15, '#eaf2ff', 'center', '600');
      C.text('最终得分 ' + score + '   最高分 ' + C.save.getBest('neon'), 480, 270+2, 16, '#fbbf24', 'center', '800');
      if (C.button(480-100, 270+52, 200, 44, '返回游戏厅', { fill: 'rgba(251,191,36,.25)', border: '#fbbf24' })) App.go('hub');
    } else if (state === 'over') {
      C.panel(480-210, 270-95, 420, 190, 'rgba(40,8,20,.94)', '#fb7185', 2);
      C.glowText('任务失败', 480, 270-52, 28, '#fb7185', 'center', '900', '#fb7185', 14);
      C.text('得分 ' + score + ' · 到达第 ' + level + ' 关', 480, 270-8, 15, '#eaf2ff', 'center', '600');
      if (C.button(480-100, 270+32, 200, 44, '重新挑战', { fill: 'rgba(251,113,133,.3)', border: '#fb7185' })) { lives=3; score=0; level=1; state='brief'; }
    }
    if (messageT > 0 && state === 'play') { ctx.globalAlpha = Math.min(1, messageT/35); C.text(message, 480, 140, 15, '#cfe6ff', 'center', '700'); ctx.globalAlpha = 1; }
  }

  function draw(ctx) {
    C.begin();
    var lv = LEVELS[level-1];
    var g = ctx.createLinearGradient(0, 0, 0, 540);
    g.addColorStop(0, lv.sky); g.addColorStop(1, '#04050d');
    ctx.fillStyle = g; ctx.fillRect(0, 0, 960, 540);
    // 星空（带速度线）
    for (var i = 0; i < stars.length; i++) { var s = stars[i]; ctx.globalAlpha = s.h; ctx.fillStyle='#cfe0ff'; ctx.fillRect(s.x, s.y, s.s, s.s + (state==='play'?4:0)); }
    ctx.globalAlpha = 1;
    // 透视网格
    ctx.save(); ctx.strokeStyle = 'rgba(56,120,220,.13)'; ctx.lineWidth = 1;
    for (var gx = -6; gx <= 6; gx++) { ctx.beginPath(); ctx.moveTo(480+gx*60, 540); ctx.lineTo(480+gx*14, 200); ctx.stroke(); }
    var scroll = (frame * (state==='play'?2.5:.5)) % 40;
    for (var gy = 0; gy < 12; gy++) { var yy = 200 + ((gy*40+scroll) % 340); ctx.globalAlpha = (yy-200)/340*.5; ctx.beginPath(); ctx.moveTo(0, yy); ctx.lineTo(960, yy); ctx.stroke(); }
    ctx.restore(); ctx.globalAlpha = 1;

    ctx.save();
    if (shake > 0) ctx.translate(rnd(-shake,shake)*.4, rnd(-shake,shake)*.4);
    // 道具
    for (var ui = 0; ui < powerups.length; ui++) { var u = powerups[ui]; ctx.save(); ctx.translate(u.x,u.y); ctx.scale(1+.15*Math.sin(u.t),1+.15*Math.sin(u.t)); C.glowDot(0,0,11,u.kind==='w'?'#38bdf8':'#34d399',u.kind==='w'?'#38bdf8':'#34d399'); ctx.fillStyle='#04121f'; ctx.font='bold 13px sans-serif'; ctx.textAlign='center'; ctx.textBaseline='middle'; ctx.fillText(u.kind==='w'?'W':'+',0,0); ctx.restore(); }
    // 敌机
    for (var ei = 0; ei < enemies.length; ei++) drawEnemy(ctx, enemies[ei]);
    // BOSS
    drawBoss(ctx);
    // 子弹
    for (var bi = 0; bi < bullets.length; bi++) { var b = bullets[bi]; C.glowDot(b.x, b.y, b.r, '#7dd3fc', '#38bdf8'); }
    for (var eb = 0; eb < ebullets.length; eb++) { var q = ebullets[eb]; C.glowDot(q.x, q.y, q.r, '#fb7185', '#f43f5e'); }
    // 粒子
    for (var pi = 0; pi < particles.length; pi++) { var p2 = particles[pi]; ctx.globalAlpha = Math.max(0, p2.life/p2.max); C.glowDot(p2.x, p2.y, p2.r, p2.color, p2.color); }
    ctx.globalAlpha = 1;
    // 玩家
    if (invuln <= 0 || Math.floor(frame/4)%2===0) drawShip(ctx);
    ctx.restore();
    drawHUD(ctx);
  }

  function bindTouch() {
    var cv = C.canvas;
    if (cv._neon2TouchBound) return; cv._neon2TouchBound = true;
    function set(e) { var tt=e.changedTouches[0], L=C.toLogic(tt.clientX,tt.clientY); tX=C.clamp(L.x,30,930); tY=C.clamp(L.y,120,510); }
    cv.addEventListener('touchstart', function(e){ if(state!=='play')return; touchActive=true; set(e); if(e.cancelable)e.preventDefault(); }, {passive:false});
    cv.addEventListener('touchmove', function(e){ if(!touchActive)return; set(e); if(e.cancelable)e.preventDefault(); }, {passive:false});
    function end(){ touchActive=false; }
    cv.addEventListener('touchend', end); cv.addEventListener('touchcancel', end);
  }

  global.App.register('neon', function () {
    return {
      enter: function () {
        stars = C.makeStars(140);
        state='brief'; level=1; lives=3; killed=0; score=0; combo=0; frame=0; shake=0;
        px=480; py=450; message=''; messageT=0; quota=LEVELS[0].quota;
        enemies=[]; bullets=[]; ebullets=[]; particles=[]; powerups=[]; boss=null;
        bindTouch(); installTest();
      },
      exit: function () { global.__NEON = null; },
      update: update, draw: draw
    };
  });

  function installTest() {
    global.__NEON = {
      ready: true,
      snap: function () { return { state:state, level:level, lives:lives, killed:killed, quota:quota, score:score, bossHp:boss?boss.hp:0, frame:frame, px:px, py:py }; },
      start: function () { startLevel(); },
      clearQuota: function () { killed=quota; checkClear(); },
      killBoss: function () { killBoss(); },
      spawnBoss: function () { if(!boss) boss={hp:180,maxhp:180,x:480,y:120,t:0,fire:70}; },
      next: function () { level++; state='brief'; },
      setLevel: function (n) { level=C.clamp(n|0,1,10); }
    };
  }
})(window);
