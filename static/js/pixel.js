// Procedural pixel art for Cozy Shroom Games.
// Shared by the site (browser) and the build (node), so it only touches plain
// arrays: no canvas, no DOM. Colours are #rrggbb strings, null is transparent.

export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
const bayer = (x, y) => BAYER[(y & 3) * 4 + (x & 3)] / 16;

const rgbCache = new Map();
export function rgb(hex) {
  let v = rgbCache.get(hex);
  if (!v) {
    const n = parseInt(hex.slice(1), 16);
    v = [(n >> 16) & 255, (n >> 8) & 255, n & 255];
    rgbCache.set(hex, v);
  }
  return v;
}

export class Grid {
  constructor(w, h, fill = null) {
    this.w = w;
    this.h = h;
    this.px = new Array(w * h).fill(fill);
  }
  get(x, y) {
    return x < 0 || y < 0 || x >= this.w || y >= this.h ? null : this.px[y * this.w + x];
  }
  set(x, y, c) {
    x = Math.round(x);
    y = Math.round(y);
    if (x >= 0 && y >= 0 && x < this.w && y < this.h) this.px[y * this.w + x] = c;
  }
  rect(x, y, w, h, c) {
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.set(x + i, y + j, c);
  }
  disc(cx, cy, r, c, squash = 1) {
    for (let j = -r; j <= r; j++)
      for (let i = -r; i <= r; i++)
        if (i * i + j * j * squash <= r * r + r * 0.6) this.set(cx + i, cy + j, c);
  }
  line(x0, y0, x1, y1, th, c) {
    const n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0)));
    const o = Math.floor(th / 2);
    for (let i = 0; i <= n; i++) {
      const x = Math.round(x0 + ((x1 - x0) * i) / n);
      const y = Math.round(y0 + ((y1 - y0) * i) / n);
      this.rect(x - o, y - o, th, th, c);
    }
  }
  blit(src, dx, dy) {
    for (let y = 0; y < src.h; y++)
      for (let x = 0; x < src.w; x++) {
        const c = src.px[y * src.w + x];
        if (c) this.set(dx + x, dy + y, c);
      }
  }
  outlined(color) {
    const out = new Grid(this.w, this.h);
    for (let y = 0; y < this.h; y++)
      for (let x = 0; x < this.w; x++) {
        const c = this.get(x, y);
        if (c) out.set(x, y, c);
        else if (this.get(x - 1, y) || this.get(x + 1, y) || this.get(x, y - 1) || this.get(x, y + 1))
          out.set(x, y, color);
      }
    return out;
  }
  // RGBA bytes, optionally scaled up by a whole number.
  toRGBA(scale = 1) {
    const W = this.w * scale;
    const out = new Uint8ClampedArray(W * this.h * scale * 4);
    for (let y = 0; y < this.h; y++)
      for (let x = 0; x < this.w; x++) {
        const c = this.px[y * this.w + x];
        if (!c) continue;
        const [r, g, b] = rgb(c);
        for (let j = 0; j < scale; j++)
          for (let i = 0; i < scale; i++) {
            const o = ((y * scale + j) * W + x * scale + i) * 4;
            out[o] = r;
            out[o + 1] = g;
            out[o + 2] = b;
            out[o + 3] = 255;
          }
      }
    return out;
  }
  toSVG() {
    let rects = '';
    for (let y = 0; y < this.h; y++) {
      let x = 0;
      while (x < this.w) {
        const c = this.px[y * this.w + x];
        if (!c) {
          x++;
          continue;
        }
        let n = 1;
        while (x + n < this.w && this.px[y * this.w + x + n] === c) n++;
        rects += `<rect x="${x}" y="${y}" width="${n}" height="1" fill="${c}"/>`;
        x += n;
      }
    }
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${this.w} ${this.h}" shape-rendering="crispEdges">${rects}</svg>`;
  }
}

