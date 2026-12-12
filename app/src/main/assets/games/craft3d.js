/* BLOCK REALM 3D - 真正的大体素沙盒：第一人称、四维度、挖矿建造、生物与筛龙BOSS
 * 纯 Canvas 2D 软件 3D 渲染（透视投影 + 面剔除 + 画家算法），无 WebGL 依赖。
 * 创新玩法：符文筛炼系统（把资源筛炼成能力符文）。
 */
(function () {
  'use strict';
  var C = Core, VW = C.VW, VH = C.VH;

  // ---------- 方块类型 ----------
  var B = {
    AIR: 0, GRASS: 1, DIRT: 2, STONE: 3, ORE: 4, COAL: 5, WOOD: 6, LEAVES: 7,
    WATER: 8, CANDY: 9, PASTEL: 10, RAINBOW: 11, NETHER: 12, QUARTZ: 13, LAVA: 14,
    ENDSTONE: 15, OBSIDIAN: 16, GLOW: 17, PORTAL: 18, BEDROCK: 19, SIEVEORE: 20
  };
  // 每个方块的 [顶面色, 北南侧面色, 东西侧面色]（基础，可被维度调色覆盖）
  var BC = {};
  BC[B.GRASS] = ['#5fbf4a', '#7a5230', '#6c482a'];
  BC[B.DIRT] = ['#8a5c38', '#7a5230', '#6c482a'];
  BC[B.STONE] = ['#9aa0aa', '#878d97', '#7a808a'];
  BC[B.ORE] = ['#e0c355', '#c9a83f', '#b89734'];
  BC[B.COAL] = ['#4a4d57', '#3c3f48', '#333640'];
  BC[B.WOOD] = ['#b98a4b', '#8b5a2b', '#7c4e25'];
  BC[B.LEAVES] = ['#48a84a', '#3f9c3f', '#378a37'];
  BC[B.WATER] = ['#4a90e2', '#3a7bd5', '#336cc0'];
  BC[B.CANDY] = ['#ff9ecb', '#f78fbe', '#ea82b2'];
  BC[B.PASTEL] = ['#ffd1ec', '#f7c4e0', '#edb8d6'];
  BC[B.RAINBOW] = ['#ffd166', '#ff8fb1', '#8be0ff'];
  BC[B.NETHER] = ['#8a3b34', '#7a2f2f', '#6c2929'];
  BC[B.QUARTZ] = ['#f0e6da', '#e2d5c4', '#d4c5b2'];
  BC[B.LAVA] = ['#ff7a2a', '#ff5a1a', '#e84810'];
  BC[B.ENDSTONE] = ['#c2a9e8', '#b39ddb', '#a48dcc'];
  BC[B.OBSIDIAN] = ['#3a2a64', '#2e2052', '#281b47'];
  BC[B.GLOW] = ['#ffe08a', '#ffd166', '#f0c04d'];
  BC[B.PORTAL] = ['#c98bff', '#a855f7', '#9333ea'];
  BC[B.BEDROCK] = ['#2b2f3a', '#242833', '#1e222b'];
  BC[B.SIEVEORE] = ['#b6ff9e', '#8ef07a', '#7adf66'];
  function solid(id) { return id !== B.AIR && id !== B.WATER && id !== B.LAVA; }
  function luminous(id) { return id === B.LAVA || id === B.GLOW || id === B.PORTAL || id === B.RAINBOW; }

  // ---------- 维度定义 ----------
  var DIMS = {
    overworld: { name: '主世界', en: 'OVERWORLD', sky: ['#7ec8ff', '#cfeaff'], fog: '#bcdcff', ground: B.GRASS, sub: B.DIRT, stone: B.STONE, ore: B.ORE, rare: B.COAL, tree: true, water: true, next: 'nether' },
    nether: { name: '下界', en: 'NETHER', sky: ['#5a1414', '#c0451f'], fog: '#7a2a1c', ground: B.NETHER, sub: B.NETHER, stone: B.NETHER, ore: B.QUARTZ, rare: B.GLOW, tree: false, lava: true, next: 'end' },
    end: { name: '末地', en: 'THE END', sky: ['#1a0f2e', '#4a2a6e'], fog: '#2e1c4a', ground: B.ENDSTONE, sub: B.ENDSTONE, stone: B.ENDSTONE, ore: B.OBSIDIAN, rare: B.GLOW, tree: false, next: 'sieve' },
    sieve: { name: '筛界', en: 'SIEVE REALM', sky: ['#ffd9ec', '#ffc0e0'], fog: '#ffd0e8', ground: B.CANDY, sub: B.PASTEL, stone: B.PASTEL, ore: B.RAINBOW, rare: B.SIEVEORE, tree: true, next: 'overworld' }
  };
  var DIMORDER = ['overworld', 'nether', 'end', 'sieve'];

  // ---------- 生物模板 ----------
  var CT = {
    pig: { name: '猪', hp: 3, spd: 0.5, hostile: false, dmg: 0, col: '#f2a0b4', s: 0.9, drop: B.DIRT },
    cow: { name: '牛', hp: 4, spd: 0.45, hostile: false, dmg: 0, col: '#a58260', s: 1.0, drop: B.GRASS },
    zombie: { name: '僵尸', hp: 5, spd: 0.7, hostile: true, dmg: 1, col: '#6fb84f', s: 1.0, drop: B.COAL },
    skeleton: { name: '骷髅', hp: 5, spd: 0.65, hostile: true, dmg: 1, col: '#e6e6e6', s: 1.0, ranged: true, drop: B.ORE },
    spider: { name: '蜘蛛', hp: 4, spd: 0.95, hostile: true, dmg: 1, col: '#8a3a5e', s: 0.9, drop: B.COAL },
    piglin: { name: '猪人', hp: 6, spd: 0.8, hostile: true, dmg: 1, col: '#d98a5a', s: 1.0, drop: B.QUARTZ },
    ghast: { name: '恶魂', hp: 6, spd: 0.35, hostile: true, dmg: 2, col: '#f4eee0', s: 1.3, ranged: true, fly: true, drop: B.GLOW },
    magma: { name: '岩浆怪', hp: 6, spd: 0.7, hostile: true, dmg: 1, col: '#ff7a3a', s: 0.9, drop: B.LAVA },
    enderman: { name: '末影人', hp: 9, spd: 1.0, hostile: true, dmg: 2, col: '#4a3a6e', s: 1.1, drop: B.OBSIDIAN },
    silverfish: { name: '末影蠹', hp: 3, spd: 0.9, hostile: true, dmg: 1, col: '#9aa0aa', s: 0.6, drop: B.ENDSTONE },
    shaike: { name: '筛壳', hp: 5, spd: 0.8, hostile: true, dmg: 1, col: '#ff9ecb', s: 0.9, kawaii: true, drop: B.RAINBOW },
    shaigu: { name: '筛髅', hp: 7, spd: 0.85, hostile: true, dmg: 1, col: '#fff0f7', s: 1.0, kawaii: true, drop: B.PASTEL },
    shaokui: { name: '筛傀儡', hp: 22, spd: 0.5, hostile: true, dmg: 2, col: '#ff8fc0', s: 1.6, kawaii: true, elite: true, drop: B.SIEVEORE },
    shailong: { name: '筛龙', hp: 140, spd: 0.62, hostile: true, dmg: 3, col: '#ff6fb5', s: 2.8, kawaii: true, boss: true, ranged: true, fly: true, drop: B.SIEVEORE }
  };
  var DIMMOBS = {
    overworld: ['pig', 'cow', 'zombie', 'skeleton', 'spider'],
    nether: ['piglin', 'ghast', 'magma'],
    end: ['enderman', 'silverfish', 'spider'],
    sieve: ['shaike', 'shaigu', 'shaokui', 'shailong']
  };

  // ---------- 符文（创新玩法） ----------
  var RUNES = [
    { id: 'swift', name: '迅捷符文', desc: '移动速度 +45%', cost: B.SIEVEORE, n: 3 },
    { id: 'guard', name: '守护符文', desc: '受到伤害 -50%', cost: B.STONE, n: 6 },
    { id: 'flame', name: '烈焰符文', desc: '攻击伤害 +2', cost: B.COAL, n: 4 },
    { id: 'mine', name: '巨力符文', desc: '挖掘范围 3×3', cost: B.ORE, n: 5 }
  ];

  // ---------- 世界 ----------
  var SX = 40, SY = 8, SZ = 40, R = 11;
  var worlds = {};           // dim -> Uint8Array
  var portals = {};          // dim -> [{x,z}]
  var state, dim, world, cam, vel, hp, maxHp, inv, sel, mobs, drops, ebullets, particles;
  var atkCd, hurtCd, frame, message, messageT, shake, won, runes, walk, digAnim, placeAnim;
  var joy = { active: false, id: -1, bx: 0, by: 0, dx: 0, dy: 0 };
  var look = { active: false, id: -1, lx: 0, ly: 0 };
  var btn = {};              // 屏幕按钮命中区
  var showCraft = false;
  var showSettings = false;

  // ---------- 设置（渲染距离 / 画质 / 帧率）----------
  var QUALITY_PRESETS = {
    low:    { label: '流畅', fog: false, stroke: false, particles: 0, entDetail: false, sunGlow: false, mobDist: 1.0 },
    medium: { label: '标准', fog: true,  stroke: true,  particles: 1, entDetail: true,  sunGlow: true,  mobDist: 1.3 },
    high:   { label: '高清', fog: true,  stroke: true,  particles: 2, entDetail: true,  sunGlow: true,  mobDist: 1.8 }
  };
  var settings = { render: 16, quality: 'medium', fps: 0 }; // fps: 0=不限
  function loadSettings() {
    try {
      var raw = C.save.get('craft_settings', '');
      if (raw) {
        var o = JSON.parse(raw);
        if (typeof o.render === 'number') settings.render = Math.max(8, Math.min(24, o.render));
        if (QUALITY_PRESETS[o.quality]) settings.quality = o.quality;
        if (typeof o.fps === 'number') settings.fps = o.fps;
      }
    } catch (e) {}
    R = settings.render;
  }
  function saveSettings() {
    try { C.save.set('craft_settings', JSON.stringify(settings)); } catch (e) {}
    R = settings.render;
  }
  function preset() { return QUALITY_PRESETS[settings.quality]; }

  // ---------- 多点触控（独立追踪每根手指，绕开 core 单指 pointer）----------
  // 触点角色：'joy'=左下摇杆, 'look'=拖动视角, 'ui'=屏幕按钮/面板
  var mTouch = {};        // identifier -> { x, y, role }
  var pendingTap = null;  // 本帧待处理的 UI 点击（注入 core pointer 以复用 hit 逻辑）
  var joyBase = null;     // 摇杆触点按下的中心点
  function mRole(x, y) {
    if (showCraft || showSettings) return 'ui';          // 面板打开时整屏按 UI 处理
    if (x < 200 && y > VH - 200) return 'joy';            // 左下摇杆区
    if (y > VH - 150) return 'ui';                        // 底部按钮/物品栏
    if (x > VW - 150 && y < 80) return 'ui';              // 右上设置按钮
    return 'look';                                        // 其余为拖动视角
  }
  function mPos(t) { return C.toLogic(t.clientX, t.clientY); }
  function mStart(e) {
    for (var i = 0; i < e.changedTouches.length; i++) {
      var t = e.changedTouches[i], p = mPos(t), role = mRole(p.x, p.y);
      mTouch[t.identifier] = { x: p.x, y: p.y, role: role };
      if (role === 'joy') {
        joy.active = true; joy.id = t.identifier;
        joyBase = { x: p.x, y: p.y }; joy.dx = 0; joy.dy = 0;
      } else if (role === 'look') {
        look.active = true; look.id = t.identifier; look.lx = p.x; look.ly = p.y;
      } else if (role === 'ui') {
        pendingTap = { x: p.x, y: p.y, id: t.identifier };
      }
    }
    C.unlockAudio();
    if (e.cancelable) e.preventDefault();
  }
  function mMove(e) {
    for (var i = 0; i < e.changedTouches.length; i++) {
      var t = e.changedTouches[i], rec = mTouch[t.identifier];
      if (!rec) continue;
      var p = mPos(t); rec.x = p.x; rec.y = p.y;
      if (rec.role === 'joy' && joyBase) {
        var dx = p.x - joyBase.x, dy = p.y - joyBase.y, mag = Math.sqrt(dx * dx + dy * dy), cap = 46;
        if (mag > cap) { dx = dx / mag * cap; dy = dy / mag * cap; }
        joy.dx = dx / cap; joy.dy = dy / cap;
      } else if (rec.role === 'look') {
        look.dx = (look.dx || 0) + (p.x - look.lx);
        look.dy = (look.dy || 0) + (p.y - look.ly);
        look.lx = p.x; look.ly = p.y;
      }
    }
    if (e.cancelable) e.preventDefault();
  }
  function mEnd(e) {
    for (var i = 0; i < e.changedTouches.length; i++) {
      var t = e.changedTouches[i], rec = mTouch[t.identifier];
      if (!rec) continue;
      if (rec.role === 'joy') { joy.active = false; joy.dx = 0; joy.dy = 0; joyBase = null; }
      if (rec.role === 'look' && look.id === t.identifier) { look.active = false; look.id = -1; }
      delete mTouch[t.identifier];
    }
    if (e.cancelable) e.preventDefault();
  }
  var mBound = false;
  function bindTouch() {
    if (mBound) return;
    var cv = C.canvas;
    cv.addEventListener('touchstart', mStart, { passive: false });
    cv.addEventListener('touchmove', mMove, { passive: false });
    cv.addEventListener('touchend', mEnd, { passive: false });
    cv.addEventListener('touchcancel', mEnd, { passive: false });
    mBound = true;
  }
  function unbindTouch() {
    if (!mBound) return;
    var cv = C.canvas;
    cv.removeEventListener('touchstart', mStart);
    cv.removeEventListener('touchmove', mMove);
    cv.removeEventListener('touchend', mEnd);
    cv.removeEventListener('touchcancel', mEnd);
    mBound = false; mTouch = {}; joy.active = false; look.active = false; joyBase = null; pendingTap = null;
  }

  function idx(x, y, z) { return (y * SZ + z) * SX + x; }
  function inWorld(x, y, z) { return x >= 0 && x < SX && z >= 0 && z < SZ && y >= 0 && y < SY; }
  function getB(x, y, z) { return inWorld(x, y, z) ? world[idx(x, y, z)] : B.BEDROCK; }
  function setB(x, y, z, v) { if (inWorld(x, y, z)) world[idx(x, y, z)] = v; }
  function hash(x, z, s) { var n = Math.sin(x * 127.1 + z * 311.7 + s * 74.7) * 43758.5453; return n - Math.floor(n); }
  function noise(x, z, s) { return (Math.sin(x * .55 + s) + Math.sin(z * .6 - s) + Math.sin((x + z) * .33 + s * 2)) / 3 + (hash(Math.floor(x), Math.floor(z), s) - .5) * .5; }
  function surfaceY(x, z, s) { return Math.max(2, Math.min(SY - 3, Math.round(3.2 + noise(x, z, s) * 1.6))); }
  function rnd(a, b) { return a + Math.random() * (b - a); }

  function genWorld(dkey) {
    var D = DIMS[dkey], arr = new Uint8Array(SX * SY * SZ), seed = DIMORDER.indexOf(dkey) * 3 + 1;
    for (var x = 0; x < SX; x++) for (var z = 0; z < SZ; z++) {
      var h = surfaceY(x, z, seed);
      for (var y = 0; y < SY; y++) {
        var id = B.AIR;
        if (y <= h - 3) id = D.stone;
        else if (y === h - 2) id = D.stone;
        else if (y === h - 1) id = D.sub;
        else if (y === h) id = D.ground;
        if (y < h - 1 && y > 0) {
          var hr = hash(x * 7 + y, z * 13, seed + 9);
          if (hr > .93) id = D.ore;
          else if (hr < .035) id = D.rare;
        }
        // 液体洼地
        if (y === h && D.water && hash(x, z, seed + 4) > .92) id = B.WATER;
        if (y === h && D.lava && hash(x, z, seed + 4) > .92) id = B.LAVA;
        arr[idx(x, y, z)] = id;
      }
      // 树
      if (D.tree && hash(x, z, seed + 21) > .965 && x > 2 && x < SX - 3 && z > 2 && z < SZ - 3) {
        var trunk = dkey === 'sieve' ? B.WOOD : B.WOOD;
        var leaf = dkey === 'sieve' ? B.CANDY : B.LEAVES;
        for (var t = 1; t <= 3; t++) setArr(arr, x, h + t, z, trunk);
        for (var lx = -2; lx <= 2; lx++) for (var lz = -2; lz <= 2; lz++) for (var ly = 3; ly <= 4; ly++) {
          if (Math.abs(lx) + Math.abs(lz) + (ly - 3) <= 3) setArr(arr, x + lx, h + ly, z + lz, leaf);
        }
      }
      // 末地黑曜石柱
      if (dkey === 'end' && hash(x, z, seed + 33) > .98) {
        for (var p = 1; p <= 4; p++) setArr(arr, x, h + p, z, B.OBSIDIAN);
      }
    }
    // 传送门：建在中心偏一点的空地
    var px = Math.floor(SX / 2), pz = Math.floor(SZ / 2);
    // 找一块平整基座高度：取中心附近的平均地表高度
    var baseH = 3;
    for (var bx = -4; bx <= 8; bx++) for (var bz = -1; bz <= 6; bz++) baseH += surfaceY(px + bx, pz + bz, seed);
    baseH = Math.round(baseH / (13 * 8));
    baseH = Math.max(2, Math.min(SY - 5, baseH));
    // 削平出生平台（传送门前方 z=pz..pz+7，宽 x=px-4..px+4）为统一高度
    for (var fx = -4; fx <= 4; fx++) for (var fz = -1; fz <= 7; fz++) {
      for (var fy = 0; fy < SY; fy++) {
        if (fy < baseH - 1) setArr(arr, px + fx, fy, pz + fz, D.stone);
        else if (fy === baseH - 1) setArr(arr, px + fx, fy, pz + fz, D.sub);
        else if (fy === baseH) setArr(arr, px + fx, fy, pz + fz, D.ground);
        else setArr(arr, px + fx, fy, pz + fz, B.AIR); // 清空上方，保证开阔
      }
    }
    var ph = baseH + 1;
    // 传送门立在平台起点
    for (var a = 0; a < 3; a++) for (var b = 0; b < 4; b++) {
      var edge = (a === 0 || a === 2 || b === 0 || b === 3);
      setArr(arr, px + a - 1, ph + b, pz - 1, edge ? B.OBSIDIAN : B.PORTAL);
    }
    worlds[dkey] = arr;
    portals[dkey] = [{ x: px, z: pz - 1, y: ph, spawnY: baseH + 1 }];
    return arr;
  }
  function setArr(arr, x, y, z, v) { if (x >= 0 && x < SX && z >= 0 && z < SZ && y >= 0 && y < SY) arr[idx(x, y, z)] = v; }

  function spawnMobs(dkey) {
    mobs = [];
    var list = DIMMOBS[dkey].filter(function (t) { return !CT[t].boss; }); // 普通生物，排除BOSS
    var seed = DIMORDER.indexOf(dkey) * 5;
    var count = dkey === 'sieve' ? 14 : 11;
    function addMob(type, x, z) {
      var t = CT[type], y = surfaceY(Math.floor(x), Math.floor(z), DIMORDER.indexOf(dkey) * 3 + 1) + 1;
      mobs.push({ type: type, x: x, y: y, z: z, hp: t.hp, maxhp: t.hp,
        yaw: rnd(0, 6.28), t: rnd(0, 6.28), fire: rnd(30, 90), flash: 0, dead: false });
    }
    for (var i = 0; i < count; i++) {
      var type = list[i % list.length];
      var x, z, tries = 0;
      do { x = 3 + Math.floor(hash(i * 3 + seed, i * 7, seed) * (SX - 6)) + .5;
           z = 3 + Math.floor(hash(i * 5, i * 11 + seed, seed) * (SZ - 6)) + .5; tries++; }
      while (tries < 12 && Math.abs(x - cam.x) < 5 && Math.abs(z - cam.z) < 5);
      addMob(type, x, z);
    }
    // 筛界：只放 1 只筛龙 BOSS，放在远离出生点的角落（世界另一头），等待玩家挑战
    if (dkey === 'sieve') addMob('shailong', SX - 6.5, SZ - 6.5);
  }

  function switchDim(dkey) {
    dim = dkey;
    if (!worlds[dkey]) genWorld(dkey);
    world = worlds[dkey];
    var P = portals[dkey][0];
    cam.x = P.x + .5; cam.z = P.z + 5.5;
    cam.y = (P.spawnY || 4) + 1.6;
    cam.yaw = 0; cam.pitch = -0.05; // 背对传送门，面向开阔世界
    vel.y = 0;
    spawnMobs(dkey);
    drops = []; ebullets = []; particles = [];
    showCraft = false;
    toast('进入 ' + DIMS[dkey].name + (dkey === 'sieve' ? ' · 找到并击败筛龙！' : ''));
    C.sfx(dkey === 'sieve' ? 660 : 440, .3, 'sine', .07, 220);
  }

  // ---------- 投影 ----------
  var focal = VW * 0.92, NEAR = 0.12;
  var fwd = { x: 0, y: 0, z: 1 };
  function updateBasis() {
    var sy = Math.sin(cam.yaw), cy = Math.cos(cam.yaw), sp = Math.sin(cam.pitch), cp = Math.cos(cam.pitch);
    fwd.x = sy * cp; fwd.y = sp; fwd.z = cy * cp;
  }
  var rx = { x: 1, y: 0, z: 0 }, up = { x: 0, y: 1, z: 0 };
  function updateRightUp() {
    var sy = Math.sin(cam.yaw), cy = Math.cos(cam.yaw), sp = Math.sin(cam.pitch), cp = Math.cos(cam.pitch);
    rx.x = cy; rx.y = 0; rx.z = -sy;
    up.x = -sp * sy; up.y = cp; up.z = -sp * cy;
  }
  function toCam(wx, wy, wz, out) {
    var dx = wx - cam.x, dy = wy - cam.y, dz = wz - cam.z;
    out.x = dx * rx.x + dy * rx.y + dz * rx.z;
    out.y = dx * up.x + dy * up.y + dz * up.z;
    out.z = dx * fwd.x + dy * fwd.y + dz * fwd.z;
    return out;
  }
  var _p = { x: 0, y: 0, z: 0 };
  function project(cx, cy, cz) {
    return { x: VW / 2 + cx / cz * focal, y: VH / 2 - cy / cz * focal, z: cz };
  }

  // 面定义：顶点(相对方块原点) + 法线 + 邻接偏移 + 明暗
  var FACES = [
    { v: [[0,1,0],[0,1,1],[1,1,1],[1,1,0]], n: [0,1,0],  nb: [0,1,0],  sh: 1.00 }, // top
    { v: [[0,0,1],[0,0,0],[1,0,0],[1,0,1]], n: [0,-1,0], nb: [0,-1,0], sh: 0.45 }, // bottom
    { v: [[1,0,0],[1,1,0],[0,1,0],[0,0,0]], n: [0,0,-1], nb: [0,0,-1], sh: 0.78 }, // north
    { v: [[0,0,1],[0,1,1],[1,1,1],[1,0,1]], n: [0,0,1],  nb: [0,0,1],  sh: 0.82 }, // south
    { v: [[0,0,0],[0,1,0],[0,1,1],[0,0,1]], n: [-1,0,0], nb: [-1,0,0], sh: 0.66 }, // west
    { v: [[1,0,1],[1,1,1],[1,1,0],[1,0,0]], n: [1,0,0],  nb: [1,0,0],  sh: 0.60 }  // east
  ];

  function shade(hex, mul, dist) {
    var r = parseInt(hex.slice(1, 3), 16), g = parseInt(hex.slice(3, 5), 16), b = parseInt(hex.slice(5, 7), 16);
    var f = mul;
    r = Math.min(255, r * f) | 0; g = Math.min(255, g * f) | 0; b = Math.min(255, b * f) | 0;
    // 雾：远处向维度雾色靠拢（画质=流畅时关闭）
    var fog = preset().fog ? Math.max(0, Math.min(.85, (dist - R * .5) / (R * .7))) : 0;
    if (fog > 0) {
      var fg = DIMS[dim].fog;
      var fr = parseInt(fg.slice(1, 3), 16), fgg = parseInt(fg.slice(3, 5), 16), fb = parseInt(fg.slice(5, 7), 16);
      r = r * (1 - fog) + fr * fog; g = g * (1 - fog) + fgg * fog; b = b * (1 - fog) + fb * fog;
    }
    return 'rgb(' + r + ',' + g + ',' + b + ')';
  }

  function renderWorld(ctx) {
    // 天空
    var sky = DIMS[dim].sky;
    var g = ctx.createLinearGradient(0, 0, 0, VH);
    g.addColorStop(0, sky[0]); g.addColorStop(1, sky[1]);
    ctx.fillStyle = g; ctx.fillRect(0, 0, VW, VH);
    // 太阳/月亮
    ctx.save();
    ctx.globalAlpha = .85;
    ctx.fillStyle = DIMS[dim].name === '末地' ? '#e8dcff' : '#fff4c8';
    var sunx = VW * .72, suny = VH * .2;
    if (preset().sunGlow) { ctx.shadowColor = ctx.fillStyle; ctx.shadowBlur = 30; }
    ctx.beginPath(); ctx.arc(sunx, suny, 26, 0, 6.283); ctx.fill();
    ctx.restore();

    updateRightUp();
    var cx = Math.floor(cam.x), cz = Math.floor(cam.z), cy = Math.floor(cam.y);
    var faces = [];
    var camx = cam.x, camy = cam.y, camz = cam.z;
    for (var x = cx - R; x <= cx + R; x++) {
      if (x < 0 || x >= SX) continue;
      for (var z = cz - R; z <= cz + R; z++) {
        if (z < 0 || z >= SZ) continue;
        var ddx = x + .5 - camx, ddz = z + .5 - camz;
        if (ddx * ddx + ddz * ddz > (R + 1) * (R + 1)) continue;
        for (var y = 0; y < SY; y++) {
          var id = world[idx(x, y, z)];
          if (id === B.AIR) continue;
          var cols = BC[id] || BC[B.STONE];
          for (var fi = 0; fi < 6; fi++) {
            var F = FACES[fi];
            // 邻接面剔除
            var nb = getB(x + F.nb[0], y + F.nb[1], z + F.nb[2]);
            if (solid(nb)) continue;
            // 背面剔除：面中心指向相机
            var fcx = x + .5 + F.n[0] * .5, fcy = y + .5 + F.n[1] * .5, fcz = z + .5 + F.n[2] * .5;
            var vx = camx - fcx, vy = camy - fcy, vz = camz - fcz;
            if (F.n[0] * vx + F.n[1] * vy + F.n[2] * vz <= 0) continue;
            // 投影4顶点
            var pts = [], minz = 1e9, ok = true;
            for (var vi = 0; vi < 4; vi++) {
              var vv = F.v[vi];
              toCam(x + vv[0], y + vv[1], z + vv[2], _p);
              if (_p.z < NEAR) { ok = false; break; }
              if (_p.z < minz) minz = _p.z;
              pts.push(project(_p.x, _p.y, _p.z));
            }
            if (!ok) continue;
            // 屏幕外接剔除
            var mnx = 1e9, mxx = -1e9, mny = 1e9, mxy = -1e9;
            for (var k = 0; k < 4; k++) { var q = pts[k]; if (q.x < mnx) mnx = q.x; if (q.x > mxx) mxx = q.x; if (q.y < mny) mny = q.y; if (q.y > mxy) mxy = q.y; }
            if (mxx < 0 || mnx > VW || mxy < 0 || mny > VH) continue;
            var depth = minz;
            var colIdx = fi === 0 ? 0 : (fi === 3 || fi === 2 ? 1 : 2);
            faces.push({ p: pts, d: depth, c: shade(cols[colIdx], F.sh, depth), id: id, bx: x, by: y, bz: z });
          }
        }
      }
    }
    faces.sort(function (a, b) { return b.d - a.d; });
    for (var i = 0; i < faces.length; i++) {
      var fc = faces[i], p = fc.p;
      ctx.fillStyle = fc.c;
      ctx.beginPath(); ctx.moveTo(p[0].x, p[0].y);
      for (var j = 1; j < 4; j++) ctx.lineTo(p[j].x, p[j].y);
      ctx.closePath(); ctx.fill();
      // 像素描边（画质可调）
      if (preset().stroke) {
        ctx.strokeStyle = 'rgba(0,0,0,0.10)'; ctx.lineWidth = 1; ctx.stroke();
      }
      if (luminous(fc.id)) { ctx.fillStyle = 'rgba(255,255,255,0.12)'; ctx.fill(); }
    }
  }

  // ---------- 射线拾取（步进 DDA） ----------
  function raycast(maxDist) {
    var step = .08, d = 0;
    var px = cam.x, py = cam.y, pz = cam.z;
    var lastAir = null, hit = null;
    for (d = 0; d < maxDist; d += step) {
      var x = Math.floor(px + fwd.x * d), y = Math.floor(py + fwd.y * d), z = Math.floor(pz + fwd.z * d);
      if (!inWorld(x, y, z)) break;
      var id = world[idx(x, y, z)];
      if (id === B.AIR || id === B.WATER || id === B.LAVA) { lastAir = { x: x, y: y, z: z }; }
      else { hit = { x: x, y: y, z: z, id: id, d: d }; break; }
    }
    return { hit: hit, place: lastAir };
  }

  function hasRune(id) { return runes.indexOf(id) >= 0; }
  function digRadius() { return hasRune('mine') ? 1 : 0; }
  function mineSpeed() { return hasRune('mine') ? .45 : (hasRune('flame') ? .8 : 1); }

  function doDig() {
    var rc = raycast(5.5);
    if (!rc.hit) return;
    var rr = digRadius();
    var mined = 0;
    for (var dx = -rr; dx <= rr; dx++) for (var dy = -rr; dy <= rr; dy++) for (var dz = -rr; dz <= rr; dz++) {
      if (Math.abs(dx) + Math.abs(dy) + Math.abs(dz) > rr + 1) continue;
      var x = rc.hit.x + dx, y = rc.hit.y + dy, z = rc.hit.z + dz;
      var id = getB(x, y, z);
      if (id === B.AIR || id === B.BEDROCK || id === B.PORTAL) continue;
      setB(x, y, z, B.AIR);
      inv[id] = (inv[id] || 0) + 1;
      spawnParticles(x + .5, y + .5, z + .5, (BC[id] || BC[B.STONE])[0], 8);
      mined++;
    }
    if (mined) { digAnim = 1; C.sfx(220, .08, 'square', .04, -60); }
  }
  function doPlace() {
    var rc = raycast(5.5);
    if (!rc.place) return;
    var id = sel;
    if (!inv[id] || inv[id] <= 0) { toast('没有 ' + blockName(id) + ' 了'); return; }
    // 不能放在玩家身体里
    var p = rc.place;
    if (Math.abs(p.x + .5 - cam.x) < .8 && Math.abs(p.z + .5 - cam.z) < .8 && (p.y === Math.floor(cam.y) || p.y === Math.floor(cam.y) - 1)) return;
    setB(p.x, p.y, p.z, id);
    inv[id]--; placeAnim = 1;
    C.sfx(340, .06, 'triangle', .04, 40);
  }

  function blockName(id) {
    var names = {}; names[B.GRASS]='草方块'; names[B.DIRT]='泥土'; names[B.STONE]='石头'; names[B.ORE]='金矿';
    names[B.COAL]='煤矿'; names[B.WOOD]='木头'; names[B.LEAVES]='树叶'; names[B.CANDY]='糖块';
    names[B.PASTEL]='棉花糖'; names[B.RAINBOW]='彩虹矿'; names[B.NETHER]='地狱岩'; names[B.QUARTZ]='石英';
    names[B.GLOW]='萤石'; names[B.ENDSTONE]='末地石'; names[B.OBSIDIAN]='黑曜石'; names[B.SIEVEORE]='筛晶';
    return names[id] || '方块';
  }

  function attack() {
    if (atkCd > 0) return;
    atkCd = 22;
    var dmg = 1 + (hasRune('flame') ? 2 : 0);
    // 找视线前方最近的生物（屏幕靠近中心 + 距离近）
    var best = null, bestScore = 1e9;
    for (var i = 0; i < mobs.length; i++) {
      var m = mobs[i]; if (m.dead) continue;
      var dx = m.x - cam.x, dy = m.y + .8 - cam.y, dz = m.z - cam.z;
      var dist = Math.sqrt(dx * dx + dy * dy + dz * dz);
      if (dist > 6) continue;
      var dot = (dx * fwd.x + dy * fwd.y + dz * fwd.z) / (dist || 1);
      if (dot < .82) continue;
      var score = dist - dot * 4;
      if (score < bestScore) { bestScore = score; best = m; }
    }
    digAnim = 1;
    if (best) {
      best.hp -= dmg; best.flash = 8;
      var kb = .6; best.x += fwd.x * kb; best.z += fwd.z * kb;
      spawnParticles(best.x, best.y + .8, best.z, CT[best.type].col, 6);
      C.sfx(300, .07, 'square', .05, -80);
      if (best.hp <= 0) killMob(best);
    } else { C.sfx(180, .05, 'square', .03); }
  }
  function killMob(m) {
    m.dead = true;
    var t = CT[m.type];
    inv[t.drop] = (inv[t.drop] || 0) + (t.boss ? 6 : 1);
    spawnParticles(m.x, m.y + .8, m.z, t.col, t.boss ? 40 : 12);
    if (t.boss) {
      won = true;
      C.save.set('prog_craft', '10');
      C.save.set('craft_win', '1');
      toast('★ 击败筛龙 · 筛界恢复和平 ★');
      C.sfx(880, .5, 'sine', .09, 440);
    } else { toast('击败 ' + t.name + ' · 获得 ' + blockName(t.drop)); C.sfx(520, .12, 'triangle', .05, 200); }
  }

  function spawnParticles(x, y, z, col, n) {
    for (var i = 0; i < n; i++) particles.push({ x: x, y: y, z: z,
      vx: rnd(-.06, .06), vy: rnd(.02, .12), vz: rnd(-.06, .06), life: rnd(20, 45), col: col });
  }

  // ---------- 玩家移动与碰撞 ----------
  function collides(x, y, z) {
    var r = .3;
    for (var bx = Math.floor(x - r); bx <= Math.floor(x + r); bx++)
      for (var bz = Math.floor(z - r); bz <= Math.floor(z + r); bz++)
        for (var by = Math.floor(y); by <= Math.floor(y + 1.6); by++)
          if (solid(getB(bx, by, bz))) return true;
    return false;
  }
  // ---------- 生物更新 ----------
  function updateMobs(dt) {
    var guard = hasRune('guard') ? .5 : 1;
    for (var i = 0; i < mobs.length; i++) {
      var m = mobs[i]; if (m.dead) continue;
      var t = CT[m.type];
      m.t += .03; if (m.flash > 0) m.flash--;
      var dx = cam.x - m.x, dz = cam.z - m.z;
      var dist = Math.sqrt(dx * dx + dz * dz);
      if (t.hostile && dist < 13 && dist > .01) {
        // 追击
        m.yaw = Math.atan2(cam.x - m.x, cam.z - m.z);
        if (!t.fly) {
          m.x += Math.sin(m.yaw) * t.spd * .02;
          m.z += Math.cos(m.yaw) * t.spd * .02;
          m.y = surfaceY(Math.floor(m.x), Math.floor(m.z), DIMORDER.indexOf(dim) * 3 + 1) + 1;
        } else {
          m.x += Math.sin(m.yaw) * t.spd * .01;
          m.z += Math.cos(m.yaw) * t.spd * .01;
          m.y += Math.sin(frame * .02 + m.t) * .01;
        }
        // 接触伤害
        if (dist < 1.1 && hurtCd <= 0) {
          var dmg = Math.max(1, Math.round(t.dmg * (hasRune('guard') ? .5 : 1)));
          hp -= dmg; hurtCd = 40; shake = 8;
          toast('受到 ' + t.name + ' 攻击 -' + dmg + '❤');
          C.sfx(140, .12, 'sawtooth', .05, -40);
        }
        // 远程
        if (t.ranged && --m.fire <= 0) {
          m.fire = t.boss ? 55 : 120;
          ebullets.push({ x: m.x, y: m.y + .6, z: m.z,
            vx: (cam.x - m.x) / dist * .07, vy: (cam.y - m.y - .4) / dist * .07, vz: (cam.z - m.z) / dist * .07,
            col: t.boss ? '#ff9ecb' : '#ffd166', life: 160 });
        }
      } else {
        m.yaw += Math.sin(frame * .01 + m.t) * .01;
        if (!t.fly) m.y = surfaceY(Math.floor(m.x), Math.floor(m.z), DIMORDER.indexOf(dim) * 3 + 1) + 1;
      }
      // 边界
      m.x = Math.max(1, Math.min(SX - 2, m.x)); m.z = Math.max(1, Math.min(SZ - 2, m.z));
    }
    // 弹丸
    for (var i = ebullets.length - 1; i >= 0; i--) {
      var b = ebullets[i]; b.x += b.vx; b.y += b.vy; b.z += b.vz; b.life--;
      var ddx = b.x - cam.x, ddy = b.y - cam.y, ddz = b.z - cam.z;
      if (ddx * ddx + ddy * ddy + ddz * ddz < .8 && hurtCd <= 0) {
        hp -= (hasRune('guard') ? 1 : 2); hurtCd = 35; shake = 6; toast('被远程攻击命中！');
        ebullets.splice(i, 1); continue;
      }
      if (b.life <= 0 || !inWorld(Math.floor(b.x), Math.floor(b.y), Math.floor(b.z))) ebullets.splice(i, 1);
    }
  }

  function update(dt) {
    frame++;
    // 把多点触控记录的 UI 点击注入 core pointer，使 draw 里的 C.hit 能命中（每帧只注入一次）
    if (pendingTap) {
      C.input.pointer.x = pendingTap.x; C.input.pointer.y = pendingTap.y;
      C.input.pointer.pressed = true;
      pendingTap = null;
    }
    if (state !== 'play') return;
    if (atkCd > 0) atkCd--; if (hurtCd > 0) hurtCd--;
    if (digAnim > 0) digAnim -= .08; if (placeAnim > 0) placeAnim -= .08;
    if (messageT > 0) messageT--;
    if (shake > 0) shake -= .6;

    updateBasis();
    // ---- 视角：键盘 + 多点拖动 ----
    if (C.keyDown('arrowleft')) cam.yaw -= .045;
    if (C.keyDown('arrowright')) cam.yaw += .045;
    if (C.keyDown('arrowup')) cam.pitch = Math.max(-1.2, cam.pitch - .04);
    if (C.keyDown('arrowdown')) cam.pitch = Math.min(1.2, cam.pitch + .04);
    // 触摸拖动视角：来自独立追踪的 look 触点，与摇杆互不干扰
    if (look.dx || look.dy) {
      cam.yaw += look.dx * .006;
      cam.pitch = Math.max(-1.2, Math.min(1.2, cam.pitch - look.dy * .005));
      look.dx = 0; look.dy = 0;
    }

    // ---- 移动输入 ----
    var mx = 0, mz = 0;
    if (C.keyDown('w')) mz += 1;
    if (C.keyDown('s')) mz -= 1;
    if (C.keyDown('a')) mx -= 1;
    if (C.keyDown('d')) mx += 1;
    // 摇杆
    if (joy.active) { mx += joy.dx; mz += -joy.dy; }
    var len = Math.sqrt(mx * mx + mz * mz);
    if (len > 1) { mx /= len; mz /= len; }
    var spd = (hasRune('swift') ? .13 : .09);
    // 相对 yaw 的前进/右移
    var sy = Math.sin(cam.yaw), cy = Math.cos(cam.yaw);
    var vx2 = (mx * cy + mz * sy) * spd;
    var vz2 = (-mx * sy + mz * cy) * spd;
    walk += len * spd;
    // 分轴碰撞
    if (!collides(cam.x + vx2, cam.y, cam.z)) cam.x += vx2;
    if (!collides(cam.x, cam.y, cam.z + vz2)) cam.z += vz2;
    cam.x = Math.max(1.4, Math.min(SX - 1.4, cam.x));
    cam.z = Math.max(1.4, Math.min(SZ - 1.4, cam.z));

    // ---- 重力与跳跃 ----
    var groundY = 0;
    for (var g = SY - 1; g >= 0; g--) { if (solid(getB(Math.floor(cam.x), g, Math.floor(cam.z)))) { groundY = g + 1; break; } }
    var feet = cam.y - 1.6;
    if (C.keyPress(' ') && feet <= groundY + .05) vel.y = .22;
    if (C.hit(VW - 96, VH - 92, 84, 72, true)) vel.y = .22; // 跳跃按钮
    vel.y -= .012;
    feet += vel.y;
    if (feet <= groundY) { feet = groundY; vel.y = 0; }
    cam.y = feet + 1.6;

    // ---- 动作键 ----
    if (C.keyPress('e') || interactTap) tryPortal();
    interactTap = false;
    if (C.keyPress('f') || C.keyPress('j')) attack();
    if (C.keyPress('q')) doDig();
    if (C.keyPress('r')) doPlace();
    if (C.keyPress('c')) { showCraft = !showCraft; }
    // 数字键选物品
    for (var n = 1; n <= 9; n++) if (C.keyPress('' + n)) { var ids = Object.keys(inv).map(Number).filter(function (k) { return inv[k] > 0; }); if (ids[n - 1]) sel = ids[n - 1]; }

    updateMobs(dt);
    for (var i = particles.length - 1; i >= 0; i--) {
      var p = particles[i]; p.x += p.vx; p.y += p.vy; p.z += p.vz; p.vy -= .004; p.life--;
      if (p.life <= 0) particles.splice(i, 1);
    }
    if (hp <= 0) { hp = maxHp; var PP = portals[dim][0]; cam.x = PP.x + .5; cam.z = PP.z + 5.5; cam.y = (PP.spawnY || 4) + 1.6; cam.yaw = 0; cam.pitch = -.05; vel.y = 0; toast('你被击败了，已在传送门重生'); }
  }
  var interactTap = false;

  function tryPortal() {
    for (var i = 0; i < portals[dim].length; i++) {
      var p = portals[dim][i];
      var dx = cam.x - (p.x + .5), dz = cam.z - (p.z + .5);
      if (dx * dx + dz * dz < 4.5) {
        var next = DIMS[dim].next;
        switchDim(next); return;
      }
    }
    toast('附近没有传送门（去发光石门处按 E）');
  }

  function toast(msg) { message = msg; messageT = 110; }
  function compassDir(m) {
    var dx = m.x - cam.x, dz = m.z - cam.z;
    // 转到相机朝向：右为rx，前为fwd
    var right = dx * rx.x + dz * rx.z, front = dx * fwd.x + dz * fwd.z;
    if (Math.abs(front) >= Math.abs(right)) return front >= 0 ? '前' : '后';
    return right >= 0 ? '右' : '左';
  }

  // ---------- 绘制 ----------
  function draw(ctx) {
    C.begin();
    ctx.save();
    if (shake > 0) ctx.translate(rnd(-shake, shake), rnd(-shake, shake));
    renderWorld(ctx);
    // 生物、弹丸、粒子与渲染列表一起按深度排序（简化：画在世界之上，按距离远到近）
    var ents = [];
    updateRightUp();
    for (var i = 0; i < mobs.length; i++) {
      var m = mobs[i]; if (m.dead) continue;
      toCam(m.x, m.y + .9, m.z, _p);
      if (_p.z < NEAR || _p.z > R * preset().mobDist) continue;
      ents.push({ d: _p.z, kind: 'mob', ref: m, sp: project(_p.x, _p.y, _p.z) });
    }
    for (var i = 0; i < ebullets.length; i++) {
      var b = ebullets[i]; toCam(b.x, b.y, b.z, _p);
      if (_p.z < NEAR) continue;
      ents.push({ d: _p.z, kind: 'bullet', ref: b, sp: project(_p.x, _p.y, _p.z) });
    }
    for (var i = 0; i < particles.length; i++) {
      var p = particles[i]; toCam(p.x, p.y, p.z, _p);
      if (_p.z < NEAR) continue;
      ents.push({ d: _p.z, kind: 'particle', ref: p, sp: project(_p.x, _p.y, _p.z) });
    }
    ents.sort(function (a, b) { return b.d - a.d; });
    for (var i = 0; i < ents.length; i++) drawEnt(ctx, ents[i]);
    ctx.restore();

    drawHand(ctx);
    drawHUD(ctx);
    if (showSettings) drawSettingsPanel(ctx);
    else if (showCraft) drawCraftPanel(ctx);
  }

  function drawEnt(ctx, e) {
    var sp = e.sp, scale = focal / e.d;
    if (e.kind === 'mob') {
      var m = e.ref, t = CT[m.type];
      var w = t.s * scale * .8, h = t.s * scale * 1.0;
      if (w < 2) return;
      var x = sp.x - w / 2, y = sp.y - h / 2;
      ctx.save();
      if (m.flash > 0) { m.flash--; ctx.globalAlpha = .6; }
      // 阴影
      ctx.fillStyle = 'rgba(0,0,0,.25)';
      ctx.beginPath(); ctx.ellipse(sp.x, sp.y + h / 2, w * .5, w * .18, 0, 0, 6.283); ctx.fill();
      // 身体
      ctx.fillStyle = t.col;
      ctx.strokeStyle = 'rgba(0,0,0,.35)'; ctx.lineWidth = Math.max(1, w * .04);
      C.roundRect(x, y, w, h, Math.min(w, h) * .3, t.col, ctx.strokeStyle, ctx.lineWidth);
      // 眼睛（卡哇伊生物更大更萌）
      var er = Math.max(1.5, w * (t.kawaii ? .13 : .09));
      var ey = y + h * (t.kawaii ? .42 : .34);
      ctx.fillStyle = '#fff';
      ctx.beginPath(); ctx.arc(x + w * .33, ey, er, 0, 6.283); ctx.arc(x + w * .67, ey, er, 0, 6.283); ctx.fill();
      ctx.fillStyle = '#222';
      ctx.beginPath(); ctx.arc(x + w * .33, ey, er * .5, 0, 6.283); ctx.arc(x + w * .67, ey, er * .5, 0, 6.283); ctx.fill();
      if (t.kawaii) { // 腮红
        ctx.fillStyle = 'rgba(255,80,140,.5)';
        ctx.beginPath(); ctx.arc(x + w * .18, ey + er, er * .7, 0, 6.283); ctx.arc(x + w * .82, ey + er, er * .7, 0, 6.283); ctx.fill();
      }
      if (t.boss) { // 皇冠
        ctx.fillStyle = '#ffd93d';
        var cw = w * .6, cx = sp.x - cw / 2, cy = y - h * .12;
        ctx.beginPath(); ctx.moveTo(cx, cy + h * .1); ctx.lineTo(cx, cy); ctx.lineTo(cx + cw * .25, cy + h * .08);
        ctx.lineTo(cx + cw * .5, cy - h * .05); ctx.lineTo(cx + cw * .75, cy + h * .08); ctx.lineTo(cx + cw, cy);
        ctx.lineTo(cx + cw, cy + h * .1); ctx.closePath(); ctx.fill();
      }
      ctx.restore();
      // 血条
      if (m.hp < m.maxhp && w > 14) {
        ctx.fillStyle = 'rgba(0,0,0,.5)'; ctx.fillRect(x, y - 8, w, 4);
        ctx.fillStyle = t.boss ? '#ff5fa8' : '#7ee787'; ctx.fillRect(x, y - 8, w * (m.hp / m.maxhp), 4);
      }
      // BOSS 名称
      if (t.boss && w > 30) C.text('筛龙 · BOSS', sp.x, y - 16, Math.min(18, w * .16), '#ffd6eb', 'center', '800');
    } else if (e.kind === 'bullet') {
      var b = e.ref, r = Math.max(2, scale * .12);
      ctx.fillStyle = b.col; ctx.shadowColor = b.col; ctx.shadowBlur = 8;
      ctx.beginPath(); ctx.arc(sp.x, sp.y, r, 0, 6.283); ctx.fill(); ctx.shadowBlur = 0;
    } else if (e.kind === 'particle') {
      var p = e.ref, r2 = Math.max(1, scale * .05);
      ctx.globalAlpha = Math.min(1, p.life / 30); ctx.fillStyle = p.col;
      ctx.fillRect(sp.x - r2, sp.y - r2, r2 * 2, r2 * 2); ctx.globalAlpha = 1;
    }
  }

  function drawHand(ctx) {
    // 手持方块/手臂（第一人称）
    var swing = digAnim > 0 ? Math.sin((1 - digAnim) * 12) * 18 : 0;
    var bx = VW / 2 + 150 - swing, by = VH - 30 + swing * .4;
    ctx.save(); ctx.translate(bx, by); ctx.rotate(-.25 + swing * .01);
    var cols = BC[sel] || BC[B.DIRT];
    ctx.fillStyle = cols[2]; ctx.strokeStyle = 'rgba(0,0,0,.45)'; ctx.lineWidth = 3;
    ctx.fillRect(-46, -46, 92, 92); ctx.strokeRect(-46, -46, 92, 92);
    ctx.fillStyle = cols[1]; ctx.fillRect(-46, -46, 92, 22);
    ctx.fillStyle = cols[0]; ctx.fillRect(-46, -46, 92, 14);
    ctx.restore();
  }

  function drawHUD(ctx) {
    // 准星
    ctx.strokeStyle = 'rgba(255,255,255,.9)'; ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(VW / 2 - 10, VH / 2); ctx.lineTo(VW / 2 - 3, VH / 2);
    ctx.moveTo(VW / 2 + 3, VH / 2); ctx.lineTo(VW / 2 + 10, VH / 2);
    ctx.moveTo(VW / 2, VH / 2 - 10); ctx.lineTo(VW / 2, VH / 2 - 3);
    ctx.moveTo(VW / 2, VH / 2 + 3); ctx.lineTo(VW / 2, VH / 2 + 10);
    ctx.stroke();

    // 顶部维度条
    var D = DIMS[dim];
    C.panel(VW / 2 - 150, 12, 300, 40, 'rgba(8,12,30,.65)', D.sky[0]);
    C.text(D.name + '  ·  ' + D.en, VW / 2, 32, 18, '#fff', 'center', '800');

    // 右上设置按钮（齿轮）
    var setX = VW - 132, setY = 14, setW = 118, setH = 36;
    var setHot = C.hit(setX, setY, setW, setH, true);
    C.roundRect(setX, setY, setW, setH, 10, setHot ? 'rgba(120,180,255,.4)' : 'rgba(8,12,30,.65)', '#7dd3fc', 1.5);
    C.text('⚙ 设置 ' + settings.render + '格/' + preset().label + '/' + (settings.fps ? settings.fps + 'F' : '∞'), setX + setW / 2, setY + setH / 2 + 1, 12, '#dbeafe', 'center', '700');
    if (setHot) { showSettings = !showSettings; showCraft = false; C.sfx(520, .08, 'triangle', .04); }

    // 目标提示
    if (dim === 'sieve' && !won) {
      // BOSS 罗盘：指向筛龙的方向 + 距离
      var bossM = null, bd = 0;
      for (var bi = 0; bi < mobs.length; bi++) if (CT[mobs[bi].type].boss && !mobs[bi].dead) {
        bossM = mobs[bi]; bd = Math.sqrt(Math.pow(bossM.x - cam.x, 2) + Math.pow(bossM.z - cam.z, 2)); break;
      }
      var comp = bossM ? ('筛龙在 ' + Math.round(bd) + ' 格外 · 往' + compassDir(bossM) + '方向') : '筛龙已被击败';
      C.text('目标：' + comp, VW / 2, 66, 14, '#ffd6eb', 'center', '700');
    }

    // 血量
    C.panel(16, 12, 210, 40, 'rgba(8,12,30,.65)', 'rgba(255,120,120,.5)');
    var hearts = '❤'.repeat(Math.max(0, Math.min(10, hp)));
    C.text(hearts, 26, 33, 20, '#ff6b8a', 'left', '700');

    // BOSS 血条
    var boss = null;
    for (var i = 0; i < mobs.length; i++) if (CT[mobs[i].type].boss && !mobs[i].dead) { boss = mobs[i]; break; }
    if (boss) {
      C.panel(VW / 2 - 200, VH - 96, 400, 18, 'rgba(8,12,30,.7)', '#ff6fb5');
      C.progressBar(VW / 2 - 194, VH - 90, 388, 6, boss.hp / boss.maxhp, '#ff6fb5');
      C.text('筛龙', VW / 2, VH - 110, 13, '#ffd6eb', 'center', '800');
    }

    // 物品栏（底部中央）
    var ids = Object.keys(inv).map(Number).filter(function (k) { return inv[k] > 0; });
    if (ids.indexOf(sel) < 0 && ids.length) sel = ids[0];
    var slotW = 46, gap = 4, total = Math.max(6, Math.min(9, ids.length));
    var startX = VW / 2 - (total * (slotW + gap) - gap) / 2, yy = VH - 58;
    for (var k = 0; k < total; k++) {
      var id = ids[k], x = startX + k * (slotW + gap);
      var active = id === sel;
      C.roundRect(x, yy, slotW, slotW, 8, active ? 'rgba(120,180,255,.35)' : 'rgba(8,12,30,.7)', active ? '#7dd3fc' : 'rgba(150,170,210,.5)', active ? 3 : 1.5);
      var cc = BC[id] || BC[B.STONE];
      ctx.fillStyle = cc[0]; ctx.fillRect(x + 12, yy + 10, 22, 22);
      ctx.fillStyle = cc[2]; ctx.fillRect(x + 12, yy + 26, 22, 6);
      C.text('' + (inv[id]), x + slotW - 5, yy + 11, 11, '#fff', 'right', '800');
      if (active) C.text(blockName(id), VW / 2, yy - 10, 13, '#dbeafe', 'center', '700');
      btn['slot' + k] = { x: x, y: yy, w: slotW, h: slotW, id: id };
    }

    // 右下角按钮：跳/挖/放/攻击/交互/合成
    var by = VH - 92, bw = 56, bh = 42;
    drawBtn(ctx, VW - 96, by, bw, bh, '跳跃', '1'); btn.jump = { x: VW - 96, y: by, w: bw, h: bh, act: 'jump' };
    drawBtn(ctx, VW - 158, by, bw, bh, '挖掘', 'Q'); btn.dig = { x: VW - 158, y: by, w: bw, h: bh, act: 'dig' };
    drawBtn(ctx, VW - 220, by, bw, bh, '放置', 'R'); btn.place = { x: VW - 220, y: by, w: bw, h: bh, act: 'place' };
    drawBtn(ctx, VW - 282, by, bw, bh, '攻击', 'F'); btn.atk = { x: VW - 282, y: by, w: bw, h: bh, act: 'atk' };
    drawBtn(ctx, VW - 344, by, bw, bh, '传送', 'E'); btn.portal = { x: VW - 344, y: by, w: bw, h: bh, act: 'portal' };
    drawBtn(ctx, VW - 406, by, bw, bh, '合成', 'C'); btn.craft = { x: VW - 406, y: by, w: bw, h: bh, act: 'craft' };

    // 左下虚拟摇杆
    var jx = 92, jy = VH - 76;
    ctx.strokeStyle = 'rgba(255,255,255,.4)'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(jx, jy, 40, 0, 6.283); ctx.stroke();
    var kx = jx + (joy.active ? joy.dx * 34 : 0), ky = jy + (joy.active ? joy.dy * 34 : 0);
    ctx.fillStyle = 'rgba(255,255,255,.55)';
    ctx.beginPath(); ctx.arc(kx, ky, 16, 0, 6.283); ctx.fill();

    // 消息
    if (messageT > 0 && message) {
      ctx.globalAlpha = Math.min(1, messageT / 30);
      C.panel(VW / 2 - 240, VH / 2 + 40, 480, 38, 'rgba(8,12,30,.85)', 'rgba(255,255,255,.25)');
      C.text(message, VW / 2, VH / 2 + 59, 16, '#fff', 'center', '700');
      ctx.globalAlpha = 1;
    }

    // 胜利横幅
    if (won) {
      ctx.globalAlpha = .9;
      C.panel(VW / 2 - 230, 84, 460, 56, 'rgba(60,10,45,.85)', '#ff6fb5');
      C.text('★ 通关！筛龙已被击败 ★', VW / 2, 104, 24, '#ffd6eb', 'center', '900');
      C.text('筛界恢复和平 · 自由沙盒继续探索', VW / 2, 128, 13, '#ffb3d9', 'center', '600');
      ctx.globalAlpha = 1;
    }

    // HUD 按钮点击处理
    handleButtons();
  }
  function drawBtn(ctx, x, y, w, h, label, key) {
    var hover = C.inRect(x, y, w, h);
    C.roundRect(x, y, w, h, 10, hover ? 'rgba(120,180,255,.35)' : 'rgba(8,12,30,.6)', 'rgba(160,190,240,.6)', 1.5);
    C.text(label, x + w / 2, y + 15, 14, '#fff', 'center', '700');
    C.text(key, x + w / 2, y + 31, 11, '#9db8e0', 'center', '600');
  }
  function handleButtons() {
    var acts = ['jump', 'dig', 'place', 'atk', 'portal', 'craft'];
    for (var i = 0; i < acts.length; i++) {
      var b = btn[acts[i]];
      if (b && C.hit(b.x, b.y, b.w, b.h, true)) {
        if (acts[i] === 'jump') vel.y = .22;
        else if (acts[i] === 'dig') doDig();
        else if (acts[i] === 'place') doPlace();
        else if (acts[i] === 'atk') attack();
        else if (acts[i] === 'portal') tryPortal();
        else if (acts[i] === 'craft') showCraft = !showCraft;
      }
    }
    for (var k = 0; k < 9; k++) { var s = btn['slot' + k]; if (s && C.hit(s.x, s.y, s.w, s.h, true)) sel = s.id; }
  }

  // ---------- 合成/符文面板 ----------
  function drawCraftPanel(ctx) {
    ctx.fillStyle = 'rgba(4,8,22,.82)'; ctx.fillRect(0, 0, VW, VH);
    var px = VW / 2 - 300, py = 70, pw = 600, ph = VH - 140;
    C.panel(px, py, pw, ph, 'rgba(12,18,42,.96)', '#a855f7');
    C.text('符文筛炼 · 创新玩法', VW / 2, py + 30, 26, '#e9d5ff', 'center', '900');
    C.text('挖掘收集资源，把方块筛炼成永久能力符文', VW / 2, py + 56, 14, '#b9a6d8', 'center', '600');
    for (var i = 0; i < RUNES.length; i++) {
      var Rn = RUNES[i], ry = py + 84 + i * 62;
      var owned = hasRune(Rn.id);
      var enough = (inv[Rn.cost] || 0) >= Rn.n;
      C.roundRect(px + 30, ry, pw - 60, 52, 12, owned ? 'rgba(80,180,120,.2)' : 'rgba(30,40,70,.7)', owned ? '#7ee787' : (enough ? '#a855f7' : 'rgba(150,150,180,.4)'), 2);
      C.text(Rn.name, px + 50, ry + 20, 18, owned ? '#a7f3d0' : '#fff', 'left', '800');
      C.text(Rn.desc, px + 50, ry + 40, 13, '#b9c6e0', 'left', '600');
      var costTxt = owned ? '已装备 ✓' : (blockName(Rn.cost) + ' ×' + Rn.n + '（拥有 ' + (inv[Rn.cost] || 0) + '）');
      C.text(costTxt, px + pw - 50, ry + 26, 14, owned ? '#7ee787' : (enough ? '#e9d5ff' : '#ef9a9a'), 'right', '700');
      btn['rune' + i] = { x: px + 30, y: ry, w: pw - 60, h: 52, rune: Rn };
      if (!owned && enough && C.hit(px + 30, ry, pw - 60, 52, true)) {
        inv[Rn.cost] -= Rn.n; runes.push(Rn.id);
        toast('筛炼成功：' + Rn.name + '！'); C.sfx(720, .25, 'sine', .07, 300);
      }
    }
    if (C.hit(VW / 2 - 80, py + ph - 52, 160, 38, true) || C.keyPress('c') || C.keyPress('escape')) { showCraft = false; return; }
    C.roundRect(VW / 2 - 80, py + ph - 52, 160, 38, 12, 'rgba(120,180,255,.25)', '#7dd3fc', 2);
    C.text('关闭', VW / 2, py + ph - 33, 16, '#fff', 'center', '700');
  }

  // ---------- 设置面板 ----------
  function drawSettingsPanel(ctx) {
    ctx.fillStyle = 'rgba(4,8,22,.82)'; ctx.fillRect(0, 0, VW, VH);
    var px = VW / 2 - 290, py = 60, pw = 580, ph = VH - 120;
    C.panel(px, py, pw, ph, 'rgba(12,18,42,.97)', '#7dd3fc');
    C.text('⚙ 游戏设置', VW / 2, py + 34, 28, '#dbeafe', 'center', '900');
    C.text('设置会自动保存，下次进入游戏仍生效', VW / 2, py + 60, 13, '#8fa3c8', 'center', '600');

    var rows = [
      {
        label: '渲染距离', desc: '可见方块范围（越大越远，越耗性能）',
        val: settings.render + ' 格',
        dec: function () { settings.render = Math.max(8, settings.render - 4); saveSettings(); },
        inc: function () { settings.render = Math.min(24, settings.render + 4); saveSettings(); }
      },
      {
        label: '画质', desc: '雾效 / 描边 / 粒子 / 生物细节',
        val: preset().label,
        dec: function () { var k = Object.keys(QUALITY_PRESETS); settings.quality = k[(k.indexOf(settings.quality) - 1 + k.length) % k.length]; saveSettings(); },
        inc: function () { var k = Object.keys(QUALITY_PRESETS); settings.quality = k[(k.indexOf(settings.quality) + 1) % k.length]; saveSettings(); }
      },
      {
        label: '帧率上限', desc: '限制每秒帧数（0 = 不限，省电）',
        val: settings.fps ? settings.fps + ' FPS' : '不限',
        dec: function () { var a = [0, 30, 45, 60]; settings.fps = a[(a.indexOf(settings.fps) - 1 + a.length) % a.length]; applyFps(); saveSettings(); },
        inc: function () { var a = [0, 30, 45, 60]; settings.fps = a[(a.indexOf(settings.fps) + 1) % a.length]; applyFps(); saveSettings(); }
      }
    ];
    for (var i = 0; i < rows.length; i++) {
      var R0 = rows[i], ry = py + 92 + i * 82;
      C.roundRect(px + 26, ry, pw - 52, 68, 14, 'rgba(20,30,60,.8)', 'rgba(125,211,252,.35)', 1.5);
      C.text(R0.label, px + 48, ry + 24, 19, '#e8f0ff', 'left', '800');
      C.text(R0.desc, px + 48, ry + 48, 12, '#8fa3c8', 'left', '600');
      var bx = px + pw - 216, by = ry + 14, bsz = 40, ix = bx + 122;
      if (C.hit(bx, by, bsz, bsz, true)) R0.dec();
      if (C.hit(ix, by, bsz, bsz, true)) R0.inc();
      C.roundRect(bx, by, bsz, bsz, 10, 'rgba(120,180,255,.22)', '#7dd3fc', 1.5);
      C.roundRect(ix, by, bsz, bsz, 10, 'rgba(120,180,255,.22)', '#7dd3fc', 1.5);
      C.text('−', bx + bsz / 2, by + bsz / 2 + 1, 24, '#fff', 'center', '800');
      C.text('+', ix + bsz / 2, by + bsz / 2 + 1, 24, '#fff', 'center', '800');
      C.text(R0.val, bx + 81, by + bsz / 2 + 1, 15, '#fbbf24', 'center', '800');
    }
    var closeY = py + ph - 56;
    if (C.hit(VW / 2 - 80, closeY, 160, 40, true) || C.keyPress('escape')) {
      showSettings = false; applyFps();
    }
    C.roundRect(VW / 2 - 80, closeY, 160, 40, 12, 'rgba(120,180,255,.25)', '#7dd3fc', 2);
    C.text('完成', VW / 2, closeY + 20, 17, '#fff', 'center', '800');
  }
  function applyFps() { window.__FPS_CAP = settings.fps || 0; }

  // ---------- 初始化场景 ----------
  function initPlayerAtPortal(dkey) {
    var seed = DIMORDER.indexOf(dkey) * 3 + 1;
    var P = portals[dkey][0];
    cam = { x: P.x + .5, y: (P.spawnY || 4) + 1.6, z: P.z + 5.5, yaw: 0, pitch: -.05 };
  }

  App.register('craft', function () {
    return {
      enter: function () {
        state = 'play'; dim = 'overworld'; won = false;
        vel = { y: 0 }; hp = maxHp = 10; runes = [];
        inv = {}; inv[B.DIRT] = 12; inv[B.STONE] = 10; inv[B.WOOD] = 8; inv[B.GRASS] = 6;
        sel = B.DIRT; mobs = []; drops = []; ebullets = []; particles = [];
        atkCd = 0; hurtCd = 0; frame = 0; message = ''; messageT = 0; shake = 0;
        walk = 0; digAnim = 0; placeAnim = 0; showCraft = false; showSettings = false;
        joy.active = false; look.active = false; look.dx = 0; look.dy = 0;
        look.id = -1; joy.id = -1; interactTap = false; btn = {}; pendingTap = null; joyBase = null;
        loadSettings(); bindTouch(); applyFps();
        worlds = {}; portals = {};
        genWorld('overworld');
        world = worlds['overworld'];
        initPlayerAtPortal('overworld');
        spawnMobs('overworld');
        updateBasis();
        installTest();
        toast('沙盒模式 · 左摇杆移动 右屏拖动转向 空格跳 Q挖 R放 F攻击');
      },
      exit: function () { unbindTouch(); window.__FPS_CAP = 0; window.__CRAFT3D = null; },
      update: function (dt) { update(dt); },
      draw: function (ctx) { draw(ctx); }
    };
  });

  // ---------- 测试钩子 ----------
  function installTest() {
    window.__CRAFT3D = {
      ready: true,
      snap: function () {
        return { state: state, dim: dim, x: +cam.x.toFixed(2), y: +cam.y.toFixed(2), z: +cam.z.toFixed(2),
          hp: hp, sel: sel, inv: inv, runes: runes.slice(), mobs: mobs.filter(function (m) { return !m.dead; }).length,
          bossHp: (function () { for (var i = 0; i < mobs.length; i++) if (CT[mobs[i].type].boss && !mobs[i].dead) return mobs[i].hp; return 0; })(),
          won: won, blocks: Object.keys(worlds).length, frame: frame,
          settings: { render: settings.render, quality: settings.quality, fps: settings.fps },
          joy: { active: joy.active, dx: +joy.dx.toFixed(3), dy: +joy.dy.toFixed(3) },
          look: { active: look.active, yaw: +cam.yaw.toFixed(3), pitch: +cam.pitch.toFixed(3) },
          showSettings: showSettings
        };
      },
      setSetting: function (k, v) {
        if (k === 'render') settings.render = Math.max(8, Math.min(24, v));
        else if (k === 'quality' && QUALITY_PRESETS[v]) settings.quality = v;
        else if (k === 'fps') settings.fps = v;
        saveSettings(); applyFps();
      },
      openSettings: function () { showSettings = !showSettings; },
      start: function () { state = 'play'; },
      setDim: function (d) { if (DIMS[d]) switchDim(d); },
      portal: function () { tryPortal(); },
      dig: function () { doDig(); },
      place: function () { doPlace(); },
      attack: function () { atkCd = 0; attack(); },
      give: function (id, n) { inv[id] = (inv[id] || 0) + (n || 1); },
      select: function (id) { sel = id; },
      addRune: function (id) { if (runes.indexOf(id) < 0) runes.push(id); },
      hurtBoss: function (n) { for (var i = 0; i < mobs.length; i++) if (CT[mobs[i].type].boss && !mobs[i].dead) { mobs[i].hp -= (n || 999); if (mobs[i].hp <= 0) killMob(mobs[i]); return; } },
      moveTo: function (x, z) { cam.x = x; cam.z = z; },
      getBlock: function (x, y, z) { return getB(x, y, z); },
      setBlock: function (x, y, z, v) { setB(x, y, z, v); },
      faceTo: function (dx, dy, dz) { var l = Math.sqrt(dx * dx + dy * dy + dz * dz); fwd.x = dx / l; fwd.y = dy / l; fwd.z = dz / l; cam.yaw = Math.atan2(fwd.x, fwd.z); cam.pitch = Math.asin(fwd.y); updateRightUp(); },
      joyMove: function (dx, dy) { joy.active = true; joy.dx = dx; joy.dy = dy; },
      stopJoy: function () { joy.active = false; }
    };
  }
})();
