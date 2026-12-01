// Living fishtank: a cozy 8-bit aquarium with a 90s screensaver soul.
// Everything is drawn on a tiny low-res canvas and scaled up with hard pixels.
import './style.css';

const app = document.querySelector<HTMLElement>('#app');
if (app === null) throw new Error('Missing #app in index.html');

// ---------- DOM ----------
const canvas = document.createElement('canvas');
const ctx = canvas.getContext('2d')!;
app.append(canvas);

const bar = document.createElement('header');
bar.className = 'bar';
bar.innerHTML = '<span class="title">FISHTANK.EXE</span>';
const lampBtn = document.createElement('button');
lampBtn.type = 'button';
lampBtn.textContent = 'LAMP: ON';
const sndBtn = document.createElement('button');
sndBtn.type = 'button';
sndBtn.textContent = 'SND: ON';
bar.append(lampBtn, sndBtn);

const hint = document.createElement('p');
hint.className = 'hint';
hint.textContent = 'CLICK TO FEED';

const status = document.createElement('footer');
status.className = 'status';

const crt = document.createElement('div');
crt.className = 'crt';

app.append(bar, hint, status, crt);

// ---------- helpers ----------
const rand = (a: number, b: number): number => a + Math.random() * (b - a);
const clamp = (v: number, a: number, b: number): number => Math.max(a, Math.min(b, v));
const TAU = Math.PI * 2;
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v + 0.5) / 16);
const bayer = (x: number, y: number): number => BAYER[(y & 3) * 4 + (x & 3)]!;

const INK = '#0c1424';
const WATER = ['#5cd0d8', '#38aac8', '#2888b8', '#1e68a0', '#164c80', '#0e3260', '#0a2044'];
const SAND = ['#f0d890', '#d8b060', '#b08840', '#88602c', '#5c3c1c'];
const ROCK = ['#a8b0b8', '#788090', '#505868', '#343848'];
const PLANT = ['#143c1c', '#1e6428', '#3c9a34', '#7cd048', '#bcf070'];

// ---------- pixel sprites ----------
// A sprite is built from a function that returns a colour for each pixel ('' = see-through hole,
// null = empty). An outline is added around the filled pixels, like hand-drawn 8-bit sprites.
type PixFn = (px: number, py: number, x: number, y: number) => string | null;

function buildSprite(w: number, h: number, fn: PixFn, outline: string | null = INK): HTMLCanvasElement {
  const grid: (string | null)[] = [];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) grid.push(fn(x + 0.5, y + 0.5, x, y));
  const at = (x: number, y: number): string | null =>
    x < 0 || y < 0 || x >= w || y >= h ? null : grid[y * w + x] ?? null;
  const c = document.createElement('canvas');
  c.width = w + 2;
  c.height = h + 2;
  const g = c.getContext('2d')!;
  for (let y = -1; y <= h; y++) {
    for (let x = -1; x <= w; x++) {
      const v = at(x, y);
      if (v) {
        g.fillStyle = v;
        g.fillRect(x + 1, y + 1, 1, 1);
      } else if (v === null && outline) {
        const n = [at(x - 1, y), at(x + 1, y), at(x, y - 1), at(x, y + 1)];
        if (n.some((q) => q)) {
          g.fillStyle = outline;
          g.fillRect(x + 1, y + 1, 1, 1);
        }
      }
    }
  }
  return c;
}

function flipped(src: HTMLCanvasElement): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = src.width;
  c.height = src.height;
  const g = c.getContext('2d')!;
  g.scale(-1, 1);
  g.drawImage(src, -src.width, 0);
  return c;
}

const ell = (px: number, py: number, cx: number, cy: number, rx: number, ry: number): boolean =>
  ((px - cx) / rx) ** 2 + ((py - cy) / ry) ** 2 <= 1;

type Species = 'tetra' | 'guppy' | 'goldie' | 'angel' | 'pleco';

