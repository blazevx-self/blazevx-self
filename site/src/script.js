'use strict';

/* ============================================================
   BlaZe Self · портфолио · всё поведение в одном файле
   0. страховки: страница не должна стать невидимой ни при каком сбое
   1. трёхмерное поле кода (перспективная проекция, отталкивание от мыши)
   2. hero-визитка: сама крутится, инерция после броска, параллакс, клик-переворот
   3. визитка «обо мне»: маятник на шнурке, перетаскивание, клик-переворот
   4. наклоны, папка, процесс, появление, прогресс, счётчики, магнит
   ============================================================ */

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const canHover = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
const MONO = '"Cascadia Code", "JetBrains Mono", ui-monospace, Consolas, monospace';
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

/* ---------- 0. страховки ---------- */
function revealAll() {
  document.querySelectorAll('[data-reveal]:not(.in)').forEach((el) => el.classList.add('in'));
  document.querySelectorAll('.sec-head').forEach((el) => el.classList.add('in'));
}
window.addEventListener('error', revealAll);          // любой сбой JS — показываем контент
if (!('IntersectionObserver' in window)) revealAll();  // старый браузер — показываем всё

/* ---------- 1. поле кода ---------- */
const canvas = document.getElementById('field');
const ctx = canvas ? canvas.getContext('2d') : null;
let W = 0, H = 0, CX = 0, CY = 0, DPR = 1;

function resize() {
  DPR = Math.min(window.devicePixelRatio || 1, 2);
  W = window.innerWidth;
  H = window.innerHeight;
  CX = W / 2;
  CY = H / 2;
  if (ctx) {
    canvas.width = Math.round(W * DPR);
    canvas.height = Math.round(H * DPR);
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  }
}
resize();

const FOCAL = 860;
const Z_FAR = 1500;
const Z_NEAR = -620;
let camYaw = 0, camPitch = 0, camLift = 0, t = 0;
let mouseX = -9999, mouseY = -9999;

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
  parts.push({
    text: POOL[(Math.random() * POOL.length) | 0],
    x: opt.x, y: opt.y, z: opt.z,
    vx: opt.vx || 0, vy: opt.vy || 0, vz: opt.vz || 0,
    size: opt.size || 11,
    life: 0,
    ttl: opt.ttl || (opt.burst ? 170 + Math.random() * 110 : 420 + Math.random() * 420),
    maxR: opt.maxR || Math.min(W, H) * 0.36,
    drag: opt.drag || 0.995,
    dust: !!opt.dust,
  });
}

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

const heroCard = document.getElementById('heroCard');
let heroBox = null;
function measureHero() {
  if (!heroCard) return;
  const r = heroCard.getBoundingClientRect();
  heroBox = r.width > 40 && r.bottom > 0 && r.top < H
    ? { x: r.left + r.width / 2, y: r.top + r.height / 2 } : null;
}
function spawnFromCard() {
  if (!heroBox) return;
  const z = 120 + Math.random() * 520;
  const k = FOCAL / (FOCAL + z);
  const a = Math.random() * Math.PI * 2;
  spawn({
    x: (heroBox.x - CX + (Math.random() - 0.5) * 160) / k,
    y: (heroBox.y - CY + (Math.random() - 0.5) * 200) / k,
    z,
    vx: Math.cos(a) * 0.5, vy: Math.sin(a) * 0.4 - 0.2, vz: 0.25 + Math.random() * 0.5,
    size: 10 + Math.random() * 5,
    maxR: Math.min(W, H) * (0.3 + Math.random() * 0.16),
    ttl: 260 + Math.random() * 260,
  });
}

