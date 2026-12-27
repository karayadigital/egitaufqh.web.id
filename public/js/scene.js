/* Gudang 3D: rak, forklift, layar project, dan kamera.
   Semua gerakan cerita ditulis sebagai "track" (daftar [beat, nilai]) di setBeats(). */
import * as THREE from '../assets/vendor/three.module.min.js';

const PROJECT_GAP = 14;                       // jarak antar project di lorong
const RACK = [5.2, 10.4, 15.6];               // tinggi tiap tingkat rak
const SHELF_Z = -3.7;                         // posisi barang di dalam rak
const PANEL = { w: 5.6, h: 3.5, reach: 3.4 }; // reach: jarak as roda depan ke tengah barang
const SIGN = { w: 9.4, h: 3.9, x: -21, reach: 5.3 };
const CAREER_X = 7 * PROJECT_GAP + 3.5;
const CAREER_LIFT = [0.35, 3.9, 7.5, 11.1];
const DISPLAY = 1.15;                         // tinggi garpu saat memamerkan layar

const LOOK = {
  night: { fog: '#1230C4', floor: '#0B1F96', floorA: 0.84, steel: '#2747E6', beam: '#4E6DFF', crate: ['#1B3AD6', '#2C4CEB', '#1530B8', '#3B5BF2'], line: '#FFFFFF', sign: '#FFFFFF', signSide: '#7F97FF', year: '#5F7CFF', sun: 1.5, sky: 0.55 },
  day:   { fog: '#DCE5FF', floor: '#C3D0FF', floorA: 0.8, steel: '#8FA5FF', beam: '#5876FA', crate: ['#F4F7FF', '#B4C4FF', '#CBD7FF', '#9DB1FF'], line: '#1230C4', sign: '#1230C4', signSide: '#6F88F2', year: '#92A7FA', sun: 2.3, sky: 1.25 },
};
const SIGNAL = '#FF6A3D';

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const mix = (a, b, t) => a + (b - a) * t;
const ease = t => t * t * (3 - 2 * t);
/* nilai track pada beat u, diperhalus di antara dua titik */
function at(track, u) {
  if (u <= track[0][0]) return track[0][1];
  for (let i = 1; i < track.length; i++) {
    const [b, v] = track[i];
    if (u <= b) { const [a, w] = track[i - 1]; return b === a ? v : mix(w, v, ease((u - a) / (b - a))); }
  }
  return track[track.length - 1][1];
}
let seed = 7;
const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

