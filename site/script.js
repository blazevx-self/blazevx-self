'use strict';

/* ============================================================
   BlaZe Self · портфолио
   1. трёхмерное поле кода (настоящая перспектива, не плоскость)
   2. 3D-визитка в hero: крутится сама, слушается руки, клик — переворот
   3. визитка в «обо мне»: тяни мышью + клик-переворот + маятник
   4. наклон карточек, папка, процесс, появление блоков
   ============================================================ */

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const canHover = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
const MONO = '"JetBrains Mono", ui-monospace, monospace';
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

/* ============ 1. ПОЛЕ КОДА: 3D-проекция ============ */
const canvas = document.getElementById('field');
const ctx = canvas.getContext('2d');
let W = 0, H = 0, CX = 0, CY = 0, DPR = 1;

function resize() {
  DPR = Math.min(window.devicePixelRatio || 1, 2);
  W = window.innerWidth;
  H = window.innerHeight;
  CX = W / 2;
  CY = H / 2;
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
}
resize();
window.addEventListener('resize', () => { resize(); measureHero(); });

const FOCAL = 860;        // фокус: чем больше, тем «плосче» перспектива
const Z_FAR = 1500;       // дальше этого частица почти невидима
const Z_NEAR = -620;      // ближе этого — уже растаяла
let camYaw = 0, camPitch = 0, camLift = 0, t = 0;

const POOL = [
  'await bot.send_message(...)', 'git push origin main', 'SELECT * FROM channels',
  'alembic upgrade head', 'async with session:', 'docker compose up -d',
  'pytest tests -q', 'ResultStatus.OK', 'ruff check src tests', 'INSERT INTO posts',
  'def handle(event):', 'await session.commit()', 'InlineKeyboardButton(',
  'middlewares/antispam.py', 'POSTGRES_HOSTNAME=postgres', 'yield session',
  '@router.message(', 'file_id=media.id', 'disable_notification=True',
  'chat_join_request', 'dependency-injector', 'asyncio.Semaphore(3)',
  'python -m src', 'asyncio.create_task(', 'class DownloaderError', 'find_urls(text)',
];

const parts = [];
const MAX_PARTS = 230;

function spawn(opt) {
  if (parts.length >= MAX_PARTS) return;
  const burst = !!opt.burst;
  parts.push({
    text: POOL[(Math.random() * POOL.length) | 0],
    x: opt.x, y: opt.y, z: opt.z,
    vx: opt.vx || 0, vy: opt.vy || 0, vz: opt.vz || 0,
    size: opt.size || 11,
    life: 0,
    ttl: opt.ttl || (burst ? 170 + Math.random() * 110 : 420 + Math.random() * 420),
    maxR: opt.maxR || Math.min(W, H) * 0.36,
    spin: opt.spin || 0,
    drag: opt.drag || 0.995,
    dust: !!opt.dust,
  });
}

/* фоновая пыль: кусочки кода живут во всём объёме сцены */
function spawnDust() {
  const z = Math.random() * Z_FAR;
  const k = FOCAL / (FOCAL + z);
  spawn({
    x: (Math.random() - 0.5) * (W * 1.7) / k,
    y: (Math.random() - 0.5) * (H * 1.7) / k,
    z,
    vx: (Math.random() - 0.5) * 0.16,
    vy: -0.06 - Math.random() * 0.16,
    vz: -0.1 - Math.random() * 0.25,
    size: 9 + Math.random() * 5,
    maxR: Math.hypot(W, H) * 0.44,
    dust: true,
  });
}

/* вдох у визитки в hero: код рождается рядом с карточкой */
const heroCard = document.getElementById('heroCard');
let heroBox = null;
function measureHero() {
  if (!heroCard) return;
  const r = heroCard.getBoundingClientRect();
  heroBox = r.width > 40 && r.bottom > 0 && r.top < H ? { x: r.left + r.width / 2, y: r.top + r.height / 2 } : null;
}
function spawnFromCard() {
  if (!heroBox) return;
  const z = 120 + Math.random() * 520;
  const k = FOCAL / (FOCAL + z);
  const a = Math.random() * Math.PI * 2;
  spawn({
    x: (heroBox.x - CX + (Math.random() - 0.5) * 150) / k,
    y: (heroBox.y - CY + (Math.random() - 0.5) * 190) / k,
    z,
    vx: Math.cos(a) * 0.5, vy: Math.sin(a) * 0.4 - 0.2, vz: 0.25 + Math.random() * 0.5,
    size: 10 + Math.random() * 5,
    maxR: Math.min(W, H) * (0.3 + Math.random() * 0.16),
    ttl: 260 + Math.random() * 260,
  });
}