// Each species: size and a pixel function given the tail frame (0/1) and a hue.
const SPRITES: Record<Species, { w: number; h: number; fn: (f: number, hue: number) => PixFn }> = {
  tetra: {
    w: 12, h: 5,
    fn: (f) => (px, py, x, y) => {
      if (x === 9 && y === 1) return '#101018';
      if (ell(px, py, 7.2, 2.5, 4.6, 2.2)) {
        if (py < 2) return '#38e8ff';
        if (py > 3 && px < 8.5) return '#ff3048';
        return '#d8e8f0';
      }
      const s = f ? 0.7 : -0.7;
      if (px > 0.5 && px < 3.4 && Math.abs(py - 2.5 - s) <= (3.4 - px) * 0.8 + 0.4) return '#98b0c0';
      return null;
    },
  },
  guppy: {
    w: 15, h: 7,
    fn: (f, hue) => (px, py, x, y) => {
      if (x === 12 && y === 2) return '#101018';
      if (ell(px, py, 10, 3.5, 4.6, 1.9)) {
        if (px < 8.5 && py < 4.5) return `hsl(${hue}, 85%, 60%)`;
        return py < 3 ? '#a0b4b0' : '#d8e4dc';
      }
      const s = f ? 0.8 : -0.4;
      if (px > 0.5 && px < 6.2 && Math.abs(py - 3.5 - s) <= (6.2 - px) * 0.62 + 0.3) {
        return x % 2 ? `hsl(${hue}, 90%, 55%)` : `hsl(${hue + 40}, 95%, 68%)`;
      }
      return null;
    },
  },
  goldie: {
    w: 18, h: 11,
    fn: (f) => (px, py, x, y) => {
      if (x === 14 && y === 4) return '#101018';
      if (x === 14 && y === 3) return '#fff4d0';
      if (ell(px, py, 10.6, 5.8, 6.4, 3.8)) {
        if (py < 3.6) return '#d84810';
        if (py < 6.6) return (x + y) % 4 === 0 ? '#ffa040' : '#ff7a1c';
        return '#ffd070';
      }
      // dorsal fin
      if (py > 0.5 && py < 2.4 && px > 7 + (2.4 - py) * 1.2 && px < 12.5) return '#ff9a3a';
      const s = f ? 1 : -0.6;
      if (px > 0.5 && px < 5.2 && Math.abs(py - 5.8 - s) <= (5.2 - px) * 1.05 + 0.6) {
        return (x + y) % 2 ? '#ff7020' : '#ffb458';
      }
      return null;
    },
  },
  angel: {
    w: 15, h: 19,
    fn: (f) => (px, py, x, y) => {
      if (x === 12 && y === 8) return '#101018';
      const dx = Math.abs(px - 9);
      const dy = Math.abs(py - 9.5);
      if ((dx / 5.4) ** 1.6 + (dy / 5.6) ** 1.6 <= 1) {
        if ((x >= 6 && x <= 6) || (x >= 9 && x <= 9) || x === 12) return '#3a3028';
        return py > 11 ? '#d8cca0' : '#f4ecd0';
      }
      // long trailing fins, dithered so they look see-through
      const back = 8.6 - (dy - 4) * 0.75;
      if (dy > 4 && dy < 9.2 && px > back - 3.2 && px < back + 0.4) return (x + y) % 2 ? '#e0d8b0' : '';
      const s = f ? 0.8 : -0.8;
      if (px > 0.5 && px < 4 && Math.abs(py - 9.5 - s) <= (4 - px) * 1.1 + 1) return (x + y) % 2 ? '#e0d8b0' : '';
      return null;
    },
  },
  pleco: {
    w: 22, h: 7,
    fn: (f) => (px, py, x, y) => {
      if (x === 18 && y === 3) return '#f0e0a0';
      if (ell(px, py, 12.5, 4.4, 9, 2.6) && py < 6.6) {
        return (x * 7 + y * 3) % 5 === 0 ? '#c8a870' : py < 4 ? '#4a3a26' : '#6a5436';
      }
      if (py > 0.5 && py < 2.4 && px > 9 + (2.4 - py) * 1.5 && px < 15) return '#3a2c1c';
      const s = f ? 0.6 : -0.6;
      if (px > 0.5 && px < 4 && Math.abs(py - 4.4 - s) <= (4 - px) * 0.8 + 0.5) return '#3a2c1c';
      return null;
    },
  },
};

const spriteCache = new Map<string, HTMLCanvasElement>();
function fishSprite(sp: Species, frame: number, hue: number, left: boolean): HTMLCanvasElement {
  const key = `${sp}:${frame}:${hue}:${left ? 1 : 0}`;
  let s = spriteCache.get(key);
  if (!s) {
    if (left) {
      s = flipped(fishSprite(sp, frame, hue, false));
    } else {
      const def = SPRITES[sp];
      s = buildSprite(def.w, def.h, def.fn(frame, hue));
    }
    spriteCache.set(key, s);
  }
  return s;
}

const snailSprites = [false, true].map((left) => {
  const s = buildSprite(13, 9, (px, py, x, y) => {
    const d = Math.hypot(px - 4.5, py - 4);
    if (d <= 3.9 && py < 7) return Math.floor(d * 1.1 + Math.atan2(py - 4, px - 4.5) * 0.5) % 2 ? '#c85c20' : '#f8b050';
    if (y >= 7 && x <= 12) return '#e8d8a8';
    if (y === 6 && x >= 8 && x <= 11) return '#e8d8a8';
    if ((x === 11 && y === 4) || (x === 12 && y === 3) || (x === 10 && y === 5)) return '#e8d8a8';
    return null;
  });
  return left ? flipped(s) : s;
});