// Cap colourways: [shadow, mid, highlight], spot, spot shadow.
export const CAPS = {
  red: { c: ['#7a1f2e', '#b8323a', '#e2604c'], spot: '#f6ead0', spotLo: '#d9c4a4' },
  teal: { c: ['#126a6e', '#22b3a4', '#7df0d2'], spot: '#e9fff6', spotLo: '#a8ecd6' },
  violet: { c: ['#3e2468', '#6d3fa3', '#a877d8'], spot: '#f0dcff', spotLo: '#c9a8e6' },
  amber: { c: ['#8a4312', '#d07a1e', '#f6b443'], spot: '#fff1c9', spotLo: '#e6cf98' },
  moss: { c: ['#2f4a2a', '#56803e', '#93b85a'], spot: '#eef3c8', spotLo: '#c6d39a' },
  rose: { c: ['#7a1440', '#d81f6a', '#ff6aa0'], spot: '#ffe6f0', spotLo: '#f0b4cc' },
  sky: { c: ['#1f4f8a', '#3d8fd6', '#8fd0ff'], spot: '#f2fbff', spotLo: '#c2e0f2' },
  bile: { c: ['#4a4a12', '#8a9a1c', '#c8d84a'], spot: '#f7f6d2', spotLo: '#d6d39c' },
};
const STALK = ['#b39c7e', '#dccba9', '#f3e8d2'];