/* взрыв из центра экрана — на секции проектов */
function burst(n) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2;
    const el = (Math.random() - 0.5) * 1.1;
    const sp = 1.6 + Math.random() * 4.6;
    spawn({
      burst: true,
      x: (Math.random() - 0.5) * 90,
      y: (Math.random() - 0.5) * 60,
      z: 60 + Math.random() * 320,
      vx: Math.cos(a) * sp,
      vy: Math.sin(a) * sp * 0.72 + el,
      vz: (Math.random() - 0.42) * sp * 1.5,   // часть летит прямо на зрителя
      size: 9 + Math.random() * 7,
      maxR: Math.min(W, H) * (0.26 + Math.random() * 0.16),  // испаряются, не доходя до краёв
      drag: 0.972,
    });
  }
}

/* проекция точки мира на экран */
function project(x, y, z) {
  const cy = Math.cos(camYaw), sy = Math.sin(camYaw);
  let X = x * cy - z * sy;
  let Z = x * sy + z * cy;
  const cp = Math.cos(camPitch), sp = Math.sin(camPitch);
  const Y = y * cp - Z * sp;
  Z = y * sp + Z * cp;
  const d = FOCAL + Z;
  if (d < 90) return null;
  const k = FOCAL / d;
  return { sx: CX + X * k, sy: CY + Y * k + camLift * k, k, Z };
}

let lastFont = '';
function tickField() {
  ctx.clearRect(0, 0, W, H);
  ctx.textBaseline = 'middle';

  for (let i = parts.length - 1; i >= 0; i--) {
    const p = parts[i];
    p.life++;
    p.x += p.vx; p.y += p.vy; p.z += p.vz;
    const d = p.drag;
    p.vx *= d; p.vy *= d; p.vz *= d;
    if (p.dust) p.vy -= 0.0006;

    const pr = project(p.x, p.y, p.z);
    const dead = p.life > p.ttl || !pr || pr.Z > Z_FAR || pr.Z < Z_NEAR;
    if (dead) {
      if (p.dust && !reduced) spawnDust();     // пыль сразу перерождается
      parts.splice(i, 1);
      continue;
    }

    const dist = Math.hypot(pr.sx - CX, pr.sy - CY);
    const fadeIn = clamp(p.life / 34, 0, 1);
    const fadeEdge = clamp(1 - dist / p.maxR, 0, 1);          // гаснем раньше края экрана
    const fadeOut = clamp(1 - p.life / p.ttl, 0, 1);
    const fadeFar = clamp(1 - pr.Z / Z_FAR, 0, 1);
    const fadeNear = clamp((pr.Z - Z_NEAR) / 260, 0, 1);
    const a = (p.dust ? 0.4 : 0.62) * fadeIn * fadeEdge * fadeEdge * fadeOut * fadeFar * fadeNear;
    if (a < 0.012) continue;

    const fs = clamp(p.size * pr.k, 6.5, 30);
    const font = (fs | 0) + 'px ' + MONO;
    if (font !== lastFont) { ctx.font = font; lastFont = font; }
    ctx.fillStyle = pr.k > 1.12
      ? 'rgba(255,255,255,' + a.toFixed(3) + ')'
      : 'rgba(226,230,235,' + a.toFixed(3) + ')';
    ctx.fillText(p.text, pr.sx, pr.sy);
  }
}

/* ============ 2. ВИЗИТКА В HERO: сама крутится + слушается руки ============ */
const rig = document.getElementById('heroRig');
const heroStage = document.getElementById('heroStage');
const front = heroCard ? heroCard.querySelector('.c-front') : null;

let ry = -20, rx = -7, ryOff = 0, rxOff = 0, tRy = 0, tRx = 0;
let vry = 0, vrx = 0, dragging = false, moved = 0, lastPX = 0, lastPY = 0, flipped = false;

if (rig && heroStage) {
  heroStage.addEventListener('pointerdown', (e) => {
    dragging = true; moved = 0; lastPX = e.clientX; lastPY = e.clientY;
    heroStage.setPointerCapture(e.pointerId);
  });
  heroStage.addEventListener('pointermove', (e) => {
    const r = heroStage.getBoundingClientRect();
    tRy = ((e.clientX - r.left) / r.width - 0.5) * 26;    // лёгкий параллакс за мышью
    tRx = (0.5 - (e.clientY - r.top) / r.height) * 20;
    if (front) {
      front.style.setProperty('--mx', (((e.clientX - r.left) / r.width) * 100).toFixed(1) + '%');
      front.style.setProperty('--my', (((e.clientY - r.top) / r.height) * 100).toFixed(1) + '%');
    }
    if (!dragging) return;
    const dx = e.clientX - lastPX, dy = e.clientY - lastPY;
    moved += Math.abs(dx) + Math.abs(dy);
    ry += dx * 0.5;
    rx = clamp(rx - dy * 0.36, -62, 62);
    vry = dx * 0.5; vrx = -dy * 0.36;                      // импульс для инерции
    lastPX = e.clientX; lastPY = e.clientY;
  });
  ['pointerup', 'pointercancel', 'pointerleave'].forEach((ev) =>
    heroStage.addEventListener(ev, () => { dragging = false; }));
  heroStage.addEventListener('pointerup', () => {
    if (moved < 8) flipped = !flipped;                      // клик — переворот
  });
  heroStage.addEventListener('pointerleave', () => { tRy = 0; tRx = 0; });
}