export function createScene(canvas, projects) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.autoClear = false;
  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog('#1230C4', 10, 60);
  const world = new THREE.Group();
  scene.add(world);
  const camera = new THREE.PerspectiveCamera(32, 1, 0.5, 220);
  const sky = new THREE.HemisphereLight('#ffffff', '#4464ff', 0.6);
  const sun = new THREE.DirectionalLight('#ffffff', 1.6);
  sun.position.set(6, 14, 12);
  scene.add(sky, sun);
  scene.environment = studio(renderer);

  let theme = 'night', lang = 'id', small = false, dirty = true;
  const themed = []; // fungsi yang dipanggil saat lampu diganti
  const mat = (o = {}) => new THREE.MeshStandardMaterial({ roughness: 0.6, metalness: 0, envMapIntensity: 0.5, ...o });
  const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
  const instanced = (geo, material, list, parent = world) => {
    const m = new THREE.InstancedMesh(geo, material, list.length), M = new THREE.Matrix4(), q = new THREE.Quaternion();
    list.forEach(([x, y, z, sx = 1, sy = 1, sz = 1], i) => m.setMatrixAt(i, M.compose(new THREE.Vector3(x, y, z), q, new THREE.Vector3(sx, sy, sz))));
    parent.add(m);
    return m;
  };

  /* ---------- gudang ---------- */
  const slotLevel = i => 1 + (i % 2);                       // rak asal tiap project: tingkat 1 atau 2
  const centers = projects.map((_, i) => i * PROJECT_GAP + 3.5);
  const steel = mat({ roughness: 0.45 }), beam = mat({ roughness: 0.5 });
  const crateMat = mat({ roughness: 0.75, color: '#fff' }), lineMat = new THREE.MeshBasicMaterial();
  // rak seberang ada di belakang kamera cerita, jadi hanya tampil saat menyetir
  const across = new THREE.Group(); world.add(across);
  const posts = [], beams = [], lines = [], crates = [], far = { posts: [], beams: [], crates: [] };
  for (let k = -9; k <= 22; k++) {
    const x = k * 7;
    far.posts.push([x, 8.5, 24]);
    for (const z of [-2.6, -5.2, -12]) {
      if (x === SIGN.x && z > -6 && z < 0) continue;       // papan nama butuh dua petak
      posts.push([x, 8.5, z]);
    }
    const c = x + 3.5, career = k === 14 || k === 15;
    for (const [lv, y] of RACK.entries()) {
      if (career) continue;
      far.beams.push([c, y - 0.16, 24]);
      for (const z of [-2.6, -5.2, -12]) beams.push([c, y - 0.16, z]);
      if (rnd() < 0.55) lines.push([c, y - 0.16, -2.51, 1, 1, 1]);
    }
    if (k === 14) for (const y of CAREER_LIFT.slice(1)) beams.push([c, y - 0.2, -2.6], [c + 7, y - 0.2, -2.6]);
    if (career) continue;
    for (let lv = 0; lv <= 3; lv++) {
      const y = lv ? RACK[lv - 1] : 0, p = centers.indexOf(c);
      const free = (lv === 0 && (p >= 0 || k === -4 || k === -3)) || (p >= 0 && lv === slotLevel(p));
      for (let s = 0; s < 3; s++) {
        const h = 1.4 + rnd() * 2.5;
        if (!free && rnd() > 0.2) crates.push([x + 1.3 + s * 2.2, y + h / 2, -3.9 + rnd() * 0.3, 1.9, h, 2]);
        if (rnd() > 0.35) crates.push([x + 1.3 + s * 2.2, y + h / 2, -13.4, 2, h, 2]);
        if (rnd() > 0.35) far.crates.push([x + 1.3 + s * 2.2, y + h / 2, 25.4, 2, h, 2]);
      }
    }
  }
  instanced(box(0.2, 17, 0.2), steel, posts);
  instanced(box(6.9, 0.26, 0.14), beam, beams);
  instanced(box(6.4, 0.05, 0.04), lineMat, lines);
  instanced(box(0.2, 17, 0.2), steel, far.posts, across);
  instanced(box(6.9, 0.26, 0.14), beam, far.beams, across);
  const crateMeshes = [instanced(box(1, 1, 1), crateMat, crates), instanced(box(1, 1, 1), crateMat, far.crates, across)];
  themed.push(L => {
    steel.color.set(L.steel); beam.color.set(L.beam); lineMat.color.set(L.line);
    for (const m of crateMeshes) {
      for (let i = 0; i < m.count; i++) m.setColorAt(i, new THREE.Color(L.crate[(i * 7) % 4]));
      m.instanceColor.needsUpdate = true;
    }
  });

  /* robot kecil yang mondar-mandir di atas balok rak */
  const bots = Array.from({ length: 12 }, (_, i) => ({ y: RACK[i % 3] + 0.08, x: -50 + i * 16, v: (i % 2 ? 1 : -1) * (1.6 + rnd() * 2) }));
  const botMesh = instanced(box(0.7, 0.16, 0.4), new THREE.MeshBasicMaterial({ color: SIGNAL }), bots.map(b => [b.x, b.y, -2.45]));
  botMesh.frustumCulled = false;

  /* lampu gudang memanjang */
  const tubeMat = new THREE.MeshBasicMaterial();
  const tubes = [];
  for (let x = -60; x < 150; x += 9) tubes.push([x, 17.5, 3], [x, 17.5, 11]);
  instanced(box(5.5, 0.12, 0.3), tubeMat, tubes);
  themed.push((L, t) => tubeMat.color.set(t === 'day' ? '#ffffff' : '#8FA5FF'));

  /* lantai mengilap: dunia digambar terbalik dulu, lalu lantai setengah tembus di atasnya */
  const floorMat = new THREE.MeshBasicMaterial({ transparent: true });
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(500, 160).rotateX(-Math.PI / 2), floorMat);
  floor.position.set(40, 0, 20);
  const paint = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.55 });
  const marks = [[40, 0.012, -1.75, 260, 1, 0.09], [40, 0.012, 8.5, 260, 1, 0.09]];
  for (let x = -70; x < 150; x += 4) marks.push([x, 0.012, 3.4, 1.8, 1, 0.09]);
  const ground = new THREE.Group();
  ground.add(floor);
  instanced(box(1, 0.004, 1), paint, marks, ground);
  world.add(ground);
  themed.push(L => { floorMat.color.set(L.floor); floorMat.opacity = L.floorA; paint.color.set(L.line); });

  /* ---------- forklift ---------- */
  const lift3d = buildForklift(themed);
  world.add(lift3d.root);

  /* ---------- papan nama di atas garpu ---------- */
  const sign = new THREE.Group();
  const signTex = drawTexture(2048, 850, drawName);
  const face = new THREE.MeshBasicMaterial({ map: signTex, transparent: true, alphaTest: 0.4 });
  const side = new THREE.MeshBasicMaterial({ map: signTex, transparent: true, alphaTest: 0.4 });
  const signGeo = new THREE.PlaneGeometry(SIGN.w, SIGN.h);
  for (let i = 0; i < 9; i++) { const m = new THREE.Mesh(signGeo, i === 8 ? face : side); m.position.set(0, SIGN.h / 2 + 0.12, -0.2 + i * 0.05); sign.add(m); }
  const plank = mat({ color: SIGNAL, roughness: 0.5 });
  const base = new THREE.Mesh(box(SIGN.w, 0.12, 1), plank); base.position.y = 0.06; sign.add(base);
  world.add(sign);
  themed.push(L => { face.color.set(L.sign); side.color.set(L.signSide); });

  /* ---------- layar project ---------- */
  const loader = new THREE.TextureLoader();
  const frameMat = mat({ color: '#F7F9FF', roughness: 0.3 });
  const screens = projects.map((p, i) => {
    const g = new THREE.Group();
    const frame = new THREE.Mesh(rounded(PANEL.w + 0.24, PANEL.h + 0.24, 0.18, 0.12), frameMat);
    frame.position.y = PANEL.h / 2 + 0.24;
    const uni = THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { map: { value: null }, on: { value: 0 }, y: { value: 0 }, off: { value: new THREE.Color('#0A1A80') }, hot: { value: new THREE.Color(SIGNAL) } }]);
    const m = new THREE.ShaderMaterial({ uniforms: uni, fog: true, vertexShader: SCREEN_V, fragmentShader: SCREEN_F });
    const glass = new THREE.Mesh(new THREE.PlaneGeometry(PANEL.w, PANEL.h), m);
    glass.position.set(0, PANEL.h / 2 + 0.24, 0.16);
    const foot = new THREE.Mesh(box(PANEL.w, 0.12, 1), plank); foot.position.y = 0.06;
    g.add(frame, glass, foot);
    world.add(g);
    return { p, g, uni, i, glass, x: centers[i], loaded: '' };
  });
  function load(s) {
    const src = `assets/project/${s.p.key}-${lang}.webp`;
    if (s.loaded === src) return;
    s.loaded = src;
    loader.load(src, t => {
      if (s.loaded !== src) return t.dispose();
      t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
      s.uni.map.value?.dispose(); s.uni.map.value = t; dirty = true;
    });
  }

  /* ---------- rak karier: tahun di tiap tingkat, peti dengan logo di garpu ---------- */
  const yearMat = new THREE.MeshBasicMaterial({ transparent: true, alphaTest: 0.3 });
  const yearTex = [], years = ['2019', '2022', '2024', '2026'];
  years.forEach((y, i) => {
    const tex = drawTexture(1024, 400, c => { c.font = '900 330px Anybody'; c.fontStretch = 'expanded'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(y, 512, 215, 1000); });
    yearTex.push(tex);
    const mm = yearMat.clone(); mm.map = tex; themed.push(L => mm.color.set(L.year));
    const m = new THREE.Mesh(new THREE.PlaneGeometry(6.2, 2.42), mm);
    m.position.set(CAREER_X + 5.6, (i ? CAREER_LIFT[i] : 0) + 1.5, -2.9);
    world.add(m);
  });
  const crate = new THREE.Group();
  const crateTex = drawTexture(512, 512, drawCrate);
  const cube = new THREE.Mesh(box(2.1, 2.1, 2.1), mat({ map: crateTex, roughness: 0.5 }));
  cube.position.y = 1.17; crate.add(cube);
  const crateFoot = new THREE.Mesh(box(2.1, 0.12, 2.1), plank); crateFoot.position.y = 0.06; crate.add(crateFoot);
  world.add(crate);

  /* ---------- cerita ---------- */
  const N = projects.length, U_CAREER = 2 + N, U_SHEET = U_CAREER + 1, U_CONTACT = U_SHEET + 1;
  const T = {};
  function setBeats(jobBeats) { // jobBeats: posisi 0..1 tiap pekerjaan di bagian pengalaman
    const f0 = SIGN.x - SIGN.reach, stop = i => centers[i] - PANEL.reach, fc = CAREER_X - 1.75;
    T.fx = [[0, f0], [0.62, f0], [1, -7.5], [1.45, -6]];
    T.lift = [[0, 1.5], [0.35, 1], [0.52, 0.9], [0.7, 0.25], [1.5, 0.25]];
    T.signZ = [[0.32, 0], [0.5, SHELF_Z]];
    // arah kamera (derajat), tinggi kamera, lebar yang harus muat [desktop, hp], titik tengah relatif ke forklift
    T.az = [[0, 14], [0.5, 8], [1, 38], [1.42, 34]];
    T.el = [[0, 3], [1, 9], [1.42, 7]];
    T.w = [[0, 0], [0.55, 0], [1, 1], [1.42, 1]];
    T.cx = [[0, 3.6], [0.55, 3.6], [1, -0.9], [1.42, -0.9]];
    T.cy = [[0, 2.5], [1, 1.8], [1.42, 1.8]];
    T.sx = [[0, 0], [0.55, 0], [1, 1]];
    screens.forEach((s, i) => {
      const u = 2 + i, slot = RACK[slotLevel(i) - 1];
      if (i) { T.fx.push([u - 0.46, stop(i - 1)]); T.lift.push([u - 0.5, DISPLAY], [u - 0.4, 0.5]); T.az.push([u - 0.5, i % 2 ? 13 : -11]); T.cy.push([u - 0.5, 2.75]); T.w.push([u - 0.5, 2], [u - 0.25, 2.6]); T.cx.push([u - 0.5, 1.5]); }
      T.fx.push([u - 0.22, stop(i)]);
      T.lift.push([u - 0.32, 0.6], [u - 0.17, slot], [u - 0.1, slot], [u - 0.01, DISPLAY]);
      T.az.push([u - 0.05, i % 2 ? -11 : 13]);
      T.cy.push([u - 0.34, 2.75], [u - 0.17, 2.75 + slot * 0.62], [u - 0.1, 2.75 + slot * 0.62], [u, 2.75]);
      T.w.push([u, 2]); T.cx.push([u - 0.1, 1.5]);
      T.el.push([u - 0.1, 3]);
      s.z = [[u - 0.17, SHELF_Z], [u - 0.1, 0], [u + 0.5, 0], [u + 0.58, SHELF_Z]];
      s.y = [[u - 0.1, slot], [u - 0.01, DISPLAY], [u + 0.5, DISPLAY], [u + 0.58, 0.02]];
      s.on = [[u - 0.1, 0], [u - 0.01, 1]];
      s.scroll = [[u + 0.06, 0], [u + 0.5, 1]];
    });
    const c = U_CAREER;
    T.fx.push([c - 0.46, stop(N - 1)], [c - 0.12, fc], [c + 1.05, fc], [c + 1.6, 126]);
    T.lift.push([c - 0.5, DISPLAY], [c - 0.4, 0.35], [c + jobBeats[0], CAREER_LIFT[0]]);
    T.cy.push([c - 0.4, 2.75], [c, 2.4], [c + jobBeats[0], 2.4]);
    for (let j = 1; j < 4; j++) {
      const a = mix(jobBeats[j - 1], jobBeats[j], 0.35), b = mix(jobBeats[j - 1], jobBeats[j], 0.85);
      T.lift.push([c + a, CAREER_LIFT[j - 1]], [c + b, CAREER_LIFT[j]]);
      T.cy.push([c + a, CAREER_LIFT[j - 1] + 2.05], [c + b, CAREER_LIFT[j] + 1.6]);
    }
    T.az.push([c - 0.4, 13], [c, -16], [c + 1, 12], [c + 1.6, 24]);
    T.el.push([c - 0.1, 3], [c + jobBeats[1], 1], [c + 1, -7], [c + 1.6, 6]);
    T.w.push([c - 0.4, 2], [c, 3], [c + 1, 3], [c + 1.6, 4]);
    T.cx.push([c - 0.4, 1.5], [c, 3.3], [c + 1, 3.3], [c + 1.6, 0]);
    T.lift.push([c + 1.05, CAREER_LIFT[3]], [c + 1.6, 0.3]);
    T.cy.push([c + 1.05, CAREER_LIFT[3] + 1.6], [c + 1.6, 1.9]);
    T.th = [[c + 1.1, 0], [c + 1.6, -0.62]];
    T.crateZ = [[c - 0.14, SHELF_Z], [c - 0.02, 0]];
    T.crateS = [[c - 0.16, 0.01], [c - 0.12, 1]];
    T.sx.push([c + 1, 1], [c + 1.6, 1.15]);
    dirty = true;
  }
  //            papan nama   tentang     project      angkat       karier       kontak
  const WIDE = [[17.4, 10.6], [10.5, 6.6], [17.2, 6.9], [18.6, 9.5], [21, 13], [12.5, 8]];
  const wAt = [0, 1, 2, 2.6, 3, 4];
  function widthFor(k) {
    const j = small ? 1 : 0;
    for (let i = 1; i < wAt.length; i++) if (k <= wAt[i]) return mix(WIDE[i - 1][j], WIDE[i][j], (k - wAt[i - 1]) / (wAt[i] - wAt[i - 1]));
    return WIDE[5][j];
  }

  /* ---------- keadaan ---------- */
  const S = { fx: -46, z: 0, th: 0, lift: 0.3, wheel: 0, steer: 0 };
  const D = { on: false, k: 0, x: 0, z: 0, th: 0, v: 0, lift: 0.3 }; // mode setir, k = 0..1 peralihan kamera
  const pointer = { x: 0, y: 0, sx: 0, sy: 0 };
  let intro = 0, u = 0, W = 1, H = 1;
  const camP = new THREE.Vector3(), camT = new THREE.Vector3(), dP = new THREE.Vector3(), dT = new THREE.Vector3();
  const M = new THREE.Matrix4();

  function resize(w, h, dpr) {
    W = w; H = h; small = w <= 760 || w / h <= 1;
    renderer.setPixelRatio(dpr); renderer.setSize(w, h, false);
    camera.aspect = w / h; dirty = true;
  }

  function frame(dt, time, keys) {
    if (intro < 1) intro = Math.min(1, intro + dt / 2.6);
    const px = S.fx, pz = S.z;
    if (D.on) drive(dt, keys);
    D.k = clamp(D.k + (D.on ? dt : -dt) / 0.9, 0, 1);

    /* posisi menurut cerita */
    const go = 1 - Math.pow(1 - clamp(intro / 0.72, 0, 1), 3), up = ease(clamp((intro - 0.55) / 0.45, 0, 1));
    pointer.sx += (pointer.x - pointer.sx) * Math.min(1, dt * 5); pointer.sy += (pointer.y - pointer.sy) * Math.min(1, dt * 5);
    const heroK = clamp(1 - u / 0.3, 0, 1);
    let fx = at(T.fx, u) - (1 - go) * 22 * heroK;
    let lift = mix(0.25, at(T.lift, u) - pointer.sy * 0.75 * heroK * up, u > 0.3 ? 1 : up);
    let th = at(T.th, u), z = 0;
    const k = ease(D.k);
    if (D.k > 0) { fx = mix(fx, D.x, k); z = mix(0, D.z, k); lift = mix(lift, D.lift, k); th = mix(th, D.th, k); }
    Object.assign(S, { fx, z, lift, th });

    const moved = Math.hypot(fx - px, z - pz) * (D.on ? Math.sign(D.v) : Math.sign(fx - px));
    lift3d.pose(fx, z, th, lift, moved, D.on ? keys.steer : 0, time);

    /* papan nama */
    const onFork = u < 0.33;
    sign.position.set(onFork ? fx + SIGN.reach : SIGN.x, mix(onFork ? lift : 0.02, 0.02, k), mix(at(T.signZ, u), SHELF_Z, k));
    sign.scale.y = Math.max(0.02, mix(at([[0.56, 1], [0.8, 0]], u), 1, k)); // papan dilipat setelah masuk rak
    sign.visible = sign.scale.y > 0.03;
    if (k > 0 && onFork) sign.position.x = mix(fx + SIGN.reach, SIGN.x, k);

    /* layar */
    for (const s of screens) {
      s.g.position.set(s.x, mix(at(s.y, u), 0.02, k), mix(at(s.z, u), SHELF_Z, k));
      s.uni.on.value = s.uni.map.value ? Math.max(at(s.on, u), k) : 0;
      s.uni.y.value = D.k > 0 ? 0 : at(s.scroll, u);
      if (Math.abs(u - 2 - s.i) < 1.6 || D.on) load(s);
    }

    /* peti: ikut garpu, juga saat menyetir */
    const cs = Math.max(at(T.crateS, u), k);
    crate.visible = cs > 0.02;
    crate.scale.setScalar(cs);
    const cz = at(T.crateZ, u) * (1 - k);
    crate.position.set(fx + Math.cos(th) * 1.75, lift, z - Math.sin(th) * 1.75 + cz);
    crate.rotation.y = th;

    /* robot rak */
    bots.forEach((b, i) => { b.x += b.v * dt; if (b.x > 150) b.x = -60; if (b.x < -60) b.x = 150; botMesh.setMatrixAt(i, M.makeTranslation(b.x, b.y, -2.45)); });
    botMesh.instanceMatrix.needsUpdate = true;

    across.visible = k > 0.5;

    /* kamera */
    const need = widthFor(at(T.w, u)), tan = Math.tan(camera.fov * Math.PI / 360);
    const byW = need / 2 / (tan * camera.aspect), dist = small ? byW : Math.max(byW, 8.6 / 2 / tan);
    const az = (at(T.az, u) * (small ? 0.7 : 1) + pointer.sx * 4) * Math.PI / 180, el = at(T.el, u) * Math.PI / 180;
    let cx = at(T.cx, u);
    if (small) { const panelK = clamp((u - 1.5) / 0.3, 0, 1) * clamp((U_CAREER - 0.3 - u) / 0.2, 0, 1); cx = mix(cx, PANEL.reach, panelK); if (u < 0.6) cx = mix(5, cx, clamp((u - 0.3) / 0.3, 0, 1)); }
    // selama intro kamera diam menunggu forklift datang
    camT.set(at(T.fx, u) + cx, at(T.cy, u), 0);
    camP.set(camT.x + Math.sin(az) * Math.cos(el) * dist, Math.max(0.5, camT.y + Math.sin(el) * dist), Math.cos(az) * Math.cos(el) * dist);
    const wide = small ? 0 : at(T.sx, u) * (1 - k), tall = small ? (1 - k) * (0.2 - clamp((W / H - 0.46) * 0.4, 0, 0.05)) : 0;
    if (D.k > 0) {
      const back = th + 0.32, r = small ? 17 : 12.5;
      dT.set(fx + Math.cos(th) * 2.5, 1.9 + lift * 0.45, z - Math.sin(th) * 2.5);
      dP.set(fx - Math.cos(back) * r, 4.4 + lift * 0.4, z + Math.sin(back) * r);
      camP.lerp(dP, k); camT.lerp(dT, k);
    }
    camera.position.copy(camP); camera.lookAt(camT);
    camera.setViewOffset(W, H, -wide * 0.185 * W, tall * H, W, H);
    camera.updateProjectionMatrix();
    const d = camP.distanceTo(camT);
    scene.fog.near = d * 0.95; scene.fog.far = d + (D.k > 0.5 ? 60 : 38);

    draw();
    dirty = false;
  }

  function draw() {
    renderer.clear();
    ground.visible = false; world.scale.y = -1;
    renderer.render(scene, camera);
    renderer.clearDepth();
    ground.visible = true; world.scale.y = 1;
    renderer.render(scene, camera);
  }

  function drive(dt, keys) {
    const want = keys.go * (keys.go < 0 ? 5 : 9);
    D.v += (want - D.v) * Math.min(1, dt * (keys.go ? 2.4 : 4));
    D.th += keys.steer * dt * 1.5 * clamp(D.v / 3, -1, 1);
    D.lift = clamp(D.lift + keys.fork * dt * 3.4, 0.2, 11.5);
    D.x = clamp(D.x + Math.cos(D.th) * D.v * dt, -34, 134);
    D.z = clamp(D.z - Math.sin(D.th) * D.v * dt, -1, 19);
    const tip = D.z - Math.sin(D.th) * 3; // ujung garpu dan buntut tidak boleh menembus rak
    if (tip < -2.3) D.z += -2.3 - tip;
    const tail = D.z + Math.sin(D.th) * 3.4;
    if (tail < -2.3) D.z += -2.3 - tail;
  }
  /* project yang sedang di dekat forklift saat mode setir */
  function nearest() {
    let best = null, bd = 5.2;
    for (const s of screens) { const d = Math.abs(S.fx + Math.cos(S.th) * 2 - s.x); if (d < bd && S.z < 11) { bd = d; best = s.p; } }
    return best;
  }

  /* klik layar project di mode cerita */
  const ray = new THREE.Raycaster(), v2 = new THREE.Vector2();
  function pick(x, y) {
    v2.set(x / W * 2 - 1, 1 - y / H * 2); ray.setFromCamera(v2, camera);
    const hit = ray.intersectObjects(screens.map(s => s.glass), false)[0];
    const s = hit && screens.find(s => s.glass === hit.object);
    return s && s.uni.on.value > 0.5 ? s.p : null;
  }

  function setTheme(t) {
    theme = t; const L = LOOK[t];
    scene.fog.color.set(L.fog); renderer.setClearColor(L.fog);
    sun.intensity = L.sun; sky.intensity = L.sky;
    themed.forEach(f => f(L, t)); dirty = true;
  }
  setBeats([0.15, 0.4, 0.62, 0.85]);
  setTheme('night');

  return {
    frame, resize, setTheme, setBeats, pointer, nearest, pick, D, S,
    setLang(l) { lang = l; screens.forEach(s => { if (s.loaded) load(s); }); dirty = true; },
    setProgress(v) { u = v; },
    skipIntro() { intro = 1; },
    get introDone() { return intro >= 1; },
    get dirty() { return dirty; },
    fontsReady() { [signTex, crateTex, ...yearTex].forEach(t => t.redraw()); dirty = true; },
    startDrive() { Object.assign(D, { on: true, x: S.fx, z: 1.5, th: 0, v: 0, lift: 0.5 }); },
    stopDrive() { D.on = false; D.v = 0; },
    info: renderer.info,
  };
}

