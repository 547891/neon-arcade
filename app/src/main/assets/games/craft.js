/* BLOCK REALM - 4 dimensions, 10 levels, kawaii Sieve Realm, final boss Sieve Dragon
 * Top-down block world: mine blocks, collect drops, fight creatures, find portal, beat bosses.
 */
(function () {
  'use strict';
  var C = Core, VW = C.VW, VH = C.VH;
  var TILE = 44, COLS = 22, ROWS = 11, TOP = 40;
  var GW = COLS * TILE, GH = ROWS * TILE; // 968 x 484
  var OX = Math.floor((VW - GW) / 2), OY = TOP + Math.floor((VH - TOP - GH) / 2);

  // Block types
  var B = { AIR: 0, GRASS: 1, DIRT: 2, STONE: 3, ORE: 4, WOOD: 5, LEAVES: 6, LAVA: 7, ENDSTONE: 8, CANDY: 9, PORTAL: 10, BEDROCK: 11 };
  var SOLID = {}; SOLID[B.DIRT] = SOLID[B.STONE] = SOLID[B.ORE] = SOLID[B.WOOD] = SOLID[B.ENDSTONE] = SOLID[B.CANDY] = SOLID[B.BEDROCK] = true;

  // Dimension visual themes
  var DIM = {
    overworld: { name: '主世界', bg: '#1a2e1a', gnd: '#243b24', grass: '#5ec24a', dirt: '#7a5230', stone: '#8a8f98', ore: '#c9a227', wood: '#9c6b3f', leaf: '#3f9c3f', lava: '#ff6a1a', sky: '#8fd3ff' },
    nether: { name: '下界', bg: '#2a0f0f', gnd: '#3a1414', grass: '#7a2020', dirt: '#5a1c12', stone: '#4a3030', ore: '#ff7a2a', wood: '#5a3020', leaf: '#8a2a1a', lava: '#ff5a10', sky: '#ff8a4a' },
    end: { name: '末地', bg: '#160d24', gnd: '#1d1430', grass: '#4a3070', dirt: '#2e2048', stone: '#6a5a86', ore: '#c06ce0', wood: '#5a4a7a', leaf: '#6a4a9a', lava: '#b060ff', sky: '#c9a6ff' },
    sieve: { name: '筛界', bg: '#2a1030', gnd: '#3a1840', grass: '#ff9ecb', dirt: '#ffc2dd', stone: '#e6a0d0', ore: '#b6ff9e', wood: '#ffb37a', leaf: '#ff8fc0', lava: '#ff7ec0', sky: '#ffd1ec' }
  };

  // Creature templates
  var CT = {
    pig: { name: '猪', hp: 2, r: 15, spd: .55, hostile: false, drop: '肉', col: '#f9a8b8' },
    cow: { name: '牛', hp: 3, r: 16, spd: .5, hostile: false, drop: '皮革', col: '#a78b6b' },
    zombie: { name: '僵尸', hp: 3, r: 15, spd: .7, hostile: true, dmg: 1, drop: '腐肉', col: '#6fbf5a' },
    skeleton: { name: '骷髅', hp: 3, r: 15, spd: .66, hostile: true, dmg: 1, drop: '骨头', col: '#e6e6e6' },
    spider: { name: '蜘蛛', hp: 3, r: 15, spd: .95, hostile: true, dmg: 1, drop: '蛛丝', col: '#8a4a6a' },
    piglin: { name: '猪人', hp: 4, r: 16, spd: .78, hostile: true, dmg: 1, drop: '金锭', col: '#d98a5a' },
    ghast: { name: '恶魂', hp: 4, r: 18, spd: .4, hostile: true, dmg: 2, ranged: true, drop: '泪滴', col: '#f2ece0' },
    magma: { name: '岩浆怪', hp: 4, r: 16, spd: .7, hostile: true, dmg: 1, drop: '岩浆膏', col: '#ff8a3a' },
    enderman: { name: '末影人', hp: 6, r: 16, spd: 1.0, hostile: true, dmg: 2, drop: '珍珠', col: '#3a2a5a' },
    silverfish: { name: '末影蠹', hp: 3, r: 12, spd: .9, hostile: true, dmg: 1, drop: '鳞片', col: '#9a9a9a' },
    shaike: { name: '筛壳', hp: 3, r: 15, spd: .7, hostile: true, dmg: 1, drop: '筛晶', col: '#ff9ecb', kawaii: true },
    shaigu: { name: '筛髅', hp: 4, r: 15, spd: .8, hostile: true, dmg: 1, drop: '筛骨', col: '#fff0f7', kawaii: true },
    shaokui: { name: '筛傀儡', hp: 14, r: 24, spd: .5, hostile: true, dmg: 2, elite: true, drop: '筛核', col: '#ff8fc0', kawaii: true },
    shailong: { name: '筛龙', hp: 70, r: 46, spd: .62, hostile: true, dmg: 3, ranged: true, boss: true, drop: '筛龙之心', col: '#ff6fb5', kawaii: true }
  };

  // 10 levels across 4 dimensions
  var LEVELS = [
    { dim: 'overworld', name: '初入主世界', goalMine: 4, goalKill: 3, mobs: ['pig', 'cow', 'zombie'] },
    { dim: 'overworld', name: '矿洞探险', goalMine: 6, goalKill: 5, mobs: ['zombie', 'skeleton', 'spider'] },
    { dim: 'nether', name: '踏入下界', goalMine: 5, goalKill: 4, mobs: ['piglin', 'magma'] },
    { dim: 'nether', name: '恶魂峡谷', goalMine: 7, goalKill: 6, mobs: ['piglin', 'ghast', 'magma'] },
    { dim: 'end', name: '末地之门', goalMine: 5, goalKill: 5, mobs: ['enderman', 'silverfish'] },
    { dim: 'end', name: '末影 sanctuary', goalMine: 7, goalKill: 7, mobs: ['enderman', 'silverfish', 'spider'] },
    { dim: 'sieve', name: '欢迎来到筛界', goalMine: 5, goalKill: 5, mobs: ['shaike', 'shaigu'] },
    { dim: 'sieve', name: '糖果森林', goalMine: 7, goalKill: 7, mobs: ['shaike', 'shaigu', 'pig'] },
    { dim: 'sieve', name: '筛傀儡工厂', goalMine: 6, goalKill: 6, elite: 'shaokui', mobs: ['shaike', 'shaigu'] },
    { dim: 'sieve', name: '筛龙巢穴 · 终局', goalMine: 4, goalKill: 4, boss: 'shailong', mobs: ['shaike', 'shaigu'] }
  ];

  var state, level, dim, theme, grid, player, mobs, drops, ebullets, particles, stars;
  var mined, killed, portal, atkCd, invul, frame, spawnTick, message, messageT, shake;
  var attacking, atkAnim, hp, maxHp, keys;

  function rnd(a, b) { return a + Math.random() * (b - a); }
  function ri(a, b) { return Math.floor(rnd(a, b + 1)); }

  function genGrid(L) {
    grid = [];
    for (var r = 0; r < ROWS; r++) {
      var row = [];
      for (var c = 0; c < COLS; c++) {
        var edge = (r === 0 || c === 0 || r === ROWS - 1 || c === COLS - 1);
        var v = B.AIR;
        if (edge) v = B.BEDROCK;
        else {
          var roll = Math.random();
          if (L.dim === 'overworld') {
            if (roll < .20) v = B.GRASS; else if (roll < .30) v = B.STONE; else if (roll < .36) v = B.ORE; else if (roll < .43) v = B.WOOD; else if (roll < .48) v = B.LEAVES;
          } else if (L.dim === 'nether') {
            if (roll < .18) v = B.STONE; else if (roll < .28) v = B.ORE; else if (roll < .40) v = B.LAVA; else if (roll < .46) v = B.WOOD;
          } else if (L.dim === 'end') {
            if (roll < .22) v = B.ENDSTONE; else if (roll < .30) v = B.ORE; else if (roll < .35) v = B.STONE;
          } else { // sieve
            if (roll < .20) v = B.CANDY; else if (roll < .30) v = B.GRASS; else if (roll < .38) v = B.ORE; else if (roll < .45) v = B.LEAVES;
          }
        }
        row.push(v);
      }
      grid.push(row);
    }
    // Clear a spawn area around center
    var cr = Math.floor(ROWS / 2), cc = Math.floor(COLS / 2);
    for (var dr = -1; dr <= 1; dr++) for (var dc = -1; dc <= 1; dc++) grid[cr + dr][cc + dc] = B.AIR;
    return { cr: cr, cc: cc };
  }
  function tileAt(px, py) {
    var c = Math.floor((px - OX) / TILE), r = Math.floor((py - OY) / TILE);
    if (c < 0 || r < 0 || c >= COLS || r >= ROWS) return B.BEDROCK;
    return grid[r][c];
  }
  function centerOf(c, r) { return { x: OX + c * TILE + TILE / 2, y: OY + r * TILE + TILE / 2 }; }
  function freeSpot() {
    for (var t = 0; t < 60; t++) {
      var c = ri(1, COLS - 2), r = ri(1, ROWS - 2);
      if (!SOLID[grid[r][c]] && grid[r][c] !== B.LAVA) {
        var p = centerOf(c, r);
        if (C.dist2(p.x, p.y, player.x, player.y) > 120 * 120) return p;
      }
    }
    return { x: OX + GW / 2 + rnd(-100, 100), y: OY + GH / 2 + rnd(-80, 80) };
  }
  function spawnMob(type, at) {
    var t = CT[type], p = at || freeSpot();
    mobs.push({ type: type, x: p.x, y: p.y, hp: t.hp, maxhp: t.hp, r: t.r, phase: rnd(0, 6.28),
      fire: ri(60, 140), hitFlash: 0, kb: 0 });
  }
  function beginLevel(fromRetry) {
    C.unlockAudio();
    level = sceneLevel;
    var L = LEVELS[level - 1];
    dim = L.dim; theme = DIM[dim];
    var c = genGrid(L);
    var sp = centerOf(c.cc, c.cr);
    player = { x: sp.x, y: sp.y, r: 15, dir: 1, face: 1 };
    hp = maxHp = 5 + Math.floor(level / 3);
    mobs = []; drops = []; ebullets = []; particles = [];
    mined = 0; killed = 0; portal = null; atkCd = 0; invul = 0; frame = 0; spawnTick = 0;
    attacking = false; atkAnim = 0; shake = 0; keys = {};
    message = ''; messageT = 0;
    // spawn initial mobs
    for (var i = 0; i < 4 + level; i++) spawnMob(L.mobs[ri(0, L.mobs.length - 1)]);
    if (L.elite) spawnMob(L.elite);
    state = 'play';
    toast(L.name);
    C.sfx(440, .14, 'triangle', .05, 180);
  }
  function toast(t) { message = t; messageT = 150; }
  function sceneLevelTo(n) { sceneLevel = n; }

  function killMob(i, byPlayer) {
    var m = mobs[i], t = CT[m.type];
    boom(m.x, m.y, t.col, t.boss ? 60 : (t.elite ? 30 : 14));
    if (byPlayer) {
      killed++;
      drops.push({ x: m.x, y: m.y, text: '+' + t.drop, life: 70, col: '#fff' });
      if (t.boss) { onBossDead(); }
      else if (t.elite) toast('击败精英 · ' + t.name + '!');
    }
    mobs.splice(i, 1);
  }
  function onBossDead() {
    C.save.set('prog_craft', 10);
    state = 'win';
    C.sfx(880, .6, 'triangle', .07, 440);
  }
  function openPortal() {
    if (portal) return;
    var p = freeSpot();
    portal = { x: p.x, y: p.y, t: 0 };
    toast('传送门已开启 · 走进去');
    C.sfx(660, .3, 'sine', .06, 440);
  }
  function checkGoal() {
    if (state !== 'play') return;
    var L = LEVELS[level - 1];
    if (mined >= L.goalMine && killed >= L.goalKill) {
      if (L.boss) {
        if (!mobs.some(function (m) { return CT[m.type].boss; })) spawnMob(L.boss, { x: OX + GW / 2, y: OY + 90 });
      } else openPortal();
    }
  }
  function hurtPlayer(dmg) {
    if (invul > 0) return;
    hp -= dmg; invul = 55; shake = 8;
    C.sfx(140, .3, 'sawtooth', .08, -60);
    if (hp <= 0) {
      state = 'over';
      C.save.set('prog_craft', Math.max(parseInt(C.save.get('prog_craft', '0'), 10) || 0, level - 1));
    }
  }
  function boom(x, y, col, n) {
    for (var i = 0; i < n; i++) {
      var a = rnd(0, 6.283), s = rnd(.6, 3.6);
      particles.push({ x: x, y: y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: 1, dec: rnd(.015, .04), col: col, size: rnd(1.5, 4) });
    }
  }
  function attack() {
    if (atkCd > 0 || state !== 'play') return;
    atkCd = 16; atkAnim = 12; attacking = true;
    C.sfx(520, .08, 'square', .03, 240);
    var f = player.face, fx = player.x + f * 34, fy = player.y;
    // hit mobs in facing arc
    for (var i = mobs.length - 1; i >= 0; i--) {
      var m = mobs[i];
      if (Math.abs(m.x - fx) < m.r + 30 && Math.abs(m.y - fy) < m.r + 26 && (m.x - player.x) * f > -10) {
        m.hp--; m.hitFlash = 8; m.kb = f * 8;
        boom(m.x, m.y, CT[m.type].col, 4);
        if (m.hp <= 0) killMob(i, true);
      }
    }
    // mine adjacent blocks
    var bc = Math.floor((fx - OX) / TILE), br = Math.floor((fy - OY) / TILE);
    var candidates = [[bc, br], [Math.floor((player.x - OX) / TILE), Math.floor((player.y - OY) / TILE)]];
    for (var k = 0; k < candidates.length; k++) {
      var c = candidates[k][0], r = candidates[k][1];
      if (r < 0 || c < 0 || r >= ROWS || c >= COLS) continue;
      var b = grid[r][c];
      if (b === B.GRASS || b === B.STONE || b === B.ORE || b === B.WOOD || b === B.ENDSTONE || b === B.CANDY) {
        grid[r][c] = B.AIR;
        mined++;
        var p = centerOf(c, r);
        boom(p.x, p.y, blockColor(b, theme), 8);
        drops.push({ x: p.x, y: p.y, text: '+方块', life: 55, col: '#ffe08a' });
        C.sfx(300, .06, 'triangle', .03, 60);
        break;
      }
    }
    checkGoal();
  }

  function update(dt) {
    frame++;
    if (messageT > 0) messageT--;
    if (shake > 0) shake *= .8;
    for (var i = 0; i < stars.length; i++) { var s = stars[i]; s.y += s.v; if (s.y > VH) { s.y = -2; s.x = rnd(0, VW); } }
    if (state !== 'play') { updateParticles(); return; }
    if (C.keyPress('p')) { state = 'paused'; return; }

    if (atkCd > 0) atkCd--;
    if (atkAnim > 0) atkAnim--;
    if (invul > 0) invul--;

    // movement: keyboard + pointer drag
    var mx = 0, my = 0;
    if (C.keyDown('a') || C.keyDown('arrowleft')) mx -= 1;
    if (C.keyDown('d') || C.keyDown('arrowright')) mx += 1;
    if (C.keyDown('w') || C.keyDown('arrowup')) my -= 1;
    if (C.keyDown('s') || C.keyDown('arrowdown')) my += 1;
    var p = C.input.pointer;
    if (p.down && !C.inRect(0, 0, VW, 40) && p.y > 44) {
      if (p.x < OX + 90) { // left area virtual dpad handled by keys mostly; use drag as joystick relative to player
        var dx = p.x - player.x, dy = p.y - player.y, d = Math.sqrt(dx * dx + dy * dy);
        if (d > 24) { mx += dx / d; my += dy / d; }
      }
    }
    if (mx || my) {
      var len = Math.sqrt(mx * mx + my * my); mx /= len; my /= len;
      if (Math.abs(mx) > .2) player.face = mx > 0 ? 1 : -1;
      movePlayer(mx * 3.1, my * 3.1);
    }
    // attack input: space / J / tap on right 65% area
    if (C.keyPress(' ') || C.keyPress('j') || C.keyPress('k')) attack();
    else if (p.pressed && p.x > OX + GW * .35) attack();

    // mobs AI
    for (var i = mobs.length - 1; i >= 0; i--) {
      var m = mobs[i], t = CT[m.type];
      if (m.hitFlash > 0) m.hitFlash--;
      var dx = player.x - m.x, dy = player.y - m.y, dist = Math.sqrt(dx * dx + dy * dy) || 1;
      var sp = t.spd;
      if (t.boss) {
        // boss orbits above player and fires volleys
        var tx = player.x + Math.cos(frame * .02) * 150, ty = player.y - 120;
        moveMob(m, (tx - m.x) * .02, (ty - m.y) * .02);
        m.fire--;
        if (m.fire <= 0) {
          for (var q = 0; q < 6; q++) {
            var a = Math.atan2(dy, dx) + (q - 2.5) * .18;
            ebullets.push({ x: m.x, y: m.y, vx: Math.cos(a) * 3.2, vy: Math.sin(a) * 3.2, r: 8, dmg: 1, life: 260, col: '#ff6fb5' });
          }
          m.fire = 70;
          C.sfx(220, .18, 'sawtooth', .05, 60);
        }
      } else if (t.hostile) {
        moveMob(m, dx / dist * sp, dy / dist * sp);
        if (dist < m.r + player.r + 2) hurtPlayer(t.dmg);
        if (t.ranged && dist < 300) {
          m.fire--;
          if (m.fire <= 0) { ebullets.push({ x: m.x, y: m.y, vx: dx / dist * 2.6, vy: dy / dist * 2.6, r: 6, dmg: 2, life: 220, col: '#fff' }); m.fire = 130; }
        }
      } else {
        // passive wander / flee
        m.phase += .03;
        if (dist < 110) moveMob(m, -dx / dist * sp, -dy / dist * sp);
        else moveMob(m, Math.cos(m.phase) * sp * .5, Math.sin(m.phase) * sp * .5);
      }
    }
    // mob projectiles
    for (var i = ebullets.length - 1; i >= 0; i--) {
      var e = ebullets[i]; e.x += e.vx; e.y += e.vy; e.life--;
      if (C.dist2(e.x, e.y, player.x, player.y) < (player.r + e.r) * (player.r + e.r)) { ebullets.splice(i, 1); hurtPlayer(e.dmg); continue; }
      if (e.life <= 0 || e.x < OX || e.x > OX + GW || e.y < OY || e.y > OY + GH) ebullets.splice(i, 1);
    }
    // respawn mobs gradually to keep pressure (but not during boss)
    var L = LEVELS[level - 1];
    var hasBoss = L.boss && mobs.some(function (m) { return CT[m.type].boss; });
    if (!hasBoss && mobs.length < 4 + Math.floor(level / 2)) {
      spawnTick++;
      if (spawnTick > 140) { spawnTick = 0; spawnMob(L.mobs[ri(0, L.mobs.length - 1)]); }
    }
    // portal entry
    if (portal && C.dist2(player.x, player.y, portal.x, portal.y) < (player.r + 20) * (player.r + 20)) {
      if (level >= 10) { state = 'win'; C.save.set('prog_craft', 10); }
      else { levelUp(); }
    }
    updateParticles();
    for (var i = drops.length - 1; i >= 0; i--) { drops[i].life--; drops[i].y -= .5; if (drops[i].life <= 0) drops.splice(i, 1); }
  }
  function levelUp() {
    C.save.set('prog_craft', Math.max(parseInt(C.save.get('prog_craft', '0'), 10) || 0, level));
    state = 'clear';
    C.sfx(660, .3, 'triangle', .05, 330);
  }
  function movePlayer(dx, dy) {
    var nx = player.x + dx, ny = player.y + dy;
    if (!isBlocked(nx, player.y, player.r)) player.x = clampWorldX(nx);
    if (!isBlocked(player.x, ny, player.r)) player.y = clampWorldY(ny);
  }
  function moveMob(m, dx, dy) {
    if (m.kb) { dx += m.kb; m.kb *= .7; if (Math.abs(m.kb) < .3) m.kb = 0; }
    if (!isBlocked(m.x + dx, m.y, m.r * .7)) m.x = clampWorldX(m.x + dx);
    if (!isBlocked(m.x, m.y + dy, m.r * .7)) m.y = clampWorldY(m.y + dy);
  }
  function clampWorldX(x) { return C.clamp(x, OX + 18, OX + GW - 18); }
  function clampWorldY(y) { return C.clamp(y, OY + 18, OY + GH - 18); }
  function isBlocked(x, y, r) {
    var pts = [[x - r, y - r], [x + r, y - r], [x - r, y + r], [x + r, y + r]];
    for (var i = 0; i < pts.length; i++) if (SOLID[tileAt(pts[i][0], pts[i][1])]) return true;
    return false;
  }
  function updateParticles() {
    for (var i = particles.length - 1; i >= 0; i--) {
      var p = particles[i]; p.x += p.vx; p.y += p.vy; p.vx *= .96; p.vy *= .96; p.life -= p.dec;
      if (p.life <= 0) particles.splice(i, 1);
    }
  }
  function blockColor(b, th) {
    if (b === B.GRASS) return th.grass; if (b === B.DIRT) return th.dirt; if (b === B.STONE) return th.stone;
    if (b === B.ORE) return th.ore; if (b === B.WOOD) return th.wood; if (b === B.LEAVES) return th.leaf;
    if (b === B.LAVA) return th.lava; if (b === B.ENDSTONE) return th.stone; if (b === B.CANDY) return th.grass;
    if (b === B.BEDROCK) return '#22242b'; return th.gnd;
  }

  function draw(ctx) {
    C.begin();
    ctx.fillStyle = theme ? theme.bg : '#0a0a12';
    ctx.fillRect(0, 0, VW, VH);
    for (var i = 0; i < stars.length; i++) { var s = stars[i]; ctx.globalAlpha = s.h * .5; ctx.fillStyle = theme ? theme.sky : '#fff'; ctx.fillRect(s.x, s.y, s.s, s.s); }
    ctx.globalAlpha = 1;

    ctx.save();
    if (shake > .4) ctx.translate(rnd(-shake, shake), rnd(-shake, shake));
    // ground
    ctx.fillStyle = theme.gnd; ctx.fillRect(OX, OY, GW, GH);
    drawGrid(ctx);
    // portal
    if (portal) drawPortal(ctx, portal);
    // drops text
    for (var i = 0; i < drops.length; i++) { var d = drops[i]; ctx.globalAlpha = Math.min(1, d.life / 30); C.text(d.text, d.x, d.y, 13, d.col, 'center', '800'); }
    ctx.globalAlpha = 1;
    // mobs
    for (var i = 0; i < mobs.length; i++) drawMob(ctx, mobs[i]);
    // projectiles
    for (var i = 0; i < ebullets.length; i++) { var e = ebullets[i]; ctx.shadowColor = e.col; ctx.shadowBlur = 10; ctx.fillStyle = e.col; ctx.beginPath(); ctx.arc(e.x, e.y, e.r, 0, 6.283); ctx.fill(); ctx.shadowBlur = 0; }
    // particles
    for (var i = 0; i < particles.length; i++) { var p = particles[i]; ctx.globalAlpha = Math.max(0, p.life); ctx.fillStyle = p.col; ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size); }
    ctx.globalAlpha = 1;
    // player
    if (player) drawPlayer(ctx, player);
    ctx.restore();

    drawHud(ctx);
    if (messageT > 0 && state === 'play') {
      ctx.globalAlpha = Math.min(1, messageT / 30);
      C.roundRect(VW / 2 - 150, 46, 300, 34, 17, 'rgba(0,0,0,.6)', theme.grass, 1.5);
      C.text(message, VW / 2, 63, 16, '#fff', 'center', '700');
      ctx.globalAlpha = 1;
    }
    if (state === 'paused') drawPaused(ctx);
    else if (state === 'clear') drawClear(ctx);
    else if (state === 'over') drawOver(ctx);
    else if (state === 'win') drawWin(ctx);
    else if (state === 'brief') drawBrief(ctx);
  }

  function drawGrid(ctx) {
    for (var r = 0; r < ROWS; r++) for (var c = 0; c < COLS; c++) {
      var b = grid[r][c]; if (b === B.AIR) continue;
      var x = OX + c * TILE, y = OY + r * TILE;
      var col = blockColor(b, theme);
      ctx.fillStyle = col; ctx.fillRect(x + 1, y + 1, TILE - 2, TILE - 2);
      ctx.fillStyle = 'rgba(255,255,255,.16)'; ctx.fillRect(x + 1, y + 1, TILE - 2, 5);
      ctx.fillStyle = 'rgba(0,0,0,.18)'; ctx.fillRect(x + 1, y + TILE - 6, TILE - 2, 5);
      ctx.strokeStyle = 'rgba(0,0,0,.25)'; ctx.lineWidth = 1; ctx.strokeRect(x + 1, y + 1, TILE - 2, TILE - 2);
      if (b === B.GRASS) { ctx.fillStyle = theme.leaf; for (var g = 0; g < 4; g++) ctx.fillRect(x + 4 + g * 10, y + 2, 5, 7); }
      if (b === B.ORE) { ctx.fillStyle = '#fff'; ctx.globalAlpha = .8; ctx.beginPath(); ctx.arc(x + 14, y + 16, 4, 0, 6.283); ctx.arc(x + 30, y + 28, 3, 0, 6.283); ctx.fill(); ctx.globalAlpha = 1; }
      if (b === B.CANDY) { ctx.fillStyle = 'rgba(255,255,255,.6)'; ctx.beginPath(); ctx.arc(x + 12, y + 12, 3, 0, 6.283); ctx.arc(x + 30, y + 22, 3, 0, 6.283); ctx.fill(); }
      if (b === B.LAVA) { ctx.fillStyle = 'rgba(255,220,80,' + (.5 + .3 * Math.sin(frame * .08 + c)) + ')'; ctx.fillRect(x + 4, y + 4, TILE - 8, TILE - 8); }
      if (b === B.BEDROCK) { ctx.strokeStyle = '#111'; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + TILE, y + TILE); ctx.moveTo(x + TILE, y); ctx.lineTo(x, y + TILE); ctx.stroke(); }
    }
  }
  function drawPortal(ctx, p) {
    p.t += .05;
    ctx.save(); ctx.translate(p.x, p.y);
    for (var i = 0; i < 3; i++) {
      ctx.strokeStyle = i % 2 ? '#a78bfa' : '#22d3ee'; ctx.lineWidth = 4; ctx.globalAlpha = .7;
      ctx.beginPath(); ctx.ellipse(0, 0, 20 + i * 4 + Math.sin(p.t * 2 + i) * 2, 30 + i * 3, p.t * (i % 2 ? 1 : -1), 0, 6.283); ctx.stroke();
    }
    ctx.globalAlpha = 1; ctx.restore();
    C.text('传送门', p.x, p.y - 44, 13, '#a78bfa', 'center', '800');
  }
  function drawPlayer(ctx, pl) {
    ctx.save(); ctx.translate(pl.x, pl.y);
    if (invul > 0 && Math.floor(frame / 3) % 2 === 0) ctx.globalAlpha = .45;
    // shadow
    ctx.fillStyle = 'rgba(0,0,0,.3)'; ctx.beginPath(); ctx.ellipse(0, 12, 14, 6, 0, 0, 6.283); ctx.fill();
    // body (blocky steve-like)
    ctx.fillStyle = '#3b82f6'; ctx.fillRect(-11, -4, 22, 18);
    ctx.fillStyle = '#2563eb'; ctx.fillRect(-11, 8, 10, 6); ctx.fillRect(1, 8, 10, 6);
    // head
    ctx.fillStyle = '#e0a979'; ctx.fillRect(-10, -18, 20, 15);
    ctx.fillStyle = '#6b4423'; ctx.fillRect(-10, -18, 20, 5);
    ctx.fillStyle = '#1a1a1a'; ctx.fillRect(pl.face > 0 ? 1 : -7, -12, 3, 3);
    // tool / sword
    if (atkAnim > 0) {
      ctx.save(); ctx.rotate(pl.face > 0 ? -.7 : .7 + Math.PI); ctx.translate(pl.face * 20, -4);
      ctx.fillStyle = '#e8f0ff'; ctx.fillRect(-2, -3, 4, 26); ctx.fillStyle = '#fbbf24'; ctx.fillRect(-6, -3, 12, 4);
      ctx.restore();
    } else { ctx.fillStyle = '#94a3b8'; ctx.fillRect(pl.face > 0 ? 11 : -15, -2, 4, 16); }
    ctx.restore();
  }
  function drawMob(ctx, m) {
    var t = CT[m.type];
    ctx.save(); ctx.translate(m.x, m.y);
    ctx.fillStyle = 'rgba(0,0,0,.28)'; ctx.beginPath(); ctx.ellipse(0, m.r * .7, m.r * .9, m.r * .35, 0, 0, 6.283); ctx.fill();
    var flash = m.hitFlash > 0;
    var col = flash ? '#ffffff' : t.col;
    if (m.type === 'pig' || m.type === 'piglin' || m.type === 'cow') {
      ctx.fillStyle = col; ctx.fillRect(-m.r, -m.r * .7, m.r * 2, m.r * 1.4);
      ctx.fillStyle = flash ? '#fff' : '#ffffff55'; ctx.fillRect(-m.r, -m.r * .7, m.r * 2, 5);
      // ears/horns
      ctx.fillStyle = col; ctx.fillRect(-m.r + 3, -m.r, 7, 8); ctx.fillRect(m.r - 10, -m.r, 7, 8);
      // eyes
      ctx.fillStyle = '#1a1a1a'; ctx.fillRect(-8, -4, 3, 3); ctx.fillRect(5, -4, 3, 3);
      ctx.fillStyle = m.type === 'piglin' ? '#ffd27a' : '#ff9db0'; ctx.fillRect(-5, 3, 10, 4);
    } else if (m.type === 'zombie' || m.type === 'skeleton' || m.type === 'enderman' || m.type === 'shaike' || m.type === 'shaigu' || m.type === 'shaokui') {
      var tall = m.type === 'enderman' || m.type === 'shaokui';
      var w = t.elite ? m.r * 1.5 : m.r;
      ctx.fillStyle = col; ctx.fillRect(-w * .7, -m.r, w * 1.4, m.r * 1.7);
      ctx.fillStyle = col; ctx.fillRect(-w * .6, -m.r - (tall ? 6 : 0), w * 1.2, m.r * .8);
      // cute kawaii faces
      if (t.kawaii) {
        ctx.fillStyle = '#2a1030'; ctx.fillRect(-8, -m.r - 1, 4, 5); ctx.fillRect(4, -m.r - 1, 4, 5);
        ctx.fillStyle = '#ff6fb5'; ctx.globalAlpha = .6; ctx.beginPath(); ctx.arc(-11, -m.r + 5, 3, 0, 6.283); ctx.arc(11, -m.r + 5, 3, 0, 6.283); ctx.fill(); ctx.globalAlpha = 1;
        ctx.strokeStyle = '#2a1030'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(0, -m.r + 5, 3, .2, Math.PI - .2); ctx.stroke();
      } else {
        ctx.fillStyle = m.type === 'enderman' ? '#c084fc' : (m.type === 'zombie' ? '#1a1a1a' : '#333');
        ctx.fillRect(-8, -m.r - 2, 5, 4); ctx.fillRect(3, -m.r - 2, 5, 4);
        if (m.type === 'zombie') { ctx.fillStyle = '#1a1a1a'; ctx.fillRect(-6, 2, 12, 2); }
      }
    } else if (m.type === 'spider' || m.type === 'silverfish') {
      ctx.strokeStyle = col; ctx.lineWidth = 3;
      for (var l = 0; l < 4; l++) { ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(-m.r - 6, -m.r + l * 8); ctx.moveTo(0, 0); ctx.lineTo(m.r + 6, -m.r + l * 8); ctx.stroke(); }
      ctx.fillStyle = col; ctx.beginPath(); ctx.ellipse(0, 0, m.r * .8, m.r * .6, 0, 0, 6.283); ctx.fill();
      ctx.fillStyle = '#f00'; ctx.fillRect(-5, -3, 3, 3); ctx.fillRect(2, -3, 3, 3);
    } else if (m.type === 'ghast') {
      ctx.fillStyle = col; ctx.fillRect(-m.r, -m.r, m.r * 2, m.r * 1.6);
      ctx.fillStyle = '#c00'; ctx.fillRect(-9, -6, 5, 5); ctx.fillRect(4, -6, 5, 5);
      ctx.fillStyle = col; for (var q = 0; q < 4; q++) ctx.fillRect(-10 + q * 6, m.r * .6, 4, 9);
    } else if (m.type === 'magma') {
      ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(0, -m.r); ctx.lineTo(m.r, m.r); ctx.lineTo(-m.r, m.r); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#ffd27a'; ctx.fillRect(-7, 0, 4, 4); ctx.fillRect(3, 0, 4, 4);
    } else if (m.type === 'shailong') {
      drawDragon(ctx, m, flash);
    }
    ctx.restore();
    // hp bar
    if (m.hp < m.maxhp || t.boss) {
      var w = t.boss ? 120 : (t.elite ? 46 : 30);
      ctx.fillStyle = 'rgba(0,0,0,.55)'; ctx.fillRect(m.x - w / 2, m.y - m.r - 14, w, 5);
      ctx.fillStyle = t.boss ? '#ff5fa8' : '#7ee787'; ctx.fillRect(m.x - w / 2, m.y - m.r - 14, w * (m.hp / m.maxhp), 5);
    }
    if (t.boss) C.text('筛龙 · 最终BOSS', m.x, m.y - m.r - 24, 14, '#ff8fc0', 'center', '900');
    else if (t.elite) C.text(t.name, m.x, m.y - m.r - 22, 12, '#ffb3d9', 'center', '800');
  }
  function drawDragon(ctx, m, flash) {
    var R = m.r;
    // wings
    ctx.fillStyle = flash ? '#fff' : '#ff8fc0';
    ctx.beginPath(); ctx.moveTo(-10, -10); ctx.lineTo(-R - 30, -R * .6); ctx.lineTo(-R - 10, R * .4); ctx.lineTo(-20, 6); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(10, -10); ctx.lineTo(R + 30, -R * .6); ctx.lineTo(R + 10, R * .4); ctx.lineTo(20, 6); ctx.closePath(); ctx.fill();
    // body
    ctx.fillStyle = flash ? '#fff' : '#ff6fb5';
    ctx.beginPath(); ctx.ellipse(0, 6, R * .8, R * .9, 0, 0, 6.283); ctx.fill();
    // head
    ctx.fillStyle = flash ? '#fff' : '#ff8fc0'; ctx.beginPath(); ctx.arc(0, -R * .55, R * .5, 0, 6.283); ctx.fill();
    // crown
    ctx.fillStyle = '#ffe08a'; ctx.beginPath(); ctx.moveTo(-18, -R - 8); ctx.lineTo(-12, -R - 22); ctx.lineTo(-4, -R - 10); ctx.lineTo(4, -R - 24); ctx.lineTo(12, -R - 10); ctx.lineTo(18, -R - 22); ctx.lineTo(22, -R - 8); ctx.closePath(); ctx.fill();
    // kawaii eyes
    ctx.fillStyle = '#2a1030'; ctx.beginPath(); ctx.arc(-12, -R * .55 - 4, 5, 0, 6.283); ctx.arc(12, -R * .55 - 4, 5, 0, 6.283); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(-10, -R * .55 - 6, 2, 0, 6.283); ctx.arc(14, -R * .55 - 6, 2, 0, 6.283); ctx.fill();
    // blush
    ctx.fillStyle = 'rgba(255,80,150,.6)'; ctx.beginPath(); ctx.arc(-22, -R * .55 + 6, 5, 0, 6.283); ctx.arc(22, -R * .55 + 6, 5, 0, 6.283); ctx.fill();
  }

  function drawHud(ctx) {
    var L = LEVELS[level - 1];
    C.roundRect(8, 4, VW - 16, 30, 12, 'rgba(6,10,24,.8)', theme ? theme.grass : '#38bdf8', 1);
    C.text('方块纪元 · 第 ' + level + '/10 关', 22, 19, 16, '#fff', 'left', '900');
    C.text('【' + (theme ? theme.name : '') + '】' + L.name, 250, 19, 14, theme ? theme.sky : '#9fb2d4', 'left', '700');
    C.text('生命 ' + hp + '/' + maxHp, VW - 360, 19, 15, '#f87171', 'left', '800');
    C.text('采集 ' + Math.min(mined, L.goalMine) + '/' + L.goalMine, VW - 250, 19, 15, '#fbbf24', 'left', '800');
    C.text('击杀 ' + Math.min(killed, L.goalKill) + '/' + L.goalKill, VW - 140, 19, 15, '#7ee787', 'left', '800');
    C.text('按 P 暂停', VW - 22, VH - 12, 11, '#5f7197', 'right', '600');
  }
  function overlay(ctx) { ctx.fillStyle = 'rgba(4,6,18,.88)'; ctx.fillRect(0, 0, VW, VH); }
  function drawBrief(ctx) {
    overlay(ctx); var L = LEVELS[sceneLevel - 1]; var th = DIM[L.dim];
    C.text('第 ' + sceneLevel + ' 关', VW / 2, 130, 26, '#8fa3c8', 'center', '800');
    C.text(th.name + ' · ' + L.name, VW / 2, 185, 44, th.grass, 'center', '900');
    var desc = L.boss ? '最终决战：击败筛龙，通关游戏！' : (L.elite ? '精英出没：击败筛傀儡' : '采集方块 + 击杀生物 → 开启传送门');
    C.text(desc, VW / 2, 240, 18, '#e8f0ff', 'center', '700');
    C.text('WASD / 方向键移动 · 空格或点击攻击 · 挖方块找资源', VW / 2, 282, 14, '#8fa3c8', 'center', '600');
    if (dimIcon(L.dim)) C.text(dimFauna(L.dim), VW / 2, 312, 13, th.sky, 'center', '600');
    if (C.button(VW / 2 - 100, 352, 200, 52, '进入维度', {})) beginLevel(false);
    if (C.button(VW / 2 - 80, 420, 160, 38, '返回大厅', { fill: 'rgba(148,163,184,.14)', border: '#64748b', size: 16 })) App.back();
  }
  function dimIcon(d) { return true; }
  function dimFauna(d) {
    if (d === 'overworld') return '生物：猪 · 牛 · 僵尸 · 骷髅 · 蜘蛛';
    if (d === 'nether') return '生物：猪人 · 恶魂 · 岩浆怪';
    if (d === 'end') return '生物：末影人 · 末影蠹 · 蜘蛛';
    return '生物：筛壳 · 筛髅 · 筛傀儡 · 筛龙';
  }
  function drawPaused(ctx) {
    overlay(ctx);
    C.text('已暂停', VW / 2, VH / 2 - 30, 44, '#e8f0ff', 'center', '900');
    if (C.button(VW / 2 - 90, VH / 2 + 24, 180, 50, '继续游戏', {})) state = 'play';
    if (C.button(VW / 2 - 90, VH / 2 + 86, 180, 42, '返回大厅', { fill: 'rgba(148,163,184,.14)', border: '#64748b', size: 16 })) App.back();
  }
  function drawClear(ctx) {
    overlay(ctx);
    C.text('维度已征服', VW / 2, 170, 48, '#34d399', 'center', '900');
    C.text('第 ' + level + ' 关 · ' + LEVELS[level - 1].name + ' 完成', VW / 2, 226, 20, '#e8f0ff', 'center', '700');
    var nextDim = LEVELS[level].dim, th = DIM[nextDim];
    C.text('下一站：' + th.name + ' · ' + LEVELS[level].name, VW / 2, 270, 17, th.sky, 'center', '700');
    if (C.button(VW / 2 - 110, 320, 220, 54, '进入下一关', {})) { sceneLevel = level + 1; state = 'brief'; }
  }
  function drawOver(ctx) {
    overlay(ctx);
    C.text('冒险失败', VW / 2, 180, 48, '#f87171', 'center', '900');
    C.text('倒在了第 ' + level + ' 关 · ' + LEVELS[level - 1].name, VW / 2, 236, 18, '#cfe0ff', 'center', '700');
    if (C.button(VW / 2 - 100, 300, 200, 52, '重试本关', {})) beginLevel(true);
    if (C.button(VW / 2 - 80, 366, 160, 40, '返回大厅', { fill: 'rgba(148,163,184,.14)', border: '#64748b', size: 16 })) App.back();
  }
  function drawWin(ctx) {
    overlay(ctx);
    var pulse = .5 + .5 * Math.sin(frame * .06);
    C.text('★ 通关 ★', VW / 2, 120, 56, '#fbbf24', 'center', '900');
    C.text('筛龙已被击败，四个维度恢复平衡！', VW / 2, 180, 22, '#e8f0ff', 'center', '800');
    C.text('主世界 · 下界 · 末地 · 筛界 全部通关', VW / 2, 220, 17, '#ff9ecb', 'center', '700');
    // dragon portrait
    ctx.save(); ctx.translate(VW / 2, 300); ctx.scale(.8, .8); drawDragon(ctx, { r: 46 }, false); ctx.restore();
    ctx.globalAlpha = pulse;
    C.text('10 / 10 关卡全部完成', VW / 2, 372, 18, '#34d399', 'center', '900');
    ctx.globalAlpha = 1;
    if (C.button(VW / 2 - 100, 400, 200, 50, '返回大厅', {})) App.back();
  }

  var sceneLevel = 1;
  App.register('craft', function () {
    return {
      enter: function (params) {
        stars = [];
        for (var i = 0; i < 80; i++) stars.push({ x: rnd(0, VW), y: rnd(0, VH), s: rnd(.5, 2), v: rnd(.15, .5), h: rnd(.3, .7) });
        // 关键：brief 状态下主循环也在跑，所有数组/状态必须提前初始化，否则访问 .length 抛错中断循环
        mobs = []; drops = []; ebullets = []; particles = [];
        player = null; portal = null;
        mined = 0; killed = 0; hp = maxHp = 5;
        atkCd = 0; invul = 0; frame = 0; spawnTick = 0;
        attacking = false; atkAnim = 0; shake = 0;
        message = ''; messageT = 0; keys = {};
        sceneLevel = 1;
        level = 1;
        theme = DIM.overworld;
        genGrid(LEVELS[0]);
        state = 'brief';
        installTest();
      },
      exit: function () {},
      update: update,
      draw: draw
    };
  });

  function installTest() {
    window.__CRAFT = {
      ready: true,
      snap: function () { return { state: state, level: level, dim: dim, mined: mined, killed: killed, goalMine: LEVELS[level - 1].goalMine, goalKill: LEVELS[level - 1].goalKill, hp: hp, mobs: mobs.length, bossHp: (mobs.filter(function (m) { return CT[m.type].boss; })[0] || {}).hp || 0, px: player ? Math.round(player.x) : -1, py: player ? Math.round(player.y) : -1 }; },
      start: function () { if (state === 'brief') beginLevel(false); },
      meetGoal: function () { mined = LEVELS[level - 1].goalMine; killed = LEVELS[level - 1].goalKill; checkGoal(); },
      enterPortal: function () { if (portal) { if (level >= 10) state = 'win'; else levelUp(); } },
      killAllBoss: function () { for (var i = mobs.length - 1; i >= 0; i--) if (CT[mobs[i].type].boss) killMob(i, true); },
      next: function () { if (state === 'clear') { sceneLevel = level + 1; state = 'brief'; } },
      damage: function (n) { invul = 0; hurtPlayer(n || 1); }
    };
  }
})();