function flipTarget() {
  const base = Math.round(ry / 360) * 360;
  return flipped ? base + 180 : base;
}

/* ============ 3. ВИЗИТКА В «ОБО МНЕ»: тяни + клик-переворот ============ */
const badge = document.getElementById('badge');
const stage = document.getElementById('badgeStage');
let bx = 0, by = 0, bDrag = false, bMoved = 0, bLastX = 0, bLastY = 0;
let bvx = 0, bvy = 0, bTiltX = 0, bTiltY = 0, swing = 0;

if (badge && stage) {
  badge.addEventListener('pointerdown', (e) => {
    bDrag = true; bMoved = 0; bLastX = e.clientX; bLastY = e.clientY;
    badge.setPointerCapture(e.pointerId);
  });
  badge.addEventListener('pointermove', (e) => {
    if (!bDrag) return;
    const dx = e.clientX - bLastX, dy = e.clientY - bLastY;
    bMoved += Math.abs(dx) + Math.abs(dy);
    bx += dx; by += dy;
    bvx = dx; bvy = dy;
    const limX = stage.clientWidth / 2 - 50, limY = stage.clientHeight / 2 - 70;
    bx = clamp(bx, -limX, limX);
    by = clamp(by, -limY, limY);
    bLastX = e.clientX; bLastY = e.clientY;
  });
  ['pointerup', 'pointercancel'].forEach((ev) =>
    badge.addEventListener(ev, () => {
      if (bDrag && bMoved < 8) badge.classList.toggle('flipped');
      bDrag = false;
    }));
}

/* ============ 4. НАКЛОН КАРТОЧЕК ЗА МЫШЬЮ ============ */
if (canHover && !reduced) {
  document.querySelectorAll('[data-tilt]').forEach((el) => {
    el.addEventListener('pointermove', (e) => {
      const r = el.getBoundingClientRect();
      const px = (e.clientX - r.left) / r.width;
      const py = (e.clientY - r.top) / r.height;
      el.style.setProperty('--ry', ((px - 0.5) * 13).toFixed(2) + 'deg');
      el.style.setProperty('--rx', ((0.5 - py) * 11).toFixed(2) + 'deg');
      el.style.setProperty('--mx', (px * 100).toFixed(1) + '%');
      el.style.setProperty('--my', (py * 100).toFixed(1) + '%');
    });
    el.addEventListener('pointerleave', () => {
      el.style.setProperty('--ry', '0deg');
      el.style.setProperty('--rx', '0deg');
    });
  });
}

/* папка тоже дышит в 3D */
const folder = document.getElementById('folder');
if (folder && canHover && !reduced) {
  folder.addEventListener('pointermove', (e) => {
    const r = folder.getBoundingClientRect();
    const px = (e.clientX - r.left) / r.width - 0.5;
    const py = (e.clientY - r.top) / r.height - 0.5;
    folder.style.setProperty('--fry', (px * 9).toFixed(2) + 'deg');
    folder.style.setProperty('--frx', (9 - py * 7).toFixed(2) + 'deg');
  });
  folder.addEventListener('pointerleave', () => {
    folder.style.setProperty('--fry', '0deg');
    folder.style.setProperty('--frx', '9deg');
  });
}

/* ============ появление блоков ============ */
const revealIO = new IntersectionObserver((entries) => {
  entries.forEach((en) => {
    if (en.isIntersecting) { en.target.classList.add('in'); revealIO.unobserve(en.target); }
  });
}, { threshold: 0.14 });
document.querySelectorAll('[data-reveal]').forEach((el) => revealIO.observe(el));

/* ============ взрыв кода на секции проектов ============ */
let bursted = false;
const projectsIO = new IntersectionObserver((entries) => {
  entries.forEach((en) => {
    if (en.isIntersecting && !bursted) {
      bursted = true;
      if (!reduced) burst(95);
      projectsIO.disconnect();
    }
  });
}, { threshold: 0.22 });
projectsIO.observe(document.getElementById('projects'));