// The mushroom person. `size` is half the cap width in pixels; everything else
// scales from it, so the same code draws the corner buddy and the giant.
export function shroom(o = {}) {
  const s = o.size ?? 12;
  const cap = o.cap ?? CAPS.red;
  const breath = o.breath ? 1 : 0;
  const look = o.look ?? 0;
  const face = o.face ?? true;
  const limbs = o.limbs ?? true;
  const lantern = (o.lantern ?? true) && limbs;
  const r = rng(o.seed ?? 7);

  const ry = Math.max(3, Math.round(s * 0.74));
  const bh = Math.max(3, Math.round(s * (face ? 0.95 : 0.7)));
  const pad = o.sprouts ? 5 : 2;
  const arm = limbs ? Math.round(s * 0.5) + 3 : 0;
  const W = s * 2 + 1 + pad * 2 + arm * 2;
  const H = ry + bh + pad * 2 + 1;
  const g = new Grid(W, H);
  const cx = (W - 1) >> 1;
  const top = pad + breath;
  const capH = ry - breath;
  const brim = top + capH; // first row under the cap

  // cap: a squarish dome, lit from the upper left
  const isCap = new Set();
  for (let i = 0; i < capH; i++) {
    const t = (i + 0.5) / capH;
    const hw = Math.round(s * Math.pow(1 - Math.pow(1 - t, 2.2), 1 / 2.2));
    for (let dx = -hw; dx <= hw; dx++) {
      const nx = hw ? dx / hw : 0;
      let v = nx * 0.55 + t * 0.75 - 0.28;
      if (i === capH - 1) v = 1;
      const d = (bayer(cx + dx, top + i) - 0.5) * 0.16;
      const c = v + d < 0.02 ? cap.c[2] : v + d < 0.72 ? cap.c[1] : cap.c[0];
      g.set(cx + dx, top + i, c);
      isCap.add((top + i) * W + cx + dx);
    }
  }
  // spots
  const spots = 4 + Math.floor(r() * 3) + Math.floor(s / 10);
  for (let k = 0; k < spots; k++) {
    const px = cx + Math.round((r() * 2 - 1) * s * 0.78);
    const py = top + 1 + Math.round(r() * capH * 0.72);
    const rad = Math.max(0, Math.round(s * (0.05 + r() * 0.09)));
    for (let j = -rad; j <= rad; j++)
      for (let i = -rad - 1; i <= rad + 1; i++) {
        if (i * i * 0.6 + j * j > rad * rad + 0.5) continue;
        const x = px + i;
        const y = py + j;
        if (!isCap.has(y * W + x)) continue;
        g.set(x, y, rad > 1 && (j === rad || i >= rad) ? cap.spotLo : cap.spot);
      }
  }
  // gills under the brim
  for (let dx = -(s - 2); dx <= s - 2; dx++) g.set(cx + dx, brim, dx & 1 ? '#a8916f' : '#cdb893');

  // body: a pear-shaped stalk
  const half = (j) => {
    const base = s * (face ? 0.5 : 0.28);
    let hw = Math.round(base * (0.8 + 0.22 * Math.pow(j / Math.max(1, bh - 1), 1.3)));
    if (j === bh - 1 && hw > 1) hw--;
    return Math.max(face ? 1 : 0, hw);
  };
  const shadeRows = Math.max(1, Math.round(s * 0.12));
  for (let j = 0; j < bh; j++) {
    const hw = half(j);
    for (let dx = -hw; dx <= hw; dx++) {
      const nx = hw ? dx / hw : 0;
      let c = nx > 0.45 ? STALK[0] : nx < -0.55 ? STALK[2] : STALK[1];
      if (j < shadeRows) c = STALK[0];
      g.set(cx + dx, brim + j, c);
    }
  }

  const anchors = { cx, top, brim, feet: brim + bh, eyes: [], lantern: null };

  if (limbs) {
    const footW = Math.max(2, Math.round(s * 0.3));
    const footDx = Math.max(1, Math.round(s * 0.26));
    for (const side of [-1, 1])
      g.rect(cx + side * footDx - (footW >> 1), brim + bh, footW, 1, STALK[0]);
    const armY = brim + Math.round(bh * 0.36);
    const th = Math.max(1, Math.round(s / 10));
    const hang = Math.max(2, Math.round(bh * 0.3));
    const hwArm = half(Math.round(bh * 0.36));
    // left arm hangs
    g.rect(cx - hwArm - th, armY, th, hang, STALK[1]);
    if (lantern) {
      const len = Math.round(s * 0.35) + 1;
      g.rect(cx + hwArm + 1, armY, len, th, STALK[0]);
      let lw = Math.max(3, Math.round(s * 0.28));
      if (!(lw & 1)) lw++;
      const lh = lw + 1;
      const lx = cx + hwArm + len - (lw >> 1);
      const ly = armY + th + 1;
      g.rect(lx + (lw >> 1), armY + th, 1, 1, '#3b2a20');
      g.rect(lx, ly, lw, lh, '#3b2a20');
      g.rect(lx + 1, ly + 1, lw - 2, lh - 2, '#ffd27a');
      if (lw >= 5) g.rect(lx + 2, ly + 2, lw - 4, lh - 4, '#fff3c4');
      anchors.lantern = { x: lx + lw / 2, y: ly + lh / 2 };
    } else {
      g.rect(cx + hwArm + 1, armY, th, hang, STALK[0]);
    }
  }

  if (face) {
    const ew = Math.max(1, Math.round(s / 9));
    const eh = ew + (s >= 8 ? 1 : 0);
    const eyeY = brim + Math.max(shadeRows + 1, Math.round(bh * 0.3));
    const eyeDx = Math.max(2, Math.round(s * 0.24));
    const shift = look * Math.max(1, ew >> 1);
    const eyeCol = o.glowEyes ? '#ffd98a' : '#22172a';
    for (const side of [-1, 1]) {
      const ex = cx + side * eyeDx - (side < 0 ? ew - 1 : 0) + shift;
      if (o.blink) g.rect(ex, eyeY + eh - 1, ew, 1, '#7a644f');
      else {
        g.rect(ex, eyeY, ew, eh, eyeCol);
        if (ew >= 2 && !o.glowEyes) g.set(ex, eyeY, '#ffffff');
      }
      anchors.eyes.push({ x: ex + ew / 2, y: eyeY + eh / 2 });
      if (s >= 7) g.rect(side < 0 ? ex - ew - 1 : ex + ew + 1, eyeY + eh, ew, Math.max(1, ew >> 1), '#e3a08f');
    }
    const mw = Math.max(2, Math.round(s * 0.16));
    const my = eyeY + eh + Math.max(1, Math.round(s * 0.1));
    const mx = cx - (mw >> 1) + shift;
    g.rect(mx, my, mw, 1, '#7a5f4c');
    if (mw >= 4) {
      g.set(mx - 1, my - 1, '#7a5f4c');
      g.set(mx + mw, my - 1, '#7a5f4c');
    }
  }

  // tiny glowcaps growing on the big ones
  if (o.sprouts && s >= 16) {
    for (let k = 0; k < 3; k++) {
      const dx = Math.round((k - 1) * s * 0.55 + (r() - 0.5) * s * 0.3);
      let y = top;
      while (y < brim && !isCap.has(y * W + cx + dx)) y++;
      if (y < 3) continue;
      g.rect(cx + dx, y - 2, 1, 3, STALK[1]);
      g.rect(cx + dx - 1, y - 3, 3, 1, CAPS.teal.c[1]);
      g.set(cx + dx, y - 4, CAPS.teal.c[2]);
    }
  }

  const grid = o.outline === null ? g : g.outlined(o.outline ?? '#1a1220');
  return { grid, anchors, w: W, h: H };
}