function burst(n) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2;
    const sp = 1.6 + Math.random() * 4.6;
    spawn({
      burst: true,
      x: (Math.random() - 0.5) * 90,
      y: (Math.random() - 0.5) * 60,
      z: 60 + Math.random() * 320,
      vx: Math.cos(a) * sp,
      vy: Math.sin(a) * sp * 0.72 + (Math.random() - 0.5) * 1.1,
      vz: (Math.random() - 0.42) * sp * 1.5,
      size: 9 + Math.random() * 7,
      maxR: Math.min(W, H) * (0.26 + Math.random() * 0.16),
      drag: 0.972,
    });
  }
}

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
  if (!ctx) return;
  ctx.clearRect(0, 0, W, H);
  ctx.textBaseline = 'middle';

  for (let i = parts.length - 1; i >= 0; i--) {
    const p = parts[i];
    p.life++;

    /* мягкое отталкивание от курсора в экранных координатах */
    const pr0 = project(p.x, p.y, p.z);
    if (pr0 && mouseX > -999) {
      const dx = pr0.sx - mouseX, dy = pr0.sy - mouseY;
      const d2 = dx * dx + dy * dy;
      if (d2 < 22500 && d2 > 1) {
        const f = (1 - Math.sqrt(d2) / 150) * 0.5 / pr0.k;
        p.vx += (dx / Math.sqrt(d2)) * f;
        p.vy += (dy / Math.sqrt(d2)) * f;
      }
    }

    p.x += p.vx; p.y += p.vy; p.z += p.vz;
    p.vx *= p.drag; p.vy *= p.drag; p.vz *= p.drag;
    if (p.dust) p.vy -= 0.0006;

    const pr = project(p.x, p.y, p.z);
    if (p.life > p.ttl || !pr || pr.Z > Z_FAR || pr.Z < Z_NEAR) {
      if (p.dust && !reduced) spawnDust();
      parts.splice(i, 1);
      continue;
    }

    const dist = Math.hypot(pr.sx - CX, pr.sy - CY);
    const fadeIn = clamp(p.life / 34, 0, 1);
    const fadeEdge = clamp(1 - dist / p.maxR, 0, 1);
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

/* ---------- 2. hero-визитка ---------- */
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
    tRy = ((e.clientX - r.left) / r.width - 0.5) * 26;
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
    vry = dx * 0.5; vrx = -dy * 0.36;
    lastPX = e.clientX; lastPY = e.clientY;
  });
  ['pointerup', 'pointercancel', 'pointerleave'].forEach((ev) =>
    heroStage.addEventListener(ev, () => { dragging = false; }));
  heroStage.addEventListener('pointerup', () => { if (moved < 8) flipped = !flipped; });
  heroStage.addEventListener('pointerleave', () => { tRy = 0; tRx = 0; });
}

function flipTarget() {
  return flipped ? Math.round(ry / 360) * 360 + 180 : Math.round(ry / 360) * 360;
}

/* ---------- 3. визитка «обо мне» ---------- */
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

/* ---------- 4. наклоны карточек ---------- */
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

/* магнитные кнопки */
if (canHover && !reduced) {
  document.querySelectorAll('[data-magnet]').forEach((el) => {
    el.addEventListener('pointermove', (e) => {
      const r = el.getBoundingClientRect();
      el.style.setProperty('--bx', ((e.clientX - r.left - r.width / 2) * 0.18).toFixed(1) + 'px');
      el.style.setProperty('--by', ((e.clientY - r.top - r.height / 2) * 0.28).toFixed(1) + 'px');
    });
    el.addEventListener('pointerleave', () => {
      el.style.setProperty('--bx', '0px');
      el.style.setProperty('--by', '0px');
    });
  });
}

/* свечение за курсором */
const glow = document.getElementById('glow');
if (glow && canHover && !reduced) {
  let gx = 0, gy = 0, gtx = 0, gty = 0;
  window.addEventListener('pointermove', (e) => {
    gtx = e.clientX; gty = e.clientY;
    document.body.classList.add('lit');
  }, { passive: true });
  (function glowLoop() {
    gx += (gtx - gx) * 0.12;
    gy += (gty - gy) * 0.12;
    glow.style.transform = 'translate3d(' + gx.toFixed(1) + 'px,' + gy.toFixed(1) + 'px,0)';
    requestAnimationFrame(glowLoop);
  })();
}

/* папка дышит в 3D */
const folder = document.getElementById('folder');
if (folder && canHover && !reduced) {
  folder.addEventListener('pointermove', (e) => {
    const r = folder.getBoundingClientRect();
    folder.style.setProperty('--fry', (((e.clientX - r.left) / r.width - 0.5) * 9).toFixed(2) + 'deg');
    folder.style.setProperty('--frx', (9 - ((e.clientY - r.top) / r.height - 0.5) * 7).toFixed(2) + 'deg');
  });
  folder.addEventListener('pointerleave', () => {
    folder.style.setProperty('--fry', '0deg');
    folder.style.setProperty('--frx', '9deg');
  });
}