const bubbleSprites = [1, 2, 3].map((r) =>
  buildSprite(r * 2 + 1, r * 2 + 1, (px, py, x, y) => {
    const d = Math.hypot(px - (r + 0.5), py - (r + 0.5));
    if (r === 1) return x === 1 && y === 1 ? null : d < 1.3 ? '#c8f4ff' : null;
    if (x === r - 1 && y === r - 1) return '#ffffff';
    return d > r - 0.6 && d <= r + 0.5 ? '#b0ecff' : null;
  }, null),
);

// ---------- world ----------
let P = 4; // screen pixels per tank pixel
let LW = 0;
let LH = 0;
let sandTop = 0;
let lampOn = true;
let light = 1;
let soundOn = true;

const sandProfile: number[] = [];
const sandY = (x: number): number => sandProfile[clamp(Math.round(x), 0, LW - 1)] ?? LH;

const bg = document.createElement('canvas');
const bgx = bg.getContext('2d')!;

function px(g: CanvasRenderingContext2D, x: number, y: number, c: string, w = 1, h = 1): void {
  g.fillStyle = c;
  g.fillRect(Math.round(x), Math.round(y), w, h);
}

function drawBackground(): void {
  bg.width = LW;
  bg.height = LH;
  // water: colour bands blended with ordered dithering
  for (let y = 0; y < LH; y++) {
    const v = (y / Math.max(1, sandTop)) * (WATER.length - 1);
    const i = Math.min(WATER.length - 1, Math.floor(v));
    const fr = v - i;
    for (let x = 0; x < LW; x++) {
      const c = fr > bayer(x, y) ? WATER[Math.min(WATER.length - 1, i + 1)]! : WATER[i]!;
      px(bgx, x, y, c);
    }
  }
  // far hills
  for (let x = 0; x < LW; x++) {
    const h1 = sandTop - 14 - Math.round(Math.sin(x * 0.03 + 2) * 6 + Math.sin(x * 0.011) * 8);
    for (let y = h1; y < sandTop + 4; y++) if ((x + y) % 2 === 0 || y > h1 + 3) px(bgx, x, y, '#0c2a50');
  }
  // rocks
  for (const r of rocks) {
    for (let y = -r.h; y <= 2; y++) {
      for (let x = -r.w; x <= r.w; x++) {
        const k = (x / r.w) ** 2 + (y / r.h) ** 2;
        if (k > 1 || y > 2) continue;
        const shade = clamp((x / r.w) * 0.6 - (y / r.h) * -0.5 + k * 0.6 + 0.2, 0, 1) * (ROCK.length - 1);
        const i = Math.floor(shade);
        const c = shade - i > bayer(x + r.x, y) ? ROCK[Math.min(ROCK.length - 1, i + 1)]! : ROCK[i]!;
        px(bgx, r.x + x, r.y + y, c);
      }
    }
    // outline top
    for (let x = -r.w; x <= r.w; x++) {
      const yy = -Math.round(r.h * Math.sqrt(Math.max(0, 1 - (x / r.w) ** 2)));
      px(bgx, r.x + x, r.y + yy - 1, INK);
    }
  }
  // sand
  for (let x = 0; x < LW; x++) {
    const top = sandY(x);
    px(bgx, x, top - 1, SAND[0]!);
    for (let y = top; y < LH; y++) {
      const v = ((y - top) / Math.max(1, LH - top)) * (SAND.length - 1.2);
      const i = Math.floor(v);
      let c = v - i > bayer(x, y) ? SAND[Math.min(SAND.length - 1, i + 1)]! : SAND[i]!;
      if (Math.random() < 0.05) c = SAND[Math.min(SAND.length - 1, i + 2)]!;
      if (Math.random() < 0.02) c = '#fff0c0';
      px(bgx, x, y, c);
    }
  }
  // pebbles
  for (let i = 0; i < LW / 12; i++) {
    const x = Math.floor(rand(2, LW - 4));
    const y = Math.floor(rand(sandY(x) + 3, LH - 2));
    const col = ['#8890a0', '#c07858', '#e0e0d0', '#5c6878', '#a8c070'][i % 5]!;
    px(bgx, x, y, col, 3, 2);
    px(bgx, x + 1, y - 1, col, 1, 1);
    px(bgx, x, y, '#ffffff', 1, 1);
    px(bgx, x, y + 2, INK, 3, 1);
  }
}

