/* 霓虹突袭 3D — 真 WebGL 3D 太空射击，精致战机建模，10 关关卡制 + BOSS */
(function (global) {
  'use strict';
  var THREE = global.THREE, C = global.Core;
  var LEVELS = [
    { name: '序章·巡航', quota: 8,  spd: 7,  types: ['scout'], sky: 0x070c22 },
    { name: '侦察编队', quota: 10, spd: 8,  types: ['scout', 'scout', 'serpent'], sky: 0x0a0c2a },
    { name: '蛇形突袭', quota: 12, spd: 9,  types: ['scout', 'serpent', 'serpent'], sky: 0x0d0a30 },
    { name: '重甲来袭', quota: 13, spd: 9.5,types: ['scout', 'serpent', 'heavy'], sky: 0x120a2e },
    { name: '交叉火力', quota: 15, spd: 10, types: ['serpent', 'heavy', 'scout'], sky: 0x0a1038 },
    { name: '深空伏击', quota: 16, spd: 10.5,types: ['serpent', 'heavy', 'heavy'], sky: 0x140a34 },
    { name: '精英舰群', quota: 18, spd: 11, types: ['scout', 'serpent', 'heavy'], sky: 0x1a0a30 },
    { name: '火线突破', quota: 20, spd: 11.5,types: ['serpent', 'heavy', 'heavy'], sky: 0x10083a },
    { name: '母舰护卫', quota: 22, spd: 12, types: ['heavy', 'serpent', 'heavy'], sky: 0x1c0838 },
    { name: '终局·母舰', quota: 0,  spd: 12, types: ['scout'], sky: 0x20063a, boss: true }
  ];
  var scene, camera, renderer, stars, grid, ambient, sun;
  var state = 'brief', level = 1, lives = 3, killed = 0, quota = 8, score = 0, best = 0;
  var px = 0, py = 0, frame = 0, spawnT = 0, shake = 0, message = '', messageT = 0;
  var enemies = [], bullets = [], ebullets = [], particles = [], boss = null;
  var playerMesh, engineGlow;
  var testHook = null;
  var geo = {}, mat = {};
  var touchActive = false, touchPx = 0, touchPy = 0;

  function G(kind, a, b, c) { var key = kind + a + '_' + b + '_' + c; return geo[key] || (geo[key] = kind === 'cone' ? new THREE.ConeGeometry(a, b, c) : kind === 'box' ? new THREE.BoxGeometry(a, b, c) : kind === 'sph' ? new THREE.SphereGeometry(a, b, c) : new THREE.CylinderGeometry(a, b, c, 8)); }
  function M(color, em, opacity) {
    var key = 'm' + color + '_' + (em || 0) + '_' + (opacity || 1);
    if (mat[key]) return mat[key];
    var o = { color: color, flatShading: true, metalness: 0.45, roughness: 0.4 };
    if (em) { o.emissive = new THREE.Color(em); o.emissiveIntensity = 0.85; }
    if (opacity && opacity < 1) { o.transparent = true; o.opacity = opacity; }
    return (mat[key] = new THREE.MeshStandardMaterial(o));
  }
  function add(g, geometry, material, x, y, z, rx, ry, rz, sx, sy, sz) {
    var m = new THREE.Mesh(geometry, material);
    m.position.set(x || 0, y || 0, z || 0);
    if (rx || ry || rz) m.rotation.set(rx || 0, ry || 0, rz || 0);
    if (sx !== undefined) m.scale.set(sx, sy, sz);
    g.add(m); return m;
  }
  function rnd(a, b) { return a + Math.random() * (b - a); }

  // ---------- 精致战机建模 ----------
  function makePlayer() {
    var g = new THREE.Group();
    add(g, G('cone', 0.5, 1.7, 4), M(0x38bdf8, 0x0a4a7a), 0, 0, -0.3, Math.PI / 2, 0, Math.PI / 4, 1, 1, 0.55);
    add(g, G('cone', 0.34, 1.1, 4), M(0x7dd3fc, 0x1a6aaa), 0, 0.18, -0.9, Math.PI / 2, 0, Math.PI / 4);
    add(g, G('box', 1.5, 0.08, 0.55), M(0x2563a8, 0x082a55), -0.75, -0.05, 0.15, 0, 0.22, -0.12);
    add(g, G('box', 1.5, 0.08, 0.55), M(0x2563a8, 0x082a55), 0.75, -0.05, 0.15, 0, -0.22, 0.12);
    add(g, G('box', 0.08, 0.5, 0.5), M(0xa78bfa, 0x4a2a8a), 0, 0.3, 0.5, 0.3, 0, 0);
    add(g, G('sph', 0.28, 10, 8), M(0xe0f2fe, 0x3a9ad0, 0.75), 0, 0.22, -0.35, 0, 0, 0, 1, 0.6, 1.4);
    add(g, G('cyl', 0.22, 0.22, 0.5), M(0x94a3b8, 0x1a2a4a), -0.42, -0.05, 0.55, Math.PI / 2, 0, 0);
    add(g, G('cyl', 0.22, 0.22, 0.5), M(0x94a3b8, 0x1a2a4a), 0.42, -0.05, 0.55, Math.PI / 2, 0, 0);
    engineGlow = add(g, G('sph', 0.2, 8, 6), M(0x38bdf8, 0x38bdf8), 0, -0.05, 0.85);
    add(g, G('cone', 0.22, 1.1, 8), M(0x7dd3fc, 0x38bdf8, 0.5), -0.42, -0.05, 1.2, -Math.PI / 2, 0, 0);
    add(g, G('cone', 0.22, 1.1, 8), M(0x7dd3fc, 0x38bdf8, 0.5), 0.42, -0.05, 1.2, -Math.PI / 2, 0, 0);
    return g;
  }
  function makeEnemy(type) {
    var g = new THREE.Group();
    if (type === 'scout') {
      add(g, G('cone', 0.4, 1.2, 4), M(0xf472b6, 0x8a1a5a), 0, 0, 0, -Math.PI / 2, 0, Math.PI / 4, 1, 1, 0.6);
      add(g, G('box', 1.3, 0.06, 0.4), M(0xbe185d, 0x6a1040), 0, 0, 0.2);
      add(g, G('sph', 0.12, 8, 6), M(0xfecdd3, 0xf43f5e), 0, 0, -0.5);
    } else if (type === 'serpent') {
      add(g, G('cone', 0.3, 1.5, 5), M(0xa78bfa, 0x4a2a9a), 0, 0, 0, -Math.PI / 2, 0, 0);
      add(g, G('box', 0.1, 0.7, 0.5), M(0x7c3aed, 0x4a1a9a), -0.45, 0, 0.2, 0, 0, 0.4);
      add(g, G('box', 0.1, 0.7, 0.5), M(0x7c3aed, 0x4a1a9a), 0.45, 0, 0.2, 0, 0, -0.4);
      add(g, G('sph', 0.13, 8, 6), M(0xddd6fe, 0xa78bfa), 0, 0, -0.6);
    } else {
      add(g, G('box', 1.3, 0.6, 1.1), M(0xf59e0b, 0x8a4a00), 0, 0, 0);
      add(g, G('box', 2.0, 0.15, 0.5), M(0xb45309, 0x6a2a00), 0, 0, 0.1);
      add(g, G('box', 0.3, 0.3, 0.3), M(0xfde68a, 0xfbbf24), 0, 0.35, -0.2);
      add(g, G('sph', 0.18, 10, 8), M(0xffedd5, 0xf59e0b), 0, 0, -0.6);
      add(g, G('sph', 0.12, 8, 6), M(0x38bdf8, 0x38bdf8), -0.4, -0.15, 0.55);
      add(g, G('sph', 0.12, 8, 6), M(0x38bdf8, 0x38bdf8), 0.4, -0.15, 0.55);
    }
    return g;
  }
  function makeBoss() {
    var g = new THREE.Group();
    add(g, G('box', 6, 1.6, 2.4), M(0xbe185d, 0x6a0a3a), 0, 0, 0);
    add(g, G('box', 7.5, 0.35, 1.2), M(0x9d174d, 0x4a0830), 0, 0.2, 0.3);
    add(g, G('sph', 1.1, 14, 10), M(0xf472b6, 0xa21a6a), 0, 0.1, -1.2);
    add(g, G('sph', 0.45, 12, 10), M(0xfecdd3, 0xf43f5e), 0, 0.1, -2.0);
    for (var s = -1; s <= 1; s += 2) {
      add(g, G('cyl', 0.4, 0.4, 1.2), M(0x4c1d95, 0x2a0a6a), s * 2.4, -0.2, -0.5, Math.PI / 2, 0, 0);
      add(g, G('sph', 0.3, 10, 8), M(0xa78bfa, 0xa78bfa), s * 2.4, -0.2, -1.1);
      add(g, G('cone', 0.5, 1.4, 8), M(0xfb7185, 0xfb7185, 0.6), s * 2.4, -0.2, 1.6, -Math.PI / 2, 0, 0);
    }
    add(g, G('sph', 0.6, 12, 10), M(0xfde047, 0xfacc15), 0, 1.0, 0, 0, 0, 0, 1, 0.6, 1);
    return g;
  }

  function initScene() {
    scene = new THREE.Scene();
    camera = new THREE.PerspectiveCamera(66, 1, 0.1, 260);
    renderer = C.renderer;
    ambient = new THREE.AmbientLight(0x8090c0, 0.6); scene.add(ambient);
    sun = new THREE.DirectionalLight(0xffffff, 0.9); sun.position.set(5, 10, 8); scene.add(sun);
    var p = new THREE.DirectionalLight(0xa855f7, 0.5); p.position.set(-8, -4, -10); scene.add(p);
    var pts = new Float32Array(900 * 3);
    for (var i = 0; i < 900; i++) { pts[i * 3] = rnd(-70, 70); pts[i * 3 + 1] = rnd(-40, 40); pts[i * 3 + 2] = rnd(-140, 20); }
    var pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.BufferAttribute(pts, 3));
    stars = new THREE.Points(pg, new THREE.PointsMaterial({ color: 0xbfe0ff, size: 0.35, transparent: true, opacity: 0.9 }));
    scene.add(stars);
    grid = new THREE.GridHelper(180, 36, 0x3b82f6, 0x1e3a8a);
    grid.position.y = -9; grid.material.transparent = true; grid.material.opacity = 0.35;
    scene.add(grid);
    playerMesh = makePlayer(); scene.add(playerMesh);
    onResize();
    if (!C._neonResizeBound) { C.onResize3D(onResize); C._neonResizeBound = true; }
  }
  function onResize() { if (camera) { camera.aspect = (global.innerWidth || 960) / (global.innerHeight || 540); camera.updateProjectionMatrix(); } }
  function applyLevelLook() { scene.background = new THREE.Color(LEVELS[level - 1].sky); scene.fog = new THREE.Fog(LEVELS[level - 1].sky, 40, 150); }

  function clearEntities() {
    var i;
    for (i = 0; i < enemies.length; i++) scene.remove(enemies[i].g);
    for (i = 0; i < bullets.length; i++) scene.remove(bullets[i].mesh);
    for (i = 0; i < ebullets.length; i++) scene.remove(ebullets[i].mesh);
    for (i = 0; i < particles.length; i++) scene.remove(particles[i].mesh);
    enemies = []; bullets = []; ebullets = []; particles = [];
    if (boss) { scene.remove(boss.g); boss = null; }
  }
  function startLevel() {
    clearEntities();
    quota = LEVELS[level - 1].quota; killed = 0; spawnT = 40; state = 'play';
    applyLevelLook();
    if (LEVELS[level - 1].boss) { boss = { g: makeBoss(), hp: 160, maxhp: 160, x: 0, t: 0, fire: 60 }; boss.g.position.set(0, 0, -32); scene.add(boss.g); }
    toast('第 ' + level + ' 关 · ' + LEVELS[level - 1].name);
  }
  function toast(m) { message = m; messageT = 100; }

  function spawnEnemy() {
    var types = LEVELS[level - 1].types, type = types[(Math.random() * types.length) | 0];
    var g = makeEnemy(type);
    var x = rnd(-8, 8), y = rnd(-4, 4), z = -70;
    g.position.set(x, y, z); scene.add(g);
    enemies.push({ g: g, type: type, x: x, y: y, z: z, hp: type === 'heavy' ? 4 : (type === 'serpent' ? 2 : 1), t: rnd(0, 6.28), phase: rnd(0, 6.28) });
  }
  function shoot() {
    var m = new THREE.Mesh(G('sph', 0.14, 8, 6), M(0x7dd3fc, 0x38bdf8));
    m.position.set(px, py, -1); scene.add(m);
    bullets.push({ mesh: m, x: px, y: py, z: -1 });
    C.sfx(720, 0.06, 'square', 0.03, -300);
  }
  function bossShoot(bx, by) {
    var m = new THREE.Mesh(G('sph', 0.24, 10, 8), M(0xfb7185, 0xfb7185));
    m.position.set(bx, by, boss.g.position.z + 1); scene.add(m);
    var dx = px - bx, dy = py - by, dz = 2 - boss.g.position.z, d = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1;
    ebullets.push({ mesh: m, x: bx, y: by, z: boss.g.position.z + 1, vx: dx / d * 14, vy: dy / d * 14, vz: dz / d * 14, life: 160 });
  }
  function burst(x, y, z, color, n) {
    for (var i = 0; i < (n || 12); i++) {
      var m = new THREE.Mesh(G('sph', 0.13, 6, 5), M(color, color));
      m.position.set(x, y, z); scene.add(m);
      particles.push({ mesh: m, x: x, y: y, z: z, vx: rnd(-5, 5), vy: rnd(-5, 5), vz: rnd(-5, 5), life: 30, max: 30 });
    }
  }
  function hitPlayer() {
    if (state !== 'play') return;
    lives--; shake = 10; C.sfx(140, 0.25, 'sawtooth', 0.07, -80);
    burst(px, py, 0, 0x38bdf8, 20);
    if (lives <= 0) { state = 'over'; C.save.set('prog_neon', Math.max(parseInt(C.save.get('prog_neon', '0'), 10) || 0, level - 1)); }
  }
  function killEnemy(e, i) {
    scene.remove(e.g); enemies.splice(i, 1);
    killed++; score += e.type === 'heavy' ? 40 : (e.type === 'serpent' ? 25 : 15);
    burst(e.x, e.y, e.z, e.type === 'heavy' ? 0xf59e0b : (e.type === 'serpent' ? 0xa78bfa : 0xf472b6));
    C.sfx(320, 0.1, 'triangle', 0.05, 200);
  }
  function checkClear() {
    if (LEVELS[level - 1].boss) return;
    if (killed >= quota && state === 'play') { state = 'clear'; C.save.best('neon', score); C.sfx(520, 0.3, 'triangle', 0.07, 300); }
  }
  function killBoss() {
    if (!boss) return;
    burst(boss.g.position.x, boss.g.position.y, boss.g.position.z, 0xf472b6, 60);
    burst(boss.g.position.x, boss.g.position.y, boss.g.position.z, 0xfde047, 40);
    scene.remove(boss.g); boss = null;
    score += 1000; C.save.best('neon', score);
    if (level >= 10) { state = 'win'; C.save.set('prog_neon', 10); } else state = 'clear';
    shake = 14; C.sfx(660, 0.5, 'triangle', 0.08, 300);
  }

  function update(dt) {
    frame++;
    if (state === 'brief' || state === 'over' || state === 'win' || state === 'clear') {
      var pos = stars.geometry.attributes.position.array;
      for (var si = 2; si < pos.length; si += 3) { pos[si] += 0.35; if (pos[si] > 20) pos[si] = -140; }
      stars.geometry.attributes.position.needsUpdate = true;
      grid.position.z = (grid.position.z + dt * 3) % 5;
      if (messageT > 0) messageT--;
      // 非游戏状态也要摆好相机与战机，避免相机停在原点穿过模型
      playerMesh.position.set(px, py, 0);
      playerMesh.rotation.set(0, 0, Math.sin(frame * 0.02) * 0.05);
      camera.position.set(0, 2.6, 15); camera.lookAt(0, 0, -20);
      return;
    }
    var k = C.input.keys, spd = 11 * dt;
    if (k['a'] || k['arrowleft']) px -= spd;
    if (k['d'] || k['arrowright']) px += spd;
    if (k['w'] || k['arrowup']) py += spd;
    if (k['s'] || k['arrowdown']) py -= spd;
    if (touchActive) { px = touchPx; py = touchPy; }
    px = C.clamp(px, -8.5, 8.5); py = C.clamp(py, -4.5, 4.5);
    playerMesh.position.set(px, py, 0);
    playerMesh.rotation.z = -(px - (playerMesh.userData.lx || px)) * 0.08;
    playerMesh.rotation.x = (py - (playerMesh.userData.ly || py)) * 0.04;
    playerMesh.userData.lx = px; playerMesh.userData.ly = py;
    if (engineGlow) engineGlow.scale.setScalar(0.8 + Math.sin(frame * 0.5) * 0.25);
    if (frame % 7 === 0) shoot();
    var lspd = LEVELS[level - 1].spd;
    spawnT--;
    if (spawnT <= 0 && killed + enemies.length < quota && !LEVELS[level - 1].boss) { spawnEnemy(); spawnT = Math.max(24, 70 - level * 4); }
    for (var ei = enemies.length - 1; ei >= 0; ei--) {
      var e = enemies[ei]; e.z += lspd * dt; e.t += 0.04;
      if (e.type === 'serpent') e.x += Math.sin(e.t + e.phase) * 0.05;
      e.g.position.set(e.x, e.y, e.z); e.g.rotation.z = Math.sin(e.t) * 0.25;
      if (e.z > 6) { scene.remove(e.g); enemies.splice(ei, 1); hitPlayer(); continue; }
    }
    for (var bi = bullets.length - 1; bi >= 0; bi--) {
      var b = bullets[bi]; b.z -= 46 * dt; b.mesh.position.set(b.x, b.y, b.z);
      if (b.z < -100) { scene.remove(b.mesh); bullets.splice(bi, 1); continue; }
      var hit = false;
      for (var e2 = enemies.length - 1; e2 >= 0; e2--) {
        var en = enemies[e2];
        if (Math.abs(en.x - b.x) < 1.1 && Math.abs(en.y - b.y) < 1.0 && Math.abs(en.z - b.z) < 1.6) {
          en.hp--; hit = true; scene.remove(b.mesh); bullets.splice(bi, 1);
          if (en.hp <= 0) killEnemy(en, e2);
          break;
        }
      }
      if (hit) continue;
      if (boss && Math.abs(b.x - boss.g.position.x) < 3.3 && Math.abs(b.y - boss.g.position.y) < 1.3 && Math.abs(b.z - boss.g.position.z) < 2.0) {
        boss.hp -= 2; scene.remove(b.mesh); bullets.splice(bi, 1);
        burst(b.x, b.y, b.z, 0xfde047, 3);
        if (boss.hp <= 0) killBoss();
      }
    }
    for (var eb = ebullets.length - 1; eb >= 0; eb--) {
      var q = ebullets[eb];
      q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt; q.life--;
      q.mesh.position.set(q.x, q.y, q.z);
      if (q.life <= 0 || (Math.abs(q.x - px) < 0.9 && Math.abs(q.y - py) < 0.9 && Math.abs(q.z) < 1.5)) {
        if (Math.abs(q.x - px) < 0.9 && Math.abs(q.y - py) < 0.9 && Math.abs(q.z) < 1.5) hitPlayer();
        scene.remove(q.mesh); ebullets.splice(eb, 1);
      }
    }
    if (boss) {
      boss.t += 0.02; boss.x = Math.sin(boss.t) * 4.5;
      boss.g.position.set(boss.x, Math.sin(boss.t * 1.7) * 0.6, -32);
      boss.g.rotation.z = Math.sin(boss.t) * 0.08;
      boss.fire--;
      if (boss.fire <= 0 && state === 'play') { bossShoot(boss.x - 2.4, 0); bossShoot(boss.x + 2.4, 0); boss.fire = 55; }
    }
    for (var pi = particles.length - 1; pi >= 0; pi--) {
      var p2 = particles[pi];
      p2.x += p2.vx * dt; p2.y += p2.vy * dt; p2.z += p2.vz * dt; p2.life--;
      p2.mesh.position.set(p2.x, p2.y, p2.z); p2.mesh.scale.setScalar(Math.max(0.01, p2.life / p2.max));
      if (p2.life <= 0) { scene.remove(p2.mesh); particles.splice(pi, 1); }
    }
    var pos2 = stars.geometry.attributes.position.array;
    for (var sj = 2; sj < pos2.length; sj += 3) { pos2[sj] += 0.7; if (pos2[sj] > 20) pos2[sj] = -140; }
    stars.geometry.attributes.position.needsUpdate = true;
    grid.position.z = (grid.position.z + dt * 14) % 5;
    camera.position.set(shake ? rnd(-0.15, 0.15) : 0, 2.6 + (shake ? rnd(-0.1, 0.1) : 0), 15);
    camera.lookAt(0, 0, -20);
    if (messageT > 0) messageT--;
    if (shake > 0) shake -= 0.6;
    checkClear();
  }

  function drawHUD(ctx) {
    C.text('霓虹突袭 3D', 20, 30, 22, '#e8f0ff', 'left', '900');
    C.text('第 ' + level + '/10 关', 20, 56, 14, '#8ab4ff', 'left', '700');
    C.panel(C.VW / 2 - 100, 14, 200, 36, 'rgba(8,12,30,.65)', 'rgba(140,180,255,.4)');
    C.text('SCORE ' + score, C.VW / 2, 32, 17, '#fbbf24', 'center', '800');
    C.text(new Array(Math.max(0, lives) + 1).join('♥ '), C.VW - 20, 30, 20, '#fb7185', 'right', '800');
    best = C.save.getBest('neon');
    if (LEVELS[level - 1].boss) {
      if (boss) { C.progressBar(C.VW / 2 - 180, 60, 360, 10, boss.hp / boss.maxhp, '#f43f5e'); C.text('母舰核心', C.VW / 2, 82, 13, '#fecdd3', 'center', '700'); }
    } else {
      C.progressBar(20, 74, 180, 8, killed / quota, '#22d3ee');
      C.text('击落 ' + killed + '/' + quota, 20, 92, 12, '#9fd8ff', 'left', '700');
    }
    if (C.button(C.VW - 92, 46, 72, 34, '返回', { size: 13, fill: 'rgba(120,120,150,.25)', border: 'rgba(180,190,220,.5)' })) { C.sfx(300, 0.08); App.go('hub'); return; }
    ctx.save();
    if (state === 'brief') {
      C.panel(C.VW / 2 - 230, C.VH / 2 - 110, 460, 220, 'rgba(8,12,34,.9)', '#22d3ee', 2);
      C.text('第 ' + level + ' 关', C.VW / 2, C.VH / 2 - 70, 22, '#7dd3fc', 'center', '800');
      C.text(LEVELS[level - 1].name, C.VW / 2, C.VH / 2 - 30, 34, '#eaf2ff', 'center', '900');
      var d = LEVELS[level - 1].boss ? '最终任务：击毁敌方母舰核心' : ('任务目标：击落 ' + quota + ' 架敌机');
      C.text(d, C.VW / 2, C.VH / 2 + 12, 16, '#b8c8e8', 'center', '600');
      if (C.button(C.VW / 2 - 100, C.VH / 2 + 44, 200, 48, '开始任务', { key: 'enter', fill: 'rgba(56,189,248,.3)' })) { C.unlockAudio(); startLevel(); }
    } else if (state === 'clear') {
      C.panel(C.VW / 2 - 200, C.VH / 2 - 90, 400, 180, 'rgba(8,20,40,.92)', '#34d399', 2);
      C.text('★ 关卡完成 ★', C.VW / 2, C.VH / 2 - 45, 30, '#6ee7b7', 'center', '900');
      C.text('当前得分 ' + score, C.VW / 2, C.VH / 2 - 5, 17, '#eaf2ff', 'center', '700');
      if (C.button(C.VW / 2 - 100, C.VH / 2 + 30, 200, 46, '进入下一关', { key: 'enter', fill: 'rgba(52,211,153,.25)', border: '#34d399' })) {
        if (level >= 10) { state = 'win'; C.save.set('prog_neon', 10); } else { level++; state = 'brief'; }
      }
    } else if (state === 'win') {
      C.panel(C.VW / 2 - 250, C.VH / 2 - 120, 500, 240, 'rgba(8,20,40,.94)', '#fbbf24', 3);
      C.text('★ 通关！母舰已被击毁 ★', C.VW / 2, C.VH / 2 - 75, 28, '#fde047', 'center', '900');
      C.text('你完成了全部 10 关，银河重归宁静', C.VW / 2, C.VH / 2 - 30, 16, '#eaf2ff', 'center', '600');
      C.text('最终得分 ' + score + '   最高分 ' + best, C.VW / 2, C.VH / 2 + 6, 17, '#fbbf24', 'center', '800');
      if (C.button(C.VW / 2 - 100, C.VH / 2 + 46, 200, 46, '返回游戏厅', { fill: 'rgba(251,191,36,.25)', border: '#fbbf24' })) App.go('hub');
    } else if (state === 'over') {
      C.panel(C.VW / 2 - 200, C.VH / 2 - 90, 400, 180, 'rgba(40,8,20,.92)', '#fb7185', 2);
      C.text('任务失败', C.VW / 2, C.VH / 2 - 45, 30, '#fb7185', 'center', '900');
      C.text('得分 ' + score + ' · 到达第 ' + level + ' 关', C.VW / 2, C.VH / 2 - 5, 16, '#eaf2ff', 'center', '600');
      if (C.button(C.VW / 2 - 100, C.VH / 2 + 30, 200, 46, '重新挑战', { fill: 'rgba(251,113,133,.3)', border: '#fb7185' })) { lives = 3; score = 0; level = 1; state = 'brief'; }
    }
    if (messageT > 0 && state === 'play') { ctx.globalAlpha = Math.min(1, messageT / 30); C.text(message, C.VW / 2, 118, 15, '#cfe6ff', 'center', '700'); }
    ctx.restore();
  }

  function bindTouch() {
    var cv = C.canvas;
    if (cv._neonTouchBound) return; cv._neonTouchBound = true;
    cv.addEventListener('touchstart', function (e) {
      if (state !== 'play') return;
      var tt = e.changedTouches[0], L = C.toLogic(tt.clientX, tt.clientY);
      touchActive = true; touchPx = C.clamp((L.x - C.VW / 2) / (C.VW / 2) * 8.5, -8.5, 8.5);
      touchPy = C.clamp(-(L.y - C.VH / 2) / (C.VH / 2) * 4.5, -4.5, 4.5);
      if (e.cancelable) e.preventDefault();
    }, { passive: false });
    cv.addEventListener('touchmove', function (e) {
      if (!touchActive) return;
      var tt = e.changedTouches[0], L = C.toLogic(tt.clientX, tt.clientY);
      touchPx = C.clamp((L.x - C.VW / 2) / (C.VW / 2) * 8.5, -8.5, 8.5);
      touchPy = C.clamp(-(L.y - C.VH / 2) / (C.VH / 2) * 4.5, -4.5, 4.5);
      if (e.cancelable) e.preventDefault();
    }, { passive: false });
    function end(e) { touchActive = false; if (e.cancelable) e.preventDefault(); }
    cv.addEventListener('touchend', end, { passive: false }); cv.addEventListener('touchcancel', end, { passive: false });
  }

  global.App.register('neon', function () {
    return {
      enter: function () {
        if (!scene) initScene();
        C.set3D(true);
        state = 'brief'; level = 1; lives = 3; killed = 0; score = 0; frame = 0; shake = 0;
        px = 0; py = 0; message = ''; messageT = 0; quota = LEVELS[0].quota;
        clearEntities(); applyLevelLook();
        bindTouch(); installTest();
      },
      exit: function () { global.__NEON = null; },
      update: update,
      draw: function (ctx) { if (!scene) return; C.render3D(scene, camera); C.beginHUD(); drawHUD(ctx); }
    };
  });

  function installTest() {
    global.__NEON = {
      ready: true,
      snap: function () { return { state: state, level: level, lives: lives, killed: killed, quota: quota,
        score: score, bossHp: boss ? boss.hp : 0, px: px, py: py, frame: frame, threeOK: !!renderer }; },
      start: function () { startLevel(); },
      clearQuota: function () { killed = quota; checkClear(); },
      spawnBoss: function () { if (!boss) { boss = { g: makeBoss(), hp: 160, maxhp: 160, x: 0, t: 0, fire: 60 }; boss.g.position.set(0, 0, -32); scene.add(boss.g); } },
      killBoss: function () { killBoss(); },
      next: function () { if (level >= 10) { state = 'win'; C.save.set('prog_neon', 10); } else { level++; state = 'brief'; } },
      setLevel: function (n) { level = C.clamp(n | 0, 1, 10); }
    };
  }
})(window);
