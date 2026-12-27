'use strict';

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ============ полотно кода: сниппеты живут, разлетаются и испаряются ============ */
const canvas = document.getElementById('codefield');
const ctx = canvas.getContext('2d');
let W = 0, H = 0, DPR = 1;

function resize() {
  DPR = Math.min(window.devicePixelRatio || 1, 2);
  W = window.innerWidth;
  H = window.innerHeight;
  canvas.width = W * DPR;
  canvas.height = H * DPR;
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
}
resize();
window.addEventListener('resize', resize);

const POOL = [
  'await bot.send_message(...)', 'git push', 'SELECT * FROM channels', 'alembic upgrade head',
  'async with session:', 'docker compose up -d', 'pytest tests -q', 'ResultStatus.OK',
  'ruff check src tests', 'INSERT INTO posts', 'def handle(event):', 'await session.commit()',
  'InlineKeyboardButton(', 'middlewares/antispam.py', 'POSTGRES_HOSTNAME=postgres', 'yield session',
  '@router.message(', 'file_id=media.id', 'disable_notification=True', 'style="success"',
  'chat_join_request', 'dependency-injector', 'asyncio.Semaphore(3)', 'python -m src',
];

const particles = [];

function spawn(x, y, burst) {
  const angle = Math.random() * Math.PI * 2;
  const speed = burst ? 0.9 + Math.random() * 2.4 : 0.15 + Math.random() * 0.5;
  particles.push({
    text: POOL[(Math.random() * POOL.length) | 0],
    x, y,
    vx: Math.cos(angle) * speed,
    vy: Math.sin(angle) * speed - (burst ? 0 : 0.12),
    size: burst ? 10 + Math.random() * 5 : 10 + Math.random() * 4,
    life: 0,
    ttl: burst ? 150 + Math.random() * 90 : 220 + Math.random() * 160,
    maxR: Math.min(W, H) * (0.28 + Math.random() * 0.16), // испаряемся, не доходя до краёв
    ox: x, oy: y,
  });
}

function burst(n) {
  const cx = W / 2, cy = H / 2;
  for (let i = 0; i < n; i++) spawn(cx + (Math.random() - 0.5) * 60, cy + (Math.random() - 0.5) * 40, true);
}

function tickField() {
  ctx.clearRect(0, 0, W, H);
  ctx.font = '12px "JetBrains Mono", monospace';
  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];
    p.life++;
    p.x += p.vx;
    p.y += p.vy;
    p.vx *= 0.992;
    p.vy *= 0.992;

    const dist = Math.hypot(p.x - p.ox, p.y - p.oy);
    const fadeIn = Math.min(p.life / 30, 1);
    const fadeEdge = Math.max(1 - dist / p.maxR, 0);      // гаснем раньше края экрана
    const fadeOut = Math.max(1 - p.life / p.ttl, 0);
    const alpha = 0.55 * fadeIn * fadeEdge * fadeOut;

    if (alpha <= 0.01 || p.life > p.ttl) { particles.splice(i, 1); continue; }
    ctx.font = p.size + 'px "JetBrains Mono", monospace';
    ctx.fillStyle = 'rgba(232,234,237,' + alpha.toFixed(3) + ')';
    ctx.fillText(p.text, p.x, p.y);
  }
}

/* фоновое дыхание: сниппеты рождаются у «сущности» и тают */
function ambient() {
  if (reduced) return;
  if (particles.length < 46 && Math.random() < 0.06) {
    spawn(W * 0.68 + (Math.random() - 0.5) * 120, H * 0.42 + (Math.random() - 0.5) * 120, false);
  }
}

/* ============ сущность в hero: крутится сама, слушается руки ============ */
const entityCard = document.getElementById('entityCard');
const entity = document.getElementById('entity');
let rx = -10, ry = 16, dragging = false, lastX = 0, lastY = 0;

entity.addEventListener('pointerdown', (e) => {
  dragging = true; lastX = e.clientX; lastY = e.clientY;
  entity.setPointerCapture(e.pointerId);
});
entity.addEventListener('pointermove', (e) => {
  if (!dragging) return;
  ry += (e.clientX - lastX) * 0.45;
  rx -= (e.clientY - lastY) * 0.35;
  rx = Math.max(-55, Math.min(55, rx));
  lastX = e.clientX; lastY = e.clientY;
});
['pointerup', 'pointercancel', 'pointerleave'].forEach((ev) =>
  entity.addEventListener(ev, () => { dragging = false; }));

/* ============ визитка: тяни куда хочешь, клик — переворот ============ */
const badge = document.getElementById('badge');
const stage = document.getElementById('badgeStage');
let bx = 0, by = 0, bDrag = false, bMoved = 0, bLastX = 0, bLastY = 0;

function applyBadge() {
  badge.style.transform = 'translate(' + bx + 'px,' + by + 'px) rotate(' + (bx * 0.02).toFixed(2) + 'deg)';
}
badge.addEventListener('pointerdown', (e) => {
  bDrag = true; bMoved = 0; bLastX = e.clientX; bLastY = e.clientY;
  badge.setPointerCapture(e.pointerId);
});
badge.addEventListener('pointermove', (e) => {
  if (!bDrag) return;
  const dx = e.clientX - bLastX, dy = e.clientY - bLastY;
  bMoved += Math.abs(dx) + Math.abs(dy);
  bx += dx; by += dy;
  const limX = stage.clientWidth / 2 - 60, limY = stage.clientHeight / 2 - 60;
  bx = Math.max(-limX, Math.min(limX, bx));
  by = Math.max(-limY, Math.min(limY, by));
  bLastX = e.clientX; bLastY = e.clientY;
  applyBadge();
});
['pointerup', 'pointercancel'].forEach((ev) =>
  badge.addEventListener(ev, () => {
    if (bDrag && bMoved < 7) badge.classList.toggle('flipped');
    bDrag = false;
  }));

/* ============ появление блоков ============ */
const revealIO = new IntersectionObserver((entries) => {
  entries.forEach((en) => {
    if (en.isIntersecting) { en.target.classList.add('in'); revealIO.unobserve(en.target); }
  });
}, { threshold: 0.15 });
document.querySelectorAll('[data-reveal]').forEach((el) => revealIO.observe(el));

/* ============ взрыв кода на секции проектов ============ */
let bursted = false;
const projectsIO = new IntersectionObserver((entries) => {
  entries.forEach((en) => {
    if (en.isIntersecting && !bursted) {
      bursted = true;
      if (!reduced) burst(70);
      projectsIO.disconnect();
    }
  });
}, { threshold: 0.25 });
projectsIO.observe(document.getElementById('projects'));

/* ============ папка услуг раскрывается ============ */
const folder = document.getElementById('folder');
const folderIO = new IntersectionObserver((entries) => {
  entries.forEach((en) => {
    if (en.isIntersecting) { folder.classList.add('open'); folderIO.disconnect(); }
  });
}, { threshold: 0.35 });
folderIO.observe(folder);

/* ============ процесс: шаги белеют, линия заполняется ============ */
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
}, { threshold: 0.6 });
steps.forEach((s) => stepIO.observe(s));

/* ============ главный цикл ============ */
function loop() {
  tickField();
  ambient();
  if (!reduced) {
    if (!dragging) ry += 0.16;               // сущность дышит и крутится сама
    entityCard.style.transform = 'rotateX(' + rx.toFixed(2) + 'deg) rotateY(' + ry.toFixed(2) + 'deg)';
  }
  requestAnimationFrame(loop);
}
loop();