// ---------- entities ----------
interface Rock { x: number; y: number; w: number; h: number }
interface Plant { x: number; h: number; blades: number; phase: number; front: boolean; kind: number }
interface Fish {
  sp: Species; x: number; y: number; vx: number; vy: number; left: boolean;
  speed: number; wag: number; tx: number; ty: number; retarget: number; hue: number;
  startle: number; full: number; bubbleT: number;
}
interface Food { x: number; y: number; vy: number; wob: number; life: number }
interface Bubble { x: number; y: number; r: number; vy: number; wob: number }
interface Ripple { x: number; y: number; t: number }

let rocks: Rock[] = [];
let plants: Plant[] = [];
const fish: Fish[] = [];
const food: Food[] = [];
const bubbles: Bubble[] = [];
const ripples: Ripple[] = [];
const chest = { x: 0, open: 0, t: 6 };
const snail = { x: 0, dir: 1, t: 0 };
let bubblerX = 0;

const SPEED: Record<Species, number> = { tetra: 26, guppy: 20, goldie: 12, angel: 8, pleco: 4 };

function pickTarget(f: Fish): void {
  f.tx = rand(10, LW - 10);
  const deep = sandTop;
  if (f.sp === 'pleco') f.ty = sandY(f.tx) - 5;
  else if (f.sp === 'tetra') f.ty = rand(deep * 0.35, deep - 18);
  else if (f.sp === 'angel') f.ty = rand(deep * 0.25, deep - 30);
  else f.ty = rand(deep * 0.15, deep - 14);
  f.retarget = rand(4, 11);
}

function makeFish(sp: Species, x: number, y: number): Fish {
  const hues = [0, 30, 120, 190, 280, 320];
  const f: Fish = {
    sp, x, y, vx: rand(-5, 5), vy: 0, left: Math.random() < 0.5,
    speed: SPEED[sp] * rand(0.85, 1.15), wag: Math.random() * 4, tx: x, ty: y, retarget: 0,
    hue: sp === 'guppy' ? hues[Math.floor(Math.random() * hues.length)]! : 0,
    startle: 0, full: rand(0, 8), bubbleT: rand(4, 20),
  };
  pickTarget(f);
  return f;
}

function spawnBubble(x: number, y: number, r: number): void {
  bubbles.push({ x, y, r, vy: -(10 + r * 6 + rand(0, 4)), wob: Math.random() * TAU });
}

function populate(): void {
  rocks = [];
  plants = [];
  fish.length = 0;
  food.length = 0;
  bubbles.length = 0;

  sandProfile.length = 0;
  const seed = Math.random() * 10;
  for (let x = 0; x < LW; x++) {
    sandProfile.push(Math.round(sandTop + Math.sin(x * 0.025 + seed) * 3 + Math.sin(x * 0.07 + seed * 2) * 1.2));
  }

  for (let i = 0; i < Math.max(2, Math.round(LW / 110)); i++) {
    const x = Math.round(rand(0.1, 0.9) * LW);
    rocks.push({ x, y: sandY(x) + 1, w: Math.round(rand(10, 22)), h: Math.round(rand(8, 18)) });
  }
  for (let i = 0; i < Math.max(6, Math.round(LW / 22)); i++) {
    const front = i % 4 === 0;
    plants.push({
      x: Math.round(rand(0.02, 0.98) * LW),
      h: Math.round(rand(front ? 0.12 : 0.2, front ? 0.28 : 0.5) * sandTop),
      blades: Math.floor(rand(2, 5)),
      phase: rand(0, TAU),
      front,
      kind: Math.floor(rand(0, 2)),
    });
  }

  chest.x = Math.round(LW * rand(0.55, 0.75));
  bubblerX = Math.round(LW * (Math.random() < 0.5 ? 0.12 : 0.88));
  snail.x = rand(0.2, 0.8) * LW;

  const area = clamp((LW * LH) / (360 * 225), 0.5, 1.6);
  const add = (sp: Species, n: number, cx?: number, cy?: number): void => {
    for (let i = 0; i < Math.max(1, Math.round(n * area)); i++) {
      const x = cx !== undefined ? cx + rand(-20, 20) : rand(0.1, 0.9) * LW;
      const y = cy !== undefined ? cy + rand(-12, 12) : rand(0.2, 0.6) * sandTop;
      fish.push(makeFish(sp, x, y));
    }
  };
  add('tetra', 14, LW * 0.4, sandTop * 0.55);
  add('guppy', 5);
  add('goldie', 3);
  add('angel', 2);
  fish.push(makeFish('pleco', rand(0.2, 0.8) * LW, sandTop - 5));
}