export const PALETTES = {
  dark: {
    sky: ['#0c0a1d', '#141130', '#211846', '#37205c', '#57296b', '#7c386f'],
    star: ['#fff6d8', '#8f86b8'],
    orb: ['#d47c1e', '#f4a52a', '#ffd35a'],
    craters: true,
    cloud: ['#6a3a7a', '#4a2a66'],
    far: '#2a3768',
    farTree: '#222d58',
    mid: '#1c2148',
    midTree: '#161a3b',
    house: '#11122c',
    window: '#ffcf6b',
    near: '#120f26',
    stone: '#2c2a4a',
    tree: '#0a0814',
    outline: '#0d0916',
  },
  light: {
    sky: ['#8ea6c8', '#b3b0cc', '#dcb9be', '#f1c3a2', '#f7d39c', '#f9e1ad'],
    star: null,
    orb: ['#fbe7b0', '#fff3cf', '#fffbe8'],
    craters: false,
    cloud: ['#fdeeda', '#eec3b2'],
    far: '#c08ea0',
    farTree: '#ab7a92',
    mid: '#8a5c79',
    midTree: '#764b69',
    house: '#5b3a57',
    window: '#ffe08a',
    near: '#3b2a45',
    stone: '#6a5470',
    tree: '#2a1c33',
    outline: '#2a1a2c',
  },
};

function pine(g, x, y, h, c) {
  g.rect(x, y - 1, 1, 2, c);
  for (let i = 0; i < h; i++) {
    const hw = Math.floor((i * 0.55) % 3) + Math.floor(i / 3);
    g.rect(x - hw, y - h + i, hw * 2 + 1, 1, c);
  }
}

function bareTree(g, x, y, ang, len, th, depth, r, c) {
  const x2 = x + Math.cos(ang) * len;
  const y2 = y + Math.sin(ang) * len;
  g.line(x, y, x2, y2, th, c);
  if (depth <= 0 || len < 3) return;
  const n = depth > 3 ? 2 : 2 + (r() < 0.3 ? 1 : 0);
  for (let i = 0; i < n; i++) {
    // fan the children out to either side, and keep them reaching upward
    const side = n === 1 ? 0 : (i / (n - 1)) * 2 - 1;
    let a = ang + side * (0.35 + r() * 0.3) + (r() - 0.5) * 0.25;
    a = Math.max(-Math.PI + 0.25, Math.min(-0.25, a));
    bareTree(g, x2, y2, a, len * (0.6 + r() * 0.16), Math.max(1, th - 1), depth - 1, r, c);
  }
}

