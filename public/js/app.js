/* Halaman: bahasa, lampu, salin email, gulir, dan mode setir. */
import { createScene } from './scene.js';

const root = document.documentElement, $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const store = { get(k) { try { return localStorage.getItem(k); } catch { return null; } }, set(k, v) { try { localStorage.setItem(k, v); } catch {} } };
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const projects = $$('[data-beat="project"]').map(e => ({ key: e.dataset.key, name: e.dataset.name, url: e.dataset.url }));

let stage = null;
try { stage = createScene($('#stage'), projects); } catch (e) { console.warn('3D tidak jalan:', e); root.classList.add('flat3d'); }

/* ---------- bahasa ---------- */
const texts = $$('[data-en]').map(n => ({ n, id: n.textContent, en: n.dataset.en }));
const labels = $$('[data-label-en]').map(n => ({ n, id: n.getAttribute('aria-label'), en: n.dataset.labelEn }));
let lang = 'id';
function setLang(l) {
  lang = l; root.lang = l;
  texts.forEach(t => { t.n.textContent = t[l]; });
  labels.forEach(t => t.n.setAttribute('aria-label', t[l]));
  $$('.flat').forEach(i => { i.src = `assets/project/${i.dataset.key}-${l}.webp`; });
  $('#lang-id').setAttribute('aria-pressed', l === 'id'); $('#lang-en').setAttribute('aria-pressed', l === 'en');
  stage?.setLang(l); measure();
}
$('#lang-id').onclick = () => { setLang('id'); store.set('lang', 'id'); };
$('#lang-en').onclick = () => { setLang('en'); store.set('lang', 'en'); };

/* ---------- lampu gudang ---------- */
function setTheme(t) {
  root.dataset.theme = t; $('#lamp').setAttribute('aria-checked', t === 'day');
  $('meta[name="theme-color"]').content = t === 'day' ? '#DCE5FF' : '#1230C4';
  stage?.setTheme(t);
}
$('#lamp').onclick = () => { const t = root.dataset.theme === 'day' ? 'night' : 'day'; setTheme(t); store.set('lampu', t); };

/* ---------- salin email ---------- */
const say = { ok: { id: 'Email tersalin', en: 'Email copied' }, no: { id: 'Tekan Ctrl atau Cmd + C untuk menyalin', en: 'Press Ctrl or Cmd + C to copy' } };
let sayT;
function note(k) { const s = $('#copy-status'); s.textContent = say[k][lang]; clearTimeout(sayT); sayT = setTimeout(() => { s.textContent = ''; }, 2800); }
$('#copy').onclick = async () => {
  try { await navigator.clipboard.writeText($('#mail').textContent.trim()); note('ok'); }
  catch { getSelection().selectAllChildren($('#mail')); note('no'); }
};

/* ---------- gulir menjadi "beat": bagian ke-berapa + seberapa jauh ---------- */
const beats = $$('.beat');
let tops = [], vh = innerHeight;
function measure() {
  vh = innerHeight;
  tops = beats.map(b => b.getBoundingClientRect().top + scrollY); tops.push(tops[tops.length - 1] + vh);
  const c = beats.findIndex(b => b.dataset.beat === 'career'), h = tops[c + 1] - tops[c];
  stage?.setBeats($$('.job > div').map(j => { const r = j.getBoundingClientRect(); return (r.top + r.height / 2 + scrollY - vh * 0.52 - tops[c]) / h; }));
}
function beatAt(y) {
  let i = 0; while (i < beats.length - 1 && y >= tops[i + 1]) i++;
  return i + Math.min(1, Math.max(0, (y - tops[i]) / (tops[i + 1] - tops[i])));
}
/* Kontak selalu berhenti tepat di ujung halaman, jadi ceritanya selesai di beat itu. */
const SHEET = beats.findIndex(b => b.dataset.beat === 'sheet');