/* ---------- bentuk forklift ---------- */
function buildForklift(themed) {
  const root = new THREE.Group();
  const M = (o) => new THREE.MeshStandardMaterial({ roughness: 0.35, metalness: 0, envMapIntensity: 1, ...o });
  const shell = M({ color: '#F6F8FF', roughness: 0.28 }), dark = M({ color: '#0A1450', roughness: 0.5 }), steel = M({ color: '#AEBBEE', roughness: 0.3, metalness: 0.5 });
  const glow = new THREE.MeshBasicMaterial({ color: SIGNAL }), white = new THREE.MeshBasicMaterial({ color: '#ffffff' });
  const add = (geo, m, x = 0, y = 0, z = 0, parent = root) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); parent.add(o); return o; };
  const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
  const extrude = (draw, depth, bevel = 0.08) => { const s = new THREE.Shape(); draw(s); const g = new THREE.ExtrudeGeometry(s, { depth: depth - bevel * 2, bevelEnabled: true, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 5, curveSegments: 20 }); g.translate(0, 0, -(depth - bevel * 2) / 2); return g; };

  // badan: kap depan rendah, dek, dan pemberat bulat di belakang
  add(extrude(s => {
    s.moveTo(0.05, 0.42); s.lineTo(0.05, 1.05); s.quadraticCurveTo(0.03, 1.28, -0.25, 1.28); s.lineTo(-0.62, 1.24);
    s.quadraticCurveTo(-0.8, 1.2, -0.86, 0.95); s.lineTo(-0.9, 0.78); s.lineTo(-1.35, 0.78);
    s.quadraticCurveTo(-1.42, 1.38, -1.75, 1.42); s.lineTo(-2.75, 1.42); s.quadraticCurveTo(-3.3, 1.38, -3.34, 0.95);
    s.lineTo(-3.3, 0.6); s.quadraticCurveTo(-3.26, 0.4, -3.05, 0.4); s.lineTo(0.05, 0.42);
  }, 1.75), shell);
  add(box(2.9, 0.22, 1.5), dark, -1.6, 0.36, 0);
  // kursi dan panel belakang
  add(extrude(s => { s.moveTo(-1.5, 1.42); s.lineTo(-2.1, 1.42); s.quadraticCurveTo(-2.42, 1.9, -2.36, 2.3); s.lineTo(-2.16, 2.3); s.quadraticCurveTo(-2.12, 1.72, -1.5, 1.66); }, 0.85, 0.05), dark);
  // rangka atap: dua lengkung menerus
  for (const z of [-0.72, 0.72]) {
    const c = new THREE.CatmullRomCurve3([[-0.18, 1.2], [-0.42, 2.0], [-0.72, 2.92], [-1.05, 3.14], [-2.35, 3.14], [-2.72, 2.9], [-2.86, 2.1], [-2.9, 1.35]].map(p => new THREE.Vector3(p[0], p[1], z)));
    add(new THREE.TubeGeometry(c, 60, 0.065, 10), shell);
  }
  for (let i = 0; i < 6; i++) add(box(0.09, 0.07, 1.44), shell, -1.02 - i * 0.27, 3.15, 0);
  // setir, sensor atap yang berputar
  const lidar = add(new THREE.CylinderGeometry(0.2, 0.24, 0.16, 28), dark, -1.7, 3.3, 0);
  add(box(0.05, 0.07, 0.3), glow, 0.2, 0, 0, lidar);
  const wheelBar = add(new THREE.TorusGeometry(0.2, 0.03, 10, 28), dark, -0.72, 1.6, 0); wheelBar.rotation.set(Math.PI / 2, -0.5, 0);
  // garis lampu
  for (const z of [-0.885, 0.885]) { add(box(1.5, 0.05, 0.02), glow, -2.35, 1.0, z); }
  add(box(0.03, 0.09, 1.2), glow, -3.36, 1.0, 0);
  for (const z of [-0.6, 0.6]) add(new THREE.CylinderGeometry(0.1, 0.1, 0.05, 20).rotateZ(Math.PI / 2), white, 0.12, 1.12, z);

  // roda
  const wheels = [];
  const wheel = (x, r, z) => {
    const g = new THREE.Group(), roll = new THREE.Group(); g.position.set(x, r, z); g.add(roll);
    add(new THREE.CylinderGeometry(r, r, 0.34, 40).rotateX(Math.PI / 2), dark, 0, 0, 0, roll);
    add(new THREE.CylinderGeometry(r * 0.6, r * 0.6, 0.36, 32).rotateX(Math.PI / 2), shell, 0, 0, 0, roll);
    add(new THREE.TorusGeometry(r * 0.62, 0.02, 8, 40), glow, 0, 0, Math.sign(z) * 0.18, roll);
    for (let i = 0; i < 5; i++) { const s = add(box(0.07, r * 0.42, 0.37), dark, 0, 0, 0, roll); s.position.set(Math.cos(i * 1.2566) * r * 0.32, Math.sin(i * 1.2566) * r * 0.32, 0); s.rotation.z = i * 1.2566 + Math.PI / 2; }
    root.add(g); wheels.push({ g, roll, r, rear: x < -1 });
  };
  for (const z of [-0.8, 0.8]) { wheel(-0.32, 0.5, z); wheel(-2.65, 0.4, z); }

  // tiang bertingkat: 1 tetap + 3 yang naik
  const stages = [];
  for (let i = 0; i < 4; i++) {
    const g = new THREE.Group(), half = 0.56 - i * 0.075, x = 0.3 + i * 0.045, h = 3.25;
    for (const z of [-half, half]) add(box(0.13, h, 0.075), i ? steel : dark, x, h / 2 + 0.12, z, g);
    for (const y of [0.3, h - 0.02]) add(box(0.09, 0.12, half * 2), i ? steel : dark, x, y, 0, g);
    root.add(g); stages.push(g);
  }
  const carriage = new THREE.Group(); root.add(carriage);
  for (const y of [0.22, 0.75]) add(box(0.09, 0.13, 1.25), dark, 0.55, y, 0, carriage);
  for (const y of [1.45]) add(box(0.06, 0.07, 1.25), steel, 0.55, y, 0, carriage);
  for (const z of [-0.6, -0.36, 0.36, 0.6]) add(box(0.05, 1.25, 0.05), steel, 0.55, 0.85, z, carriage);
  for (const z of [-0.38, 0.38]) {
    add(box(0.08, 0.95, 0.2), glow, 0.63, 0.42, z, carriage);
    add(extrude(s => { s.moveTo(0.6, -0.08); s.lineTo(0.6, 0); s.lineTo(2.9, 0); s.lineTo(2.9, -0.03); s.lineTo(0.9, -0.08); }, 0.2, 0.005), glow, 0, 0, z, carriage);
  }

  // sorot lampu depan dan bayangan di lantai
  const beamTex = drawTexture(256, 256, c => { const g = c.createLinearGradient(0, 0, 256, 0); g.addColorStop(0, 'rgba(255,255,255,.55)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.beginPath(); c.moveTo(0, 112); c.lineTo(256, 0); c.lineTo(256, 256); c.lineTo(0, 144); c.fill(); });
  const beamMat = new THREE.MeshBasicMaterial({ map: beamTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false });
  const beam = add(new THREE.PlaneGeometry(8, 5).rotateX(-Math.PI / 2), beamMat, 4.2, 0.03, 0);
  const shTex = drawTexture(256, 128, c => { c.filter = 'blur(14px)'; c.fillStyle = '#000'; c.fillRect(34, 34, 188, 60); });
  const shMat = new THREE.MeshBasicMaterial({ map: shTex, transparent: true, depthWrite: false, color: '#04104F', opacity: 0.6 });
  const shade = add(new THREE.PlaneGeometry(5.2, 3.2).rotateX(-Math.PI / 2), shMat, -1.6, 0.02, 0);
  themed.push((L, t) => { beamMat.opacity = t === 'day' ? 0 : 0.5; shMat.opacity = t === 'day' ? 0.35 : 0.6; });

  let steer = 0;
  return {
    root,
    pose(x, z, th, lift, moved, turn, time) {
      root.position.set(x, 0, z); root.rotation.y = th;
      stages.forEach((g, i) => { g.position.y = Math.max(0, lift - 0.3) * i / 4; });
      carriage.position.y = lift;
      steer += (turn * 0.5 - steer) * 0.15;
      wheels.forEach(w => { w.roll.rotation.z -= moved / w.r; if (w.rear) w.g.rotation.y = -steer; });
      lidar.rotation.y = time * 3;
    },
  };
}

/* ---------- bantuan gambar ---------- */
function drawTexture(w, h, paint) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  t.redraw = () => { const x = c.getContext('2d'); x.clearRect(0, 0, w, h); x.fillStyle = '#fff'; paint(x, w, h); t.needsUpdate = true; };
  t.redraw();
  return t;
}
function drawName(c, w, h) {
  c.textBaseline = 'alphabetic';
  if ('fontStretch' in c) c.fontStretch = 'ultra-expanded';
  [['Egi', h * 0.485], ['Taufik H.', h * 0.985]].forEach(([s, y]) => {
    c.font = '900 100px Anybody';
    const full = c.measureText('Taufik H.').width, px = Math.min(100 * (w - 30) / full, h * 0.56);
    c.font = `900 ${px}px Anybody`; c.fillText(s, 10, y);
  });
}
function drawCrate(c, w) {
  c.fillStyle = '#F6F8FF'; c.fillRect(0, 0, w, w);
  c.strokeStyle = '#1230C4'; c.lineWidth = 10; c.strokeRect(26, 26, w - 52, w - 52);
  c.fillStyle = '#1230C4'; c.translate(116, 116); c.scale(7, 7);
  for (const [x, y, a, b] of [[3, 30, 34, 7], [3, 21, 8, 12], [16, 12, 8, 21], [29, 3, 8, 30]]) { c.beginPath(); c.roundRect(x, y, a, b, 1.5); c.fill(); }
  c.setTransform(1, 0, 0, 1, 0, 0);
}
function rounded(w, h, r, depth) {
  const s = new THREE.Shape(), x = -w / 2, y = -h / 2;
  s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r); s.lineTo(x + w, y + h - r); s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r); s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y);
  return new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: true, bevelSize: 0.02, bevelThickness: 0.02, bevelSegments: 2 });
}
/* ruang lampu kecil untuk pantulan di badan forklift */
function studio(renderer) {
  const s = new THREE.Scene(); s.background = new THREE.Color('#3A55D8');
  const panel = (w, h, x, y, z, c, k) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), side: THREE.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m); };
  panel(9, 2, 0, 6, 3, '#ffffff', 7); panel(9, 2, 0, 6, -3, '#ffffff', 4); panel(3, 6, 8, 2, 4, '#ffffff', 2.5); panel(3, 6, -8, 2, 2, '#A9BAFF', 2); panel(20, 20, 0, -6, 0, '#0B1F96', 1);
  const g = new THREE.PMREMGenerator(renderer), rt = g.fromScene(s, 0.03); g.dispose();
  return rt.texture;
}