function resize(): void {
  const W = window.innerWidth;
  const H = window.innerHeight;
  P = Math.max(2, Math.round(Math.min(W / 340, H / 210)));
  const oldW = LW;
  LW = Math.ceil(W / P);
  LH = Math.ceil(H / P);
  sandTop = LH - Math.max(18, Math.round(LH * 0.17));
  canvas.width = LW;
  canvas.height = LH;
  canvas.style.width = `${LW * P}px`;
  canvas.style.height = `${LH * P}px`;
  if (oldW !== LW || fish.length === 0) populate();
  drawBackground();
}

// ---------- fish behaviour ----------
function updateFish(f: Fish, dt: number): void {
  let ax = 0;
  let ay = 0;
  let maxSpeed = f.speed * (lampOn ? 1 : 0.5);

  f.retarget -= dt;
  f.full -= dt;
  if (f.retarget <= 0 || Math.hypot(f.tx - f.x, f.ty - f.y) < 6) pickTarget(f);

  let goal: Food | null = null;
  let best = f.sp === 'pleco' ? 80 : Infinity;
  if (f.full <= 0) {
    for (const p of food) {
      if (f.sp === 'pleco' && p.vy > 0) continue; // plecos only eat what reached the sand
      const d = Math.hypot(p.x - f.x, p.y - f.y);
      if (d < best) { best = d; goal = p; }
    }
  }

  const w = SPRITES[f.sp].w;
  const mouthX = f.x + (f.left ? -w / 2 : w / 2);
  let gx = f.tx;
  let gy = f.ty;
  if (goal !== null) {
    gx = goal.x - (mouthX - f.x);
    gy = goal.y;
    maxSpeed *= 1.7;
    if (Math.hypot(goal.x - mouthX, goal.y - f.y) < 3) {
      food.splice(food.indexOf(goal), 1);
      f.full = rand(5, 12);
      blip(880 + Math.random() * 300, 0.05, 'square', 0.025);
      if (Math.random() < 0.5) spawnBubble(mouthX, f.y - 1, 1);
    }
  }

  const dx = gx - f.x;
  const dy = gy - f.y;
  const dist = Math.hypot(dx, dy) || 1;
  ax += (dx / dist) * 1.2;
  ay += (dy / dist) * (f.sp === 'pleco' ? 1.2 : 0.7);

  if (f.sp === 'tetra' || f.sp === 'guppy') {
    let cx = 0, cy = 0, avx = 0, avy = 0, n = 0, sx = 0, sy = 0;
    const R = f.sp === 'tetra' ? 40 : 30;
    for (const o of fish) {
      if (o === f || o.sp !== f.sp) continue;
      const ox = o.x - f.x;
      const oy = o.y - f.y;
      const d = Math.hypot(ox, oy);
      if (d > R) continue;
      cx += o.x; cy += o.y; avx += o.vx; avy += o.vy; n++;
      if (d < 9 && d > 0) { sx -= ox / d; sy -= oy / d; }
    }
    if (n > 0) {
      const k = goal !== null ? 0.3 : 1;
      cx /= n; cy /= n;
      ax += ((cx - f.x) / R) * 1.3 * k;
      ay += ((cy - f.y) / R) * 1.3 * k;
      const al = Math.hypot(avx, avy) || 1;
      ax += (avx / al) * 0.8 * k;
      ay += (avy / al) * 0.8 * k;
      ax += sx * 1.6;
      ay += sy * 1.6;
    }
  }

  for (const rp of ripples) {
    if (rp.t > 0.3) continue;
    const ox = f.x - rp.x;
    const oy = f.y - rp.y;
    const d = Math.hypot(ox, oy);
    if (d < 40 && d > 0) {
      f.startle = 0.8;
      ax += (ox / d) * 8;
      ay += (oy / d) * 8;
    }
  }
  if (f.startle > 0) {
    f.startle -= dt;
    maxSpeed *= 2.6;
  }

  const h = SPRITES[f.sp].h;
  const top = 8 + h / 2;
  const bottom = sandY(f.x) - h / 2 - (f.sp === 'pleco' ? 0 : 4);
  if (f.x < 16) ax += (16 - f.x) / 16 * 3;
  if (f.x > LW - 16) ax -= (f.x - (LW - 16)) / 16 * 3;
  if (f.y < top + 10) ay += (top + 10 - f.y) / 10 * 2;
  if (f.y > bottom) ay -= 3;

  const accel = maxSpeed * (f.sp === 'tetra' ? 2.2 : 1.1);
  f.vx += ax * accel * dt;
  f.vy += ay * accel * dt;
  const s = Math.hypot(f.vx, f.vy);
  if (s > maxSpeed) { f.vx = (f.vx / s) * maxSpeed; f.vy = (f.vy / s) * maxSpeed; }
  f.vx *= 1 - 0.4 * dt;
  f.vy *= 1 - 0.9 * dt;
  f.x = clamp(f.x + f.vx * dt, 4, LW - 4);
  f.y = clamp(f.y + f.vy * dt, top, sandY(f.x) - h / 2);

  if (f.vx > 1.5) f.left = false;
  else if (f.vx < -1.5) f.left = true;
  f.wag += dt * (2 + Math.hypot(f.vx, f.vy) * 0.25);

  f.bubbleT -= dt;
  if (f.bubbleT <= 0 && f.sp !== 'pleco') {
    f.bubbleT = rand(8, 30);
    for (let i = 0; i < Math.floor(rand(1, 4)); i++) spawnBubble(mouthX, f.y - i * 3, 1);
  }
}