if (stage) {
  let u = 0, w = 0, h = 0, dpr = Math.min(devicePixelRatio || 1, 1.75), slow = 0, last = 0, lastU = -1;
  const size = () => {
    const c = $('#stage'); w = c.clientWidth; h = c.clientHeight; stage.resize(w, h, dpr); measure(); lastU = -1;
  };
  addEventListener('resize', size);
  new ResizeObserver(measure).observe($('#main'));

  /* tombol yang sedang ditekan */
  const held = new Set(), map = { ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down', ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right', KeyE: 'raise', KeyQ: 'lower' };
  const keys = { go: 0, steer: 0, fork: 0 };
  const read = () => {
    keys.go = held.has('up') - held.has('down'); keys.steer = held.has('left') - held.has('right'); keys.fork = held.has('raise') - held.has('lower');
    $$('.pad button').forEach(b => b.classList.toggle('on', held.has(b.dataset.k)));
  };
  let opener = null;
  const driving = () => stage.D.on;
  function start(e) {
    opener = e.currentTarget; stage.skipIntro(); stage.startDrive(); root.classList.add('driving'); $('#drive').hidden = false; $('#drive-exit').focus();
  }
  function stop() {
    if (!driving()) return;
    held.clear(); read(); stage.stopDrive(); root.classList.remove('driving'); $('#drive').hidden = true; found(null); lastU = -1; opener?.focus({ preventScroll: true });
  }
  $$('[data-drive]').forEach(b => { b.onclick = start; });
  $('#drive-exit').onclick = stop;
  addEventListener('keydown', e => {
    if (!driving() || e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key === 'Escape') return stop();
    if (map[e.code]) { e.preventDefault(); held.add(map[e.code]); read(); }
  });
  addEventListener('keyup', e => { if (map[e.code]) { held.delete(map[e.code]); read(); } });
  addEventListener('blur', () => { held.clear(); read(); });
  $$('.pad button').forEach(b => {
    b.addEventListener('pointerdown', e => { e.preventDefault(); b.setPointerCapture(e.pointerId); held.add(b.dataset.k); read(); });
    for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(n, () => { held.delete(b.dataset.k); read(); });
    b.addEventListener('contextmenu', e => e.preventDefault());
  });
  let shown = null;
  function found(p) {
    if (p === shown) return; shown = p; $('#found').hidden = !p;
    if (p) { $('#found strong').textContent = p.name; $('#found a').href = p.url; }
  }

  if (!calm.matches && matchMedia('(hover: hover)').matches) addEventListener('pointermove', e => {
    stage.pointer.x = e.clientX / innerWidth * 2 - 1; stage.pointer.y = e.clientY / innerHeight * 2 - 1;
  }, { passive: true });
  /* layar project bisa diklik langsung */
  const bare = e => !driving() && !e.target.closest('a, button, .copy, .sheet, .head, .intro');
  addEventListener('click', e => { const p = bare(e) && stage.pick(e.clientX, e.clientY); if (p) Object.assign(document.createElement('a'), { href: p.url, target: '_blank', rel: 'noopener' }).click(); });
  let overT = 0;
  addEventListener('pointermove', e => { if (e.timeStamp - overT < 90) return; overT = e.timeStamp; document.body.style.cursor = bare(e) && stage.pick(e.clientX, e.clientY) ? 'pointer' : ''; }, { passive: true });

  function tick(now) {
    requestAnimationFrame(tick);
    const raw = (now - last) / 1000; last = now;
    const dt = Math.min(raw, 0.05);
    let to = beatAt(scrollY);
    if (calm.matches) { // tanpa gerakan: langsung ke posisi berhenti tiap bagian
      const b = Math.round(to - 0.15), kind = beats[Math.max(0, Math.min(b, beats.length - 1))].dataset.beat;
      to = kind === 'career' ? to : kind === 'hero' ? 0 : b + (kind === 'project' ? 0.05 : 0);
      stage.skipIntro(); u = to;
    } else u += (to - u) * (Math.abs(to - u) > 1.5 ? 1 : 1 - Math.exp(-dt * 7));
    const sheet = $('.sheet').getBoundingClientRect();
    root.classList.toggle('over-sheet', sheet.top < 60 && sheet.bottom > 40);
    root.classList.toggle('past-hero', scrollY > innerHeight * 0.45);
    const covered = sheet.top <= 0 && sheet.bottom >= innerHeight && !driving();
    root.style.setProperty('--scrim', u < 0.55 ? (innerWidth <= innerHeight || innerWidth <= 760 ? 1 : 0) : u > SHEET + 0.5 && innerWidth > 760 ? 0.85 : 1);
    if (covered || (calm.matches && Math.abs(u - lastU) < 1e-4 && !stage.dirty && !driving() && stage.D.k === 0)) return;
    lastU = u;
    stage.setProgress(u);
    if (driving()) found(stage.nearest());
    stage.frame(calm.matches && !driving() ? 1 : dt, now / 1000, keys);
    // perangkat berat: turunkan ketajaman, bukan kelancaran
    if (raw > 0.028 && raw < 0.2) { if (++slow > 45 && dpr > 0.8) { dpr = Math.max(0.8, dpr * 0.8); slow = 0; stage.resize(w, h, dpr); } } else if (slow > 0) slow -= 0.5;
  }

  setTheme(root.dataset.theme);
  size(); u = beatAt(scrollY); if (u > 0.3) stage.skipIntro();
  document.fonts.load('900 100px Anybody', 'Egi').catch(() => {}).then(() => { stage.fontsReady(); measure(); requestAnimationFrame(t => { last = t; tick(t); }); });
  $('#stage').addEventListener('webglcontextlost', () => root.classList.add('flat3d'));
  window.__stage = stage; // untuk cek dari konsol
} else { setTheme(root.dataset.theme); }

if (store.get('lang') === 'en') setLang('en');