// The night (or dusk) valley as separate layers, back to front, so the site
// can slide them for parallax. `margin` adds spare pixels left and right.
export function scene(W, H, theme = 'dark', seed = 11, margin = 0) {
  const p = PALETTES[theme];
  const FW = W + margin * 2;
  const r = rng(seed);
  const ph = Array.from({ length: 6 }, () => r() * 6.283);
  const narrow = W < 150;

  const yFar = (x) => H * 0.6 + Math.sin(x * 0.013 + ph[0]) * H * 0.05 + Math.sin(x * 0.041 + ph[1]) * H * 0.02;
  const yMid = (x) => H * 0.71 + Math.sin(x * 0.021 + ph[2]) * H * 0.035 + Math.sin(x * 0.063 + ph[3]) * H * 0.012;
  const yNear = (x) => H * 0.89 + Math.sin(x * 0.03 + ph[4]) * H * 0.012;

  // sky
  const sky = new Grid(FW, H);
  const n = p.sky.length;
  for (let y = 0; y < H; y++) {
    const f = Math.min(n - 1.001, (y / (H * 0.74)) * (n - 1));
    const i = Math.floor(f);
    const frac = f - i;
    for (let x = 0; x < FW; x++) sky.px[y * FW + x] = frac > 0.5 && bayer(x, y) < (frac - 0.5) * 2 ? p.sky[i + 1] : p.sky[i];
  }
  if (p.star) {
    const count = Math.round((FW * H) / 420);
    for (let k = 0; k < count; k++) {
      const x = Math.floor(r() * FW);
      const y = Math.floor(r() * H * 0.62);
      const big = r() < 0.06;
      sky.set(x, y, p.star[r() < 0.45 ? 0 : 1]);
      if (big) for (const [i, j] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) sky.set(x + i, y + j, p.star[1]);
    }
  }

  // moon or sun, and clouds
  const orb = new Grid(FW, H);
  const moon = {
    x: Math.round(margin + W * (narrow ? 0.72 : W > 260 ? 0.8 : 0.74)),
    y: Math.round(H * (narrow ? 0.46 : 0.33)),
    r: Math.round(Math.min(H * 0.15, W * 0.2)),
  };
  for (let j = -moon.r; j <= moon.r; j++)
    for (let i = -moon.r; i <= moon.r; i++) {
      if (i * i + j * j > moon.r * moon.r) continue;
      const lit = (i + moon.r * 0.3) ** 2 + (j + moon.r * 0.3) ** 2 < (moon.r * 0.75) ** 2;
      const dim = (i - moon.r * 0.15) ** 2 + (j - moon.r * 0.15) ** 2 > (moon.r * 0.95) ** 2;
      const b = bayer(moon.x + i, moon.y + j);
      orb.set(moon.x + i, moon.y + j, dim && b < 0.6 ? p.orb[0] : lit && b < 0.8 ? p.orb[2] : p.orb[1]);
    }
  if (p.craters)
    for (let k = 0; k < 7; k++) {
      const a = r() * 6.283;
      const d = r() * moon.r * 0.7;
      orb.disc(Math.round(moon.x + Math.cos(a) * d), Math.round(moon.y + Math.sin(a) * d), Math.round(1 + r() * moon.r * 0.12), p.orb[0], 1.4);
    }
  const clouds = narrow ? 3 : 6;
  for (let k = 0; k < clouds; k++) {
    const cx = Math.floor(r() * FW);
    const cy = Math.floor(H * (0.12 + r() * 0.42));
    const blobs = 3 + Math.floor(r() * 3);
    for (let b = 0; b < blobs; b++) {
      const bw = Math.round(6 + r() * 14);
      const bx = cx + Math.round((r() - 0.5) * 26);
      const by = cy + Math.round((r() - 0.5) * 3);
      orb.rect(bx - bw, by, bw * 2, 2, p.cloud[0]);
      orb.rect(bx - bw + 2, by - 1, bw * 2 - 4, 1, p.cloud[0]);
      orb.rect(bx - bw + 1, by + 2, bw * 2 - 3, 1, p.cloud[1]);
    }
  }

  // far hills with a pine line
  const far = new Grid(FW, H);
  for (let x = 0; x < FW; x++) far.rect(x, Math.round(yFar(x)), 1, H, p.far);
  for (let x = 2; x < FW; x += 3 + Math.floor(r() * 7)) pine(far, x, Math.round(yFar(x)) + 1, 4 + Math.floor(r() * 6), p.farTree);

  // the giant sits between the far and mid hills
  const size = Math.round(Math.min(H * 0.19, W * 0.2));
  const sx = Math.round(margin + W * (narrow ? 0.6 : W > 260 ? 0.72 : 0.66));
  const giant = { x: sx, footY: Math.round(yMid(sx) + size * 0.1), size };

  // mid hills: pines, a few lit houses
  const mid = new Grid(FW, H);
  for (let x = 0; x < FW; x++) mid.rect(x, Math.round(yMid(x)), 1, H, p.mid);
  for (let x = 4; x < FW; x += 5 + Math.floor(r() * 12)) {
    if (Math.abs(x - sx) < size * 1.1) continue;
    pine(mid, x, Math.round(yMid(x)) + 1, 6 + Math.floor(r() * 8), p.midTree);
  }
  const windows = [];
  for (let x = 14; x < FW - 14; x += 22 + Math.floor(r() * 30)) {
    if (Math.abs(x - sx) < size * 1.3) continue;
    const w = 6 + Math.floor(r() * 4);
    const h = 4 + Math.floor(r() * 3);
    const y = Math.round(yMid(x + w / 2)) + 2;
    mid.rect(x, y - h, w, h, p.house);
    for (let i = 0; i <= w / 2 + 1; i++) mid.rect(x - 1 + i, y - h - 1 - i, w + 2 - i * 2, 1, p.house);
    const wx = x + 1 + Math.floor(r() * (w - 3));
    mid.rect(wx, y - h + 1, 1, 2, p.window);
    windows.push({ x: wx + 0.5, y: y - h + 2 });
    if (w > 7) {
      mid.rect(wx + 3, y - h + 1, 1, 2, p.window);
      windows.push({ x: wx + 3.5, y: y - h + 2 });
    }
  }

  // near ground: grass, stones, glowcaps
  const near = new Grid(FW, H);
  for (let x = 0; x < FW; x++) {
    const y = Math.round(yNear(x));
    near.rect(x, y, 1, H, p.near);
    if (r() < 0.3) near.rect(x, y - 1 - Math.floor(r() * 2), 1, 2, p.near);
  }
  for (let k = 0; k < (narrow ? 1 : 3); k++) {
    const x = Math.floor(r() * (FW - 10)) + 3;
    const y = Math.round(yNear(x)) + 1;
    near.rect(x, y - 6, 5, 6, p.stone);
    near.rect(x + 1, y - 7, 3, 1, p.stone);
    near.rect(x + 2, y - 5, 1, 3, p.near);
    near.rect(x + 1, y - 4, 3, 1, p.near);
  }
  const glowcaps = [];
  const capCount = Math.round(FW / 24);
  for (let k = 0; k < capCount; k++) {
    const x = Math.floor(r() * (FW - 12)) + 6;
    const sz = 2 + Math.floor(r() * 3);
    const s = shroom({ size: sz, cap: CAPS.teal, face: false, limbs: false, outline: null, seed: 100 + k });
    const y = Math.round(yNear(x)) + 1;
    near.blit(s.grid, x - s.anchors.cx, y - s.anchors.feet);
    glowcaps.push({ x, y: y - s.anchors.feet + s.anchors.top + 1, r: sz });
  }

  // bare trees framing the view
  const trees = new Grid(FW, H);
  bareTree(trees, margin + W * 0.03, H, -Math.PI / 2 + 0.1, H * 0.3, narrow ? 3 : 5, 5, r, p.tree);
  if (!narrow) bareTree(trees, margin + W * 0.985, H, -Math.PI / 2 - 0.12, H * 0.36, 5, 5, r, p.tree);

  return {
    W,
    H,
    FW,
    margin,
    palette: p,
    layers: [
      { id: 'sky', grid: sky, depth: 0 },
      { id: 'orb', grid: orb, depth: 0.06 },
      { id: 'far', grid: far, depth: 0.14 },
      { id: 'mid', grid: mid, depth: 0.26 },
      { id: 'near', grid: near, depth: 0.5 },
      { id: 'trees', grid: trees, depth: 0.8 },
    ],
    anchors: { moon, giant, glowcaps, windows },
  };
}

export function giantShroom(sc, theme, frame = {}) {
  return shroom({
    size: sc.anchors.giant.size,
    cap: CAPS.red,
    seed: 23,
    sprouts: true,
    outline: sc.palette.outline,
    ...frame,
  });
}

// Everything flattened into one picture (used for social images and stills).
export function still(W, H, theme = 'dark', seed = 11) {
  const sc = scene(W, H, theme, seed, 0);
  const out = new Grid(W, H);
  const g = giantShroom(sc, theme);
  for (const l of sc.layers) {
    if (l.id === 'mid') out.blit(g.grid, sc.anchors.giant.x - g.anchors.cx, sc.anchors.giant.footY - g.anchors.feet);
    out.blit(l.grid, 0, 0);
  }
  return out;
}