// ---------- sound: tiny chiptune bloops ----------
let audio: AudioContext | null = null;
function blip(freq: number, dur: number, type: OscillatorType, vol: number, slideTo?: number): void {
  if (!soundOn) return;
  try {
    audio ??= new AudioContext();
    const t = audio.currentTime;
    const o = audio.createOscillator();
    const g = audio.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(audio.destination);
    o.start(t);
    o.stop(t + dur + 0.02);
  } catch {
    // no audio, no problem
  }
}

// ---------- input ----------
canvas.addEventListener('pointerdown', (e) => {
  const x = e.clientX / P;
  const y = e.clientY / P;
  ripples.push({ x, y, t: 0 });
  const n = Math.floor(rand(4, 8));
  for (let i = 0; i < n; i++) {
    food.push({ x: x + rand(-5, 5), y: rand(4, 9), vy: rand(6, 10), wob: Math.random() * TAU, life: 45 });
  }
  blip(520, 0.14, 'square', 0.035, 180);
  hint.classList.add('gone');
});

lampBtn.addEventListener('click', () => {
  lampOn = !lampOn;
  lampBtn.textContent = lampOn ? 'LAMP: ON' : 'LAMP: OFF';
  blip(lampOn ? 660 : 330, 0.08, 'square', 0.03);
});

sndBtn.addEventListener('click', () => {
  soundOn = !soundOn;
  sndBtn.textContent = soundOn ? 'SND: ON' : 'SND: OFF';
  blip(990, 0.06, 'square', 0.03);
});

window.addEventListener('resize', resize);
resize();

// ---------- drawing ----------
const rayPattern = (() => {
  const c = document.createElement('canvas');
  c.width = 2;
  c.height = 2;
  const g = c.getContext('2d')!;
  g.fillStyle = 'rgba(220, 255, 250, 0.9)';
  g.fillRect(0, 0, 1, 1);
  g.fillRect(1, 1, 1, 1);
  return ctx.createPattern(c, 'repeat')!;
})();

function drawPlant(p: Plant, t: number): void {
  const base = sandY(p.x) + 1;
  for (let b = 0; b < p.blades; b++) {
    const off = (b - (p.blades - 1) / 2) * 3;
    const h = Math.round(p.h * (0.65 + 0.35 * Math.abs(Math.sin(b * 12.9 + p.phase))));
    for (let i = 0; i < h; i++) {
      const f = i / h;
      const sway = Math.round(Math.sin(t * 1.1 + p.phase + b * 0.9 - f * 2.4) * 4 * f * f + Math.sin(t * 0.4 + p.x) * f);
      const x = p.x + off + sway;
      const y = base - i;
      const shade = Math.min(PLANT.length - 2, Math.floor(f * 3.2) + (p.front ? 1 : 0));
      const c = PLANT[shade]!;
      if (p.kind === 0) {
        // ribbon grass, 2 px wide getting thin at the tip
        px(ctx, x, y, c, f < 0.75 ? 2 : 1, 1);
        px(ctx, x - 1, y, PLANT[0]!);
      } else {
        // stem with leaves every few pixels
        px(ctx, x, y, PLANT[1]!);
        if (i % 5 === 2 && f > 0.1) {
          const side = (i / 5) % 2 < 1 ? 1 : -1;
          px(ctx, x + side, y, c);
          px(ctx, x + side * 2, y - 1, PLANT[shade + 1]!);
          px(ctx, x + side * 3, y - 1, c);
        }
      }
    }
  }
}

