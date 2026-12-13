/* 方块纪元 3D — 真 WebGL 体素沙盒，四维度，精致组合建模，InstancedMesh 优化 */
(function (global) {
  'use strict';

  // ---------------- 常量 ----------------
  var SX = 48, SZ = 48, MAXY = 12, EYE = 1.62, RAD = 0.32;
  var B = {
    AIR: 0, GRASS: 1, DIRT: 2, STONE: 3, WOOD: 4, LEAVES: 5, WATER: 6,
    BEDROCK: 7, ORE: 8, OBSIDIAN: 9, PORTAL: 10,
    NETHERRACK: 11, LAVA: 12, SOULSAND: 13,
    ENDSTONE: 14, PURPUR: 15, ENDPORTAL: 16,
    CANDY: 17, PINK: 18, SUGAR: 19, GLOW: 20
  };
  var DIMORDER = ['overworld', 'nether', 'end', 'sieve'];
  var DIMS = {
    overworld: { name: '主世界', en: 'OVERWORLD', ground: B.GRASS, sub: B.DIRT, stone: B.STONE,
      sky: 0x87b9e8, fog: 0xbcd8f2, sun: 0xfff6d8, ambient: 0x6a86b0, water: B.WATER,
      plants: true, portal: B.PORTAL, portalFrame: B.OBSIDIAN },
    nether: { name: '下界', en: 'NETHER', ground: B.NETHERRACK, sub: B.NETHERRACK, stone: B.NETHERRACK,
      sky: 0x3a0d14, fog: 0x5e1616, sun: 0xff8a5a, ambient: 0x8a3020, water: B.LAVA,
      plants: false, portal: B.PORTAL, portalFrame: B.OBSIDIAN },
    end: { name: '末地', en: 'THE END', ground: B.ENDSTONE, sub: B.ENDSTONE, stone: B.ENDSTONE,
      sky: 0x140a26, fog: 0x2a1a48, sun: 0xd9c6ff, ambient: 0x3a2a6a, water: B.AIR,
      plants: false, portal: B.ENDPORTAL, portalFrame: B.PURPUR },
    sieve: { name: '筛界', en: 'SIEVE REALM', ground: B.CANDY, sub: B.PINK, stone: B.SUGAR,
      sky: 0xffc9e6, fog: 0xffdcef, sun: 0xffffff, ambient: 0xffa8d0, water: B.AIR,
      plants: true, portal: B.PORTAL, portalFrame: B.PINK }
  };
  var DIMMOBS = {
    overworld: ['pig', 'cow', 'zombie', 'skeleton', 'spider'],
    nether: ['pigman', 'ghast', 'magmacube', 'skeleton'],
    end: ['enderman', 'endermite', 'spider'],
    sieve: ['shaike', 'shailou', 'shaikuilei']
  };
  var CT = {
    pig:      { name: '猪', hp: 4, spd: 0.7, hostile: false, dmg: 0, col: 0xff9fbe },
    cow:      { name: '牛', hp: 5, spd: 0.6, hostile: false, dmg: 0, col: 0xf2e6d8 },
    zombie:   { name: '僵尸', hp: 8, spd: 0.9, hostile: true, dmg: 1, col: 0x7fb46a },
    skeleton: { name: '骷髅', hp: 6, spd: 0.8, hostile: true, dmg: 1, col: 0xe8e8ee, ranged: true },
    spider:   { name: '蜘蛛', hp: 7, spd: 1.15, hostile: true, dmg: 1, col: 0x3a2b4a },
    pigman:   { name: '猪人', hp: 9, spd: 0.85, hostile: true, dmg: 2, col: 0xc65a7a },
    ghast:    { name: '恶魂', hp: 6, spd: 0.4, hostile: true, dmg: 2, col: 0xfaf6ff, ranged: true, fly: true },
    magmacube:{ name: '岩浆怪', hp: 8, spd: 0.7, hostile: true, dmg: 1, col: 0xff6a2a },
    enderman: { name: '末影人', hp: 12, spd: 1.1, hostile: true, dmg: 2, col: 0x2a2138 },
    endermite:{ name: '末影蠹', hp: 3, spd: 1.2, hostile: true, dmg: 1, col: 0x9a6ad0 },
    shaike:   { name: '筛壳', hp: 7, spd: 0.9, hostile: true, dmg: 1, col: 0xffa8d6 },
    shailou:  { name: '筛髅', hp: 9, spd: 1.0, hostile: true, dmg: 1, col: 0xfff0f6, ranged: true },
    shaikuilei:{ name: '筛傀儡', hp: 20, spd: 0.55, hostile: true, dmg: 3, col: 0xff85c0, elite: true },
    shailong: { name: '筛龙', hp: 140, spd: 0.5, hostile: true, dmg: 3, col: 0xff7fbf, boss: true, fly: true, ranged: true }
  };
  var RUNES = {
    swift: { name: '迅捷', desc: '移动速度 +45%', cost: 8 },
    guard: { name: '守护', desc: '受到伤害 -50%', cost: 10 },
    flame: { name: '烈焰', desc: '攻击伤害 +2', cost: 12 },
    might: { name: '巨力', desc: '挖掘范围 3×3', cost: 14 }
  };
  var ITEMS = [B.GRASS, B.DIRT, B.STONE, B.WOOD, B.LEAVES, B.WOOD, B.CANDY, B.PINK, B.GLOW, B.OBSIDIAN];

  // ---------------- 状态 ----------------
  var THREE = global.THREE, C = global.Core;
  var scene, camera, sun, hemi, amb, fog, renderer;
  var worlds = {}, portals = {}, dim = 'overworld', won = false;
  var world, mobs = [], drops = [], ebullets = [], particles = [];
  var cam = { x: 24.5, y: 8, z: 30.5, yaw: 0, pitch: -0.05 };
  var PITCH_LIMIT = Math.PI / 2 - 0.015; // 允许看向接近正上/正下（约 89.1°），留极小余量避免万向节死锁
  var vel = { y: 0 }, onGround = false;
  var hp = 10, maxHp = 10, inv = {}, sel = B.DIRT, selIdx = 0, runes = [];
  var atkCd = 0, hurtCd = 0, digAnim = 0, placeAnim = 0, frame = 0;
  var message = '', messageT = 0, shake = 0, walk = 0;
  var state = 'play', showCraft = false, showSettings = false;
  var joy = { active: false, id: -1, bx: 0, by: 0, dx: 0, dy: 0 };
  var look = { active: false, id: -1, lx: 0, ly: 0 };
  var mTouch = {}, pendingTap = null, pendingJump = false;
  var btn = {};
  var settings = { render: 16, quality: 'high', fps: 0 };
  var meshDirty = true, lastCellX = -999, lastCellZ = -999, lastR = -1;
  var blockMeshes = [], waterMesh = null, portalMeshes = [];
  var texCache = {}, matCache = {}, mobGeoCache = {};
  var testHook = null;

  var QUALITY = {
    low:    { shadow: false, shadowSize: 512, particle: 0.4, pixel: 1,   mobDetail: false, glow: false, far: 0.7 },
    medium: { shadow: true,  shadowSize: 768, particle: 0.7, pixel: 1.25,mobDetail: true,  glow: true,  far: 0.9 },
    high:   { shadow: true,  shadowSize: 1024,particle: 1,  pixel: 1.5, mobDetail: true,  glow: true,  far: 1.0 }
  };
  function q() { return QUALITY[settings.quality] || QUALITY.high; }
  function R() { return settings.render; }

  // ---------------- 工具 ----------------
  function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }
  function rnd(a, b) { return a + Math.random() * (b - a); }
  function hash(n) { var x = Math.sin(n) * 43758.5453; return x - Math.floor(x); }
  function hasRune(r) { return runes.indexOf(r) >= 0; }
  function idx(x, y, z) { return (y * SZ + z) * SX + x; }
  function inWorld(x, y, z) { return x >= 0 && x < SX && z >= 0 && z < SZ && y >= 0 && y < MAXY; }
  function getB(x, y, z) {
    x = Math.floor(x); y = Math.floor(y); z = Math.floor(z);
    if (!inWorld(x, y, z)) return y < 0 ? B.BEDROCK : B.AIR;
    return world[idx(x, y, z)];
  }
  function setB(x, y, z, v) {
    if (!inWorld(x, y, z)) return;
    world[idx(x, y, z)] = v; meshDirty = true;
  }
  function solid(v) { return v !== B.AIR && v !== B.WATER && v !== B.LAVA && v !== B.PORTAL && v !== B.ENDPORTAL; }
  function toast(msg) { message = msg; messageT = 120; }

  function loadSettings() {
    try {
      var s = JSON.parse(C.save.get('craft_settings', 'null'));
      if (s && typeof s === 'object') {
        settings.render = clamp((s.render | 0) || 16, 8, 24);
        settings.quality = QUALITY[s.quality] ? s.quality : 'high';
        settings.fps = clamp(s.fps | 0, 0, 60);
      }
    } catch (e) {}
    applySettings();
  }
  function saveSettings() {
    C.save.set('craft_settings', JSON.stringify(settings));
    applySettings();
  }
  function applySettings() {
    if (renderer) {
      var px = Math.min(global.devicePixelRatio || 1, q().pixel);
      renderer.setPixelRatio(px);
      if (renderer.shadowMap) renderer.shadowMap.enabled = q().shadow;
    }
    if (sun && sun.shadow && sun.shadow.mapSize) {
      sun.shadow.mapSize.set(q().shadowSize, q().shadowSize);
      if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; }
    }
    global.__FPS_CAP = settings.fps;
    meshDirty = true; lastR = -1;
  }

  // ---------------- 纹理（程序化像素图） ----------------
  function blockTexture(type) {
    if (texCache[type]) return texCache[type];
    var cv = document.createElement('canvas'); cv.width = cv.height = 16;
    var g = cv.getContext('2d');
    var pal = {
      1: ['#5faa42', '#6cbd4a', '#4f9638', '#79c452'], 2: ['#8a6242', '#7a5639', '#9a7050', '#6d4c31'],
      3: ['#9098a2', '#7e8792', '#a2aab4', '#6e7783'], 4: ['#7a5533', '#6b4a2c', '#8d6540', '#5d4026'],
      5: ['#3f8a3a', '#4f9c46', '#35732f', '#2f6829'], 6: ['#3f7fd8', '#4f92e8', '#3568bd', '#5aa0f0'],
      7: ['#3a3f48', '#2e333b', '#4a5059', '#262a31'], 8: ['#8a929c', '#c9a94a', '#e8cf6a', '#7d848e'],
      9: ['#241a35', '#312447', '#1b1329', '#3a2b52'], 10: ['#9a5cf0', '#b07aff', '#7c3ad6', '#c89bff'],
      11: ['#7a2418', '#8e2c1c', '#661c12', '#a03a24'], 12: ['#ff6a1a', '#ff9a2a', '#e04a0a', '#ffc04a'],
      13: ['#3a3048', '#463954', '#2f273c', '#514360'], 14: ['#c9c2a8', '#d8d0b8', '#b7ae94', '#e2dbca'],
      15: ['#9a6ac0', '#ac80d4', '#8555ad', '#bd92e0'], 16: ['#b07ae8', '#d0a0ff', '#8f5ac8', '#e0bcff'],
      17: ['#ff9fc8', '#ffb7d8', '#ff86b8', '#ffcde2'], 18: ['#ff7fb4', '#ff9cc6', '#f2679f', '#ffb3d1'],
      19: ['#fdf3fb', '#f6e8f4', '#fff9fe', '#eeddec'], 20: ['#ffe57a', '#fff3a8', '#ffd24a', '#fffbe0']
    };
    var p = pal[type] || pal[3];
    for (var y = 0; y < 16; y++) for (var x = 0; x < 16; x++) {
      var n = hash(x * 12.9898 + y * 78.233 + type * 3.17);
      g.fillStyle = p[(n * p.length) | 0]; g.fillRect(x, y, 1, 1);
    }
    if (type === B.GRASS) { g.fillStyle = '#74c452'; g.fillRect(0, 0, 16, 2); g.fillStyle = '#5fa844'; g.fillRect(0, 2, 16, 1); }
    if (type === B.WOOD || type === B.PURPUR) for (var k = 2; k < 16; k += 4) { g.fillStyle = 'rgba(0,0,0,.14)'; g.fillRect(k, 0, 1, 16); }
    if (type === B.CANDY || type === B.PINK) {
      g.strokeStyle = 'rgba(255,255,255,.45)'; g.lineWidth = 2;
      for (var s = -16; s < 32; s += 7) { g.beginPath(); g.moveTo(s, 0); g.lineTo(s + 16, 16); g.stroke(); }
    }
    if (type === B.GLOW || type === B.LAVA || type === B.PORTAL || type === B.ENDPORTAL) {
      g.fillStyle = 'rgba(255,255,255,.22)';
      for (var q2 = 0; q2 < 6; q2++) g.fillRect((hash(q2 + type) * 16) | 0, (hash(q2 * 3 + type) * 16) | 0, 2, 2);
    }
    var t = new THREE.CanvasTexture(cv);
    t.magFilter = THREE.NearestFilter; t.minFilter = THREE.NearestMipmapNearestFilter;
    if (THREE.sRGBEncoding !== undefined) t.encoding = THREE.sRGBEncoding;
    texCache[type] = t; return t;
  }
  function blockMat(type, transparent) {
    var key = type + '_' + (transparent ? 1 : 0);
    if (matCache[key]) return matCache[key];
    var m0 = { map: blockTexture(type) };
    var glows = [B.GLOW, B.LAVA, B.PORTAL, B.ENDPORTAL];
    if (glows.indexOf(type) >= 0) { m0.emissive = new THREE.Color(type === B.LAVA ? 0xff5a00 : (type === B.PORTAL || type === B.ENDPORTAL ? 0x8a3aff : 0xffd24a)); m0.emissiveIntensity = 0.85; }
    if (transparent) { m0.transparent = true; m0.opacity = 0.72; m0.depthWrite = false; }
    var m = new THREE.MeshLambertMaterial(m0);
    matCache[key] = m; return m;
  }

  // ---------------- 地形生成 ----------------
  function surfaceY(x, z, seed) {
    var h = 5 + Math.sin(x * 0.28 + seed) * 1.6 + Math.cos(z * 0.24 + seed * 1.3) * 1.5 + (hash(x * 3.1 + z * 7.7 + seed) - 0.5) * 1.2;
    return Math.max(2, Math.min(9, Math.round(h)));
  }
  function platY() { return 5; }
  function genWorld(dkey) {
    var D = DIMS[dkey], a = new Uint8Array(SX * SZ * MAXY);
    var seed = DIMORDER.indexOf(dkey) * 7 + 3;
    function put(x, y, z, v) { if (inWorld(x, y, z)) a[idx(x, y, z)] = v; }
    for (var x = 0; x < SX; x++) for (var z = 0; z < SZ; z++) {
      var sy = surfaceY(x, z, seed);
      for (var y = 0; y <= sy; y++) {
        var v = y === sy ? D.ground : (y > sy - 3 ? D.sub : D.stone);
        if (y < 3 && hash(x * 5 + z * 11 + y) > 0.93 && dkey === 'overworld') v = B.ORE;
        if (y === 0) v = B.BEDROCK;
        put(x, y, z, v);
      }
      if (D.water !== B.AIR && sy < 4) for (var wy = sy + 1; wy <= 4; wy++) put(x, wy, z, D.water);
      if (D.plants && sy > 3 && hash(x * 2.3 + z * 9.1 + seed) > 0.965 && !(x > SX / 2 - 8 && x < SX / 2 + 10 && z > SZ / 2 - 6 && z < SZ / 2 + 12)) {
        var th = 3 + ((hash(x + z * 4) * 2) | 0);
        var trunk = dkey === 'sieve' ? B.PINK : B.WOOD;
        var leaf = dkey === 'sieve' ? B.CANDY : B.LEAVES;
        for (var t = 1; t <= th; t++) put(x, sy + t, z, trunk);
        for (var ly = sy + th - 1; ly <= sy + th + 1; ly++) for (var dx = -2; dx <= 2; dx++) for (var dz = -2; dz <= 2; dz++) {
          if (Math.abs(dx) + Math.abs(dz) <= 2 && !(dx === 0 && dz === 0 && ly === sy + th + 1)) put(x + dx, ly, z + dz, leaf);
        }
      }
    }
    var px = Math.floor(SX / 2), pz = Math.floor(SZ / 2);
    var plat = platY();
    for (var fx = -5; fx <= 6; fx++) for (var fz = -3; fz <= 9; fz++) {
      var xx = px + fx, zz = pz + fz;
      for (var yy = plat + 1; yy < MAXY; yy++) put(xx, yy, zz, B.AIR);
      for (var yf = 0; yf < plat; yf++) put(xx, yf, zz, yf === 0 ? B.BEDROCK : (yf === plat - 1 ? D.ground : D.sub));
    }
    var gz = pz - 2;
    for (var gx = -2; gx <= 2; gx++) {
      put(px + gx, plat, gz, D.portalFrame); put(px + gx, plat + 4, gz, D.portalFrame);
      if (gx === -2 || gx === 2) for (var gy = 1; gy < 4; gy++) put(px + gx, plat + gy, gz, D.portalFrame);
      else for (var gy2 = 1; gy2 < 4; gy2++) put(px + gx, plat + gy2, gz, D.portal);
    }
    worlds[dkey] = a;
    portals[dkey] = { x: px + 0.5, y: plat, z: gz };
    return a;
  }
  function spawnPoint(dkey) {
    var P = portals[dkey];
    return { x: P.x, y: platY() + EYE, z: P.z + 5.5, yaw: Math.PI, pitch: -0.04 };
  }

  // ---------------- 精致生物建模 ----------------
  function geoBox(w, h, d) { var k = 'b' + w + '_' + h + '_' + d; return mobGeoCache[k] || (mobGeoCache[k] = new THREE.BoxGeometry(w, h, d)); }
  function geoSph(r, w, h) { var k = 's' + r + '_' + w + '_' + h; return mobGeoCache[k] || (mobGeoCache[k] = new THREE.SphereGeometry(r, w || 10, h || 8)); }
  function geoCone(r, h, s) { var k = 'c' + r + '_' + h + '_' + s; return mobGeoCache[k] || (mobGeoCache[k] = new THREE.ConeGeometry(r, h, s || 8)); }
  function mat(color, emissive) {
    var k = 'mm' + color + '_' + (emissive || 0);
    if (matCache[k]) return matCache[k];
    var o = { color: color, flatShading: true };
    if (emissive) { o.emissive = new THREE.Color(emissive); o.emissiveIntensity = 0.5; }
    return (matCache[k] = new THREE.MeshLambertMaterial(o));
  }
  function part(g, geo, color, x, y, z, sx, sy, sz, emissive) {
    var m = new THREE.Mesh(geo, mat(color, emissive));
    m.position.set(x, y, z);
    if (sx !== undefined) m.scale.set(sx, sy, sz);
    m.castShadow = true; m.receiveShadow = false;
    g.add(m); return m;
  }
  function eyes(g, y, z, spread, col) {
    part(g, geoSph(0.075, 8, 6), col || 0x141018, -spread, y, z);
    part(g, geoSph(0.075, 8, 6), col || 0x141018, spread, y, z);
  }
  function legs(g, color, y, spread, h) {
    part(g, geoBox(0.12, h, 0.12), color, -spread, y, spread * 0.7);
    part(g, geoBox(0.12, h, 0.12), color, spread, y, spread * 0.7);
    part(g, geoBox(0.12, h, 0.12), color, -spread, y, -spread * 0.7);
    part(g, geoBox(0.12, h, 0.12), color, spread, y, -spread * 0.7);
  }
  function buildMob(type) {
    var g = new THREE.Group(), t = CT[type], c = t.col;
    switch (type) {
      case 'pig':
        part(g, geoBox(0.9, 0.62, 1.15), c, 0, 0.62, 0);
        part(g, geoBox(0.55, 0.5, 0.5), c, 0, 0.72, 0.7);
        part(g, geoCone(0.09, 0.16, 8), 0xe07a9c, 0, 0.66, 0.98, 1, 1, 1).rotation.x = Math.PI / 2;
        legs(g, 0xe089a8, 0.2, 0.3, 0.4); eyes(g, 0.8, 0.94, 0.18);
        part(g, geoCone(0.1, 0.2, 4), c, -0.2, 1.02, 0.68);
        part(g, geoCone(0.1, 0.2, 4), c, 0.2, 1.02, 0.68);
        break;
      case 'cow':
        part(g, geoBox(0.95, 0.68, 1.2), c, 0, 0.7, 0);
        part(g, geoBox(0.3, 0.3, 0.3), 0x3a3028, -0.3, 0.75, 0.2);
        part(g, geoBox(0.28, 0.28, 0.28), 0x3a3028, 0.32, 0.8, -0.3);
        part(g, geoBox(0.55, 0.5, 0.5), c, 0, 0.8, 0.72);
        part(g, geoSph(0.13, 8, 6), 0xe8b0a0, 0, 0.72, 0.99);
        legs(g, 0x8a7060, 0.22, 0.32, 0.44); eyes(g, 0.88, 0.96, 0.19);
        part(g, geoCone(0.07, 0.2, 6), 0xf0e6d0, -0.26, 1.1, 0.66);
        part(g, geoCone(0.07, 0.2, 6), 0xf0e6d0, 0.26, 1.1, 0.66);
        break;
      case 'zombie':
        part(g, geoBox(0.55, 0.75, 0.3), 0x3f6fa0, 0, 0.85, 0);
        part(g, geoBox(0.52, 0.52, 0.5), c, 0, 1.5, 0);
        part(g, geoBox(0.14, 0.6, 0.14), c, -0.42, 1.0, 0.1, 1, 1, 1).rotation.x = -0.5;
        part(g, geoBox(0.14, 0.6, 0.14), c, 0.42, 1.0, 0.1, 1, 1, 1).rotation.x = -0.5;
        legs(g, 0x2f4a70, 0.25, 0.16, 0.5); eyes(g, 1.55, 0.27, 0.14, 0xff4a5a);
        break;
      case 'skeleton':
        part(g, geoBox(0.42, 0.7, 0.24), c, 0, 0.88, 0);
        for (var i = -1; i <= 1; i++) part(g, geoBox(0.4, 0.05, 0.24), 0xd0d0d8, 0, 0.68 + i * 0.16, 0.13);
        part(g, geoSph(0.3, 10, 8), c, 0, 1.5, 0);
        part(g, geoBox(0.12, 0.65, 0.12), c, -0.36, 0.95, 0);
        part(g, geoBox(0.12, 0.65, 0.12), c, 0.36, 0.95, 0);
        legs(g, c, 0.25, 0.14, 0.5); eyes(g, 1.52, 0.28, 0.13, 0x2a1a2a);
        break;
      case 'spider':
        part(g, geoSph(0.34, 10, 8), c, 0, 0.4, -0.15);
        part(g, geoSph(0.24, 10, 8), 0x4a3558, 0, 0.4, 0.28);
        for (var l = 0; l < 4; l++) for (var sd = -1; sd <= 1; sd += 2) {
          var leg = part(g, geoBox(0.07, 0.07, 0.75), 0x2e2338, sd * 0.5, 0.42, -0.3 + l * 0.22);
          leg.rotation.y = sd * 0.7; leg.rotation.z = sd * 0.25;
        }
        eyes(g, 0.48, 0.5, 0.1, 0xff5a6a);
        break;
      case 'pigman':
        part(g, geoBox(0.6, 0.8, 0.34), c, 0, 0.9, 0);
        part(g, geoBox(0.54, 0.5, 0.5), c, 0, 1.58, 0);
        part(g, geoBox(0.14, 0.7, 0.14), c, -0.46, 1.05, 0);
        part(g, geoBox(0.14, 0.7, 0.14), c, 0.46, 1.05, 0);
        legs(g, 0x8a3a52, 0.25, 0.17, 0.5); eyes(g, 1.62, 0.28, 0.15, 0x6affd0);
        break;
      case 'ghast':
        part(g, geoBox(1.05, 1.05, 1.05), c, 0, 1.4, 0);
        eyes(g, 1.5, 0.54, 0.28, 0xff5a5a);
        part(g, geoBox(0.3, 0.2, 0.05), 0x4a2a3a, 0, 1.15, 0.55);
        for (var tt = 0; tt < 4; tt++) part(g, geoBox(0.1, 0.45, 0.1), c, -0.35 + tt * 0.23, 0.85, 0.2);
        break;
      case 'magmacube':
        part(g, geoBox(0.85, 0.75, 0.85), c, 0, 0.5, 0, 1, 1, 1, 0xff4a00);
        part(g, geoBox(0.6, 0.1, 0.6), 0xffc04a, 0, 0.9, 0, 1, 1, 1, 0xff8a00);
        eyes(g, 0.55, 0.44, 0.18, 0x2a1000);
        break;
      case 'enderman':
        part(g, geoBox(0.42, 1.05, 0.34), c, 0, 1.15, 0);
        part(g, geoBox(0.5, 0.52, 0.48), c, 0, 1.95, 0);
        part(g, geoBox(0.1, 0.85, 0.1), c, -0.36, 1.1, 0);
        part(g, geoBox(0.1, 0.85, 0.1), c, 0.36, 1.1, 0);
        legs(g, c, 0.4, 0.13, 0.8); eyes(g, 1.98, 0.26, 0.15, 0xc07aff);
        break;
      case 'endermite':
        part(g, geoBox(0.4, 0.35, 0.7), c, 0, 0.28, 0);
        for (var es = -1; es <= 1; es += 2) part(g, geoCone(0.08, 0.2, 5), 0xd0a0ff, es * 0.14, 0.5, 0.2);
        eyes(g, 0.3, 0.37, 0.1, 0xffffff);
        break;
      case 'shaike':
        part(g, geoSph(0.36, 12, 10), c, 0, 0.42, 0);
        part(g, geoCone(0.42, 0.35, 8), 0xffd0e8, 0, 0.74, -0.05);
        part(g, geoSph(0.09, 10, 8), 0xffffff, -0.13, 0.48, 0.32);
        part(g, geoSph(0.09, 10, 8), 0xffffff, 0.13, 0.48, 0.32);
        part(g, geoSph(0.05, 8, 6), 0x3a1a2a, -0.13, 0.48, 0.39);
        part(g, geoSph(0.05, 8, 6), 0x3a1a2a, 0.13, 0.48, 0.39);
        part(g, geoSph(0.07, 8, 6), 0xff6a9c, -0.24, 0.36, 0.28);
        part(g, geoSph(0.07, 8, 6), 0xff6a9c, 0.24, 0.36, 0.28);
        break;
      case 'shailou':
        part(g, geoBox(0.5, 0.7, 0.28), 0xfff0f6, 0, 0.85, 0);
        part(g, geoSph(0.32, 10, 8), 0xfff4f8, 0, 1.5, 0);
        part(g, geoBox(0.1, 0.6, 0.1), 0xfff0f6, -0.4, 1.0, 0);
        part(g, geoBox(0.1, 0.6, 0.1), 0xfff0f6, 0.4, 1.0, 0);
        legs(g, 0xffe6f0, 0.25, 0.14, 0.5); eyes(g, 1.55, 0.3, 0.14, 0xff5a9c);
        part(g, geoCone(0.07, 0.28, 5), 0xff8fc0, 0.05, 1.9, 0);
        break;
      case 'shaikuilei':
        part(g, geoBox(0.95, 1.1, 0.6), c, 0, 1.25, 0);
        part(g, geoBox(0.75, 0.7, 0.7), 0xffb0d4, 0, 2.15, 0);
        part(g, geoBox(0.32, 0.9, 0.32), c, -0.72, 1.2, 0);
        part(g, geoBox(0.32, 0.9, 0.32), c, 0.72, 1.2, 0);
        part(g, geoBox(0.45, 0.45, 0.45), 0xd8d0e0, -0.72, 0.72, 0.05);
        part(g, geoBox(0.45, 0.45, 0.45), 0xd8d0e0, 0.72, 0.72, 0.05);
        legs(g, 0xe0609c, 0.35, 0.26, 0.7); eyes(g, 2.2, 0.38, 0.18, 0x7affce);
        part(g, geoBox(0.4, 0.08, 0.05), 0x8a3a60, 0, 1.9, 0.38);
        break;
      case 'shailong':
        part(g, geoSph(1.15, 16, 12), c, 0, 1.7, -0.2);
        part(g, geoSph(0.75, 14, 10), 0xffd0e6, 0, 1.3, 0.55);
        part(g, geoSph(0.85, 16, 12), 0xff9dce, 0, 2.95, 0.35);
        part(g, geoSph(0.18, 12, 10), 0xffffff, -0.34, 3.05, 1.02);
        part(g, geoSph(0.18, 12, 10), 0xffffff, 0.34, 3.05, 1.02);
        part(g, geoSph(0.1, 10, 8), 0x2a1020, -0.34, 3.05, 1.16);
        part(g, geoSph(0.1, 10, 8), 0x2a1020, 0.34, 3.05, 1.16);
        part(g, geoSph(0.12, 10, 8), 0xff5a9c, -0.62, 2.82, 0.9);
        part(g, geoSph(0.12, 10, 8), 0xff5a9c, 0.62, 2.82, 0.9);
        part(g, geoCone(0.13, 0.5, 8), 0xffee8a, -0.5, 3.6, 0.15);
        part(g, geoCone(0.13, 0.5, 8), 0xffee8a, 0.5, 3.6, 0.15);
        part(g, geoCone(0.55, 0.45, 8), 0xffd24a, 0, 3.85, 0.3, 1, 1, 1, 0xffb000);
        for (var ci = 0; ci < 5; ci++) { var ca = ci / 5 * Math.PI * 2; part(g, geoSph(0.09, 8, 6), 0xff5a8a, Math.cos(ca) * 0.4, 4.05, 0.3 + Math.sin(ca) * 0.4); }
        part(g, geoSph(0.7, 10, 8), 0xffb0d8, -1.25, 2.0, -0.4, 0.35, 1.3, 0.8).rotation.z = 0.5;
        part(g, geoSph(0.7, 10, 8), 0xffb0d8, 1.25, 2.0, -0.4, 0.35, 1.3, 0.8).rotation.z = -0.5;
        part(g, geoCone(0.3, 1.3, 8), 0xff7fbf, 0, 1.2, -1.5).rotation.x = -1.1;
        part(g, geoSph(0.16, 8, 6), 0xffd24a, 0, 1.9, -1.9);
        part(g, geoSph(0.32, 10, 8), 0xff9dce, -0.55, 0.45, 0.35);
        part(g, geoSph(0.32, 10, 8), 0xff9dce, 0.55, 0.45, 0.35);
        break;
    }
    return g;
  }

  // ---------------- 场景初始化 ----------------
  function initScene() {
    scene = new THREE.Scene();
    camera = new THREE.PerspectiveCamera(72, 1, 0.08, 240);
    camera.rotation.order = 'YXZ';
    hemi = new THREE.HemisphereLight(0xffffff, 0x404060, 0.75); scene.add(hemi);
    amb = new THREE.AmbientLight(0xffffff, 0.25); scene.add(amb);
    sun = new THREE.DirectionalLight(0xffffff, 0.95);
    sun.position.set(30, 48, 20); sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    sun.shadow.camera.left = -34; sun.shadow.camera.right = 34;
    sun.shadow.camera.top = 34; sun.shadow.camera.bottom = -34;
    sun.shadow.camera.near = 1; sun.shadow.camera.far = 130;
    sun.shadow.bias = -0.0015;
    scene.add(sun); scene.add(sun.target);
    renderer = C.renderer;
    onResize3D();
    if (!C._craftResizeBound) { C.onResize3D(onResize3D); C._craftResizeBound = true; }
  }
  function onResize3D() {
    if (!camera) return;
    var w = global.innerWidth || 960, h = global.innerHeight || 540;
    camera.aspect = w / h; camera.updateProjectionMatrix();
  }
  function applyDimLook(dkey) {
    var D = DIMS[dkey];
    scene.background = new THREE.Color(D.sky);
    scene.fog = new THREE.Fog(D.fog, R() * 0.55, R() * q().far * 1.9);
    sun.color.setHex(D.sun); hemi.color.setHex(D.sky); hemi.groundColor.setHex(D.ambient);
    sun.intensity = dkey === 'sieve' ? 1.05 : 0.9;
  }

  // ---------------- 网格重建（InstancedMesh，面剔除） ----------------
  var tmpMat = null;
  function rebuildMeshes() {
    if (!scene) return;
    for (var i = 0; i < blockMeshes.length; i++) { scene.remove(blockMeshes[i]); blockMeshes[i].dispose && blockMeshes[i].dispose(); }
    blockMeshes = [];
    if (portalMeshes.length) { for (var pm = 0; pm < portalMeshes.length; pm++) scene.remove(portalMeshes[pm]); portalMeshes = []; }
    var cx = Math.floor(cam.x), cz = Math.floor(cam.z), rr = R();
    var groups = {}, waterCells = [];
    var cube = geoBox(1, 1, 1);
    if (!tmpMat) tmpMat = new THREE.Matrix4();
    for (var x = Math.max(0, cx - rr); x <= Math.min(SX - 1, cx + rr); x++)
      for (var z = Math.max(0, cz - rr); z <= Math.min(SZ - 1, cz + rr); z++)
        for (var y = 0; y < MAXY; y++) {
          var v = world[idx(x, y, z)];
          if (v === B.AIR) continue;
          if (v === B.WATER || v === B.LAVA) { waterCells.push([x, y, z, v]); continue; }
          if (v === B.PORTAL || v === B.ENDPORTAL) continue;
          if (solid(getB(x + 1, y, z)) && solid(getB(x - 1, y, z)) && solid(getB(x, y + 1, z)) &&
              solid(getB(x, y - 1, z)) && solid(getB(x, y, z + 1)) && solid(getB(x, y, z - 1))) continue;
          (groups[v] || (groups[v] = [])).push([x, y, z]);
        }
    for (var type in groups) {
      var cells = groups[type], im = new THREE.InstancedMesh(cube, blockMat(+type), cells.length);
      im.castShadow = true; im.receiveShadow = true; im.frustumCulled = false;
      for (var j = 0; j < cells.length; j++) {
        tmpMat.makeTranslation(cells[j][0] + 0.5, cells[j][1] + 0.5, cells[j][2] + 0.5);
        im.setMatrixAt(j, tmpMat);
      }
      im.instanceMatrix.needsUpdate = true;
      scene.add(im); blockMeshes.push(im);
    }
    if (waterCells.length) {
      var wm = new THREE.InstancedMesh(cube, blockMat(B.WATER, true), waterCells.length);
      wm.receiveShadow = true; wm.castShadow = false; wm.frustumCulled = false;
      for (var wi = 0; wi < waterCells.length; wi++) {
        tmpMat.makeTranslation(waterCells[wi][0] + 0.5, waterCells[wi][1] + 0.42, waterCells[wi][2] + 0.5);
        wm.setMatrixAt(wi, tmpMat);
      }
      wm.instanceMatrix.needsUpdate = true;
      scene.add(wm); blockMeshes.push(wm);
    }
    var P = portals[dim];
    if (P) {
      var pm = new THREE.Mesh(geoBox(3, 3, 0.12), blockMat(DIMS[dim].portal, true));
      pm.position.set(P.x, P.y + 2, P.z + 0.05); pm.material.opacity = 0.8;
      scene.add(pm); portalMeshes.push(pm);
    }
    lastCellX = cx; lastCellZ = cz; lastR = rr; meshDirty = false;
  }

  // ---------------- 生物 ----------------
  function spawnMobs(dkey) {
    for (var i = 0; i < mobs.length; i++) if (mobs[i].g) scene.remove(mobs[i].g);
    mobs = [];
    var list = DIMMOBS[dkey], seed = DIMORDER.indexOf(dkey) * 5;
    var count = dkey === 'sieve' ? 13 : 11;
    for (var i2 = 0; i2 < count; i2++) {
      var type = list[i2 % list.length];
      var x, z, tries = 0;
      do {
        x = 4 + Math.floor(hash(i2 * 3 + seed) * (SX - 8));
        z = 4 + Math.floor(hash(i2 * 5 + seed * 2) * (SZ - 8)); tries++;
      } while (tries < 10 && Math.abs(x - cam.x) < 7 && Math.abs(z - cam.z) < 7);
      var sy = surfaceY(x, z, seed) + 1;
      addMob(type, x + 0.5, sy, z + 0.5);
    }
    if (dkey === 'sieve') addMob('shailong', SX - 7.5, surfaceY(SX - 8, SZ - 8, seed) + 2.2, SZ - 7.5);
  }
  function addMob(type, x, y, z) {
    var t = CT[type], g = buildMob(type);
    g.position.set(x, y, z); scene.add(g);
    mobs.push({ type: type, x: x, y: y, baseY: y, hp: t.hp, maxhp: t.hp, g: g,
      yaw: rnd(0, 6.28), t: rnd(0, 6.28), fire: rnd(40, 100), dead: false, flash: 0 });
  }
  function updateMobs(dt) {
    for (var i = 0; i < mobs.length; i++) {
      var m = mobs[i]; if (m.dead) continue;
      var t = CT[m.type]; m.t += 0.03;
      var dx = cam.x - m.x, dz = cam.z - m.z, dist = Math.sqrt(dx * dx + dz * dz);
      if (t.hostile) {
        var aggro = t.boss ? 60 : (t.ranged ? 20 : 15);
        if (dist < aggro && !won) {
          var dxn = dx / (dist || 1), dzn = dz / (dist || 1);
          var spd = t.spd * (t.boss ? 0.55 : 1) * dt;
          if (dist > (t.ranged ? 5 : 1.4)) {
            var nx = m.x + dxn * spd, nz = m.z + dzn * spd;
            if (!collidesMob(nx, m.y, m.z)) m.x = nx;
            if (!collidesMob(m.x, m.y, nz)) m.z = nz;
          }
          m.yaw = Math.atan2(dxn, dzn);
          if (t.ranged && dist < 22 && m.fire <= 0) { fireBullet(m); m.fire = t.boss ? 45 : 90; }
          m.fire--;
          if (dist < 1.5 && atkCd <= 0 && hurtCd <= 0) { hurt(hasRune('guard') ? Math.ceil(t.dmg / 2) : t.dmg); hurtCd = 45; }
        }
      } else {
        m.yaw += 0.004;
        if (m.t % 0.1 < 0.03) m.x += (hash(m.t * 7 + i) - 0.5) * 0.02;
      }
      if (t.fly) m.y = m.baseY + Math.sin(m.t * 1.4) * 0.35;
      else {
        var gy = surfaceY(m.x, m.z, DIMORDER.indexOf(dim) * 7 + 3) + 1;
        m.y = m.y > gy ? Math.max(gy, m.y - 0.12) : gy; m.baseY = m.y;
      }
      m.g.position.set(m.x, m.y + Math.sin(m.t * 2) * 0.03, m.z);
      m.g.rotation.y = m.yaw;
      if (m.flash > 0) { m.flash--; m.g.scale.setScalar(1 + m.flash * 0.02); if (m.flash <= 0) m.g.scale.setScalar(1); }
    }
    for (var b = ebullets.length - 1; b >= 0; b--) {
      var eb = ebullets[b];
      eb.x += eb.vx * dt; eb.y += eb.vy * dt; eb.z += eb.vz * dt; eb.life--;
      eb.mesh.position.set(eb.x, eb.y, eb.z);
      if (eb.life <= 0 || dist3(eb.x, eb.y, eb.z, cam.x, cam.y, cam.z) < 0.9) {
        if (dist3(eb.x, eb.y, eb.z, cam.x, cam.y, cam.z) < 0.9) hurt(1);
        scene.remove(eb.mesh); ebullets.splice(b, 1);
      }
    }
  }
  function dist3(x1, y1, z1, x2, y2, z2) { var a = x1 - x2, b = y1 - y2, c = z1 - z2; return Math.sqrt(a * a + b * b + c * c); }
  function collidesMob(x, y, z) { return solid(getB(x, y + 0.2, z)) || solid(getB(x, y + 1, z)); }
  function fireBullet(m) {
    var col = m.type === 'shailong' ? 0xff6abf : (m.type === 'ghast' ? 0xff8a5a : 0xc07aff);
    var mesh = new THREE.Mesh(geoSph(0.14, 10, 8), mat(col, col));
    mesh.position.set(m.x, m.y + 1, m.z); scene.add(mesh);
    var dx = cam.x - m.x, dy = cam.y - (m.y + 1), dz = cam.z - m.z, d = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1;
    ebullets.push({ mesh: mesh, x: m.x, y: m.y + 1, z: m.z, vx: dx / d * 7, vy: dy / d * 7, vz: dz / d * 7, life: 110 });
    C.sfx(220, 0.12, 'sawtooth', 0.03, -80);
  }
  function hurt(n) {
    if (hurtCd > 0) return;
    hp -= n; hurtCd = 40; shake = 8; C.sfx(160, 0.18, 'square', 0.06, -90);
    if (hp <= 0) { hp = maxHp; var P = spawnPoint(dim); cam.x = P.x; cam.y = P.y; cam.z = P.z; cam.yaw = P.yaw; vel.y = 0; toast('你被击败了，已在传送门重生'); }
  }

  // ---------------- 碰撞 / 移动 ----------------
  function basis() { var sy = Math.sin(cam.yaw), cy = Math.cos(cam.yaw); return { fx: -sy, fz: -cy, rx: cy, rz: -sy }; }
  function collides(x, y, z) {
    for (var dy = 0; dy <= 1; dy += 0.5)
      for (var ox = -RAD; ox <= RAD; ox += RAD * 2) for (var oz = -RAD; oz <= RAD; oz += RAD * 2)
        if (solid(getB(x + ox, y + dy - EYE, z + oz))) return true;
    return false;
  }
  function updatePlayer(dt) {
    var k = C.input.keys, bs = basis(), mf = 0, ms = 0;
    if (k['w'] || k['arrowup']) mf += 1;
    if (k['s'] || k['arrowdown']) mf -= 1;
    if (k['a']) ms -= 1; if (k['d']) ms += 1;
    if (joy.active) { mf += -joy.dy; ms += joy.dx; }
    var len = Math.sqrt(mf * mf + ms * ms); if (len > 1) { mf /= len; ms /= len; }
    var speed = 4.2 * (hasRune('swift') ? 1.45 : 1);
    var nx = cam.x + (bs.fx * mf + bs.rx * ms) * speed * dt;
    var nz = cam.z + (bs.fz * mf + bs.rz * ms) * speed * dt;
    if (!collides(nx, cam.y, cam.z)) cam.x = nx;
    if (!collides(cam.x, cam.y, nz)) cam.z = nz;
    cam.x = clamp(cam.x, 1, SX - 1); cam.z = clamp(cam.z, 1, SZ - 1);
    var jump = C.keyPress(' ') || pendingJump; pendingJump = false;
    if (jump && onGround) { vel.y = 6.4; onGround = false; C.sfx(320, 0.08, 'sine', 0.04, 100); }
    vel.y -= 18 * dt;
    var ny = cam.y + vel.y * dt;
    if (collides(cam.x, ny, cam.z)) { if (vel.y < 0) onGround = true; vel.y = 0; }
    else { cam.y = ny; onGround = false; }
    if (cam.y < 2) { var P = spawnPoint(dim); cam.x = P.x; cam.y = P.y; cam.z = P.z; vel.y = 0; }
    if (mf || ms) walk += dt * 9;
  }

  // ---------------- 挖掘 / 放置 / 攻击 ----------------
  function raycast(maxD) {
    var bs = basis(), cp = Math.cos(cam.pitch), sp = Math.sin(cam.pitch);
    var dx = bs.fx * cp, dy = sp, dz = bs.fz * cp;
    for (var d = 0.2; d < maxD; d += 0.08) {
      var x = Math.floor(cam.x + dx * d), y = Math.floor(cam.y + dy * d), z = Math.floor(cam.z + dz * d);
      var v = getB(x, y, z);
      if (v !== B.AIR && v !== B.WATER && v !== B.LAVA && v !== B.PORTAL && v !== B.ENDPORTAL) return { x: x, y: y, z: z, v: v };
    }
    return null;
  }
  function dig() {
    if (atkCd > 0) return;
    atkCd = 8;
    var hit = raycast(5.2);
    if (hit) {
      var rad = hasRune('might') ? 1 : 0;
      for (var dx = -rad; dx <= rad; dx++) for (var dz = -rad; dz <= rad; dz++) {
        var v2 = getB(hit.x + dx, hit.y, hit.z + dz);
        if (v2 !== B.AIR && v2 !== B.BEDROCK && v2 !== B.PORTAL && v2 !== B.ENDPORTAL) {
          setB(hit.x + dx, hit.y, hit.z + dz, B.AIR);
          inv[v2] = (inv[v2] || 0) + 1;
          burst(hit.x + 0.5, hit.y + 0.5, hit.z + 0.5, v2);
        }
      }
      digAnim = 1; C.sfx(180, 0.09, 'triangle', 0.04, -60);
    }
    attack();
  }
  function place() {
    if (atkCd > 0) return;
    atkCd = 10;
    var hit = raycast(5.2);
    if (hit && (inv[sel] || 0) > 0) {
      var nx = hit.x, ny = hit.y, nz = hit.z;
      var px = cam.x - hit.x - 0.5, pz = cam.z - hit.z - 0.5;
      if (Math.abs(px) > Math.abs(pz)) nx += px > 0 ? 1 : -1; else nz += pz > 0 ? 1 : -1;
      if (getB(nx, ny, nz) === B.AIR && !playerAt(nx, ny, nz)) { setB(nx, ny, nz, sel); inv[sel]--; placeAnim = 1; C.sfx(300, 0.08, 'sine', 0.05, 60); }
    }
  }
  function playerAt(x, y, z) { return Math.abs(cam.x - (x + 0.5)) < 0.9 && Math.abs(cam.z - (z + 0.5)) < 0.9 && Math.abs(cam.y - (y + 1)) < 1.8; }
  function attack() {
    var bs = basis(), cp = Math.cos(cam.pitch), sp = Math.sin(cam.pitch);
    var dx = bs.fx * cp, dy = sp, dz = bs.fz * cp;
    var best = null, bd = 4.5;
    for (var i = 0; i < mobs.length; i++) {
      var m = mobs[i]; if (m.dead) continue;
      var vx = m.x - cam.x, vy = (m.y + 0.8) - cam.y, vz = m.z - cam.z;
      var d = Math.sqrt(vx * vx + vy * vy + vz * vz);
      var dot = (vx * dx + vy * dy + vz * dz) / (d || 1);
      if (d < bd && dot > 0.82) { bd = d; best = m; }
    }
    if (best) {
      var dmg = 1 + (hasRune('flame') ? 2 : 0) + (CT[best.type].boss ? 2 : 0);
      best.hp -= dmg; best.flash = 6;
      burst(best.x, best.y + 0.8, best.z, 0xff5a8a);
      C.sfx(420, 0.08, 'square', 0.05, -120);
      if (best.hp <= 0) killMob(best);
    }
  }
  function killMob(m) {
    m.dead = true; scene.remove(m.g);
    var t = CT[m.type];
    if (t.boss) { won = true; C.save.set('prog_craft', 10); messageT = 0; C.sfx(660, 0.4, 'triangle', 0.08, 260); }
    else { toast('击败 ' + t.name); C.save.set('kills_craft', (parseInt(C.save.get('kills_craft', '0'), 10) || 0) + 1); }
    burst(m.x, m.y + 1, m.z, t.col, 20);
  }
  function burst(x, y, z, color, n) {
    n = Math.round((n || 9) * q().particle);
    for (var i = 0; i < n; i++) {
      var mesh = new THREE.Mesh(geoSph(0.09, 6, 5), mat(color, color));
      mesh.position.set(x, y, z); scene.add(mesh);
      particles.push({ mesh: mesh, x: x, y: y, z: z, vx: rnd(-3, 3), vy: rnd(1, 5), vz: rnd(-3, 3), life: 30 + Math.random() * 20, max: 50 });
    }
  }
  function updateParticles(dt) {
    for (var i = particles.length - 1; i >= 0; i--) {
      var p = particles[i];
      p.vy -= 9 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.life--;
      p.mesh.position.set(p.x, p.y, p.z);
      p.mesh.scale.setScalar(Math.max(0.01, p.life / p.max));
      if (p.life <= 0 || p.y < 0) { scene.remove(p.mesh); particles.splice(i, 1); }
    }
  }

  // ---------------- 维度切换 ----------------
  function setDim(dkey, keepPos) {
    if (!DIMS[dkey]) return;
    if (!worlds[dkey]) genWorld(dkey);
    dim = dkey; world = worlds[dkey];
    applyDimLook(dkey);
    if (!keepPos) { var P = spawnPoint(dkey); cam.x = P.x; cam.y = P.y; cam.z = P.z; cam.yaw = P.yaw; cam.pitch = -0.04; vel.y = 0; }
    spawnMobs(dkey);
    meshDirty = true; lastR = -1;
    toast('进入 ' + DIMS[dkey].name);
    C.sfx(340, 0.3, 'sine', 0.06, 240);
  }
  function tryPortal() {
    var P = portals[dim];
    if (!P) return;
    if (Math.abs(cam.x - P.x) < 3.5 && Math.abs(cam.z - P.z) < 3.5) setDim(DIMORDER[(DIMORDER.indexOf(dim) + 1) % DIMORDER.length]);
    else toast('靠近传送门才能穿越');
  }

  // ---------------- 多点触控 ----------------
  function bindTouch() {
    var cv = C.canvas;
    if (!cv || cv._craftTouchBound) return;
    cv._craftTouchBound = true;
    function role(clientX, clientY) {
      var L = C.toLogic(clientX, clientY);
      if (L.x < 200 && L.y > C.VH - 200) return 'joy';
      if (showSettings || showCraft) return 'ui';
      return 'look';
    }
    cv.addEventListener('touchstart', function (e) {
      for (var i = 0; i < e.changedTouches.length; i++) {
        var tt = e.changedTouches[i], r = role(tt.clientX, tt.clientY), L = C.toLogic(tt.clientX, tt.clientY);
        mTouch[tt.identifier] = { role: r };
        if (r === 'joy' && !joy.active) { joy.active = true; joy.id = tt.identifier; joy.bx = L.x; joy.by = L.y; }
        else if (r === 'look' && !look.active) { look.active = true; look.id = tt.identifier; look.lx = L.x; look.ly = L.y; }
        else if (r === 'ui') pendingTap = { x: L.x, y: L.y };
      }
      if (e.cancelable) e.preventDefault();
    }, { passive: false });
    cv.addEventListener('touchmove', function (e) {
      for (var i = 0; i < e.changedTouches.length; i++) {
        var tt = e.changedTouches[i], rec = mTouch[tt.identifier]; if (!rec) continue;
        var L = C.toLogic(tt.clientX, tt.clientY);
        if (rec.role === 'joy' && tt.identifier === joy.id) {
          var ddx = L.x - joy.bx, ddy = L.y - joy.by, len = Math.sqrt(ddx * ddx + ddy * ddy), max = 62;
          if (len > max) { ddx = ddx / len * max; ddy = ddy / len * max; }
          joy.dx = ddx / max; joy.dy = ddy / max;
        } else if (rec.role === 'look' && tt.identifier === look.id) {
          cam.yaw -= (L.x - look.lx) * 0.006;
          cam.pitch = clamp(cam.pitch - (L.y - look.ly) * 0.005, -PITCH_LIMIT, PITCH_LIMIT);
          look.lx = L.x; look.ly = L.y;
        }
      }
      if (e.cancelable) e.preventDefault();
    }, { passive: false });
    function end(e) {
      for (var i = 0; i < e.changedTouches.length; i++) {
        var tt = e.changedTouches[i];
        if (tt.identifier === joy.id) { joy.active = false; joy.id = -1; joy.dx = joy.dy = 0; }
        if (tt.identifier === look.id) { look.active = false; look.id = -1; }
        delete mTouch[tt.identifier];
      }
      if (e.cancelable) e.preventDefault();
    }
    cv.addEventListener('touchend', end, { passive: false });
    cv.addEventListener('touchcancel', end, { passive: false });
  }
  function unbindTouch() { joy.active = false; look.active = false; mTouch = {}; pendingTap = null; }

  // ---------------- HUD ----------------
  function drawHUD(ctx) {
    var D = DIMS[dim];
    C.panel(C.VW / 2 - 160, 12, 320, 40, 'rgba(8,12,30,.62)', 'rgba(140,180,255,.5)');
    C.text(D.name + '  ·  ' + D.en, C.VW / 2, 32, 17, '#fff', 'center', '800');
    C.panel(16, 12, 236, 40, 'rgba(8,12,30,.62)', 'rgba(255,120,160,.5)');
    var hb = ''; for (var i = 0; i < maxHp; i++) hb += i < hp ? '♥' : '♡';
    C.text(hb, 26, 33, 17, '#ff7fa8', 'left', '800');
    C.text(hp + '/' + maxHp, 238, 33, 13, '#ffd0e0', 'right', '700');
    var sb = btn.settings = { x: C.VW - 138, y: 12, w: 122, h: 40 };
    var hot = C.hit(sb.x, sb.y, sb.w, sb.h, true);
    C.roundRect(sb.x, sb.y, sb.w, sb.h, 12, hot ? 'rgba(120,180,255,.45)' : 'rgba(8,12,30,.62)', '#8ab4ff', 2);
    C.text('⚙ 设置', sb.x + sb.w / 2, sb.y + sb.h / 2 + 1, 16, '#dce9ff', 'center', '800');
    if (hot) { showSettings = !showSettings; C.sfx(480, 0.08, 'triangle', 0.04); }
    ctx.save();
    ctx.strokeStyle = 'rgba(255,255,255,.9)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(C.VW / 2 - 9, C.VH / 2); ctx.lineTo(C.VW / 2 - 3, C.VH / 2);
    ctx.moveTo(C.VW / 2 + 3, C.VH / 2); ctx.lineTo(C.VW / 2 + 9, C.VH / 2);
    ctx.moveTo(C.VW / 2, C.VH / 2 - 9); ctx.lineTo(C.VW / 2, C.VH / 2 - 3);
    ctx.moveTo(C.VW / 2, C.VH / 2 + 3); ctx.lineTo(C.VW / 2, C.VH / 2 + 9); ctx.stroke();
    ctx.restore();
    if (dim === 'sieve' && !won) {
      var boss = null;
      for (var b = 0; b < mobs.length; b++) if (mobs[b].type === 'shailong' && !mobs[b].dead) { boss = mobs[b]; break; }
      if (boss) {
        C.panel(C.VW / 2 - 170, 58, 340, 30, 'rgba(40,8,28,.7)', '#ff7fbf');
        C.progressBar(C.VW / 2 - 158, 69, 316, 9, boss.hp / boss.maxhp, '#ff5a9c');
        C.text('筛龙 · 最终BOSS', C.VW / 2, 86, 12, '#ffd0e8', 'center', '700');
      }
      C.text('罗盘：筛龙在 ' + compassDir(), C.VW / 2, 108, 13, '#ffc8e4', 'center', '700');
    } else if (!won) C.text('目标：探索四维度 · 挖矿建造 · 击败筛龙通关', C.VW / 2, 66, 13, '#cfe0ff', 'center', '700');
    if (won) {
      C.panel(C.VW / 2 - 210, C.VH / 2 - 40, 420, 80, 'rgba(30,8,24,.86)', '#ffd24a', 3);
      C.text('★ 通关！筛龙已被击败 ★', C.VW / 2, C.VH / 2 - 10, 24, '#ffe57a', 'center', '900');
      C.text('你已征服四维度 · 可继续自由沙盒建造', C.VW / 2, C.VH / 2 + 20, 14, '#ffd0e8', 'center', '700');
    }
    var n = 10, iw = 46, gap = 5, total = n * iw + (n - 1) * gap, sx = (C.VW - total) / 2, sy = C.VH - 70;
    for (var s = 0; s < n; s++) {
      var type = ITEMS[s], x = sx + s * (iw + gap), selected = s === selIdx;
      C.roundRect(x, sy, iw, iw, 8, selected ? 'rgba(120,180,255,.4)' : 'rgba(8,12,30,.7)', selected ? '#8ab4ff' : 'rgba(140,170,220,.35)', selected ? 3 : 1.5);
      drawItemIcon(ctx, type, x + iw / 2, sy + iw / 2 - 4);
      var cnt = inv[type] || 0;
      if (cnt > 0) C.text(String(cnt), x + iw - 4, sy + iw - 8, 12, '#fff', 'right', '800');
      if (C.hit(x, sy, iw, iw, true) || C.keyPress(String(s + 1))) { selIdx = s; sel = type; C.sfx(400, 0.05, 'sine', 0.03); }
    }
    var by = C.VH - 128;
    button2(ctx, 20, by, 70, 46, '⛏ 挖', 'dig');
    button2(ctx, 98, by, 70, 46, '▣ 放', 'place');
    button2(ctx, 176, by, 70, 46, '⚔ 攻', 'attack');
    button2(ctx, C.VW - 258, by, 74, 46, '↥ 跳', 'jump');
    button2(ctx, C.VW - 176, by, 74, 46, '◎ 门', 'portal');
    button2(ctx, C.VW - 94, by, 74, 46, '∑ 合成', 'craft');
    var jx = 78, jy = C.VH - 190;
    ctx.save(); ctx.globalAlpha = joy.active ? 0.9 : 0.45;
    ctx.strokeStyle = '#8ab4ff'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(jx, jy, 46, 0, 6.283); ctx.stroke();
    ctx.fillStyle = 'rgba(138,180,255,.5)'; ctx.beginPath(); ctx.arc(jx + joy.dx * 34, jy + joy.dy * 34, 18, 0, 6.283); ctx.fill();
    ctx.restore();
    if (messageT > 0) {
      ctx.save(); ctx.globalAlpha = Math.min(1, messageT / 30);
      C.panel(C.VW / 2 - 190, C.VH - 210, 380, 36, 'rgba(8,12,30,.85)', 'rgba(140,180,255,.5)');
      C.text(message, C.VW / 2, C.VH - 192, 14, '#eaf2ff', 'center', '700');
      ctx.restore();
    }
  }
  function button2(ctx, x, y, w, h, label, act) {
    var hot = (C.hit(x, y, w, h, true) && (showSettings || showCraft ? false : true)) || (act === 'dig' ? C.keyPress('q') : false) || (act === 'place' ? C.keyPress('r') : false) || (act === 'attack' ? C.keyPress('f') : false) || (act === 'portal' ? C.keyPress('e') : false) || (act === 'craft' ? C.keyPress('c') : false) || (act === 'jump' ? C.keyPress(' ') : false);
    C.roundRect(x, y, w, h, 10, hot ? 'rgba(120,180,255,.45)' : 'rgba(8,12,30,.66)', 'rgba(140,180,255,.55)', 1.5);
    C.text(label, x + w / 2, y + h / 2 + 1, 15, '#e6f0ff', 'center', '800');
    if (!hot) return;
    C.sfx(440, 0.05, 'sine', 0.035);
    if (act === 'dig') dig(); else if (act === 'place') place(); else if (act === 'attack') attack();
    else if (act === 'jump') pendingJump = true; else if (act === 'portal') tryPortal();
    else if (act === 'craft') { showCraft = !showCraft; showSettings = false; }
  }
  function drawItemIcon(ctx, type, cx, cy) {
    var pal = { 1: '#5faa42', 2: '#8a6242', 3: '#9098a2', 4: '#7a5533', 5: '#3f8a3a', 9: '#241a35', 17: '#ff9fc8', 18: '#ff7fb4', 20: '#ffe57a' };
    var col = pal[type] || '#7a8290';
    ctx.save(); ctx.translate(cx, cy);
    ctx.fillStyle = col; ctx.fillRect(-13, -13, 26, 26);
    ctx.fillStyle = 'rgba(0,0,0,.2)'; ctx.fillRect(-13, 0, 26, 13);
    ctx.fillStyle = 'rgba(255,255,255,.28)'; ctx.fillRect(-13, -13, 26, 5);
    ctx.strokeStyle = 'rgba(0,0,0,.35)'; ctx.lineWidth = 1; ctx.strokeRect(-13, -13, 26, 26);
    ctx.restore();
  }
  function compassDir() {
    var boss = null;
    for (var b = 0; b < mobs.length; b++) if (mobs[b].type === 'shailong' && !mobs[b].dead) { boss = mobs[b]; break; }
    if (!boss) return '未知';
    var dx = boss.x - cam.x, dz = boss.z - cam.z;
    var ang = Math.atan2(dx, -dz) - cam.yaw;
    var dirs = ['正前', '右前', '右侧', '右后', '正后', '左后', '左侧', '左前'];
    var i = Math.round(ang / (Math.PI / 4)) & 7;
    return dirs[(i + 8) % 8] + ' · ' + Math.round(Math.sqrt(dx * dx + dz * dz)) + '格';
  }
  function drawSettingsPanel(ctx) {
    ctx.save(); ctx.globalAlpha = 0.97;
    C.panel(C.VW / 2 - 290, 60, 580, 420, 'rgba(10,16,40,.96)', '#8ab4ff', 2);
    C.text('⚙ 游戏设置', C.VW / 2, 92, 26, '#eaf2ff', 'center', '900');
    var rows = [
      { label: '渲染距离', val: settings.render + ' 格', key: 'render', min: 8, max: 24, step: 4 },
      { label: '画质', val: ({ low: '流畅', medium: '标准', high: '高清' })[settings.quality], key: 'quality' },
      { label: '帧率上限', val: settings.fps ? settings.fps + ' FPS' : '不限', key: 'fps' }
    ];
    for (var r = 0; r < rows.length; r++) {
      var row = rows[r], ry = 150 + r * 90;
      C.text(row.label, C.VW / 2 - 250, ry + 20, 17, '#bcd0f0', 'left', '700');
      var bx = C.VW / 2 - 20, by = ry, bsz = 40, minus = bx, plus = bx + 174, ix = bx + 62;
      if (C.hit(minus, by, bsz, bsz, true)) { cycle(row, -1); C.sfx(420, 0.05, 'sine', 0.035); }
      if (C.hit(plus, by, bsz, bsz, true)) { cycle(row, 1); C.sfx(480, 0.05, 'sine', 0.035); }
      C.roundRect(minus, by, bsz, bsz, 10, 'rgba(120,180,255,.22)', '#7dd3fc', 1.5);
      C.roundRect(plus, by, bsz, bsz, 10, 'rgba(120,180,255,.22)', '#7dd3fc', 1.5);
      C.text('−', minus + bsz / 2, by + bsz / 2 + 1, 24, '#fff', 'center', '800');
      C.text('+', plus + bsz / 2, by + bsz / 2 + 1, 24, '#fff', 'center', '800');
      C.roundRect(ix, by, 108, bsz, 10, 'rgba(255,255,255,.06)', 'rgba(140,180,255,.4)', 1);
      C.text(row.val, ix + 54, by + bsz / 2 + 1, 15, '#fbbf24', 'center', '800');
    }
    C.text('画质与帧率影响流畅度；低端机建议 流畅 + 30FPS + 12格', C.VW / 2, 420, 13, '#8fa3c8', 'center', '600');
    if (C.button(C.VW / 2 - 90, 442, 180, 46, '完成', { fill: 'rgba(56,189,248,.3)' })) { showSettings = false; saveSettings(); }
    ctx.restore();
  }
  function cycle(row, dir) {
    if (row.key === 'render') settings.render = clamp(settings.render + dir * row.step, row.min, row.max);
    else if (row.key === 'quality') { var qs = ['low', 'medium', 'high']; var i = qs.indexOf(settings.quality) + dir; settings.quality = qs[(i + qs.length) % qs.length]; }
    else if (row.key === 'fps') { var fs = [0, 30, 45, 60]; var j = fs.indexOf(settings.fps) + dir; settings.fps = fs[(j + fs.length) % fs.length]; }
    saveSettings();
  }
  function drawCraftPanel(ctx) {
    ctx.save(); ctx.globalAlpha = 0.97;
    C.panel(C.VW / 2 - 290, 70, 580, 400, 'rgba(10,16,40,.96)', '#ff9fd0', 2);
    C.text('∑ 符文筛炼', C.VW / 2, 104, 26, '#ffe0f0', 'center', '900');
    C.text('用采集的糖果筛炼永久能力', C.VW / 2, 134, 14, '#c8a8d8', 'center', '600');
    var rk = Object.keys(RUNES);
    for (var i = 0; i < rk.length; i++) {
      var key = rk[i], rune = RUNES[key], ry = 164 + i * 66, owned = hasRune(key);
      C.roundRect(C.VW / 2 - 260, ry, 520, 54, 12, owned ? 'rgba(80,200,140,.15)' : 'rgba(255,255,255,.04)', owned ? '#7ed957' : 'rgba(200,160,220,.35)', 1.5);
      C.text(rune.name, C.VW / 2 - 240, ry + 20, 17, owned ? '#a8f0c0' : '#f0e0f0', 'left', '800');
      C.text(rune.desc, C.VW / 2 - 240, ry + 40, 13, '#b8a8c8', 'left', '600');
      if (!owned) {
        var have = inv[B.CANDY] || 0;
        var h = C.button(C.VW / 2 + 110, ry + 10, 138, 34, '筛炼 · ' + rune.cost + '糖果', { size: 13, fill: have >= rune.cost ? 'rgba(255,159,208,.3)' : 'rgba(120,120,140,.2)', border: have >= rune.cost ? '#ff9fd0' : '#666' });
        if (h && have >= rune.cost) { inv[B.CANDY] -= rune.cost; runes.push(key); toast('获得符文：' + rune.name); C.sfx(600, 0.3, 'triangle', 0.06, 200); }
      } else C.text('已拥有 ✓', C.VW / 2 + 178, ry + 28, 14, '#7ed957', 'center', '800');
    }
    if (C.button(C.VW / 2 - 90, 440, 180, 42, '关闭', {})) showCraft = false;
    ctx.restore();
  }

  // ---------------- 测试钩子 ----------------
  function installTest() {
    global.__CRAFT3D = {
      ready: true,
      snap: function () {
        var boss = null;
        for (var i = 0; i < mobs.length; i++) if (mobs[i].type === 'shailong' && !mobs[i].dead) { boss = mobs[i]; break; }
        return {
          state: state, dim: dim, x: cam.x, y: cam.y, z: cam.z, yaw: cam.yaw, pitch: cam.pitch,
          hp: hp, won: won, blocks: Object.keys(worlds).length, mobs: mobs.filter(function (m) { return !m.dead; }).length,
          bossHp: boss ? boss.hp : 0, inv: inv, runes: runes.slice(), frame: frame,
          settings: { render: settings.render, quality: settings.quality, fps: settings.fps },
          joy: { active: joy.active, dx: joy.dx, dy: joy.dy }, look: { yaw: cam.yaw, pitch: cam.pitch },
          showSettings: showSettings, renderCount: blockMeshes.length, threeOK: !!renderer
        };
      },
      start: function () { state = 'play'; },
      setDim: function (d) { setDim(d); },
      dig: function () { atkCd = 0; dig(); },
      place: function () { atkCd = 0; place(); },
      attack: function () { atkCd = 0; attack(); },
      faceTo: function (dx, dy, dz) {
        var l = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1;
        cam.yaw = Math.atan2(-dx, -dz);
        cam.pitch = Math.asin(clamp(dy / l, -1, 1));
      },
      moveTo: function (x, z) { cam.x = x; cam.z = z; cam.y = surfaceY(x, z, DIMORDER.indexOf(dim) * 7 + 3) + 1 + EYE; meshDirty = true; rebuildMeshes(); },
      getBlock: function (x, y, z) { return getB(x, y, z); },
      give: function (a, b) { inv[B.CANDY] = (inv[B.CANDY] || 0) + (b || 10); inv[a || B.STONE] = (inv[a || B.STONE] || 0) + (b || 10); },
      addRune: function (r) { if (RUNES[r] && runes.indexOf(r) < 0) runes.push(r); },
      hurtBoss: function (n) { for (var i = 0; i < mobs.length; i++) if (mobs[i].type === 'shailong' && !mobs[i].dead) { mobs[i].hp -= n; if (mobs[i].hp <= 0) killMob(mobs[i]); break; } },
      setSetting: function (k, v) { settings[k] = v; saveSettings(); },
      openSettings: function () { showSettings = !showSettings; },
      select: function (i) { selIdx = i % ITEMS.length; sel = ITEMS[selIdx]; },
      rebuild: function () { meshDirty = true; rebuildMeshes(); }
    };
  }

  // ---------------- 场景注册 ----------------
  global.App.register('craft', function () {
    return {
      enter: function () {
        if (!scene) initScene();
        C.set3D(true);
        loadSettings();
        state = 'play'; won = false; vel = { y: 0 }; hp = maxHp = 10; runes = [];
        inv = {}; inv[B.DIRT] = 16; inv[B.STONE] = 12; inv[B.WOOD] = 10; inv[B.GRASS] = 8; inv[B.CANDY] = 20;
        sel = B.DIRT; selIdx = 1; frame = 0; message = ''; messageT = 0; shake = 0; walk = 0;
        digAnim = 0; placeAnim = 0; showCraft = false; showSettings = false;
        atkCd = 0; hurtCd = 0; onGround = false;
        for (var pe = 0; pe < ebullets.length; pe++) scene.remove(ebullets[pe].mesh);
        for (var pp = 0; pp < particles.length; pp++) scene.remove(particles[pp].mesh);
        ebullets = []; particles = [];
        joy.active = false; look.active = false; mTouch = {}; pendingTap = null;
        worlds = {}; portals = {};
        genWorld('overworld'); world = worlds['overworld'];
        setDim('overworld', false);
        applyDimLook('overworld');
        bindTouch(); installTest();
        toast('WASD移动 空格跳 Q挖 R放 F攻 E门 C合成');
      },
      exit: function () {
        global.__FPS_CAP = 0;
        unbindTouch();
        for (var i = 0; i < particles.length; i++) scene.remove(particles[i].mesh);
        for (var j = 0; j < ebullets.length; j++) scene.remove(ebullets[j].mesh);
        particles = []; ebullets = [];
        global.__CRAFT3D = null;
      },
      update: function (dt) {
        if (!scene) return;
        frame++;
        if (pendingTap) { C.input.pointer.x = pendingTap.x; C.input.pointer.y = pendingTap.y; C.input.pointer.pressed = true; pendingTap = null; }
        if (state !== 'play') return;
        if (atkCd > 0) atkCd--; if (hurtCd > 0) hurtCd--;
        if (digAnim > 0) digAnim -= 0.06; if (placeAnim > 0) placeAnim -= 0.06;
        if (messageT > 0) messageT--;
        if (shake > 0) shake -= 0.5;
        // 标准 FPS 手感：右键向右看(yaw-)、左键向左看(yaw+)、上键抬头(pitch+)、下键低头(pitch-)
        if (C.keyDown('arrowleft')) cam.yaw += 0.04;
        if (C.keyDown('arrowright')) cam.yaw -= 0.04;
        if (C.keyDown('arrowup')) cam.pitch = clamp(cam.pitch + 0.035, -PITCH_LIMIT, PITCH_LIMIT);
        if (C.keyDown('arrowdown')) cam.pitch = clamp(cam.pitch - 0.035, -PITCH_LIMIT, PITCH_LIMIT);
        updatePlayer(dt);
        updateMobs(dt);
        updateParticles(dt);
        camera.position.set(cam.x, cam.y, cam.z);
        camera.rotation.y = cam.yaw; camera.rotation.x = cam.pitch;
        sun.position.set(cam.x + 30, 48, cam.z + 20); sun.target.position.set(cam.x, 0, cam.z); sun.target.updateMatrixWorld();
        var cx = Math.floor(cam.x), cz = Math.floor(cam.z);
        if (meshDirty || cx !== lastCellX || cz !== lastCellZ || R() !== lastR) rebuildMeshes();
        for (var pi = 0; pi < portalMeshes.length; pi++) portalMeshes[pi].material.opacity = 0.72 + Math.sin(frame * 0.08) * 0.14;
      },
      draw: function (ctx) {
        if (!scene) return;
        C.render3D(scene, camera);
        C.beginHUD();
        drawHUD(ctx);
        if (showSettings) drawSettingsPanel(ctx);
        else if (showCraft) drawCraftPanel(ctx);
      }
    };
  });
})(window);
