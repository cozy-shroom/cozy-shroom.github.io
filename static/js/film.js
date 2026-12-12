// A film behind a page header, in place of the drawn valley.
// The poster is plain CSS, so it shows with no JS. This file adds the video
// (after the page has loaded, and only the size and theme in use), a slow
// drift with the pointer and scroll, and soft motes of light on top.
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
const saveData = !!(navigator.connection && navigator.connection.saveData);

export function mountFilm(el) {
  const video = el.querySelector('video');
  const pan = el.querySelector('.film-pan');
  const canvas = el.querySelector('canvas');
  const theme = () => (document.documentElement.dataset.theme === 'light' ? 'light' : 'dark');
  let current = '';
  let visible = true;
  // the film eases toward the pointer instead of jumping to it: `aim` is where the pointer is, `pointer` where the film is
  let pointer = 0;
  let aim = 0;
  let lastT = 0;
  let raf = 0;

  // ---- video ----
  function load() {
    if (reduceMotion || saveData) return;
    const [lg, sm] = (el.dataset[theme()] || '').split('|');
    const src = innerWidth <= 800 && sm ? sm : lg;
    if (!src || src === current) return;
    current = src;
    el.classList.remove('is-playing');
    video.src = src;
    if (visible) video.play().catch(() => {});
  }
  video.addEventListener('playing', () => el.classList.add('is-playing'));
  const start = () => (window.requestIdleCallback ? requestIdleCallback(load, { timeout: 1500 }) : setTimeout(load, 200));
  if (document.readyState === 'complete') start();
  else addEventListener('load', start, { once: true });

  // ---- lantern glow: find where the lantern lands once the film is cropped to this header ----
  // data-geo-<theme> is "focusX,focusY,glowX,glowY,aspect", in percent of the film frame.
  function place() {
    const [fx, fy, gx, gy, ar] = (el.getAttribute('data-geo-' + theme()) || '').split(',').map(Number);
    const w = el.clientWidth;
    const h = el.clientHeight;
    if (!w || !h || !(ar > 0)) return;
    const pw = w * 1.06; // .film-pan is 3% larger on every side
    const ph = h * 1.06;
    const k = Math.max(pw / ar, ph); // object-fit: cover
    const dw = ar * k;
    const x = ((pw - dw) * fx + dw * gx) / 100 - w * 0.03;
    const y = ((ph - k) * fy + k * gy) / 100 - h * 0.03;
    // cropped out of this header: let the glow fall back to where the subject is
    const off = x < 0 || x > w || y < 0 || y > h;
    if (off) el.style.removeProperty('--gx');
    else el.style.setProperty('--gx', x.toFixed(1) + 'px');
    if (off) el.style.removeProperty('--gy');
    else el.style.setProperty('--gy', y.toFixed(1) + 'px');
  }

  // ---- motes: fireflies at night, drifting dust in daylight ----
  let motes = [];
  let size = [0, 0];
  function seed() {
    const w = el.clientWidth;
    const h = el.clientHeight;
    if (!w || !h) return;
    place();
    size = [w, h];
    canvas.width = w;
    canvas.height = h;
    const n = Math.max(8, Math.min(34, Math.round(w / 45)));
    motes = Array.from({ length: n }, () => ({
      x: Math.random() * w,
      y: h * (0.25 + Math.random() * 0.7),
      a: Math.random() * 6.283,
      sp: 0.3 + Math.random() * 0.8,
      amp: 10 + Math.random() * 30,
      r: 1 + Math.random() * 1.6,
      teal: Math.random() < 0.25,
    }));
  }
  function draw(t) {
    const [w, h] = size;
    if (!w) return;
    const g = canvas.getContext('2d');
    g.clearRect(0, 0, w, h);
    const dark = theme() === 'dark';
    g.globalCompositeOperation = dark ? 'lighter' : 'source-over';
    for (const m of motes) {
      let x, y, al, rgb;
      if (dark) {
        x = m.x + Math.sin(t * m.sp * 0.5 + m.a) * m.amp;
        y = m.y + Math.cos(t * m.sp * 0.37 + m.a * 2) * m.amp * 0.6;
        al = Math.max(0, Math.sin(t * m.sp * 1.4 + m.a * 3));
        rgb = m.teal ? '110,240,210' : '255,206,120';
      } else {
        x = (((m.x + t * m.sp * 7 + Math.sin(t * m.sp + m.a) * m.amp) % w) + w) % w;
        y = (((m.y - t * m.sp * 4) % h) + h) % h;
        al = 0.35 + 0.3 * Math.sin(t * m.sp + m.a);
        rgb = '255,244,214';
      }
      const rad = m.r * (dark ? 9 : 5);
      const grad = g.createRadialGradient(x, y, 0, x, y, rad);
      grad.addColorStop(0, `rgba(${rgb},${(dark ? 0.9 : 0.7) * al})`);
      grad.addColorStop(0.25, `rgba(${rgb},${0.35 * al})`);
      grad.addColorStop(1, `rgba(${rgb},0)`);
      g.fillStyle = grad;
      g.fillRect(x - rad, y - rad, rad * 2, rad * 2);
    }
    if (!reduceMotion) {
      const py = Math.min(scrollY * 0.06, h * 0.025);
      // about a third of a second to catch up, the same at any frame rate; at most 0.6% of the width either way
      const dt = Math.min(Math.max(t - lastT, 0), 0.1);
      pointer += (aim - pointer) * (1 - Math.exp(-dt * 3));
      lastT = t;
      pan.style.transform = `translate3d(${(-pointer * 0.6).toFixed(3)}%,${py.toFixed(1)}px,0)`;
    }
  }
  function loop(now) {
    raf = 0;
    if (!visible || document.hidden) return;
    draw(now / 1000);
    if (!reduceMotion) raf = requestAnimationFrame(loop);
  }
  const kick = () => {
    if (!raf) raf = requestAnimationFrame(loop);
  };

  seed();
  draw(0);
  let resizeTimer = 0;
  new ResizeObserver(() => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => {
      seed();
      load();
      kick();
    }, 150);
  }).observe(el);
  new IntersectionObserver(([e]) => {
    visible = e.isIntersecting;
    if (visible) {
      if (current) video.play().catch(() => {});
      kick();
    } else video.pause();
  }).observe(el);
  document.addEventListener('visibilitychange', kick);
  addEventListener('themechange', () => {
    place();
    load();
    kick();
  });
  addEventListener('pointermove', (e) => {
    aim = (e.clientX / innerWidth) * 2 - 1;
  }, { passive: true });
}
