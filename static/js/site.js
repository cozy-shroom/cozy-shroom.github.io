import { shroom, CAPS } from './pixel.js';
import { mountScene } from './scene.js';
import { mountFilm } from './film.js';

const root = document.documentElement;
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

// ---- theme ----------------------------------------------------------------
const toggle = document.querySelector('[data-theme-toggle]');
function setTheme(theme, save) {
  root.dataset.theme = theme;
  if (save) localStorage.setItem('theme', theme);
  if (toggle) {
    toggle.setAttribute('aria-pressed', String(theme === 'light'));
    toggle.querySelector('span').textContent = theme === 'light' ? 'night' : 'dusk';
  }
  dispatchEvent(new Event('themechange'));
}
toggle?.addEventListener('click', () => setTheme(root.dataset.theme === 'light' ? 'dark' : 'light', true));
setTheme(root.dataset.theme || 'dark', false);

// ---- scenes ---------------------------------------------------------------
document.querySelectorAll('[data-scene]').forEach(mountScene);
document.querySelectorAll('[data-film]').forEach(mountFilm);

// ---- the buddy: a small shroom who hangs out in the corner ------------------
const LINES = [
  'take your time.',
  'it is always autumn here.',
  'found a bug? tell the dad.',
  'nice lantern, right?',
  'these are all works in progress.',
  'be kind. the dad is new at this.',
  'i just live here.',
];
const buddy = document.querySelector('[data-buddy]');
if (buddy) {
  const capNames = Object.keys(CAPS);
  const capName = buddy.dataset.cap && CAPS[buddy.dataset.cap] ? buddy.dataset.cap : capNames[0];
  const seed = Number(buddy.dataset.seed || 7);
  const canvas = buddy.querySelector('canvas');
  const bubble = buddy.querySelector('[data-bubble]');
  const SKY = 14; // spare rows above for spores
  const first = shroom({ size: 9, cap: CAPS[capName], seed });
  canvas.width = first.w;
  canvas.height = first.h + SKY;
  const ctx = canvas.getContext('2d');
  const lamp = buddy.querySelector('[data-lamp]');
  if (lamp && first.anchors.lantern) {
    lamp.style.left = (first.anchors.lantern.x / first.w) * 100 + '%';
    lamp.style.top = ((first.anchors.lantern.y + SKY) / (first.h + SKY)) * 100 + '%';
  }
  let look = 0;
  let spores = [];
  let nextBlink = 2;
  let blinkUntil = 0;
  let line = 0;

  function draw(t) {
    if (t > nextBlink) {
      blinkUntil = t + 0.15;
      nextBlink = t + 2 + Math.random() * 4;
    }
    const s = shroom({
      size: 9,
      cap: CAPS[capName],
      seed,
      look,
      breath: reduceMotion ? 0 : Math.floor(t / 1.3) % 2,
      blink: t < blinkUntil,
      outline: root.dataset.theme === 'light' ? '#2a1a2c' : '#0d0916',
    });
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.putImageData(new ImageData(s.grid.toRGBA(), s.w, s.h), 0, SKY);
    spores = spores.filter((p) => p.life > 0);
    for (const p of spores) {
      p.x += p.vx;
      p.y += p.vy;
      p.vx += (Math.random() - 0.5) * 0.08;
      p.life -= 1;
      ctx.fillStyle = p.life > 12 ? '#7df0d2' : '#22b3a4';
      ctx.fillRect(Math.round(p.x), Math.round(p.y), 1, 1);
    }
  }
  let last = 0;
  function loop(now) {
    if (!document.hidden && now - last > 60) {
      last = now;
      draw(now / 1000);
    }
    if (!reduceMotion) requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);

  addEventListener('pointermove', (e) => {
    const b = buddy.getBoundingClientRect();
    const dx = e.clientX - (b.left + b.width / 2);
    look = dx < -60 ? -1 : dx > 60 ? 1 : 0;
  }, { passive: true });

  buddy.querySelector('button').addEventListener('click', () => {
    for (let i = 0; i < 14; i++)
      spores.push({ x: first.anchors.cx + (Math.random() - 0.5) * 14, y: SKY + 3, vx: (Math.random() - 0.5) * 0.5, vy: -0.25 - Math.random() * 0.3, life: 20 + Math.random() * 20 });
    bubble.textContent = LINES[line++ % LINES.length];
    bubble.hidden = false;
    buddy.classList.remove('hop');
    void buddy.offsetWidth;
    buddy.classList.add('hop');
    clearTimeout(buddy._t);
    buddy._t = setTimeout(() => (bubble.hidden = true), 3200);
    if (reduceMotion) draw(performance.now() / 1000);
  });
}

// ---- videos: play only while on screen --------------------------------------
const vids = document.querySelectorAll('video[data-inview]');
if (vids.length) {
  const io = new IntersectionObserver((entries) => {
    for (const e of entries) {
      const v = e.target;
      if (e.isIntersecting && !reduceMotion) v.play().catch(() => {});
      else v.pause();
    }
  }, { threshold: 0.35 });
  vids.forEach((v) => io.observe(v));
}

// ---- gallery: filters and lightbox -------------------------------------------
const filters = document.querySelectorAll('[data-filter]');
const items = [...document.querySelectorAll('[data-item]')];
const state = { game: 'all', kind: 'all' };
filters.forEach((b) =>
  b.addEventListener('click', () => {
    state[b.dataset.filter] = b.dataset.value;
    filters.forEach((o) => o.dataset.filter === b.dataset.filter && o.setAttribute('aria-pressed', String(o === b)));
    items.forEach((it) => {
      it.hidden = !((state.game === 'all' || it.dataset.game === state.game) && (state.kind === 'all' || it.dataset.kind === state.kind));
    });
  })
);

const box = document.querySelector('[data-lightbox]');
if (box && items.length) {
  const stage = box.querySelector('[data-stage]');
  const cap = box.querySelector('[data-caption]');
  let idx = 0;
  const shown = () => items.filter((it) => !it.hidden);
  function open(i) {
    const list = shown();
    idx = (i + list.length) % list.length;
    const it = list[idx];
    stage.innerHTML = '';
    let node;
    if (it.dataset.kind === 'clip') {
      node = document.createElement('video');
      node.src = it.dataset.full;
      node.controls = true;
      node.loop = true;
      node.muted = true;
      node.playsInline = true;
      node.autoplay = true;
    } else {
      node = document.createElement('img');
      node.src = it.dataset.full;
      node.alt = it.dataset.caption || '';
    }
    stage.appendChild(node);
    cap.textContent = it.dataset.caption || '';
    if (!box.open) box.showModal();
  }
  items.forEach((it) =>
    it.querySelector('a').addEventListener('click', (e) => {
      e.preventDefault();
      open(shown().indexOf(it));
    })
  );
  box.querySelector('[data-prev]').addEventListener('click', () => open(idx - 1));
  box.querySelector('[data-next]').addEventListener('click', () => open(idx + 1));
  box.querySelector('[data-close]').addEventListener('click', () => box.close());
  box.addEventListener('click', (e) => e.target === box && box.close());
  box.addEventListener('close', () => (stage.innerHTML = ''));
  box.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowLeft') open(idx - 1);
    if (e.key === 'ArrowRight') open(idx + 1);
  });
}