/* ============ папка раскрывается на скролле ============ */
if (folder) {
  const folderIO = new IntersectionObserver((entries) => {
    entries.forEach((en) => {
      if (en.isIntersecting) { folder.classList.add('open'); folderIO.disconnect(); }
    });
  }, { threshold: 0.3 });
  folderIO.observe(folder);
}

/* ============ процесс: кубики переворачиваются, линия белеет ============ */
const steps = Array.from(document.querySelectorAll('.step'));
const trackFill = document.getElementById('trackFill');
const stepIO = new IntersectionObserver((entries) => {
  entries.forEach((en) => {
    if (!en.isIntersecting) return;
    en.target.classList.add('done');
    stepIO.unobserve(en.target);
    const done = steps.filter((s) => s.classList.contains('done')).length;
    trackFill.style.width = (done / steps.length) * 100 + '%';
  });
}, { threshold: 0.55 });
steps.forEach((s) => stepIO.observe(s));

/* ============ навигация и полоса прогресса ============ */
const nav = document.getElementById('nav');
const scrollFill = document.getElementById('scrollFill');
function onScroll() {
  const y = window.scrollY || 0;
  nav.classList.toggle('scrolled', y > 40);
  const max = document.documentElement.scrollHeight - window.innerHeight;
  scrollFill.style.width = (max > 0 ? (y / max) * 100 : 0).toFixed(2) + '%';
  camLift = -y * 0.05;
  measureHero();
}
window.addEventListener('scroll', onScroll, { passive: true });
onScroll();

/* ============ главный цикл ============ */
let dustSeeded = false;
function loop() {
  t++;

  /* камера дышит: поле кода медленно поворачивается в глубине */
  camYaw = Math.sin(t * 0.0016) * 0.3;
  camPitch = Math.sin(t * 0.0011) * 0.11;

  /* пыль + дыхание у визитки */
  if (!dustSeeded) {
    for (let i = 0; i < 64; i++) spawnDust();
    dustSeeded = true;
  }
  if (parts.length < 96 && Math.random() < 0.3) spawnDust();
  if (Math.random() < 0.16) spawnFromCard();

  /* hero-визитка */
  if (rig) {
    if (!dragging) {
      if (flipped) {
        ry += (flipTarget() - ry) * 0.09;                   // плавно доворачиваемся до тыла
        rx += (0 - rx) * 0.07;
        vry = 0; vrx = 0;
      } else {
        ry += 0.17 + vry;                                   // крутится сама + инерция после руки
        vry *= 0.93;
        rx += (vrx - rx * 0.02) * 0.06;
        vrx *= 0.9;
        rx = clamp(rx, -58, 58);
      }
      ryOff += (tRy - ryOff) * 0.07;
      rxOff += (tRx - rxOff) * 0.07;
    }
    const float = Math.sin(t / 62) * 9;
    rig.style.transform =
      'translate3d(0,' + float.toFixed(2) + 'px,0) rotateX(' + (rx + rxOff).toFixed(2) +
      'deg) rotateY(' + (ry + ryOff).toFixed(2) + 'deg)';
  }

  /* визитка в «обо мне»: маятник на шнурке + наклон от движения */
  if (badge) {
    if (!bDrag) {
      swing = Math.sin(t / 78) * 2.6;
      bTiltX += (Math.sin(t / 110) * 5 - bTiltX) * 0.04;
      bTiltY += (Math.cos(t / 96) * 7 - bTiltY) * 0.04;
      bx *= 0.995; by *= 0.995;                             // медленно возвращается в центр
    } else {
      bTiltY = clamp(bTiltY + bvx * 0.5, -26, 26);
      bTiltX = clamp(bTiltX - bvy * 0.4, -22, 22);
      bvx *= 0.8; bvy *= 0.8;
      swing *= 0.9;
    }
    badge.style.transform =
      'translate3d(' + bx.toFixed(1) + 'px,' + by.toFixed(1) + 'px,0) rotateZ(' +
      (swing + bTiltY * 0.12).toFixed(2) + 'deg) rotateX(' + bTiltX.toFixed(2) +
      'deg) rotateY(' + bTiltY.toFixed(2) + 'deg)';
  }

  tickField();
  requestAnimationFrame(loop);
}

if (reduced) {
  /* без движения: показываем сцену статично и не гоняем цикл */
  if (rig) rig.style.transform = 'rotateX(-7deg) rotateY(-19deg)';
  if (badge) badge.style.transform = 'rotateX(4deg) rotateY(-11deg)';
  for (let i = 0; i < 30; i++) spawnDust();
  parts.forEach((p) => { p.life = 150; });                   // чтобы статичный кадр был видимым
  tickField();
} else {
  loop();
}