function drawChest(t: number): void {
  const x = chest.x;
  const y = sandY(x) - 1;
  const open = chest.open;
  // base
  px(ctx, x - 9, y - 9, INK, 18, 10);
  px(ctx, x - 8, y - 8, '#8a4a1c', 16, 8);
  px(ctx, x - 8, y - 8, '#a85c24', 16, 2);
  px(ctx, x - 8, y - 5, '#f0c030', 16, 1);
  px(ctx, x - 6, y - 8, '#f0c030', 1, 8);
  px(ctx, x + 5, y - 8, '#f0c030', 1, 8);
  px(ctx, x - 1, y - 6, '#fff070', 2, 2);
  if (open > 0) {
    // glittering gold inside
    px(ctx, x - 8, y - 10, '#f0c030', 16, 1);
    for (let i = 0; i < 4; i++) {
      if (Math.floor(t * 8 + i * 3) % 4 === 0) px(ctx, x - 6 + i * 4, y - 11, '#ffffff');
    }
    // lid tilted back
    px(ctx, x - 9, y - 17, INK, 18, 6);
    px(ctx, x - 8, y - 16, '#a85c24', 16, 4);
    px(ctx, x - 6, y - 16, '#f0c030', 1, 4);
    px(ctx, x + 5, y - 16, '#f0c030', 1, 4);
  } else {
    px(ctx, x - 9, y - 14, INK, 18, 6);
    px(ctx, x - 8, y - 13, '#a85c24', 16, 4);
    px(ctx, x - 8, y - 13, '#c87434', 16, 1);
    px(ctx, x - 6, y - 13, '#f0c030', 1, 4);
    px(ctx, x + 5, y - 13, '#f0c030', 1, 4);
  }
}

function drawRay(i: number, t: number): void {
  const step = Math.floor(t * 4) / 4; // choppy, like old screensavers
  const x0 = (LW * (i + 0.5)) / 5 + Math.round(Math.sin(step * 0.3 + i * 1.7) * 10);
  const w = 6 + ((i * 7) % 5) * 2 + Math.round(Math.sin(step * 0.8 + i) * 2);
  ctx.fillStyle = rayPattern;
  for (let y = 0; y < sandTop; y++) {
    const fade = 1 - y / sandTop;
    if (bayer(i * 3, y) > fade) continue; // dithered fade out
    const x = Math.round(x0 + y * 0.35);
    ctx.fillRect(x, y, Math.round(w + y * 0.08), 1);
  }
}

const cau = document.createElement('canvas');
const caux = cau.getContext('2d')!;
let cauT = -1;
function drawCaustics(t: number): void {
  const q = Math.floor(t * 10) / 10;
  if (q !== cauT) {
    cauT = q;
    cau.width = LW;
    cau.height = LH;
    caux.fillStyle = '#fff4c0';
    for (let x = 0; x < LW; x++) {
      for (let y = sandY(x); y < LH; y++) {
        const v = Math.sin(x * 0.21 + q * 0.9 + Math.sin(y * 0.4 + q) * 1.5) + Math.sin(y * 0.5 - q * 0.6 + Math.sin(x * 0.13 - q * 0.5) * 2);
        if (Math.abs(v) < 0.12) caux.fillRect(x, y, 1, 1);
      }
    }
  }
  ctx.globalAlpha = 0.75 * light;
  ctx.drawImage(cau, 0, 0);
  ctx.globalAlpha = 1;
}

let last = performance.now();
let bubbleAcc = 0;
let statusT = 0;