/* ---------- появление блоков ---------- */
let ioWorked = false;
if ('IntersectionObserver' in window) {
  const revealIO = new IntersectionObserver((entries) => {
    ioWorked = true;
    entries.forEach((en) => {
      if (en.isIntersecting) { en.target.classList.add('in'); revealIO.unobserve(en.target); }
    });
  }, { threshold: 0.14 });
  document.querySelectorAll('[data-reveal]').forEach((el) => revealIO.observe(el));

  /* активная ссылка в навигации */
  const links = {};
  document.querySelectorAll('.nav-links a').forEach((a) => { links[a.getAttribute('href').slice(1)] = a; });
  const navIO = new IntersectionObserver((entries) => {
    entries.forEach((en) => {
      const a = links[en.target.id];
      if (!a) return;
      a.classList.toggle('on', en.isIntersecting);
    });
  }, { rootMargin: '-40% 0px -55% 0px' });
  ['projects', 'about', 'services', 'contacts'].forEach((id) => {
    const s = document.getElementById(id);
    if (s) navIO.observe(s);
  });

  /* папка раскрывается на скролле */
  if (folder) {
    const folderIO = new IntersectionObserver((entries) => {
      entries.forEach((en) => {
        if (en.isIntersecting) { folder.classList.add('open'); folderIO.disconnect(); }
      });
    }, { threshold: 0.3 });
    folderIO.observe(folder);
  }

  /* взрыв кода на секции проектов */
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
  const projectsSec = document.getElementById('projects');
  if (projectsSec) projectsIO.observe(projectsSec);

  /* процесс: кубики белеют, линия заполняется */
  const steps = Array.from(document.querySelectorAll('.step'));
  const trackFill = document.getElementById('trackFill');
  if (steps.length && trackFill) {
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
  }

  /* счётчики цифр */
  const countIO = new IntersectionObserver((entries) => {
    entries.forEach((en) => {
      if (!en.isIntersecting) return;
      countIO.unobserve(en.target);
      const to = parseInt(en.target.dataset.count, 10) || 0;
      if (reduced) { en.target.textContent = to; return; }
      const t0 = performance.now();
      (function tick(now) {
        const k = clamp((now - t0) / 900, 0, 1);
        en.target.textContent = Math.round(to * (1 - Math.pow(1 - k, 3)));
        if (k < 1) requestAnimationFrame(tick);
      })(t0);
    });
  }, { threshold: 0.6 });
  document.querySelectorAll('[data-count]').forEach((el) => countIO.observe(el));
}

/* если IO так и не сработал — через 4 секунды показываем всё */
setTimeout(() => { if (!ioWorked) revealAll(); }, 4000);

/* ---------- скролл: прогресс, навигация, параллаксы ---------- */
const nav = document.getElementById('nav');
const scrollFill = document.getElementById('scrollFill');
const parallaxEls = Array.from(document.querySelectorAll('[data-parallax]'));
const heroBanner = document.querySelector('.hero-banner');

function onScroll() {
  const y = window.scrollY || 0;
  if (nav) nav.classList.toggle('scrolled', y > 40);
  const max = document.documentElement.scrollHeight - window.innerHeight;
  if (scrollFill) scrollFill.style.width = (max > 0 ? (y / max) * 100 : 0).toFixed(2) + '%';
  camLift = -y * 0.05;
  parallaxEls.forEach((el) => {
    const r = el.parentElement.getBoundingClientRect();
    el.style.setProperty('--gp', ((r.top - H / 2) * parseFloat(el.dataset.parallax)).toFixed(1) + 'px');
  });
  if (heroBanner) heroBanner.style.setProperty('--bp', (y * 0.08).toFixed(1) + 'px');
  measureHero();
}
window.addEventListener('scroll', onScroll, { passive: true });
window.addEventListener('resize', () => { resize(); onScroll(); });
window.addEventListener('pointermove', (e) => { mouseX = e.clientX; mouseY = e.clientY; }, { passive: true });
onScroll();

/* ---------- главный цикл ---------- */
let dustSeeded = false;
function loop() {
  t++;
  camYaw = Math.sin(t * 0.0016) * 0.3;
  camPitch = Math.sin(t * 0.0011) * 0.11;

  if (!dustSeeded) {
    for (let i = 0; i < 64; i++) spawnDust();
    dustSeeded = true;
  }
  if (parts.length < 96 && Math.random() < 0.3) spawnDust();
  if (Math.random() < 0.16) spawnFromCard();

  if (rig) {
    if (!dragging) {
      if (flipped) {
        ry += (flipTarget() - ry) * 0.09;
        rx += (0 - rx) * 0.07;
        vry = 0; vrx = 0;
      } else {
        ry += 0.17 + vry;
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

  if (badge) {
    if (!bDrag) {
      swing = Math.sin(t / 78) * 2.6;
      bTiltX += (Math.sin(t / 110) * 5 - bTiltX) * 0.04;
      bTiltY += (Math.cos(t / 96) * 7 - bTiltY) * 0.04;
      bx *= 0.995; by *= 0.995;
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

if (reduced || !ctx) {
  if (rig) rig.style.transform = 'rotateX(-7deg) rotateY(-19deg)';
  if (badge) badge.style.transform = 'rotateX(4deg) rotateY(-11deg)';
  for (let i = 0; i < 30; i++) spawnDust();
  parts.forEach((p) => { p.life = 150; });
  tickField();
  revealAll();
} else {
  loop();
}
