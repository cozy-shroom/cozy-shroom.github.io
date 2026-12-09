// The parallax valley behind page headers: pixel layers from pixel.js, with
// smooth glow drawn on top (the same idea the games use: crisp pixels, soft light).
import { scene, giantShroom, rng } from './pixel.js';

const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

function gridCanvas(grid) {
  const c = document.createElement('canvas');
  c.width = grid.w;
  c.height = grid.h;
  c.getContext('2d').putImageData(new ImageData(grid.toRGBA(), grid.w, grid.h), 0, 0);
  return c;
}

export function mountScene(el) {
  const seed = Number(el.dataset.seed || 11);
  let st = null;
  let pointer = 0;
  let visible = true;
  let raf = 0;

  function build(force) {
    const cw = el.clientWidth;
    const ch = el.clientHeight;
    if (!cw || !ch) return;
    const theme = document.documentElement.dataset.theme === 'light' ? 'light' : 'dark';
    if (!force && st && st.cw === cw && st.ch === ch && st.theme === theme) return;
    const scale = Math.max(2, Math.round(ch / 200));
    const W = Math.ceil(cw / scale);
    const H = Math.ceil(ch / scale);
    const M = 16;
    const sc = scene(W, H, theme, seed, M);
    el.querySelectorAll('canvas').forEach((c) => c.remove());

    const layers = [];
    const place = (c, depth, x = 0, y = 0) => {
      c.className = 'scene-layer';
      c.style.width = c.width * scale + 'px';
      c.style.height = c.height * scale + 'px';
      c.style.left = (x - M) * scale + 'px';
      c.style.top = y * scale + 'px';
      el.appendChild(c);
      layers.push({ c, depth });
    };

    const frames = new Map();
    const frame = (breath, blink, look) => {
      const key = `${breath}${blink}${look}`;
      if (!frames.has(key)) frames.set(key, giantShroom(sc, theme, { breath, blink, look }));
      return frames.get(key);
    };
    const base = frame(0, 0, 0);
    const gx = sc.anchors.giant.x - base.anchors.cx;
    const gy = sc.anchors.giant.footY - base.anchors.feet;
    let giantCanvas = null;

    for (const l of sc.layers) {
      if (l.id === 'mid') {
        giantCanvas = gridCanvas(base.grid);
        place(giantCanvas, 0.22, gx, gy);
      }
      place(gridCanvas(l.grid), l.depth);
    }

    const glow = document.createElement('canvas');
    glow.className = 'scene-glow';
    glow.width = cw;
    glow.height = ch;
    el.appendChild(glow);

    const r = rng(seed + 5);
    const motes = Array.from({ length: Math.round(W / (theme === 'dark' ? 9 : 14)) }, () => ({
      x: r() * W,
      y: H * (0.3 + r() * 0.62),
      a: r() * 6.283,
      sp: 0.3 + r() * 0.8,
      amp: 3 + r() * 10,
      hue: r(),
    }));

    st = { cw, ch, sc, scale, W, H, M, theme, layers, glow, motes, frame, base, giantCanvas, gx, gy, key: '000', nextBlink: 2, blinkUntil: 0 };
    draw(performance.now() / 1000);
  }

  function offsets(depth) {
    const s = st.scale;
    const x = reduceMotion ? 0 : -pointer * depth * st.M * s;
    const y = reduceMotion ? 0 : Math.min(scrollY, el.offsetHeight) * (1 - depth) * 0.45;
    return [x, y];
  }

  function halo(g, x, y, rad, rgbStr, alpha) {
    const grad = g.createRadialGradient(x, y, 0, x, y, rad);
    grad.addColorStop(0, `rgba(${rgbStr},${alpha})`);
    grad.addColorStop(1, `rgba(${rgbStr},0)`);
    g.fillStyle = grad;
    g.fillRect(x - rad, y - rad, rad * 2, rad * 2);
  }

  function draw(t) {
    if (!st) return;
    const { sc, scale: s, M, theme } = st;
    for (const l of st.layers) {
      const [x, y] = offsets(l.depth);
      l.c.style.transform = `translate3d(${Math.round(x)}px,${Math.round(y)}px,0)`;
    }

    // the giant: breathe, blink, glance at the pointer
    if (t > st.nextBlink) {
      st.blinkUntil = t + 0.16;
      st.nextBlink = t + 2.5 + Math.random() * 4;
    }
    const breath = reduceMotion ? 0 : Math.floor(t / 1.6) % 2;
    const blink = t < st.blinkUntil ? 1 : 0;
    const look = pointer < -0.25 ? -1 : pointer > 0.6 ? 1 : 0;
    const key = `${breath}${blink}${look}`;
    if (key !== st.key) {
      st.key = key;
      const f = st.frame(breath, blink, look);
      st.giantCanvas.getContext('2d').putImageData(new ImageData(f.grid.toRGBA(), f.grid.w, f.grid.h), 0, 0);
    }

    const g = st.glow.getContext('2d');
    g.clearRect(0, 0, st.glow.width, st.glow.height);
    const dark = theme === 'dark';
    g.globalCompositeOperation = dark ? 'lighter' : 'source-over';
    const at = (x, y, depth) => {
      const [ox, oy] = offsets(depth);
      return [(x - M) * s + ox, y * s + oy];
    };
    const pulse = (speed, phase = 0) => 0.5 + 0.5 * Math.sin(t * speed + phase);

    const m = sc.anchors.moon;
    const [mx, my] = at(m.x, m.y, 0.06);
    halo(g, mx, my, m.r * s * 3.2, dark ? '255,170,70' : '255,246,214', (dark ? 0.2 : 0.42) + 0.05 * pulse(0.5));

    const a = st.base.anchors;
    if (a.lantern) {
      const [lx, ly] = at(st.gx + a.lantern.x, st.gy + a.lantern.y, 0.22);
      const flick = 0.75 + 0.15 * pulse(7) + 0.1 * pulse(13, 2);
      halo(g, lx, ly, sc.anchors.giant.size * s * 1.5, '255,196,96', (dark ? 0.5 : 0.28) * flick);
    }
    if (dark) {
      sc.anchors.windows.forEach((w, i) => {
        const [wx, wy] = at(w.x, w.y, 0.26);
        halo(g, wx, wy, s * 4, '255,200,100', 0.22 + 0.08 * pulse(1.3, i));
      });
    }
    sc.anchors.glowcaps.forEach((c, i) => {
      const [x, y] = at(c.x, c.y, 0.5);
      halo(g, x, y, s * (6 + c.r * 2), '90,235,205', (dark ? 0.2 : 0.1) + (dark ? 0.2 : 0.08) * pulse(1.1, i * 1.7));
    });

    // fireflies at night, drifting leaves at dusk
    for (const mo of st.motes) {
      const tt = reduceMotion ? 0 : t;
      if (dark) {
        const x = mo.x + Math.sin(tt * mo.sp * 0.5 + mo.a) * mo.amp;
        const y = mo.y + Math.cos(tt * mo.sp * 0.37 + mo.a * 2) * mo.amp * 0.6;
        const [px, py] = at(x + M, y, 0.4);
        const al = Math.max(0, Math.sin(tt * mo.sp * 1.4 + mo.a * 3));
        halo(g, px, py, s * 5, '255,214,120', 0.4 * al);
        g.fillStyle = `rgba(255,240,190,${al})`;
        g.fillRect(Math.round(px / s) * s, Math.round(py / s) * s, s, s);
      } else {
        const fall = (mo.y + tt * mo.sp * 9) % (st.H * 1.05);
        const x = ((mo.x - tt * mo.sp * 5 + Math.sin(tt * mo.sp + mo.a) * mo.amp) % st.W + st.W) % st.W;
        const [px, py] = at(x + M, fall, 0.6);
        g.fillStyle = mo.hue < 0.4 ? '#c8562e' : mo.hue < 0.75 ? '#e08a2c' : '#8f2f3a';
        g.fillRect(Math.round(px / s) * s, Math.round(py / s) * s, s * 2, s);
      }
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

  build();
  let resizeTimer = 0;
  new ResizeObserver(() => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => {
      build();
      kick();
    }, 120);
  }).observe(el);
  new IntersectionObserver(([e]) => {
    visible = e.isIntersecting;
    if (visible) kick();
  }).observe(el);
  document.addEventListener('visibilitychange', kick);
  addEventListener('themechange', () => {
    build();
    kick();
  });
  addEventListener('pointermove', (e) => {
    pointer = (e.clientX / innerWidth) * 2 - 1;
    if (reduceMotion) draw(0);
  }, { passive: true });
  addEventListener('scroll', () => reduceMotion && draw(0), { passive: true });
}