function frame(now: number): void {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  const t = now / 1000;
  light += ((lampOn ? 1 : 0) - light) * clamp(dt * 2, 0, 1);

  // ---- update ----
  for (const f of fish) updateFish(f, dt);

  for (let i = food.length - 1; i >= 0; i--) {
    const p = food[i]!;
    p.wob += dt * 2;
    const floor = sandY(p.x) - 1;
    if (p.vy > 0) {
      p.y += p.vy * dt;
      p.x += Math.sin(p.wob) * 3 * dt;
      if (p.y >= floor) { p.y = floor; p.vy = 0; }
    }
    p.life -= dt;
    if (p.life <= 0) food.splice(i, 1);
  }

  bubbleAcc += dt;
  while (bubbleAcc > 0.12) {
    bubbleAcc -= 0.12;
    spawnBubble(bubblerX + rand(-1, 1), sandY(bubblerX) - 4, Math.floor(rand(1, 3.99)));
  }

  chest.t -= dt;
  if (chest.t <= 0) {
    if (chest.open > 0) {
      chest.open = 0;
      chest.t = rand(8, 16);
    } else {
      chest.open = 1;
      chest.t = 2.2;
      for (let i = 0; i < 14; i++) {
        setTimeout(() => spawnBubble(chest.x + rand(-6, 6), sandY(chest.x) - 11, Math.floor(rand(1, 3.99))), i * 70);
      }
      [392, 523, 659, 784].forEach((f, i) => setTimeout(() => blip(f, 0.09, 'triangle', 0.03), i * 90));
    }
  }

  for (let i = bubbles.length - 1; i >= 0; i--) {
    const b = bubbles[i]!;
    b.wob += dt * 5;
    b.y += b.vy * dt;
    b.x += Math.sin(b.wob) * 4 * dt;
    if (b.y < 3) bubbles.splice(i, 1);
  }
  for (let i = ripples.length - 1; i >= 0; i--) {
    ripples[i]!.t += dt;
    if (ripples[i]!.t > 0.8) ripples.splice(i, 1);
  }

  snail.t += dt;
  snail.x += snail.dir * 1.2 * dt * Math.max(0, Math.sin(snail.t * 1.4));
  if (snail.x < 8 || snail.x > LW - 8) snail.dir *= -1;

  // ---- draw ----
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(bg, 0, 0);

  if (light > 0.05) {
    ctx.globalAlpha = 0.22 * light;
    for (let i = 0; i < 5; i++) drawRay(i, t);
    ctx.globalAlpha = 1;
  }

  for (const p of plants) if (!p.front) drawPlant(p, t);
  if (light > 0.05) drawCaustics(t);

  // bubbler stone
  const by = sandY(bubblerX);
  px(ctx, bubblerX - 5, by - 4, INK, 11, 4);
  px(ctx, bubblerX - 4, by - 3, '#788090', 9, 3);
  px(ctx, bubblerX - 3, by - 3, '#a8b0b8', 3, 1);

  drawChest(t);

  for (const p of food) {
    if (p.life < 4 && Math.floor(t * 6) % 2) continue; // blink before vanishing
    px(ctx, p.x, p.y, Math.floor(p.wob) % 2 ? '#e08840' : '#a85020');
  }

  const sn = snailSprites[snail.dir < 0 ? 1 : 0]!;
  ctx.drawImage(sn, Math.round(snail.x - sn.width / 2), sandY(snail.x) - sn.height + 2);

  const order = [...fish].sort((a, b) => SPRITES[a.sp].w - SPRITES[b.sp].w);
  for (const f of order) {
    const s = fishSprite(f.sp, Math.floor(f.wag) % 2, f.hue, f.left);
    ctx.drawImage(s, Math.round(f.x - s.width / 2), Math.round(f.y - s.height / 2));
  }

  for (const p of plants) if (p.front) drawPlant(p, t);

  for (const b of bubbles) {
    const s = bubbleSprites[clamp(b.r, 1, 3) - 1]!;
    ctx.drawImage(s, Math.round(b.x - s.width / 2), Math.round(b.y - s.height / 2));
  }

  for (const r of ripples) {
    const rad = 3 + r.t * 22;
    ctx.fillStyle = '#e8ffff';
    const n = Math.ceil(rad * 4);
    for (let i = 0; i < n; i++) {
      if (i % 2) continue;
      const a = (i / n) * TAU;
      ctx.fillRect(Math.round(r.x + Math.cos(a) * rad), Math.round(r.y + Math.sin(a) * rad), 1, 1);
    }
  }

  // water surface line
  for (let x = 0; x < LW; x++) {
    const y = 2 + Math.round(Math.sin(x * 0.12 + t * 2) * 1 + Math.sin(x * 0.05 - t) * 0.6);
    px(ctx, x, y, '#bff8ff');
    px(ctx, x, y + 1, '#78e0f0');
  }

  // night: darken with a palette-ish multiply, tetra stripes keep glowing
  if (light < 0.98) {
    ctx.globalCompositeOperation = 'multiply';
    ctx.globalAlpha = 1 - light;
    ctx.fillStyle = '#28306a';
    ctx.fillRect(0, 0, LW, LH);
    ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = '#38e8ff';
    for (const f of fish) {
      if (f.sp !== 'tetra') continue;
      const s = fishSprite('tetra', 0, 0, f.left);
      const x0 = Math.round(f.x - s.width / 2);
      const y0 = Math.round(f.y - s.height / 2);
      ctx.fillRect(f.left ? x0 + 3 : x0 + 5, y0 + 1, 5, 1);
    }
    ctx.globalAlpha = 1;
  }

  statusT -= dt;
  if (statusT <= 0) {
    statusT = 0.5;
    const d = new Date();
    const hh = String(d.getHours()).padStart(2, '0');
    const mm = String(d.getMinutes()).padStart(2, '0');
    status.textContent = `FISH:${fish.length}  FOOD:${food.length}  ${hh}${d.getSeconds() % 2 ? ':' : ' '}${mm}`;
  }

  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);