const SCREEN_V = `
varying vec2 vUv;
#include <fog_pars_vertex>
void main() { vUv = uv; vec4 mvPosition = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mvPosition;
#include <fog_vertex>
}`;
/* layar menyala: kotak-kotak muncul mengikuti garis pindai dari atas, lalu isinya bergulir */
const SCREEN_F = `
uniform sampler2D map; uniform float on; uniform float y; uniform vec3 off; uniform vec3 hot; varying vec2 vUv;
#include <common>
#include <fog_pars_fragment>
float h(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
void main() {
  float span = 0.25; // 1024x640 dari 1024x2560
  vec3 pic = texture2D(map, vec2(vUv.x, 1.0 - span + vUv.y * span - y * (1.0 - span))).rgb;
  vec2 cell = floor(vUv * vec2(32.0, 20.0));
  float line = (1.0 - (cell.y + 0.5) / 20.0) * 0.75 + h(cell) * 0.22;
  float lit = step(line, on * 1.02);
  float edge = lit * (1.0 - smoothstep(0.0, 0.09, on * 1.02 - line)) * step(on, 0.995);
  vec2 g = abs(fract(vUv * vec2(32.0, 20.0)) - 0.5);
  vec3 idle = off + 0.05 * step(0.46, max(g.x, g.y));
  gl_FragColor = vec4(mix(mix(idle, pic, lit), hot, edge), 1.0);
  #include <colorspace_fragment>
  #include <fog_fragment>
}`;
